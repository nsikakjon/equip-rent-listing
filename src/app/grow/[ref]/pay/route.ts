import { NextResponse, type NextRequest } from "next/server";
import { siteUrl } from "@/lib/bookings";
import { initializePromotionCheckout, paystackConfigured } from "@/lib/paystack";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Starts Paystack checkout for an owner's purchase and redirects them to it. */
export async function POST(_req: NextRequest, ctx: RouteContext<"/grow/[ref]/pay">) {
  const { ref } = await ctx.params;
  const back = `${siteUrl()}/grow/${ref}`;
  const store = getStore();
  const promo = await store.getPromotion(ref);
  if (!promo) return NextResponse.redirect(`${siteUrl()}/grow`, 303);
  if (promo.status !== "awaiting_payment") return NextResponse.redirect(back, 303);
  if (!paystackConfigured()) return NextResponse.redirect(`${back}?pay=unavailable`, 303);
  const owner = await store.getOwner(promo.owner_id);
  if (!owner) return NextResponse.redirect(back, 303);
  try {
    return NextResponse.redirect(await initializePromotionCheckout(promo, owner, `${back}/callback`), 303);
  } catch (err) {
    console.error(err);
    return NextResponse.redirect(`${back}?pay=failed`, 303);
  }
}
