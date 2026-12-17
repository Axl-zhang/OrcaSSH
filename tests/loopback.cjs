"use strict";
// Run from a Windows machine with Orca installed. Only the local loopback is used.
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");
const { stripVTControlCharacters } = require("node:util");

const plugin = path.resolve(process.argv[2] || path.join(__dirname, "../OrcaSSH"));
const entry = path.join(plugin, "session.mjs");
const modules = path.join(process.env.LOCALAPPDATA, "Programs/orca/resources/node_modules");
const { Server, utils } = require(path.join(modules, "ssh2"));
const pty = require(path.join(modules, "node-pty"));
const host = "127.0.0.1";
const identity = utils.generateKeyPairSync("ed25519");
const challenge = randomBytes(12).toString("hex");
const failures = new Map([["retry", 3], ["cancel", 1]]);
const runs = [];
const clients = new Set();

function shell(session, id) {
  let interactive = false;
  session.on("pty", (accept) => {
    interactive = true;
    accept();
  });
  session.on("shell", (accept, reject) => {
    if (!interactive) return reject();
    const channel = accept();
    channel.on("error", () => {});
    channel.write("OPEN-" + id + "\r\n");
    let line = "";
    channel.on("data", (data) => {
      for (const c of data.toString()) {
        if (c === "\r" || c === "\n") {
          if (line === "exit") {
            channel.exit(0);
            return channel.end();
          }
          channel.write("REPLY-" + id + "-" + line + "\r\n");
          line = "";
        } else if (/[a-z0-9]/i.test(c)) line += c;
      }
    });
  });
}

const server = new Server({ hostKeys: [identity.private] }, (client) => {
  clients.add(client);
  client.on("close", () => clients.delete(client));
  client.on("error", () => {});
  let id, deny;
  client.on("authentication", (ctx) => {
    if (!id) {
      id = ctx.username;
      const left = failures.get(id) || 0;
      deny = left > 0;
      if (deny) failures.set(id, left - 1);
    }
    if (deny || id !== ctx.username) return ctx.reject(["publickey"]);
    if (ctx.method !== "keyboard-interactive") return ctx.reject(["keyboard-interactive"]);
    ctx.prompt([{ prompt: "Check input: ", echo: false }], (values) => {
      if (values.length === 1 && values[0] === challenge) ctx.accept();
      else ctx.reject();
    });
  });
  client.on("ready", () => client.on("session", (accept) => shell(accept(), id)));
});

const scratch = fs.mkdtempSync(path.join(os.tmpdir(), "orcassh-tty-"));
const config = path.join(scratch, "isolated.conf").replaceAll("\\", "/");
const known = path.join(scratch, "trusted").replaceAll("\\", "/");
function isolate(port) {
  // Only the generated public host key leaves memory. Never consult a real agent or SSH profile.
  fs.writeFileSync(known, "[" + host + "]:" + port + " " + identity.public.trim() + "\n", { flag: "wx" });
  fs.writeFileSync(config, [
    "Host *", "HostName " + host, "Port " + port,
    "IdentityAgent none", "IdentitiesOnly yes", "IdentityFile none", "ForwardAgent no",
    "StrictHostKeyChecking yes", 'UserKnownHostsFile "' + known + '"',
    "GlobalKnownHostsFile none", "UpdateHostKeys no",
    "PreferredAuthentications keyboard-interactive", "PubkeyAuthentication no",
    "PasswordAuthentication no", "KbdInteractiveAuthentication yes",
    "NumberOfPasswordPrompts 1", "ConnectTimeout 3", "",
  ].join("\n"), { flag: "wx" });
}

