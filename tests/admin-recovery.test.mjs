// Run after npm run build. The server and the CLI share a disposable local database.
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

test("owner reset links are scoped to one successful password replacement", async t => {
  const file = join(mkdtempSync(join(tmpdir(), "rrl-recovery-")), "test.db");
  const initial = randomUUID();
  Object.assign(process.env, {
    NODE_ENV: "production", VERCEL: "", TURSO_DATABASE_URL: "", TURSO_AUTH_TOKEN: "",
    STORE_SQLITE_PATH: file, ADMIN_PASSWORD: initial,
  });
  const { default: next } = await import("next");
  const app = next({dev: false, hostname: "127.0.0.1"});
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  t.after(async () => {
    server.close();
    await app.close();
  });
  const origin = "http://127.0.0.1:" + server.address().port;

  function command(...args) {
    return spawnSync(process.execPath, ["scripts/admin-reset.mjs", "--local", ...args], {
      env: {...process.env, ADMIN_SITE_URL:origin}, encoding: "utf8",
    });
  }
  function issue() {
    const result = command("--verified");
    assert.equal(result.status, 0);
    const link = new URL(result.stdout.trim());
    assert.equal(link.origin, origin);
    assert.equal(link.pathname, "/admin/reset");
    assert.equal(link.search, "");
    assert.ok(link.hash.length === 44);
    return link.hash.slice(1);
  }
  async function post(action, fields, cookie = "") {
    const response = await fetch(origin + "/api/admin", {
      method: "POST", headers: {origin, cookie, "X-Store-Admin":"1"},
      body: new URLSearchParams({action, ...fields}),
    });
    await response.arrayBuffer();
    return response;
  }
  const reset = (token, next = randomUUID()) => post("resetPassword", {token, next, repeat:next});
  const login = password => post("login", {password});

  const signedIn = await login(initial);
  assert.equal(signedIn.status, 200);
  const cookie = signedIn.headers.get("set-cookie").split(";")[0];
  const db = new DatabaseSync(file);
  t.after(() => db.close());
  assert.notEqual(command().status, 0);

  const expired = issue();
  const row = db.prepare("SELECT digest, expires FROM owner_reset").get();
  assert.ok(row.digest === createHash("sha256").update(expired).digest("hex"));
  assert.ok(row.expires > Date.now() + 14 * 60000 && row.expires <= Date.now() + 15 * 60000);
  db.exec("UPDATE owner_reset SET expires=0");
  assert.equal((await reset(expired)).status, 400);

  const revoked = issue();
  assert.equal(command("--revoke").status, 0);
  assert.equal((await reset(revoked)).status, 400);
  const replaced = issue();
  const token = issue();
  assert.equal((await reset(replaced)).status, 400);
  assert.equal((await reset(token,"short")).status, 400);
  assert.equal((await post("checkResetLink", {token})).status, 200);

  const password = randomUUID();
  const responses = await Promise.all([reset(token,password), reset(token,password)]);
  assert.deepEqual(responses.map(r => r.status).sort(), [200,400]);
  assert.equal((await reset(token)).status, 400);
  assert.equal((await post("delete", {}, cookie)).status, 401);
  assert.equal((await login(initial)).status, 400);
  const session = await login(password);
  assert.equal(session.status, 200);

  const cancelled = issue();
  const replacement = randomUUID();
  const change = await post("changePassword", {
    current:password, next:replacement, repeat:replacement,
  },session.headers.get("set-cookie").split(";")[0]);
  assert.equal(change.status,200);
  assert.equal((await reset(cancelled)).status,400);
  assert.equal((await login(replacement)).status,200);
});
