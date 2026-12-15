import { createHash, randomBytes } from "node:crypto";
import { existsSync } from "node:fs";
import { loadEnvFile } from "node:process";
import { parseArgs } from "node:util";
import { createClient } from "@libsql/client";

const { values } = parseArgs({
  options: {
    verified: { type: "boolean" },
    revoke: { type: "boolean" },
    local: { type: "boolean" },
  },
});

function stop(message) {
  console.error(message);
  process.exit(1);
}

if (Boolean(values.verified) === Boolean(values.revoke)) {
  stop("Verify the owner's identity independently before using --verified. Use --revoke to cancel a link.");
}

if (existsSync(".env.local")) loadEnvFile(".env.local");
const { TURSO_DATABASE_URL, TURSO_AUTH_TOKEN, ADMIN_SITE_URL } = process.env;
const file = process.env.STORE_SQLITE_PATH || "data/store.db";
if (values.local) {
  if (!existsSync(file)) stop("Local database not found. Start the shop and create the owner first.");
} else if (!TURSO_DATABASE_URL || !TURSO_AUTH_TOKEN || !/^(libsql|https):\/\//.test(TURSO_DATABASE_URL)) {
  stop("Set TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for the hosted shop. Use --local only for local SQLite.");
}

function siteOrigin() {
  const site = ADMIN_SITE_URL || (values.local ? "http://127.0.0.1:3000" : "");
  if (!URL.canParse(site)) stop("Set ADMIN_SITE_URL to the trusted shop origin.");
  const url = new URL(site);
  const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(url.hostname);
  const allowed = values.local ? loopback && ["http:", "https:"].includes(url.protocol)
    : !loopback && url.protocol === "https:";
  if (!allowed || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    stop("Use the HTTPS shop origin for Turso or a localhost origin for --local. Omit any path or query.");
  }
  return url.origin;
}

const origin = values.revoke ? null : siteOrigin();
const db = createClient(values.local ? { url: "file:" + file }
  : { url: TURSO_DATABASE_URL, authToken: TURSO_AUTH_TOKEN });

try {
  if (values.revoke) {
    await db.execute("DELETE FROM owner_reset WHERE id=1");
    console.log("No recovery link remains active.");
  } else {
    const token = randomBytes(32).toString("base64url");
    const digest = createHash("sha256").update(token).digest("hex");
    const expires = Date.now() + 15 * 60 * 1000;
    const issued = await db.execute({
      sql: "INSERT OR REPLACE INTO owner_reset (id,digest,expires) SELECT id,?,? FROM owner WHERE id=1",
      args: [digest, expires],
    });
    if (!issued.rowsAffected) {
      console.error("There is no owner yet. Complete the initial dashboard sign-in.");
      process.exitCode = 1;
    } else {
      console.error("Share privately with the verified owner only. Expires " + new Date(expires).toISOString());
      console.log(origin + "/admin/reset#" + token);
    }
  }
} catch {
  console.error("Recovery command failed. Check database access and open the updated dashboard once to initialize its tables.");
  process.exitCode = 1;
} finally {
  db.close();
}
