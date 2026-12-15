import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { database, InputError, remote } from "./database";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const cookieName = "rrl-owner";
const lifetime = 8 * 3600;

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve, reject) =>
    scrypt(password, salt, 64, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 },
      (error, key) => error ? reject(error) : resolve(key)));
}

async function makeVerifier(password: string) {
  if (password.length < 14 || password.length > 256) {
    throw new InputError("Choose a password of 14–256 characters.");
  }
  const salt = randomBytes(16).toString("hex");
  return salt + ":" + (await derive(password, salt)).toString("hex");
}

async function checkPassword(verifier: string, password: string) {
  const [salt, hash] = verifier.split(":");
  const actual = await derive(password, salt);
  if (!timingSafeEqual(actual, Buffer.from(hash, "hex"))) {
    throw new InputError("Incorrect password.");
  }
}

export function localSetup(request: Request) {
  return process.env.NODE_ENV === "development" && !process.env.VERCEL && !remote &&
    !process.env.ADMIN_PASSWORD &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.get("host") ?? "");
}

export async function ownerKey() {
  const db = await database();
  const owner = await db.execute("SELECT verifier FROM owner WHERE id=1");
  return String(owner.rows[0]?.verifier ?? "");
}

export function canInitialize(request: Request) {
  const length = process.env.ADMIN_PASSWORD?.length ?? 0;
  return localSetup(request) || (length >= 14 && length <= 256);
}

export async function authorized(key: string) {
  const session = (await cookies()).get(cookieName)?.value;
  if (!key || !session) return false;
  const db = await database();
  const result = await db.execute({
    sql: "SELECT 1 FROM sessions WHERE digest=? AND expires>?",
    args: [digest(key + session), Date.now()],
  });
  return result.rows.length === 1;
}

export async function signOut(key: string) {
  const jar = await cookies();
  const session = jar.get(cookieName)?.value;
  if (session) {
    const db = await database();
    await db.execute({ sql: "DELETE FROM sessions WHERE digest=?", args: [digest(key + session)] });
  }
  jar.delete(cookieName);
}

async function countAttempt() {
  const db = await database();
  const now = Date.now();
  const attempt = await db.execute({
    sql: `INSERT INTO attempts VALUES(1,?,1)
      ON CONFLICT(id) DO UPDATE SET
      total=CASE WHEN untilTime<=? THEN 1 ELSE total+1 END,
      untilTime=CASE WHEN untilTime<=? THEN excluded.untilTime ELSE untilTime END
      RETURNING total`,
    args: [now + 5 * 60 * 1000, now, now],
  });
  if (Number(attempt.rows[0].total) > 10) throw new InputError("Too many attempts. Try again in five minutes.");
}

export async function signIn(key: string, password: string, setup: boolean) {
  if (password.length > 256 || !password) throw new InputError("Enter a valid password.");
  await countAttempt();
  const db = await database();
  if (key) {
    await checkPassword(key, password);
  } else {
    // A hosted database can only be initialized by proving the deployment password.
    if (!setup) {
      const initial = process.env.ADMIN_PASSWORD;
      if (!initial || !timingSafeEqual(Buffer.from(digest(initial)), Buffer.from(digest(password)))) {
        throw new InputError("Incorrect password.");
      }
    }
    key = await makeVerifier(password);
    const inserted = await db.execute({ sql: "INSERT OR IGNORE INTO owner VALUES(1,?)", args: [key] });
    if (!inserted.rowsAffected) throw new InputError("Owner already configured. Refresh and sign in.");
  }

  const now = Date.now();
  const session = randomBytes(32).toString("hex");
  const results = await db.batch([
    "DELETE FROM attempts",
    { sql: "DELETE FROM sessions WHERE expires<=?", args: [now] },
    {
      sql: "INSERT INTO sessions SELECT ?,? FROM owner WHERE id=1 AND verifier=?",
      args: [digest(key + session), now + lifetime * 1000, key],
    },
  ], "write");
  if (!results[2].rowsAffected) throw new InputError("Password changed. Sign in again.");
  (await cookies()).set(cookieName, session, {
    httpOnly: true, sameSite: "strict", secure: process.env.NODE_ENV === "production",
    path: "/", maxAge: lifetime,
  });
}

export async function changePassword(key: string, current: string, next: string, repeat: string) {
  if (!current || current.length > 256) throw new InputError("Enter your current password.");
  if (next !== repeat) throw new InputError("New passwords do not match.");
  if (next === current) throw new InputError("Choose a different password.");
  await countAttempt();
  await checkPassword(key, current);
  await replacePassword(key, await makeVerifier(next));
}

const invalidLink = "This reset link is invalid or expired. Ask your developer for a new link.";

export async function checkResetLink(key: string, token: string) {
  if (!key || !/^[A-Za-z0-9_-]{43}$/.test(token)) throw new InputError(invalidLink);
  const db = await database();
  const hash = digest(token);
  const match = await db.execute({
    sql: "SELECT 1 FROM owner_reset WHERE id=1 AND digest=? AND expires>?",
    args: [hash, Date.now()],
  });
  if (!match.rows.length) throw new InputError(invalidLink);
  return hash;
}

export async function resetPassword(key: string, token: string, next: string, repeat: string) {
  if (next !== repeat) throw new InputError("New passwords do not match.");
  const hash = await checkResetLink(key, token);
  await replacePassword(key, await makeVerifier(next), hash);
}

async function replacePassword(key: string, verifier: string, resetDigest?: string) {
  const db = await database();
  const tx = await db.transaction("write");
  try {
    // Check and consume the link in the same write transaction as the password.
    // Ordinary password changes also cancel any outstanding recovery link.
    if (resetDigest) {
      const consumed = await tx.execute({
        sql: "DELETE FROM owner_reset WHERE id=1 AND digest=? AND expires>?",
        args: [resetDigest, Date.now()],
      });
      if (!consumed.rowsAffected) throw new InputError(invalidLink);
    } else {
      await tx.execute("DELETE FROM owner_reset");
    }
    const update = await tx.execute({
      sql: "UPDATE owner SET verifier=? WHERE id=1 AND verifier=?",
      args: [verifier, key],
    });
    if (!update.rowsAffected) throw new InputError("Password changed. Sign in again.");
    await tx.execute("DELETE FROM sessions");
    await tx.execute("DELETE FROM attempts");
    await tx.commit();
  } finally {
    tx.close();
  }
  (await cookies()).delete(cookieName);
}
