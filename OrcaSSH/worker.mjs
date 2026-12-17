import { existsSync, readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { create, literal, orca, floating } from "./cli.mjs";
export const dir = fileURLToPath(new URL(".", import.meta.url));
let opening;

export function nodePath(env, executable) {
  if (path.basename(executable).toLowerCase() === "node.exe") return executable;
  // Orca 1.4.301 passes SYSTEMROOT but omits ProgramFiles in its Windows worker.
  const root = path.parse(env.SYSTEMROOT || env.SystemRoot || executable).root;
  const candidates = [
    env.ProgramW6432,
    env.ProgramFiles,
    path.join(root, "Program Files"),
  ];
  for (const base of candidates) {
    if (!base || !path.isAbsolute(base)) continue;
    const file = path.join(base, "nodejs", "node.exe");
    if (existsSync(file)) return file;
  }
  throw Error("找不到系统 Node.js，请检查 Program Files 下的 nodejs 安装");
}

export const state = path.join(
  process.env.LOCALAPPDATA,
  "OrcaSSH",
  "menu.json",
);
export async function open(log) {
  let menu;
  try {
    const data = JSON.parse(readFileSync(state, "utf8"));
    if (
      Number.isSafeInteger(data.pid) &&
      data.pid > 0 &&
      /^term_[a-f0-9-]+$/.test(data.handle)
    ) {
      process.kill(data.pid, 0);
      menu = data;
    }
  } catch {}
  if (menu) {
    const { terminals } = await orca(
      "terminal",
      "list",
      "--worktree",
      floating,
    );
    if (
      terminals.some(
        (t) =>
          t.handle === menu.handle &&
          t.worktreeId === "global-floating-terminal",
      )
    ) {
      await orca("terminal", "switch", "--terminal", menu.handle);
      log("已复用 SSH 收藏 " + menu.handle);
      return "已选择 SSH 收藏";
    }
  }
  const node = nodePath(process.env, process.execPath);
  const entry = path.join(dir, "menu.mjs");
  if (!existsSync(entry)) throw Error("安装缺少 menu.mjs");
  const t = await create(
    "SSH 收藏",
    "& " + literal(node) + " " + literal(entry) + "; exit",
  );
  log("已创建 SSH 收藏 " + t.handle);
  return "SSH 收藏已创建，请展开浮动工作区";
}
export default function activate(api) {
  api.commands.register(
    "orcassh.open",
    () =>
      (opening ??= open((msg) => api.log(msg))
        .catch((e) => {
          api.log("打开失败 " + e.message);
          throw e;
        })
        .finally(() => (opening = null))),
  );
}
