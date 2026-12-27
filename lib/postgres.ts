import { Pool, PoolClient } from "pg";
let pool: Pool | undefined;
export function postgres() {
  if (pool) return pool;
  const connectionString = process.env.DATABASE_URL;
  if (!connectionString) throw Error("Missing DATABASE_URL");
  const url = new URL(connectionString);
  if (!["127.0.0.1", "localhost", "[::1]"].includes(url.hostname)) {
    url.searchParams.delete("ssl");
    url.searchParams.delete("uselibpqcompat");
    url.searchParams.set("sslmode", "verify-full");
  }
  pool = new Pool({
    connectionString: url.href,
    max: 3,
    idleTimeoutMillis: 10000,
    connectionTimeoutMillis: 15000,
    allowExitOnIdle: true,
  });
  pool.on("error", () => console.error("Database connection interrupted"));
  return pool;
}
export async function transaction<T>(job: (client: PoolClient) => Promise<T>) {
  const client = await postgres().connect();
  try {
    await client.query("BEGIN");
    await client.query("SELECT pg_advisory_xact_lock(744305881)");
    const result = await job(client);
    await client.query("COMMIT");
    return result;
  } catch (error) {
    await client.query("ROLLBACK");
    throw error;
  } finally {
    client.release();
  }
}
export async function schema(client: PoolClient) {
  await client.query(`
 CREATE TABLE IF NOT EXISTS dp_meetings(id text PRIMARY KEY, document jsonb NOT NULL);
 CREATE TABLE IF NOT EXISTS dp_preferences(id integer PRIMARY KEY, theme text NOT NULL);
 CREATE TABLE IF NOT EXISTS dp_account(id integer PRIMARY KEY CHECK(id=1),salt text NOT NULL,hash bytea NOT NULL,failures integer DEFAULT 0,retry bigint DEFAULT 0);
 CREATE TABLE IF NOT EXISTS dp_sessions(digest text PRIMARY KEY,expires bigint NOT NULL);
 CREATE TABLE IF NOT EXISTS dp_links(id text PRIMARY KEY,payload text NOT NULL,expires bigint NOT NULL);
 INSERT INTO dp_preferences VALUES(1,'System') ON CONFLICT DO NOTHING;
 `);
}
