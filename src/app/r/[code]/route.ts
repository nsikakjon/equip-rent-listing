import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/bookings";
import { normalizeMarketerCode, REF_COOKIE, REF_COOKIE_MAX_AGE } from "@/lib/referral";

export const dynamic = "force-dynamic";

const DESTINATIONS: Record<string, string> = { list: "/list", equipment: "/equipment" };

/**
 * A marketer's link: /r/LEKKI1 (owners → listing form) or /r/LEKKI1?to=equipment (renters → browse).
 * Remembers the code for 30 days so the listing or booking that follows is credited to them.
 */
export async function GET(req: NextRequest, ctx: RouteContext<"/r/[code]">) {
  const { code: raw } = await ctx.params;
  const code = normalizeMarketerCode(raw);
  const to = DESTINATIONS[req.nextUrl.searchParams.get("to") ?? "list"] ?? "/list";
  const res = NextResponse.redirect(`${siteUrl()}${to}`, 303);
  if (code) {
    res.cookies.set(REF_COOKIE, code, {
      maxAge: REF_COOKIE_MAX_AGE,
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
    });
  }
  return res;
}
