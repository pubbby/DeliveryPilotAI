import { NextResponse } from "next/server";
import {
  authenticate,
  cookieName,
  lifetime,
  revoke,
  tokenOf,
} from "../../../lib/auth";
export async function POST(req: Request) {
  if (req.headers.get("x-pilot") !== "1")
    return new Response(null, { status: 403 });
  const data = await req.json().catch(() => null);
  const out = NextResponse.json({ ok: true });
  const opts = {
    httpOnly: true,
    sameSite: "lax" as const,
    path: "/",
    secure:
      req.headers.get("x-forwarded-proto") === "https" ||
      req.url.startsWith("https:"),
  };
  if (data?.action === "logout") {
    await revoke(tokenOf(req));
    out.cookies.set(cookieName, "", { ...opts, maxAge: 0 });
    return out;
  }
  if (typeof data?.name !== "string" || typeof data.password !== "string")
    return new Response(null, { status: 400 });
  const token = await authenticate(
    data.name,
    data.password,
    data.action === "setup",
    data.setupKey,
  );
  if (!token) return new Response(null, { status: 401 });
  await revoke(tokenOf(req));
  out.cookies.set(cookieName, token, { ...opts, maxAge: lifetime });
  return out;
}
