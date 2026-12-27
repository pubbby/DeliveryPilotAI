"use client";
import { useEffect, useState } from "react";
import { Video, Users, ArrowDownToLine } from "lucide-react";
import { transcriptText } from "../lib/transcript";
type Draft = { transcript: string; title?: string; date?: string };
type Link = {
  p: "teams" | "zoom";
  configured: boolean;
  connected: boolean;
  redirect: string;
};
const names = { teams: "Microsoft Teams", zoom: "Zoom" };
async function request(data?: object) {
  const res = await fetch(
    "/api/integrations",
    data
      ? {
          method: "POST",
          headers: { "X-Pilot": "1", "Content-Type": "application/json" },
          body: JSON.stringify(data),
        }
      : { cache: "no-store" },
  );
  if (res.status === 401) location.replace("/");
  const out = await res.json();
  if (!res.ok) throw Error(out.error);
  return out;
}
export default function Integrations({
  onImport,
}: {
  onImport?: (draft: Draft) => void;
}) {
  const [links, setLinks] = useState<Link[]>([]),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [refs, setRefs] = useState({ teams: "", zoom: "" });
  async function run(job: () => Promise<void>) {
    setBusy(true);
    setMessage("");
    try {
      await job();
    } catch (e) {
      setMessage(e instanceof Error ? e.message : "Please retry.");
    } finally {
      setBusy(false);
    }
  }
  useEffect(() => {
    run(async () => {
      setLinks(await request());
      const result = new URLSearchParams(location.search).get("integration");
      if (result) {
        history.replaceState(null, "", "/");
        if (result === "failed")
          setMessage(
            "Authorization failed or expired. Check the redirect URL, credentials and consent, then reconnect.",
          );
      }
    });
  }, []);
  return (
    <div className="stack integrations">
      {!onImport && (
        <p>
          Connect to read existing transcripts. Access lasts up to one hour in
          this session. Disconnect clears local access. Remove consent
          separately in your provider account.
        </p>
      )}
      {links.map(({ p, configured, connected, redirect }) => {
        const teams = p === "teams",
          Icon = teams ? Users : Video;
        return (
          <div className="card stack" key={p}>
            <div className="bar">
              <div className="actions">
                <i className={teams ? "purple" : "blue"}>
                  <Icon />
                </i>
                <b>{names[p]}</b>
              </div>
              <em className={connected ? "green" : "neutral"}>
                {connected
                  ? "Connected"
                  : configured
                    ? "Disconnected"
                    : "Setup required"}
              </em>
            </div>
            {connected ? (
              <>
                <label>
                  {teams ? "Teams meeting join URL" : "Zoom meeting ID"}
                  <input
                    value={refs[p]}
                    placeholder={
                      teams ? "https://teams.microsoft.com/…" : "123 456 7890"
                    }
                    onChange={(e) => setRefs({ ...refs, [p]: e.target.value })}
                  />
                </label>
                <small>
                  {teams
                    ? "Latest available transcript for a scheduled meeting."
                    : "Last transcript file in the cloud recording returned by Zoom."}
                </small>
                <div className="actions">
                  <button
                    type="button"
                    disabled={busy || !refs[p].trim()}
                    className="outline"
                    onClick={() =>
                      run(async () => {
                        const draft = await request({
                          p,
                          action: "import",
                          reference: refs[p],
                        });
                        const start = new Date(draft.date);
                        if (isFinite(+start))
                          draft.date = new Date(
                            +start - start.getTimezoneOffset() * 60000,
                          )
                            .toISOString()
                            .slice(0, 10);
                        else delete draft.date;
                        if (onImport) onImport(draft);
                      })
                    }
                  >
                    <ArrowDownToLine />
                    Import transcript
                  </button>
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        await request({ p, action: "disconnect" });
                        setLinks(await request());
                      })
                    }
                  >
                    Disconnect
                  </button>
                </div>
              </>
            ) : (
              <>
                {configured && (
                  <button
                    className="outline"
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      run(async () => {
                        const r = await request({ p, action: "connect" });
                        location.assign(r.url);
                      })
                    }
                  >
                    Connect {names[p]}
                  </button>
                )}
                <details>
                  <summary>Setup instructions</summary>
                  <p>
                    {teams
                      ? "Register a Web app in Microsoft Entra. Add delegated Graph permissions OnlineMeetings.Read and OnlineMeetingTranscript.Read.All. Ask your administrator to grant consent if needed."
                      : "Create a user-managed General App in Zoom Marketplace. Add cloud_recording:read:list_recording_files and enable cloud recording with audio transcription."}
                  </p>
                  <p>Register this OAuth redirect URL</p>
                  <code>{redirect}</code>
                  <p>
                    Set{" "}
                    {teams
                      ? "TEAMS_CLIENT_ID, TEAMS_CLIENT_SECRET and optionally TEAMS_TENANT_ID"
                      : "ZOOM_CLIENT_ID and ZOOM_CLIENT_SECRET"}{" "}
                    in .env.local. Restart the server and open{" "}
                    {new URL(redirect).origin}.
                  </p>
                  <a
                    href={
                      teams
                        ? "https://entra.microsoft.com/"
                        : "https://marketplace.zoom.us/develop/create"
                    }
                    target="_blank"
                    rel="noreferrer"
                  >
                    Open {teams ? "Microsoft Entra" : "Zoom Marketplace"} ↗
                  </a>
                </details>
              </>
            )}
          </div>
        );
      })}
      <label>
        Import an exported transcript without connecting
        <input
          type="file"
          accept=".vtt,.srt,.txt"
          disabled={busy}
          onChange={(e) => {
            const file = e.target.files?.[0];
            e.target.value = "";
            if (file)
              run(async () => {
                if (
                  file.size > 3000000 ||
                  !/[.](vtt|srt|txt)$/i.test(file.name)
                )
                  throw Error("Select a VTT, SRT or TXT file up to 3 MB.");
                const transcript = transcriptText(await file.text());
                onImport?.({
                  transcript,
                  title: file.name.replace(/\.[^.]+$/, "").slice(0, 200),
                });
              });
          }}
        />
      </label>
      <small>
        VTT, SRT or TXT · Review the speaker names and date before analysis.
      </small>
      <div role="status">{busy ? "Working…" : message}</div>
    </div>
  );
}
