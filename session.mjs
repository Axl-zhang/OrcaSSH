import { spawnSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import { clean, sshArgs } from "./core.mjs";
import { orca } from "./cli.mjs";

const { row: input, menu, config } = JSON.parse(
  Buffer.from(process.argv[2], "base64").toString("utf8"),
);
const row = clean(input);
if (config && row.host !== "127.0.0.1") throw Error("Loopback only");
if (!process.stdin.isTTY || !process.stdout.isTTY) throw Error("SSH requires a terminal");

const root = process.env.SystemRoot;
const git = path.join(path.parse(root).root, "Program Files", "Git", "usr", "bin", "ssh.exe");
const useGit = fs.existsSync(git);
const client = useGit ? git : path.join(root, "System32", "OpenSSH", "ssh.exe");
const args = [...(config ? ["-F", config] : []), ...sshArgs(row)];

function retry() {
  process.stdout.write("输入 R 回车重试，直接回车返回 SSH 收藏  ");
  // A pending readline read on Windows can consume the next SSH password prompt's input.
  const buffer = Buffer.alloc(128);
  const length = fs.readSync(0, buffer, 0, buffer.length, null);
  return buffer.toString("utf8", 0, length).trim().toLowerCase() === "r";
}

process.title = row.name;
process.stdout.write("\x1b[2J\x1b[H\x1b]0;" + row.name + "\x07");
for (;;) {
  console.log("SSH · " + row.name + "  /  " + (useGit ? "Git for Windows" : "Windows OpenSSH"));
  const result = spawnSync(client, args, { stdio: "inherit", shell: false });
  if (result.status === 0) break;
  const reason = result.status ?? result.error?.code ?? result.signal ?? "未知";
  console.error("\nSSH 未正常结束，退出码 " + reason);
  if (result.error) console.error(result.error.message);
  console.error("请查看上方原始提示。首次连接先核对主机指纹，密码输入不显示字符。");
  if (retry()) continue;
  if (/^term_[a-f0-9-]+$/.test(menu || "")) {
    try {
      const list = await orca("terminal", "list", "--worktree", "id:global-floating-terminal");
      if (list.terminals.some((t) => t.handle === menu && t.worktreeId === "global-floating-terminal"))
        await orca("terminal", "switch", "--terminal", menu);
    } catch {}
  }
  break;
}
