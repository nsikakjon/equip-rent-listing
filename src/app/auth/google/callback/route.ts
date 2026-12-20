import { NextResponse, type NextRequest } from "next/server";
import { googleConfigured, OAUTH_COOKIE, profileFromIdToken } from "@/lib/auth/google";
import { safeNext } from "@/lib/auth/session";
import { sessionCookie } from "@/lib/auth/user";
import { siteUrl } from "@/lib/bookings";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const [state, rawNext] = (req.cookies.get(OAUTH_COOKIE)?.value ?? "").split(".");
  const next = safeNext(rawNext ? decodeURIComponent(rawNext) : null);
  const fail = () => {
    const res = NextResponse.redirect(`${siteUrl()}/login?next=${encodeURIComponent(next)}&err=google`);
    res.cookies.delete({ name: OAUTH_COOKIE, path: "/auth/google" });
    return res;
  };
  const code = p.get("code");
  if (!googleConfigured() || !code || !state || p.get("state") !== state) return fail();

  let idToken: string | undefined;
  try {
    const res = await fetch("https://oauth2.googleapis.com/token", {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: new URLSearchParams({
        code,
        client_id: process.env.GOOGLE_CLIENT_ID as string,
        client_secret: process.env.GOOGLE_CLIENT_SECRET as string,
        redirect_uri: `${siteUrl()}/auth/google/callback`,
        grant_type: "authorization_code",
      }),
    });
    if (!res.ok) {
      console.error(`Google token exchange failed (${res.status}): ${await res.text().catch(() => "")}`);
      return fail();
    }
    idToken = ((await res.json()) as { id_token?: string }).id_token;
  } catch (err) {
    console.error("Google token exchange failed", err);
    return fail();
  }
  const profile = idToken ? profileFromIdToken(idToken, process.env.GOOGLE_CLIENT_ID as string) : null;
  if (!profile) return fail();

  const res = NextResponse.redirect(`${siteUrl()}${next}`);
  res.cookies.set(...(await sessionCookie({ email: profile.email, name: profile.name })));
  res.cookies.delete({ name: OAUTH_COOKIE, path: "/auth/google" });
  return res;
}
