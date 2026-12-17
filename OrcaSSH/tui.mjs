import fs from "node:fs";
import path from "node:path";
import manifest from "./orca-plugin.json" with { type: "json" };
import { create } from "./cli.mjs";
import { groups, clean, favorites, sshCommand } from "./core.mjs";
const esc = "\x1b[",
  reset = esc + "0m",
  mint = esc + "38;5;79m",
  dim = esc + "38;5;246m",
  bright = esc + "1;97m",
  selected = esc + "48;5;24;97m";
const cells = (c) =>
  /\p{Mark}/u.test(c)
    ? 0
    : /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe10-\ufe6f\uff01-\uff60]|\p{Extended_Pictographic}/u.test(
          c,
        )
      ? 2
      : 1;
export function fit(s, n, pad = false) {
  let text = "",
    width = 0;
  for (const c of s) {
    if (width + cells(c) > n) break;
    text += c;
    width += cells(c);
  }
  return text + (pad ? " ".repeat(Math.max(0, n - width)) : "");
}
export function run(home, state, config) {
  const input = process.stdin,
    out = process.stdout;
  if (!input.isTTY || !out.isTTY) throw Error("需要交互终端");
  const db = favorites(path.join(home, ".orcassh.json")),
    fold = new Set(),
    handle = process.env.ORCA_TERMINAL_HANDLE;
  let rows = [],
    items = [],
    pos = 0,
    offset = 0,
    mode = "list",
    query = "",
    note = "",
    draft,
    editIndex,
    field = 0,
    busy = false;
  const keys = ["name", "host", "user", "port", "group"],
    labels = [
      "名称",
      "主机或别名",
      "用户名（可空）",
      "端口（可空）",
      "分组 ← →",
    ];
  function load() {
    try {
      rows = db.read();
      note = rows.length ? "" : "暂无收藏，按 A 添加";
      pos = 0;
    } catch {
      rows = [];
      note = "读取失败，检查 .orcassh.json 后按 R 刷新";
    }
  }
  function render() {
    const w = Math.max(1, out.columns - 1),
      h = Math.max(1, out.rows),
      count = Math.max(1, h - 6);
    const lines = [];
    function line(text, color = "") {
      lines.push(color + fit(text, w) + reset);
    }
    line("  SSH 收藏    /    OrcaSSH " + manifest.version, mint);
    const form = mode === "form";
    if (form) {
      line(editIndex < 0 ? "  添加服务器" : "  编辑服务器", bright);
      keys.forEach((key, i) =>
        line(
          (field === i ? " > " : "   ") +
            labels[i] +
            "  " +
            draft[key] +
            (i === field ? "_" : ""),
          field === i ? selected : "",
        ),
      );
      line("  Enter 下一项 / 保存   ↑↓ 移动   Ctrl+U 清空   Esc 取消", dim);
    } else {
      items = [];
      for (const group of groups) {
        const found = rows.filter(
          (r) =>
            r.group === group &&
            Object.values(r)
              .join(" ")
              .toLowerCase()
              .includes(query.toLowerCase()),
        );
        if (!found.length) continue;
        items.push({ group, total: found.length });
        if (!fold.has(group)) items.push(...found);
      }
      pos = Math.max(0, Math.min(pos, items.length - 1));
      offset = Math.max(
        0,
        Math.min(
          pos,
          Math.max(offset, pos - count + 1),
          Math.max(0, items.length - count),
        ),
      );
      line(
        "  / " +
          (query || (mode === "search" ? "" : "搜索名称、地址或用户名")) +
          (mode === "search" ? "_" : ""),
        mode === "search" ? bright : dim,
      );
      line("─".repeat(w), dim);
      for (let i = offset; i < offset + count; i++) {
        const r = items[i];
        if (!r) {
          line("");
          continue;
        }
        const left = i === pos ? " > " : "   ";
        const address =
          (r.user ? r.user + "@" : "") + r.host + (r.port ? ":" + r.port : "");
        const text = r.host
          ? "  " +
            fit(r.name, Math.max(6, Math.min(30, Math.floor(w * 0.38))), true) +
            "  " +
            address
          : (fold.has(r.group) ? "+ " : "- ") + r.group + "  " + r.total;
        line(left + text, i === pos ? selected : r.host ? "" : mint);
      }
      line("  ↑↓ 选择   Enter 连接 / 折叠   / 搜索   Esc 清除", dim);
      line("  A 添加   E 编辑   D 删除   R 刷新   Q 退出", dim);
    }
    line(
      "  " +
        (mode === "delete"
          ? "确认删除「" + items[pos].name + "」？ Y 确认，其他键取消"
          : note),
      mint,
    );
    const start =
      form && h < lines.length
        ? Math.min(Math.max(0, field + 3 - h), lines.length - h)
        : 0;
    out.write(
      esc +
        "H" +
        lines
          .slice(start, start + h)
          .map((s) => esc + "2K" + s)
          .join("\r\n") +
        esc +
        "J",
    );
  }
  function save(next) {
    try {
      rows = db.save(next);
      mode = "list";
      query = "";
      fold.clear();
      note = "收藏已保存";
    } catch {
      mode = "list";
      note = "未保存，请按 R 刷新并检查文件";
    }
  }
  async function pick() {
    const r = items[pos];
    if (!r) return;
    if (!r.host) {
      fold.has(r.group) ? fold.delete(r.group) : fold.add(r.group);
      return;
    }
    busy = true;
    note = "正在创建 " + r.name;
    render();
    try {
      await create(r.name, sshCommand(r, config));
      note = "已创建 " + r.name;
    } catch (err) {
      note = "创建失败 " + String(err.message).replace(/\p{C}/gu, " ").slice(0, 100);
    } finally {
      busy = false;
      render();
    }
  }
  function change(value, k) {
    if (k === "\x15") return "";
    if (k === "\x7f" || k === "\b")
      return Array.from(value).slice(0, -1).join("");
    return Array.from(k).length === 1 &&
      !/[\p{C}\p{Zl}\p{Zp}]/u.test(k) &&
      value.length < 253
      ? value + k
      : value;
  }
  function key(k) {
    if (k === "\x03") process.exit();
    if (busy) return;
    note = "";
    const up = k === esc + "A",
      down = k === esc + "B",
      left = k === esc + "D",
      right = k === esc + "C",
      enter = k === "\r" || k === "\n";
    if (mode === "delete") {
      if (k.toLowerCase() === "y") save(rows.filter((r) => r !== items[pos]));
      mode = "list";
      return;
    }
    if (k === "\x1b") {
      mode = "list";
      query = "";
      return;
    }
    if (mode === "form") {
      const name = keys[field];
      if (enter && field === 4) {
        try {
          const row = clean(draft);
          const next = rows.slice();
          next[editIndex < 0 ? rows.length : editIndex] = row;
          save(next);
        } catch {
          note = "检查名称、地址、用户名及端口 1–65535";
        }
      } else if (enter || down || k === "\t") field = (field + 1) % 5;
      else if (up) field = (field + 4) % 5;
      else if (field === 4) {
        if (left || right)
          draft.group =
            groups[(groups.indexOf(draft.group) + (left ? 2 : 1)) % 3];
      } else draft[name] = change(draft[name], k);
      return;
    }
    if (mode === "search") {
      if (enter || down) {
        mode = "list";
        pos = Math.max(
          0,
          items.findIndex((r) => r.host),
        );
        return;
      }
      query = change(query, k);
      pos = 0;
      fold.clear();
      return;
    }
    const r = items[pos],
      c = k.toLowerCase();
    if (up) pos--;
    else if (down) pos++;
    else if (enter) void pick();
    else if ((left || right) && r) {
      left ? fold.add(r.group) : fold.delete(r.group);
      pos = items.findIndex((x) => x.group === r.group);
    } else if (k === "/") mode = "search";
    else if (c === "q") process.exit();
    else if (c === "r") load();
    else if (c === "d" && r?.host) mode = "delete";
    else if (c === "a" || (c === "e" && r?.host)) {
      editIndex = c === "a" ? -1 : rows.indexOf(r);
      draft =
        editIndex < 0
          ? {
              name: "",
              host: "",
              user: "",
              port: "",
              group: r?.group || groups[0],
            }
          : clean(r);
      field = 0;
      mode = "form";
    }
  }
  function restore() {
    out.write(
      esc +
        "?1000l" +
        esc +
        "?1006l" +
        esc +
        "?2004l" +
        reset +
        esc +
        "?25h" +
        esc +
        "?1049l",
    );
    input.setRawMode(false);
    try {
      if (JSON.parse(fs.readFileSync(state)).pid === process.pid)
        fs.unlinkSync(state);
    } catch {}
  }
  input.setRawMode(true);
  input.setEncoding("utf8");
  process.once("exit", restore);
  process.on("SIGTERM", () => process.exit());
  input.on("end", () => process.exit());
  out.write(
    esc +
      "?1049h" +
      esc +
      "?25l" +
      esc +
      "?1000h" +
      esc +
      "?1006h" +
      esc +
      "?2004h" +
      "\x1b]0;SSH 收藏\x07",
  );
  load();
  render();
  if (state && handle) {
    fs.mkdirSync(path.dirname(state), { recursive: true });
    fs.writeFileSync(state, JSON.stringify({ pid: process.pid, handle }));
  }
  out.on("resize", render);
  let paste = false;
  input.on("data", (chunk) => {
    for (const token of chunk.match(/\x1b\[[0-9;<]*[A-Za-z~]|[\s\S]/gu) || []) {
      if (token === esc + "200~") {
        paste = true;
        continue;
      }
      if (token === esc + "201~") {
        paste = false;
        continue;
      }
      if (
        paste &&
        (mode === "list" || mode === "delete" || /[\p{C}]/u.test(token))
      )
        continue;
      const m = token.match(/^\x1b\[<(\d+);(\d+);(\d+)([mM])$/);
      if (m) {
        if (!busy && mode === "list" && m[4] === "M") {
          const index = offset + Number(m[3]) - 4;
          if (
            m[1] === "0" &&
            Number(m[3]) >= 4 &&
            Number(m[3]) <= out.rows - 3 &&
            items[index]
          ) {
            pos = index;
            void pick();
          }
          if (m[1] === "64") pos--;
          if (m[1] === "65") pos++;
        }
      } else key(token);
      render();
    }
  });
}
