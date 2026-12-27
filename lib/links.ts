import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";
import { query } from "./db";
type Entry = {
  expires: number;
  access?: string;
  state?: string;
  verifier?: string;
};
// Only the browser's active session can decrypt these short-lived records.
export async function sessionLinks(token: string) {
  const secret = createHash("sha256")
    .update("pilot-oauth:" + token)
    .digest();
  const prefix = createHash("sha256").update(token).digest("base64url") + ":";
  const cache = new Map<string, { entry: Entry; payload: string }>();
  await query("DELETE FROM links WHERE expires<=?", Date.now());
  for (const row of await query(
    "SELECT id,payload FROM links WHERE id IN (?,?) AND expires>?",
    prefix + "teams",
    prefix + "zoom",
    Date.now(),
  )) {
    const id = String(row.id),
      payload = String(row.payload);
    const body = Buffer.from(payload, "base64");
    const cipher = createDecipheriv(
      "aes-256-gcm",
      secret,
      body.subarray(0, 12),
    );
    cipher.setAAD(Buffer.from(id));
    cipher.setAuthTag(body.subarray(12, 28));
    const entry = JSON.parse(
      Buffer.concat([
        cipher.update(body.subarray(28)),
        cipher.final(),
      ]).toString(),
    );
    cache.set(id, { entry, payload });
  }
  return {
    get: (id: string) => cache.get(id)?.entry,
    async delete(id: string) {
      const row = cache.get(id);
      return (
        !!row &&
        !!(
          await query(
            "DELETE FROM links WHERE id=? AND payload=? RETURNING id",
            id,
            row.payload,
          )
        ).length
      );
    },
    async set(id: string, entry: Entry) {
      const iv = randomBytes(12),
        cipher = createCipheriv("aes-256-gcm", secret, iv);
      cipher.setAAD(Buffer.from(id));
      const encrypted = Buffer.concat([
        cipher.update(JSON.stringify(entry)),
        cipher.final(),
      ]);
      const payload = Buffer.concat([
        iv,
        cipher.getAuthTag(),
        encrypted,
      ]).toString("base64");
      await query(
        "INSERT INTO links(id,payload,expires) VALUES(?,?,?) ON CONFLICT(id) DO UPDATE SET payload=excluded.payload,expires=excluded.expires",
        id,
        payload,
        entry.expires,
      );
    },
  };
}
