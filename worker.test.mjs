import { test, mountWorker } from "orca/testing";
import assert from "node:assert/strict";
import {
  existsSync, mkdtempSync, readdirSync, readFileSync, rmdirSync, unlinkSync, writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as main from "./worker.mjs";
import { favorites, sshCommand, sshArgs } from "./core.mjs";
import { fit } from "./tui.mjs";

const row = { name: "测试", host: "example.invalid", user: "", port: "", group: "开发服务器" };

function withFavorites(check) {
  const dir = mkdtempSync(join(tmpdir(), "orcassh-"));
  const file = join(dir, "favorites.json");
  try {
    check(favorites(file), file);
    assert.deepEqual(readdirSync(dir), ["favorites.json"]);
  } finally {
    if (existsSync(file)) unlinkSync(file);
    rmdirSync(dir);
  }
}

test("worker starts with all local entry points", async () => {
  const worker = await mountWorker(main);
  try {
    for (const file of ["menu.mjs", "session.mjs", "tui.mjs", "core.mjs", "cli.mjs"])
      assert.ok(existsSync(join(main.dir, file)), file);
  } finally {
    await worker.deactivate();
  }
});

test("Windows worker finds Node without a ProgramFiles variable", () => {
  const file = main.nodePath(
    { SYSTEMROOT: process.env.SYSTEMROOT },
    join(process.env.SYSTEMROOT, "Orca.exe"),
  );
  assert.ok(existsSync(file));
  assert.match(file, /nodejs\\node\.exe$/i);
  assert.equal(main.nodePath({}, file), file);
});

test("reject options, shell syntax, invalid ports and terminal controls", () => {
  for (const [key, values] of Object.entries({
    host: ["-V", "-oProxyCommand=x", "x;id", "x&y", "x\ny", "x\r", "x$(id)", "a b", "x'y", "user@host"],
    user: ["-x", "x|y", "x\x1b"],
    port: ["-1", "0", "65536", "22;id"],
    name: ["x\x1b[0m", "x\n", "x\u202e", " "],
    group: ["unknown"],
  })) {
    for (const value of values)
      assert.throws(() => sshCommand({ ...row, [key]: value }), /请检查/);
  }
  assert.throws(() => sshCommand(row, "test-config"), /Loopback only/);
});

test("empty user and port respect OpenSSH defaults and host aliases", () => {
  assert.deepEqual(sshArgs({ ...row, host: "test-alias" }),
    ["-tt", "-e", "none", "--", "test-alias"]);
  assert.deepEqual(sshArgs({ ...row, port: "65535", user: "demo" }),
    ["-tt", "-e", "none", "-p", "65535", "-l", "demo", "--", row.host]);
});

test("fit Chinese text into narrow terminal columns", () => {
  assert.equal(fit("中文test", 5), "中文t");
  assert.equal(fit("中文", 3, true), "中 ");
  assert.equal(fit("中文", 1), "");
});

test("add, edit, reload and delete favorites without leaving temporary files", () => {
  withFavorites((db, file) => {
    assert.deepEqual(db.read(), []);
    assert.deepEqual(db.save([row]), [row]);
    const edited = { ...row, name: "第二项", group: "云服务器" };
    db.save([edited]);
    assert.deepEqual(favorites(file).read(), [edited]);
    assert.deepEqual(db.save([]), []);
    assert.deepEqual(JSON.parse(readFileSync(file, "utf8")), []);
  });
});

test("reject unrecognized fields before writing and preserve malformed input", () => {
  withFavorites((db, file) => {
    db.read();
    for (const key of ["password", "privateKey", "token"]) {
      assert.throws(() => db.save([{ ...row, [key]: null }]), /未知字段/);
      assert.equal(existsSync(file), false);
    }
    for (const raw of ["{", "{}", JSON.stringify([{ ...row, extra: null }])]) {
      writeFileSync(file, raw);
      assert.throws(() => db.read());
      assert.throws(() => db.save([]));
      assert.equal(readFileSync(file, "utf8"), raw);
    }
  });
});

test("reject stale writes and allow refresh of a UTF-8 BOM file", () => {
  withFavorites((db, file) => {
    db.read();
    const external = "\uFEFF" + JSON.stringify([row]);
    writeFileSync(file, external);
    assert.throws(() => db.save([]), /刷新/);
    assert.equal(readFileSync(file, "utf8"), external);
    assert.deepEqual(db.read(), [row]);
    assert.deepEqual(db.save([]), []);
  });
});
