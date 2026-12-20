import { activationWindow, PRODUCTS, unitText } from "./growth";
import { notifyPromotion } from "./notify";
import { verifyTransaction } from "./paystack";
import type { Store } from "./store/types";
import type { Promotion } from "./types";

export const isPromotionReference = (ref: string) => ref.startsWith("PMG-");

export function describePromotion(p: Pick<Promotion, "kind" | "quantity">): string {
  const product = PRODUCTS[p.kind];
  return `${product.name}, ${unitText(product.unit, p.quantity)}`;
}

/**
 * Puts a purchase live once it's paid. Products that need us to act first
 * (an inspection visit, a tracker install, a banner check) wait as "paid" until an admin approves them.
 */
export async function goLive(store: Store, p: Promotion, opts: { force?: boolean } = {}): Promise<Promotion | null> {
  if (PRODUCTS[p.kind].needsReview && !opts.force) {
    return store.updatePromotion(p.reference, { status: "paid" });
  }
  const all = await store.listPromotions({ ownerId: p.owner_id });
  return store.updatePromotion(p.reference, { status: "active", ...activationWindow(p, all) });
}

/** Confirms an owner's Paystack payment with Paystack, then puts the purchase live. Safe to call twice. */
export async function confirmPromotionPayment(store: Store, paystackReference: string): Promise<Promotion | null> {
  const tx = await verifyTransaction(paystackReference);
  if (!tx) return null;
  const ref = tx.promotionReference ?? paystackReference.replace(/-[A-Z0-9]+$/, "");
  const p = await store.getPromotion(ref);
  if (!p) return null;
  if (p.status !== "awaiting_payment") return p;
  if (tx.amountKobo < p.amount_kobo) {
    console.error(`Underpayment on ${ref}: got ${tx.amountKobo}, expected ${p.amount_kobo}`);
    return p;
  }
  const paid = await store.updatePromotion(ref, { payment_reference: tx.reference, paid_at: tx.paidAt ?? new Date().toISOString() });
  const live = paid && (await goLive(store, paid));
  if (live) await notifyPromotion(live, await store.getOwner(live.owner_id));
  return live;
}
