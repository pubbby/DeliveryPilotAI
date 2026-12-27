delete process.env.DATABASE_URL;
delete process.env.VERCEL;
import test from "node:test";
import assert from "node:assert/strict";
import { authenticate, cookieName } from "./lib/auth";
import { GET, POST } from "./app/api/integrations/route";
import { transcriptText } from "./lib/transcript";
const vtt = "WEBVTT\n\n00:00:00.100 --> 00:00:02.000\n<v Maya>I will test.</v>";
test("VTT, SRT and plain notes", () => {
  assert.equal(transcriptText(vtt), "Maya: I will test.");
  assert.equal(
    transcriptText("1\r\n00:00:00,100 --> 00:00:02,000\r\nHello"),
    "Hello",
  );
  assert.equal(transcriptText("plain notes"), "plain notes");
  assert.throws(() => transcriptText(""));
});
test("session-bound OAuth with mocked providers", async () => {
  process.env.DB_PATH = ":memory:";
  process.env.DEMO = "0";
  const origin = "http://localhost:3000",
    url = origin + "/api/integrations";
  process.env.PILOT_ORIGIN = origin;
  assert.equal((await GET(new Request(url))).status, 401);
  const headers = {
    cookie:
      cookieName +
      "=" +
      (await authenticate("Shanmukh Praveen", crypto.randomUUID(), true)),
    "x-pilot": "1",
    origin,
  };
  const real = global.fetch;
  try {
    for (const p of ["teams", "zoom"]) {
      process.env[p.toUpperCase() + "_CLIENT_ID"] = "example";
      process.env[p.toUpperCase() + "_CLIENT_SECRET"] = "example-secret";
      const post = (action: string) =>
        POST(
          new Request(url, {
            method: "POST",
            headers,
            body: JSON.stringify({
              p,
              action,
              reference:
                p === "teams"
                  ? "https://teams.microsoft.com/l/meetup-join/test"
                  : "123456789",
            }),
          }),
        );
      const connect = await (await post("connect")).json();
      const state = new URL(connect.url).searchParams.get("state");
      assert.ok(state);
      assert.ok(!connect.url.includes("example-secret"));
      const callback = (s: string) =>
        GET(new Request(url + "?code=test&state=" + s, { headers }));
      assert.equal(
        (await callback("wrong")).headers.get("location"),
        "/?integration=failed",
      );
      global.fetch = async (input, options) => {
        const link = String(input);
        if (link.endsWith("/token"))
          return Response.json({ access_token: "temporary", expires_in: 3600 });
        assert.equal(
          new Headers(options?.headers).get("Authorization"),
          "Bearer temporary",
        );
        if (link.includes("onlineMeetings?"))
          return Response.json({
            value: [{ id: "meeting", subject: "Check" }],
          });
        if (link.endsWith("/transcripts"))
          return Response.json({ value: [{ id: "transcript" }] });
        if (link.endsWith("/recordings"))
          return Response.json({
            topic: "Check",
            recording_files: [
              {
                file_type: "TRANSCRIPT",
                download_url: "https://zoom.us/download",
              },
            ],
          });
        assert.match(link, /content\?|zoom.us\/download/);
        return new Response(vtt);
      };
      assert.equal(
        (await callback(state)).headers.get("location"),
        "/?integration=authorized",
      );
      assert.equal(
        (await callback(state)).headers.get("location"),
        "/?integration=failed",
      );
      const result = await (await post("import")).json();
      assert.equal(result.title, "Check");
      assert.equal(result.transcript, "Maya: I will test.");
      await post("disconnect");
      assert.equal((await post("import")).status, 409);
    }
  } finally {
    global.fetch = real;
  }
});
