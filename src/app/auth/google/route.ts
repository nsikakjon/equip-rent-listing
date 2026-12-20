import { randomBytes } from "node:crypto";
import { NextResponse, type NextRequest } from "next/server";
import { googleConfigured, OAUTH_COOKIE } from "@/lib/auth/google";
import { safeNext } from "@/lib/auth/session";
import { siteUrl } from "@/lib/bookings";

export const dynamic = "force-dynamic";

/** Starts "Continue with Google". The state cookie ties the callback to this browser. */
export function GET(req: NextRequest) {
  const next = safeNext(req.nextUrl.searchParams.get("next"));
  if (!googleConfigured()) return NextResponse.redirect(`${siteUrl()}/login?next=${encodeURIComponent(next)}&err=google`);
  const state = randomBytes(18).toString("base64url");
  const url = new URL("https://accounts.google.com/o/oauth2/v2/auth");
  url.search = new URLSearchParams({
    client_id: process.env.GOOGLE_CLIENT_ID as string,
    redirect_uri: `${siteUrl()}/auth/google/callback`,
    response_type: "code",
    scope: "openid email profile",
    state,
    prompt: "select_account",
  }).toString();
  const res = NextResponse.redirect(url);
  res.cookies.set(OAUTH_COOKIE, `${state}.${encodeURIComponent(next)}`, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/auth/google",
    maxAge: 600,
  });
  return res;
}
