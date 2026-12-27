import {
  createHash,
  randomBytes,
  scryptSync,
  timingSafeEqual,
} from "node:crypto";
import { query, hosted } from "./db";
export const cookieName = "pilot_session";
export const lifetime = 8 * 3600;
const digest = (token: string) =>
  createHash("sha256").update(token).digest("hex");
export async function configured() {
  return !!(await query("SELECT id FROM account"))[0];
}
export async function valid(token?: string) {
  return (
    !!token &&
    !!(
      await query(
        "SELECT 1 FROM sessions WHERE digest=? AND expires>?",
        digest(token),
        Date.now(),
      )
    )[0]
  );
}
export function tokenOf(req: Request) {
  return req.headers
    .get("cookie")
    ?.split(/;\s*/)
    .find((x) => x.startsWith(cookieName + "="))
    ?.slice(cookieName.length + 1);
}
export async function deny(req: Request) {
  if (!(await valid(tokenOf(req))))
    return Response.json({ error: "Please sign in again." }, { status: 401 });
}
export async function revoke(token?: string) {
  if (token) await query("DELETE FROM sessions WHERE digest=?", digest(token));
}
export async function authenticate(
  name: string,
  password: string,
  setup: boolean,
  setupKey?: string,
) {
  if (
    name.trim().toLowerCase() !== "shanmukh praveen" ||
    password.length < 12 ||
    password.length > 128
  )
    return null;
  if (setup) {
    if (
      hosted() &&
      ((process.env.PILOT_SETUP_KEY?.length ?? 0) < 24 ||
        setupKey !== process.env.PILOT_SETUP_KEY)
    )
      return null;
    const salt = randomBytes(16).toString("hex");
    if (
      !(
        await query(
          "INSERT INTO account(id,salt,hash) VALUES(1,?,?) ON CONFLICT(id) DO NOTHING RETURNING id",
          salt,
          scryptSync(password, salt, 64),
        )
      ).length
    )
      return null;
  } else {
    const [row] = await query("SELECT * FROM account");
    if (!row || Number(row.retry) > Date.now()) return null;
    if (
      !timingSafeEqual(
        scryptSync(password, String(row.salt), 64),
        row.hash as Uint8Array,
      )
    ) {
      await query(
        "UPDATE account SET failures=(failures+1)%5,retry=CASE WHEN failures>=4 THEN CAST(? AS BIGINT) ELSE retry END WHERE retry<=?",
        Date.now() + 60000,
        Date.now(),
      );
      return null;
    }
    await query("UPDATE account SET failures=0,retry=0");
  }
  const token = randomBytes(32).toString("hex");
  await query("DELETE FROM sessions WHERE expires<=?", Date.now());
  await query(
    "INSERT INTO sessions VALUES(?,?)",
    digest(token),
    Date.now() + lifetime * 1000,
  );
  return token;
}
