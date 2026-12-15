import "server-only";
import { createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { database, InputError, remote } from "./database";

const digest = (value: string) => createHash("sha256").update(value).digest("hex");
const cookieName = "rrl-owner";
const lifetime = 8 * 3600;

function derive(password: string, salt: string) {
  return new Promise<Buffer>((resolve,reject) =>
    scrypt(password, salt, 64, {N:32768, r:8, p:3, maxmem:64*1024*1024},
      (error,key) => error ? reject(error) : resolve(key)));
}

export function localSetup(request: Request) {
  return process.env.NODE_ENV === "development" && !process.env.VERCEL && !remote &&
    /^(localhost|127\.0\.0\.1)(:\d+)?$/.test(request.headers.get("host") ?? "");
}

export async function ownerKey(request: Request) {
  const configured = process.env.ADMIN_PASSWORD;
  if (configured) return configured.length >= 14 ? "env:" + digest(configured) : null;
  if (!localSetup(request)) return null;
  const db = await database();
  const owner = await db.execute("SELECT verifier FROM owner WHERE id=1");
  return String(owner.rows[0]?.verifier ?? "");
}

export async function authorized(key: string) {
  const session = (await cookies()).get(cookieName)?.value;
  if (!key || !session) return false;
  const db = await database();
  const result = await db.execute({
    sql:"SELECT 1 FROM sessions WHERE digest=? AND expires>?",
    args:[digest(key + session), Date.now()],
  });
  return result.rows.length === 1;
}

export async function signOut(key: string) {
  const jar = await cookies();
  const session = jar.get(cookieName)?.value;
  if (session) {
    const db = await database();
    await db.execute({sql:"DELETE FROM sessions WHERE digest=?", args:[digest(key + session)]});
  }
  jar.delete(cookieName);
}

export async function signIn(key: string, password: string, setup: boolean) {
  if (password.length > 256 || !password) throw new InputError("Enter a valid password.");
  const db = await database();
  const now = Date.now();
  const attempt = await db.execute({
    sql: `INSERT INTO attempts VALUES(1,?,1)
      ON CONFLICT(id) DO UPDATE SET
      total=CASE WHEN untilTime<=? THEN 1 ELSE total+1 END,
      untilTime=CASE WHEN untilTime<=? THEN excluded.untilTime ELSE untilTime END
      RETURNING total`,
    args:[now + 5*60*1000, now, now],
  });
  if (Number(attempt.rows[0].total) > 10) throw new InputError("Too many attempts. Try again in five minutes.");

  if (!key) {
    if (!setup || password.length < 14) throw new InputError("Choose a password with at least 14 characters.");
    const salt = randomBytes(16).toString("hex");
    key = salt + ":" + (await derive(password,salt)).toString("hex");
    const inserted = await db.execute({sql:"INSERT OR IGNORE INTO owner VALUES(1,?)", args:[key]});
    if (!inserted.rowsAffected) throw new InputError("Owner already configured. Refresh and sign in.");
  } else {
    const [salt,hash] = key.split(":");
    const actual = salt === "env" ? Buffer.from(digest(password),"hex") : await derive(password,salt);
    if (!timingSafeEqual(actual, Buffer.from(hash,"hex"))) throw new InputError("Incorrect password.");
  }
  const session = randomBytes(32).toString("hex");
  await db.batch([
    "DELETE FROM attempts",
    {sql:"DELETE FROM sessions WHERE expires<=?",args:[now]},
    {sql:"INSERT INTO sessions VALUES(?,?)",args:[digest(key + session),now+lifetime*1000]},
  ],"write");
  (await cookies()).set(cookieName,session,{
    httpOnly:true, sameSite:"strict", secure:process.env.NODE_ENV === "production",
    path:"/", maxAge:lifetime,
  });
}
