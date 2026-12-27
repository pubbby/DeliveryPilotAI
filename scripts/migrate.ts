import { DatabaseSync } from "node:sqlite";
import { meeting } from "../lib/model";
import { schema, transaction } from "../lib/postgres";

async function migrate() {
  if (!process.env.DATABASE_URL) throw Error("DATABASE_URL");
  const source = new DatabaseSync(process.env.DB_PATH || "pilot.sqlite", {
    readOnly: true,
  });
  try {
    source.exec("BEGIN");
    const records = source
      .prepare("SELECT id,document FROM meetings")
      .all()
      .map((row) => {
        const m = meeting.parse(JSON.parse(String(row.document)));
        if (m.id !== row.id) throw Error("invalid id");
        return m;
      });
    const theme =
      source.prepare("SELECT theme FROM preferences WHERE id=1").get()?.theme ||
      "System";
    const account = source
      .prepare(
        "SELECT 1 FROM sqlite_master WHERE type='table' AND name='account'",
      )
      .get()
      ? source.prepare("SELECT salt,hash FROM account WHERE id=1").get()
      : null;
    if (
      account &&
      (!(account.hash instanceof Uint8Array) || account.hash.length !== 64)
    )
      throw Error("invalid account");
    const apply = process.argv.includes("--apply");
    console.log(
      "Validated",
      records.length,
      "meetings. Login present:",
      !!account,
    );
    if (!apply) {
      console.log("Dry run only. No PostgreSQL changes.");
      return;
    }
    await transaction(async (client) => {
      await schema(client);
      await client.query(
        "LOCK TABLE dp_account,dp_meetings,dp_preferences IN EXCLUSIVE MODE",
      );
      const check = await client.query(
        "SELECT EXISTS(SELECT 1 FROM dp_meetings) OR EXISTS(SELECT 1 FROM dp_account) OR EXISTS(SELECT 1 FROM dp_preferences WHERE theme <> 'System') AS occupied",
      );
      if (check.rows[0].occupied) throw Error("occupied");
      for (const m of records)
        await client.query("INSERT INTO dp_meetings VALUES($1,$2)", [
          m.id,
          JSON.stringify(m),
        ]);
      if (account)
        await client.query(
          "INSERT INTO dp_account(id,salt,hash) VALUES(1,$1,$2)",
          [account.salt, Buffer.from(account.hash as Uint8Array)],
        );
      await client.query("UPDATE dp_preferences SET theme=$1 WHERE id=1", [
        theme,
      ]);
      const result = await client.query(
        "SELECT count(*)::int AS n FROM dp_meetings",
      );
      if (result.rows[0].n !== records.length) throw Error("count mismatch");
    });
    console.log(
      "Migration committed. Sign in again. SQLite remains unchanged.",
    );
  } finally {
    source.close();
  }
}
migrate().catch((e) => {
  console.error(
    e.message === "occupied"
      ? "Destination already contains data. Nothing was overwritten."
      : e.message === "DATABASE_URL"
        ? "Set DATABASE_URL in .env.local."
        : "Migration failed. Verify DB_PATH, data format, PostgreSQL access and SSL settings.",
  );
  process.exitCode = 1;
});
