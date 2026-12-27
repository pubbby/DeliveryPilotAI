import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { db } from "./db";
export const cookieName = "pilot_session";
export const lifetime = 8 * 3600;
function store() {
  const sql = db();
  sql.exec(`CREATE TABLE IF NOT EXISTS account(id INTEGER PRIMARY KEY CHECK(id=1),salt TEXT,hash BLOB, failures INTEGER DEFAULT 0, retry INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY, expires INTEGER)`);
  return sql;
}
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export function configured() {
  return !!store().prepare("SELECT id FROM account").get();
}
export function valid(token?: string) {
  return (
    !!token &&
    !!store()
      .prepare("SELECT 1 FROM sessions WHERE digest=? AND expires>?")
      .get(digest(token), Date.now())
  );
}
export function tokenOf(req: Request) {
  return req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((x) => x.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
}
export function deny(req: Request) {
  if (!valid(tokenOf(req)))
    return Response.json({ error: "Please sign in again." }, { status: 401 });
}
export function revoke(token?: string) {
  if (token)
    store().prepare("DELETE FROM sessions WHERE digest=?").run(digest(token));
}
export function authenticate(name: string, password: string, setup: boolean) {
  const sql = store();
  const row = sql.prepare("SELECT * FROM account").get();
  if (
    name.trim().toLowerCase() !== "shanmukh praveen" ||
    password.length < 12 ||
    password.length > 128
  )
    return null;
  if (setup) {
    if (row) return null;
    const salt = randomBytes(16).toString("hex");
    if (
      !sql
        .prepare("INSERT OR IGNORE INTO account(id,salt,hash) VALUES(1,?,?)")
        .run(salt, scryptSync(password, salt, 64)).changes
    )
      return null;
  } else {
    if (!row || Number(row.retry) > Date.now()) return null;
    if (
      !timingSafeEqual(
        scryptSync(password, String(row.salt), 64),
        row.hash as Uint8Array,
      )
    ) {
      const count = Number(row.failures) + 1;
      sql
        .prepare("UPDATE account SET failures=?,retry=?")
        .run(count % 5, count >= 5 ? Date.now() + 60000 : 0);
      return null;
    }
    sql.exec("UPDATE account SET failures=0,retry=0");
  }
  const token = randomBytes(32).toString("hex");
  sql.prepare("DELETE FROM sessions WHERE expires<=?").run(Date.now());
  sql
    .prepare("INSERT INTO sessions VALUES(?,?)")
    .run(digest(token), Date.now() + lifetime * 1000);
  return token;
}
