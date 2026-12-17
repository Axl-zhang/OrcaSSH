import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";
export async function orca(...args) {
  const cli = path.join(
    process.env.LOCALAPPDATA,
    "Programs/orca/resources/bin/orca.exe",
  );
  try {
    const { stdout } = await promisify(execFile)(
      cli,
      [...args, "--environment", "local", "--json"],
      { windowsHide: true, timeout: 10000, maxBuffer: 4194304 },
    );
    return JSON.parse(stdout).result;
  } catch (e) {
    let code = e.code || "invalid_response";
    try {
      code = JSON.parse(e.stdout).error.code;
    } catch {}
    throw Error("CLI " + args.slice(0, 2).join(" ") + " " + code);
  }
}
export const floating = "id:global-floating-terminal";

export function literal(s) {
  // The startup shell accepts only ASCII syntax and encoded data, including on Windows PowerShell 5.
  return (
    "([Text.Encoding]::UTF8.GetString([Convert]::FromBase64String('" +
    Buffer.from(s).toString("base64") +
    "')))"
  );
}
export async function create(title, command) {
  const { terminal: t } = await orca(
    "terminal",
    "create",
    "--worktree",
    floating,
    "--shell",
    "powershell.exe",
    "--focus",
    "--keep-open",
    "--title",
    title,
    "--command",
    command,
  );
  if (t.worktreeId !== "global-floating-terminal" || t.surface !== "visible")
    throw Error("未获得原生浮窗终端");
  await orca(
    "terminal",
    "rename",
    "--terminal",
    t.handle,
    "--title",
    title,
  ).catch(() => {});
  return t;
}
