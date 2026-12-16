// Run against the production build, using a disposable copy of the store schema.
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { once } from "node:events";
import { mkdtempSync, readFileSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import test from "node:test";

test("an existing shop can manage the Testimonials tab and its Reel covers", async t => {
  const file = join(mkdtempSync(join(tmpdir(), "rrl-reels-")), "test.db");
  const password = randomUUID();
  Object.assign(process.env, {
    NODE_ENV: "production", VERCEL: "", TURSO_DATABASE_URL: "", TURSO_AUTH_TOKEN: "",
    STORE_SQLITE_PATH: file, ADMIN_PASSWORD: password,
  });
  const { default: next } = await import("next");
  const app = next({dev:false, hostname:"127.0.0.1"});
  await app.prepare();
  const server = createServer(app.getRequestHandler());
  server.listen(0, "127.0.0.1");
  await once(server, "listening");
  const origin = "http://127.0.0.1:" + server.address().port;
  const db = new DatabaseSync(file);
  t.after(async () => {
    db.close();
    server.close();
    await app.close();
  });

  let cookie = "";
  let revision = 0;
  async function post(action, fields, expected = 200) {
    const body = new FormData();
    body.set("revision", String(revision));
    body.set("action", action);
    for (const [key, value] of Object.entries(fields)) body.set(key, value);
    const res = await fetch(origin + "/api/admin", {
      method:"POST", headers:{origin, cookie, "X-Store-Admin":"1"}, body,
    });
    if (action === "reelCover" && res.ok) {
      assert.equal(res.status, expected);
      assert.equal(res.headers.get("cache-control"), "private, no-store");
      return res.blob();
    }
    const data = await res.json();
    assert.equal(res.status, expected, data.error);
    if (res.headers.has("set-cookie")) cookie = res.headers.get("set-cookie").split(";")[0];
    if (data.store) revision = data.store.revision;
    return data.store;
  }
  const fields = {title:"Customer look", url:"https://www.instagram.com/reel/testReel123/?igsh=example"};
  await post("reelCover", fields, 401);
  const initial = await post("login", {password});
  const original = initial.reels;
  const removed = {code:"DfZ70EHIPrQ", title:"Faces of Ruth Rose", image:"/reels/DfZ70EHIPrQ.jpg"};
  assert.ok(!original.some(reel => reel.code === removed.code));
  delete initial.reels;
  delete initial.copy.community;
  initial.copy.rail = "Shop these styles";
  db.prepare("UPDATE store SET content=?").run(JSON.stringify(initial));

  const store = (await (await fetch(origin + "/api/admin", {headers:{cookie}})).json()).store;
  assert.deepEqual(store.reels, original);
  assert.ok(store.copy.community);
  assert.equal(store.copy.rail, "Shop these styles");
  for (const reel of store.reels) {
    assert.equal((await fetch(origin + reel.image)).status, 200);
  }

  await post("reel", {...fields, url:"https://instagram.com.example.com/reel/testReel123/"}, 400);
  await post("reelCover", {url:"https://example.com/reel/testReel123/"}, 400);
  await post("reel", fields, 400);
  // Use a public sharing page fixture so CI never has to contact Instagram.
  const localFetch = globalThis.fetch;
  const coverBytes = readFileSync("public/reels/DgEof50IWbT.jpg");
  let metadata = "";
  const requests = [];
  const network = t.mock.method(globalThis, "fetch", async (url, options) => {
    if (String(url).startsWith(origin + "/")) return localFetch(url, options);
    requests.push(String(url));
    if (String(url) === "https://www.instagram.com/reel/testReel123/")
      return new Response("<head>" + metadata + "</head>");
    return new Response(coverBytes, {headers:{"content-type":"image/jpeg"}});
  });
  await post("reelCover", fields, 422);
  const permalink = '<meta property="og:url" content="https://www.instagram.com/ruthroseluxe/reel/testReel123/">';
  metadata = permalink + '<meta property="og:image" content="https://cdninstagram.com.example.com/cover.jpg">';
  await post("reelCover", fields, 422);
  assert.deepEqual(requests, Array(2).fill("https://www.instagram.com/reel/testReel123/"));
  metadata = permalink + '<meta property="og:image" content="https://scontent.cdninstagram.com/cover.jpg?a=1&amp;b=2">';
  const photo = await post("reelCover", fields);
  assert.equal(requests.at(-1), "https://scontent.cdninstagram.com/cover.jpg?a=1&b=2");
  assert.deepEqual(Buffer.from(await photo.arrayBuffer()), coverBytes);
  network.mock.restore();
  assert.equal(db.prepare("SELECT count(*) AS count FROM photos").get().count, 0);
  // Simulate a shop that saved the original carousel before the Reel was retired.
  db.prepare("UPDATE store SET content=?").run(JSON.stringify({...store, revision, reels:[removed, ...original]}));
  assert.doesNotMatch(await (await fetch(origin)).text(), /DfZ70EHIPrQ|Faces of Ruth Rose/);
  await post("reel", {...fields, url:`https://www.instagram.com/reel/${removed.code}/`, photo}, 400);
  const added = await post("reel", {...fields, photo});
  const {code, image} = added.reels[0];
  assert.equal(code, "testReel123");
  assert.match(image, /^\/media\//);
  assert.equal((await fetch(origin + image)).status, 200);
  await post("reel", {...fields, photo}, 400);
  const edited = await post("reel", {...fields, id:code, title:"Updated title"});
  assert.equal(edited.reels[0].image, image);
  const home = await (await fetch(origin)).text();
  assert.match(home, /href="#videos"[^>]*>Testimonials<\/a>/);
  assert.match(home, /<main class="lookbook"/);
  assert.doesNotMatch(home, /<footer|aria-labelledby="community"|Watch Updated title/);
  const saved = await (await fetch(origin + "/api/admin", {headers:{cookie}})).json();
  assert.equal(saved.store.reels[0].title, "Updated title");
  const replacement = {id:code, title:"New video", url:"https://www.instagram.com/ruthroseluxe/reel/replaced123/?igsh=example"};
  await post("reel", replacement, 400);
  const replaced = await post("reel", {...replacement, photo});
  assert.equal(replaced.reels[0].code, "replaced123");
  assert.notEqual(replaced.reels[0].image, image);
  assert.equal(db.prepare("SELECT count(*) AS count FROM photos").get().count, 1);
  assert.equal((await fetch(origin + image)).status, 404);
  const restored = await post("deleteReel", {id:replaced.reels[0].code});
  assert.deepEqual(restored.reels, original);
  assert.equal(db.prepare("SELECT count(*) AS count FROM photos").get().count, 0);
  for (const reel of original) await post("deleteReel", {id:reel.code});
  assert.doesNotMatch(await (await fetch(origin)).text(), /href="#videos"/);
});