function launch(id, port = "") {
  const row = { host, port, group: "测试服务器", user: id, name: "Lab-" + id };
  const payload = Buffer.from(JSON.stringify({ row, config })).toString("base64");
  const { SystemRoot, SystemDrive, ProgramData, WINDIR, ComSpec, Path } = process.env;
  const term = pty.spawn(process.execPath, [entry, payload], {
    cwd: scratch, name: "xterm-256color", rows: 35, cols: 145,
    env: {
      SystemRoot, SystemDrive, ProgramData, WINDIR, ComSpec, Path, TMP: scratch, TEMP: scratch,
      HOME: scratch, USERPROFILE: scratch, APPDATA: scratch, LOCALAPPDATA: scratch,
      SSH_ASKPASS_REQUIRE: "never",
    },
  });
  const run = { id, term, output: "", done: false };
  runs.push(run);
  term.onData((chunk) => { run.output += chunk; });
  term.onExit(({ exitCode }) => { run.done = true; run.exitCode = exitCode; });
  return run;
}

const text = (run) => stripVTControlCharacters(run.output);
async function waitFor(run, marker) {
  const end = Date.now() + 12000;
  while (Date.now() < end) {
    if (marker ? text(run).includes(marker) : run.done) return;
    if (run.done) break;
    await delay(50);
  }
  // Terminal output can include connection details or hidden input. Do not print it.
  throw Error("Expected " + (marker || "terminal exit"));
}

async function login(run) {
  await waitFor(run, "Check input:");
  run.term.write(challenge + "\r");
  await waitFor(run, "OPEN-" + run.id);
  assert(/Git for Windows|Windows OpenSSH/.test(text(run)), "OpenSSH client not identified");
  assert(!text(run).includes(challenge), "Hidden input was echoed");
}

async function finish(run, line = "exit") {
  run.term.write(line + "\r");
  await waitFor(run);
  assert.equal(run.exitCode, 0);
}

async function failure(run) {
  await waitFor(run, "回车重试");
  assert(/退出码\s*255/.test(text(run)), "Missing SSH exit code");
  assert(/Permission denied/i.test(text(run)), "Original error missing");
  await delay(200);
  assert.equal(run.done, false);
  run.output = "";
}

async function test() {
  assert(fs.existsSync(entry), "Missing session.mjs");
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(0, host, resolve);
  });
  const { port } = server.address();
  isolate(port);
  const a = launch("alpha");
  const b = launch("beta", String(port));
  await Promise.all([login(a), login(b)]);
  console.log("PASS two OpenSSH PTYs with hidden input, configured and explicit ports");
  a.term.write("one\r");
  b.term.write("two\r");
  await Promise.all([waitFor(a, "REPLY-alpha-one"), waitFor(b, "REPLY-beta-two")]);
  assert(!text(a).includes("REPLY-beta") && !text(b).includes("REPLY-alpha"), "TTY crossover");
  await finish(a);
  b.term.write("again\r");
  await waitFor(b, "REPLY-beta-again");
  await finish(b);
  console.log("PASS independent interactive traffic and clean exits");

  const retry = launch("retry");
  for (const answer of ["R", "r", "R"]) {
    await failure(retry);
    retry.term.write(answer + "\r");
  }
  await login(retry);
  retry.term.write("afterretry\r");
  await waitFor(retry, "REPLY-retry-afterretry");
  await finish(retry);
  console.log("PASS three retries on the same PTY, hidden input and interactive echo");

  const cancel = launch("cancel");
  await failure(cancel);
  await finish(cancel, "");
  console.log("PASS error stays visible until Enter");
}

async function main() {
  try {
    await test();
  } finally {
    for (const run of runs) if (!run.done) run.term.kill();
    for (const client of clients) client.end();
    server.close();
    if (runs.some((run) => !run.done)) await delay(500);
    fs.rmSync(config, { force: true });
    fs.rmSync(known, { force: true });
    fs.rmdirSync(scratch);
  }
}

// node-pty can keep Windows helper threads alive after all PTYs have exited.
main().then(() => process.exit(0), (error) => {
  console.error("FAIL", error.code || error.message);
  process.exit(1);
});
