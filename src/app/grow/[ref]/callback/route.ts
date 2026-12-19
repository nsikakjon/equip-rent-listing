import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/bookings";
import { confirmPromotionPayment } from "@/lib/promotions";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Paystack sends the owner back here. We verify with Paystack before trusting it. */
export async function GET(req: NextRequest, ctx: RouteContext<"/grow/[ref]/callback">) {
  const { ref } = await ctx.params;
  const back = `${siteUrl()}/grow/${ref}`;
  const reference = req.nextUrl.searchParams.get("reference");
  if (!reference || !reference.startsWith(ref)) return NextResponse.redirect(back, 303);
  const promo = await confirmPromotionPayment(getStore(), reference);
  const ok = promo && promo.status !== "awaiting_payment";
  return NextResponse.redirect(ok ? `${back}?paid=1` : `${back}?pay=pending`, 303);
}
