delete process.env.DATABASE_URL;
delete process.env.VERCEL;
import { authenticate, cookieName } from "./lib/auth";
import test from "node:test";
import assert from "node:assert/strict";
import { sample } from "./lib/sample";
import { local, meeting } from "./lib/model";
import { save, list } from "./lib/db";
test("sample to SQLite", async () => {
  process.env.DB_PATH = ":memory:";
  process.env.DEMO = "0";
  const r = local(sample);
  assert.deepEqual(
    r.tasks.map((t) => [t.owner, t.due]),
    [
      ["Michael", "2027-03-19"],
      ["infrastructure team", null],
      ["David", "2027-03-18"],
      [null, null],
    ],
  );
  assert.ok(r.insights.some((i) => i.kind === "Decision"));
  const stamp = () => ({
    id: crypto.randomUUID(),
    created: "now",
    updated: "now",
  });
  const m = meeting.parse({
    ...stamp(),
    title: "Review",
    participants: "",
    date: "2027-03-15",
    type: "Text",
    mode: "Local rules",
    sample: false,
    transcript: sample,
    summary: r.summary,
    tasks: r.tasks.map((t) => ({ ...t, ...stamp() })),
    insights: r.insights.map((t) => ({ ...t, ...stamp(), confirmed: true })),
  });
  await save(m);
  assert.deepEqual(await list(), [m]);
});
import { createServer } from "node:http";
import { POST } from "./app/api/route";
import { POST as audio } from "./app/api/audio/route";
test("provider contract, evidence rejection and audio validation", async () => {
  let evidence = "Sam: I will call.";
  const server = createServer((req, res) => {
    res.setHeader("Content-Type", "application/json");
    res.end(
      JSON.stringify(
        req.url?.includes("transcriptions")
          ? { text: evidence }
          : {
              output: [
                {
                  type: "message",
                  role: "assistant",
                  content: [
                    {
                      type: "output_text",
                      text: JSON.stringify({
                        summary: "Call",
                        tasks: [
                          { ...local("Sam: I will call.").tasks[0], evidence },
                        ],
                        insights: [],
                      }),
                    },
                  ],
                },
              ],
            },
      ),
    );
  });
  await new Promise<void>((resolve) => server.listen(0, "127.0.0.1", resolve));
  try {
    const addr = server.address();
    if (!addr || typeof addr === "string") throw Error();
    process.env.OPENAI_BASE_URL = "http://127.0.0.1:" + addr.port;
    process.env.OPENAI_API_KEY = "test";
    const cookie =
      cookieName +
      "=" +
      (await authenticate("Shanmukh Praveen", crypto.randomUUID(), true));
    const analyze = () =>
      POST(
        new Request("http://localhost/api", {
          method: "POST",
          headers: { cookie, "x-pilot": "1" },
          body: JSON.stringify({
            op: "analyze",
            data: {
              title: "Call",
              date: "2027-01-01",
              participants: "",
              type: "Text",
              transcript: "Sam: I will call.",
            },
          }),
        }),
      );
    const r = await analyze();
    assert.equal((await r.json()).mode, "AI");
    const transcribe = (bytes: string) => {
      const body = new FormData();
      body.append("audio", new File([bytes], "audio.wav"));
      return audio(
        new Request("http://localhost/api/audio", {
          method: "POST",
          headers: { cookie, "x-pilot": "1", "content-length": "300" },
          body,
        }),
      );
    };
    assert.equal(
      (await (await transcribe("RIFF0000WAVE")).json()).text,
      evidence,
    );
    assert.equal((await transcribe("bad")).status, 422);
    evidence = "Unsupported";
    assert.equal((await analyze()).status, 422);
  } finally {
    server.close();
  }
});
test("Windows line endings, ambiguous action and negation", () => {
  const result = local(
    "Mina: I should file the review.\r\nWe have not agreed to release.\r\nWe will not deploy.",
  );
  assert.equal(result.tasks.length, 1);
  assert.ok(result.tasks[0].ambiguous);
  assert.ok(!result.insights.some((i) => i.kind === "Decision"));
});
