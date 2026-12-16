import "server-only";
import { createClient } from "@libsql/client";
import { mkdirSync } from "node:fs";
import { defaults, instagramOnlyReel, type Store } from "../catalog";

export const remote = !!process.env.TURSO_DATABASE_URL;
export const configured = remote ? !!process.env.TURSO_AUTH_TOKEN : !process.env.VERCEL;

async function openDatabase() {
  if (!configured) throw new Error("Configure Turso to enable persistent storage.");
  if (!remote) mkdirSync("data", { recursive: true });
  const db = createClient(remote ? {
    url: process.env.TURSO_DATABASE_URL!,
    authToken: process.env.TURSO_AUTH_TOKEN,
  } : { url: "file:" + (process.env.STORE_SQLITE_PATH ?? "data/store.db") });

  await db.batch([
    "CREATE TABLE IF NOT EXISTS store (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, content TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS photos (id TEXT PRIMARY KEY, image BLOB NOT NULL)",
    "CREATE TABLE IF NOT EXISTS owner (id INTEGER PRIMARY KEY, verifier TEXT NOT NULL)",
    "CREATE TABLE IF NOT EXISTS owner_reset (id INTEGER PRIMARY KEY CHECK (id=1), digest TEXT NOT NULL, expires INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS sessions (digest TEXT PRIMARY KEY, expires INTEGER NOT NULL)",
    "CREATE TABLE IF NOT EXISTS attempts (id INTEGER PRIMARY KEY, untilTime INTEGER, total INTEGER)",
    { sql: "INSERT OR IGNORE INTO store VALUES (1,0,?)", args: [JSON.stringify(defaults)] },
  ], "write");
  return db;
}

let pending: ReturnType<typeof openDatabase> | undefined;
export function database() {
  return pending ??= openDatabase().catch(error => {
    pending = undefined;
    throw error;
  });
}

export async function readStore(): Promise<Store> {
  if (!configured) return defaults;
  const db = await database();
  const result = await db.execute("SELECT content FROM store WHERE id=1");
  const store: Store = JSON.parse(String(result.rows[0].content));
  // Stores created before the Reels section have neither field.
  store.reels = (store.reels ?? defaults.reels).filter(reel => reel.code !== instagramOnlyReel);
  store.copy.community ??= defaults.copy.community;
  return store;
}

export class InputError extends Error {}

export async function saveStore(store: Store, photo?: {id: string; bytes: Buffer}, oldImage?: string) {
  const db = await database();
  const revision = store.revision++;
  const tx = await db.transaction("write");
  try {
    const change = await tx.execute({
      sql: "UPDATE store SET revision=?, content=? WHERE id=1 AND revision=?",
      args: [store.revision, JSON.stringify(store), revision],
    });
    if (!change.rowsAffected) throw new InputError("Another edit was saved. Refresh and try again.");
    if (photo) await tx.execute({sql:"INSERT INTO photos VALUES (?,?)", args:[photo.id,photo.bytes]});
    if (oldImage?.startsWith("/media/")) {
      await tx.execute({sql:"DELETE FROM photos WHERE id=?", args:[oldImage.slice(7)]});
    }
    await tx.commit();
  } finally {
    tx.close();
  }
}
