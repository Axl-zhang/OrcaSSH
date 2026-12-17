import fs from "node:fs";
import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { literal } from "./cli.mjs";

export const groups = ["开发服务器", "云服务器", "测试服务器"];
const fields = ["name", "host", "user", "port", "group"];

export function clean(row) {
  if (!row || typeof row !== "object" || Object.keys(row).some((key) => !fields.includes(key)))
    throw Error("收藏存在未知字段");
  const { name, host, user = "", port = "", group } = row;
  if (
    ![name, host, user, port, group].every((x) => typeof x === "string") ||
    [name, host, user, port, group].some((x) =>
      /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}]/u.test(x),
    ) ||
    !/^[\p{L}\p{N}_. -]{1,48}$/u.test(name) ||
    !name.trim() ||
    !/^[A-Za-z0-9][A-Za-z0-9_.-]{0,252}$/.test(host) ||
    (user && !/^[a-zA-Z0-9_][a-zA-Z0-9_.-]{0,63}$/.test(user)) ||
    (port && (!/^[1-9][0-9]{0,4}$/.test(port) || Number(port) > 65535)) ||
    !groups.includes(group)
  )
    throw Error("请检查名称、主机、用户名和端口（1–65535）");
  return { name: name.trim(), host, user, port, group };
}

export function sshArgs(input) {
  const { host, user, port } = clean(input);
  return [
    "-tt", "-e", "none",
    ...(port ? ["-p", port] : []),
    ...(user ? ["-l", user] : []),
    "--", host,
  ];
}

export function sshCommand(input, config) {
  const row = clean(input);
  if (config && row.host !== "127.0.0.1") throw Error("Loopback only");
  const session = fileURLToPath(new URL("./session.mjs", import.meta.url));
  const payload = Buffer.from(
    JSON.stringify({ row, menu: process.env.ORCA_TERMINAL_HANDLE, config }),
  ).toString("base64");
  return (
    "$global:LASTEXITCODE=1; & " + literal(process.execPath) + " " +
    literal(session) + " '" + payload + "'; " +
    "if (!$? -or $LASTEXITCODE -ne 0) {Read-Host 'OrcaSSH startup failed. Press Enter to close'}; exit"
  );
}

export function favorites(file) {
  let snapshot;
  function raw() {
    try {
      return fs.readFileSync(file, "utf8");
    } catch (e) {
      if (e.code === "ENOENT") return null;
      throw e;
    }
  }
  function read() {
    const value = raw();
    const items = JSON.parse((value ?? "[]").replace(/^\uFEFF/, ""));
    if (!Array.isArray(items)) throw Error("收藏应为列表");
    const rows = items.map(clean);
    snapshot = value;
    return rows;
  }
  function save(rows) {
    if (snapshot === undefined || raw() !== snapshot)
      throw Error("文件已变化，请按 R 刷新");
    const checked = rows.map(clean);
    const temp = file + "." + randomUUID() + ".tmp";
    try {
      fs.writeFileSync(temp, JSON.stringify(checked, null, 2), {
        flag: "wx",
        mode: 0o600,
      });
      if (raw() !== snapshot) throw Error("请先刷新");
      fs.renameSync(temp, file);
    } finally {
      fs.rmSync(temp, { force: true });
    }
    return read();
  }
  return { read, save };
}
