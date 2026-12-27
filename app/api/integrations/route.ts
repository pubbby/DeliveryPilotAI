import { randomBytes, createHash } from "node:crypto";
import { deny, tokenOf } from "../../../lib/auth";
import {
  config,
  Provider,
  importMeeting,
  ImportError,
} from "../../../lib/providers";
const providers: Provider[] = ["teams", "zoom"];
type Entry = {
  expires: number;
  access?: string;
  state?: string;
  verifier?: string;
};
const runtime = globalThis as typeof globalThis & {
  pilotLinks?: Map<string, Entry>;
};
const links = (runtime.pilotLinks ??= new Map<string, Entry>());
const hash = (s: string) => createHash("sha256").update(s).digest("base64url");
const key = (req: Request, p: Provider) => hash(tokenOf(req) || "") + ":" + p;
function prune() {
  for (const [id, x] of links) if (x.expires <= Date.now()) links.delete(id);
}
function json(data: unknown, status = 200) {
  return Response.json(data, {
    status,
    headers: { "Cache-Control": "no-store" },
  });
}
function back(status: string) {
  return new Response(null, {
    status: 303,
    headers: {
      Location: "/?integration=" + status,
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const callback = q.has("code") || q.has("error") || q.has("state");
  const denied = deny(req);
  if (denied) return callback ? back("failed") : denied;
  prune();
  if (!callback)
    return json(
      providers.map((p) => {
        const c = config(p);
        return {
          p,
          configured: c.configured,
          redirect: c.redirect,
          connected: !!links.get(key(req, p))?.access,
        };
      }),
    );
  const p = providers.find(
    (p) => q.get("state") && links.get(key(req, p))?.state === q.get("state"),
  );
  if (!p) return back("failed");
  const id = key(req, p),
    pending = links.get(id)!;
  links.delete(id);
  const code = q.get("code");
  if (!code || q.has("error")) return back("failed");
  const c = config(p);
  const headers: Record<string, string> = {};
  const body = new URLSearchParams({
    grant_type: "authorization_code",
    code,
    redirect_uri: c.redirect,
  });
  if (p === "teams") {
    body.set("client_id", c.id!);
    body.set("client_secret", c.secret!);
    body.set("code_verifier", pending.verifier!);
  } else
    headers.Authorization =
      "Basic " + Buffer.from(c.id + ":" + c.secret).toString("base64");
  try {
    const r = await fetch(c.base + "token", {
      method: "POST",
      body,
      headers,
      cache: "no-store",
      redirect: "error",
      signal: AbortSignal.timeout(20000),
    });
    if (!r.ok) return back("failed");
    const data = await r.json();
    const seconds = Math.min(Number(data.expires_in), 3600) - 30;
    if (
      typeof data.access_token !== "string" ||
      !data.access_token ||
      !(seconds > 0) ||
      deny(req)
    )
      return back("failed");
    links.set(id, {
      access: data.access_token,
      expires: Date.now() + seconds * 1000,
    });
    return back("authorized");
  } catch {
    return back("failed");
  }
}
export async function POST(req: Request) {
  const denied = deny(req);
  if (denied) return denied;
  if (req.headers.get("x-pilot") !== "1")
    return json({ error: "Invalid request" }, 403);
  prune();
  const data = await req.json().catch(() => null);
  const p = providers.find((x) => x === data?.p);
  if (!p) return json({ error: "Invalid provider" }, 400);
  const id = key(req, p),
    c = config(p);
  if (data.action === "disconnect") {
    links.delete(id);
    return json({ ok: true });
  }
  if (!c.id || !c.secret)
    return json({ error: "Configure this provider in .env.local first." }, 400);
  if (data.action === "connect") {
    if (req.headers.get("origin") !== new URL(c.redirect).origin)
      return json(
        {
          error:
            "Open DeliveryPilot at " +
            new URL(c.redirect).origin +
            " before connecting.",
        },
        400,
      );
    const state = randomBytes(32).toString("base64url"),
      verifier = randomBytes(32).toString("base64url");
    const params = new URLSearchParams({
      client_id: c.id,
      response_type: "code",
      redirect_uri: c.redirect,
      state,
    });
    if (p === "teams") {
      params.set(
        "scope",
        "https://graph.microsoft.com/OnlineMeetings.Read https://graph.microsoft.com/OnlineMeetingTranscript.Read.All",
      );
      params.set("code_challenge_method", "S256");
      params.set("code_challenge", hash(verifier));
    }
    links.set(id, { state, verifier, expires: Date.now() + 600000 });
    return json({ url: c.base + "authorize?" + params });
  }
  const token = links.get(id)?.access;
  if (!token) return json({ error: "Connect again in Settings." }, 409);
  if (
    data.action !== "import" ||
    typeof data.reference !== "string" ||
    data.reference.length > 4096
  )
    return json({ error: "Invalid meeting reference." }, 400);
  try {
    return json(await importMeeting(p, data.reference.trim(), token));
  } catch (e) {
    if (
      e instanceof ImportError &&
      e.message.startsWith("Authorization expired")
    )
      links.delete(id);
    return json(
      {
        error:
          e instanceof ImportError
            ? e.message
            : "Unable to import. Check provider access and try again.",
      },
      422,
    );
  }
}
