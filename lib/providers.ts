import { transcriptText } from "./transcript";
export type Provider = "teams" | "zoom";
export class ImportError extends Error {}
export function config(p: Provider) {
  const teams = p === "teams";
  const tenant = encodeURIComponent(
    process.env.TEAMS_TENANT_ID || "organizations",
  );
  const base = teams
    ? "https://login.microsoftonline.com/" + tenant + "/oauth2/v2.0/"
    : "https://zoom.us/oauth/";
  const id = teams ? process.env.TEAMS_CLIENT_ID : process.env.ZOOM_CLIENT_ID;
  const secret = teams
    ? process.env.TEAMS_CLIENT_SECRET
    : process.env.ZOOM_CLIENT_SECRET;
  const redirect =
    (process.env.PILOT_ORIGIN || "http://localhost:3000").replace(/\/$/, "") +
    "/api/integrations";
  return { base, id, secret, redirect, configured: !!(id && secret) };
}
const graph = "https://graph.microsoft.com/v1.0/me/onlineMeetings";
async function read(url: string, token: string) {
  const r = await fetch(url, {
    headers: { Authorization: "Bearer " + token },
    cache: "no-store",
    signal: AbortSignal.timeout(25000),
  });
  if (!r.ok)
    throw new ImportError(
      r.status === 401
        ? "Authorization expired. Reconnect in Settings."
        : r.status === 403
          ? "Access denied. Check permissions and meeting ownership."
          : r.status === 404
            ? "No accessible meeting or recording found."
            : "Provider request failed. Try again later.",
    );
  return r;
}
export async function importMeeting(
  p: Provider,
  reference: string,
  token: string,
) {
  let title, date, download;
  if (p === "teams") {
    if (
      !/^https:\/\/teams\.(microsoft\.com|cloud\.microsoft)\//i.test(reference)
    )
      throw new ImportError("Paste the full Teams meeting join URL.");
    const query = new URLSearchParams({
      $filter: "JoinWebUrl eq '" + reference.replaceAll("'", "''") + "'",
    });
    const meeting = (await (await read(graph + "?" + query, token)).json())
      .value?.[0];
    if (!meeting?.id)
      throw new ImportError(
        "No matching scheduled Teams meeting. Check the original join link and organizer account.",
      );
    const path = graph + "/" + encodeURIComponent(meeting.id) + "/transcripts";
    const items = (await (await read(path, token)).json()).value;
    const latest = items?.sort(
      (a: { createdDateTime: string }, b: { createdDateTime: string }) =>
        Date.parse(b.createdDateTime) - Date.parse(a.createdDateTime),
    )[0];
    if (!latest?.id)
      throw new ImportError(
        "No Teams transcript is available yet. Check transcription and access.",
      );
    title = meeting.subject;
    date = latest.createdDateTime || meeting.startDateTime;
    download =
      path + "/" + encodeURIComponent(latest.id) + "/content?$format=text/vtt";
  } else {
    const id = reference.replace(/[ -]/g, "");
    if (!/^\d{9,11}$/.test(id))
      throw new ImportError("Enter a 9–11 digit Zoom meeting ID.");
    const recording = await (
      await read("https://api.zoom.us/v2/meetings/" + id + "/recordings", token)
    ).json();
    const file = recording.recording_files
      ?.filter((f: { file_type: string }) => f.file_type === "TRANSCRIPT")
      .at(-1);
    if (!file?.download_url)
      throw new ImportError(
        "No Zoom transcript is available. Check cloud recording and audio transcription.",
      );
    const u = new URL(file.download_url);
    if (
      u.protocol !== "https:" ||
      u.port ||
      !/(^|\.)zoom\.(us|com)$/.test(u.hostname)
    )
      throw new ImportError("Unsupported Zoom download location.");
    download = u.href;
    title = recording.topic;
    date = recording.start_time;
  }
  const response = await read(download, token);
  const raw = await response.text();
  if (!raw.trimStart().startsWith("WEBVTT") || !raw.includes("-->"))
    throw new ImportError(
      "Expected a WebVTT transcript. Check the recording permissions.",
    );
  try {
    return {
      title: String(title || "").slice(0, 200),
      date: date || "",
      transcript: transcriptText(raw),
    };
  } catch {
    throw new ImportError(
      "Transcript empty or longer than 60,000 characters. Import a shorter file.",
    );
  }
}
