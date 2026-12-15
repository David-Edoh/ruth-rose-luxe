import { DatabaseSync } from "node:sqlite";
import { existsSync, mkdirSync } from "node:fs";

const source = process.env.STORE_SQLITE_PATH ?? "data/store.db";
if (!existsSync(source)) throw new Error("Open the local shop before exporting.");
mkdirSync("data", { recursive: true, mode: 0o700 });
const destination = "data/catalog-" + Date.now() + ".db";

// Copy only public data into a fresh database. Deleted rows, sign-in attempts,
// password verifiers and sessions must never travel with a storefront export.
const db = new DatabaseSync(destination);
try {
  db.prepare("ATTACH DATABASE ? AS local").run(source);
  db.exec(`
    BEGIN;
    CREATE TABLE main.store (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL, content TEXT NOT NULL);
    CREATE TABLE main.photos (id TEXT PRIMARY KEY, image BLOB NOT NULL);
    INSERT INTO main.store SELECT id, revision, content FROM local.store WHERE id=1;
    INSERT INTO main.photos SELECT id, image FROM local.photos;
    COMMIT;
  `);
  console.log("Exported storefront to", destination);
} finally {
  db.close();
}
