import { DatabaseSync } from "node:sqlite";
import { Meeting, meeting, local, states } from "./model";
let conn: DatabaseSync;
function db() {
  if (process.env.VERCEL) throw Error("Configure DATABASE_URL for Vercel");
  if (conn) return conn;
  conn = new DatabaseSync(process.env.DB_PATH || "pilot.sqlite");
  conn.exec(
    "CREATE TABLE IF NOT EXISTS meetings(id TEXT PRIMARY KEY, document TEXT NOT NULL); CREATE TABLE IF NOT EXISTS preferences(id INTEGER PRIMARY KEY,theme TEXT)",
  );
  conn.exec(`CREATE TABLE IF NOT EXISTS account(id INTEGER PRIMARY KEY CHECK(id=1),salt TEXT,hash BLOB, failures INTEGER DEFAULT 0, retry INTEGER DEFAULT 0);
 CREATE TABLE IF NOT EXISTS sessions(digest TEXT PRIMARY KEY, expires INTEGER);
 CREATE TABLE IF NOT EXISTS links(id TEXT PRIMARY KEY,payload TEXT NOT NULL,expires INTEGER NOT NULL)`);
  if (
    conn.prepare("INSERT OR IGNORE INTO preferences VALUES(1,'System')").run()
      .changes &&
    process.env.DEMO !== "0"
  ) {
    const day = (n: number) =>
      new Date(
        Date.now() - new Date().getTimezoneOffset() * 60000 + 86400000 * n,
      )
        .toISOString()
        .slice(0, 10);
    const demos = [
      [
        "Product launch sync",
        "Maya Chen: I will finalize the launch checklist",
        "Noah Williams: I will share campaign assets",
        "Ava Patel: I will confirm the release date",
      ],
      [
        "Engineering standup",
        "Ethan Park: I will review API performance",
        "Maya Chen: I will update the rollout plan",
      ],
      [
        "Q3 roadmap planning",
        "Ava Patel: I will prepare roadmap slides",
        "Leo Kim: I will check staffing",
      ],
      [
        "Customer success review",
        "Noah Williams: I will share customer feedback",
        "We will review support trends",
      ],
      [
        "Design system review",
        "Leo Kim: I will publish design tokens",
        "Maya Chen: I will check contrast",
      ],
      [
        "Operations weekly",
        "Ava Patel: I will send the budget",
        "We will collect estimates",
      ],
    ];
    demos.forEach(([title, ...lines], i) => {
      const transcript =
        "Team: We agreed to review progress at the next meeting.\n" +
        lines
          .map(
            (s, j) =>
              s +
              (s.startsWith("We")
                ? ""
                : " by " +
                  day(
                    [
                      [0, 2, 6],
                      [1, -1],
                      [3, 7],
                      [4, 0],
                      [5, -2],
                      [8, 0],
                    ][i][j],
                  )) +
              ".",
          )
          .join("\n");
      const r = local(transcript),
        stamp = () => ({
          id: crypto.randomUUID(),
          created: day(-i),
          updated: day(-i),
        });
      localSave(
        meeting.parse({
          ...stamp(),
          title,
          date: day(-i),
          participants: "",
          type: "Text",
          transcript,
          summary: r.summary,
          sample: true,
          mode: "Demo",
          tasks: r.tasks.map((t, j) => ({
            ...stamp(),
            ...t,
            status: states[i === 2 && j === 1 ? 3 : (i + j) % 2],
          })),
          insights: r.insights.map((t) => ({
            ...t,
            id: crypto.randomUUID(),
            confirmed: true,
          })),
        }),
      );
    });
  }
  return conn;
}
function localSave(m: Meeting) {
  db()
    .prepare("INSERT OR REPLACE INTO meetings VALUES(?,?)")
    .run(m.id, JSON.stringify(meeting.parse(m)));
}
function localList() {
  return db()
    .prepare(
      "SELECT document FROM meetings ORDER BY json_extract(document,'$.date') DESC,rowid DESC",
    )
    .all()
    .map((r) => meeting.parse(JSON.parse(String(r.document))));
}
import { postgres, schema, transaction } from "./postgres";
export const hosted = () => !!(process.env.DATABASE_URL || process.env.VERCEL);
let ready: Promise<void> | undefined;
async function pg() {
  ready ??= transaction(schema).catch((e) => {
    ready = undefined;
    throw e;
  });
  await ready;
  return postgres();
}
// SQL templates are internal constants. Bind values separately for both drivers.
export async function query(
  sql: string,
  ...args: (string | number | Buffer)[]
): Promise<Record<string, unknown>[]> {
  if (!process.env.DATABASE_URL)
    return db()
      .prepare(sql)
      .all(...args);
  let n = 0;
  const statement = sql
    .replace(/\b(meetings|preferences|account|sessions|links)\b/g, "dp_$1")
    .replace(/\?/g, () => "$" + ++n);
  return (await (await pg()).query(statement, args)).rows;
}
export async function save(m: Meeting) {
  if (!process.env.DATABASE_URL) return localSave(m);
  await query(
    "INSERT INTO meetings(id,document) VALUES(?,?) ON CONFLICT(id) DO UPDATE SET document=excluded.document",
    m.id,
    JSON.stringify(meeting.parse(m)),
  );
}
export async function list() {
  if (!process.env.DATABASE_URL) return localList();
  return (
    await query(
      "SELECT document FROM meetings ORDER BY document->>'date' DESC,document->>'created' DESC",
    )
  ).map((r) => meeting.parse(r.document));
}
export async function clean() {
  await query(
    process.env.DATABASE_URL
      ? "DELETE FROM meetings WHERE document->>'sample'='true'"
      : "DELETE FROM meetings WHERE json_extract(document,'$.sample')=1",
  );
}
