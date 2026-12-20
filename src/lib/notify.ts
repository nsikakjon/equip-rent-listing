import { formatNaira } from "./pricing";
import { sendText } from "./whatsapp/client";
import type { Booking, FinanceLead, Listing, Marketer, MarketerPayout, Owner, Promotion } from "./types";
import type { PayoutRunReport } from "./marketer-payouts";

/**
 * Operations alerts go to OPS_WHATSAPP_NUMBER. Note: free-form WhatsApp messages only
 * deliver inside the 24-hour customer service window, so the ops number should message
 * the business number once a day (or swap these for approved templates later).
 */
async function toOps(body: string) {
  const ops = process.env.OPS_WHATSAPP_NUMBER;
  if (!ops) return console.info(`[ops] ${body}`);
  // An alert must never break the booking or payment that triggered it.
  try {
    await sendText(ops.replace(/\D/g, ""), body);
  } catch (err) {
    console.error("Ops alert failed", err);
  }
}

export async function notifyNewBooking(b: Booking, l: Listing) {
  await toOps(
    `New booking ${b.reference} (${b.channel})\n${l.title} · #${l.id}${l.is_own_inventory ? " · own stock" : ""}\n` +
      `${b.renter_name} ${b.renter_phone}${b.marketer_code ? ` · marketer ${b.marketer_code}` : ""}\nStart ${b.start_date} · ${b.days} days\nDue now ${formatNaira(b.total_due_kobo)}` +
      `${b.with_operator ? "\nOperator requested" : ""}${b.wants_delivery ? `\nDelivery to: ${b.site_address || "ask renter"}` : ""}`,
  );
}

export async function notifyPaid(b: Booking, l: Listing | null) {
  await toOps(`PAID ${b.reference}: ${formatNaira(b.total_due_kobo)} for ${l?.title ?? `listing #${b.listing_id}`}. Arrange delivery.`);
  await sendText(
    b.renter_phone,
    `Payment received for booking *${b.reference}*. Thank you!\n\nWe'll call you shortly to confirm delivery for ${b.start_date}. Send *status* any time.`,
  );
}

export async function notifyNewListing(l: Listing, ownerPhone: string) {
  await toOps(`New listing to review: #${l.id} ${l.title} (${l.area}) at ${formatNaira(l.daily_rate_kobo)}/day. Owner ${ownerPhone}${l.marketer_code ? ` · via marketer ${l.marketer_code}` : ""}`);
}

export async function notifyPromotion(p: Promotion, owner: Owner | null) {
  const what = `${p.kind.replace("_", " ")}${p.listing_id ? ` for listing #${p.listing_id}` : ""}`;
  if (p.status === "paid") {
    await toOps(`Owner purchase to action: ${p.reference} ${what}, ${formatNaira(p.amount_kobo)} paid by ${owner?.name ?? p.owner_id}. Approve it in Admin → Growth.`);
    if (owner) await sendText(owner.phone, `Payment received for *${p.reference}*. We'll be in touch to arrange it, usually within one working day.`);
  } else if (p.status === "active") {
    await toOps(`Owner purchase live: ${p.reference} ${what}, ${formatNaira(p.amount_kobo)} from ${owner?.name ?? p.owner_id}.`);
    if (owner) await sendText(owner.phone, `Your *${what}* is live until ${p.ends_at?.slice(0, 10)}. Thank you for growing with PrimeMach! Ref ${p.reference}.`);
  }
}

export async function notifyFinanceLead(l: FinanceLead) {
  await toOps(`Finance lead: ${l.name} ${l.phone} wants ${l.kind.replace(/_/g, " ")} for ${l.equipment}${l.amount_kobo ? ` (~${formatNaira(l.amount_kobo)})` : ""}. Admin → Finance.`);
}

/** Tells the marketer their commission has landed, with the link to their own page. */
export async function notifyMarketerPaid(m: Marketer, p: MarketerPayout) {
  if (!m.phone) return;
  const site = (process.env.PUBLIC_SITE_URL || "").replace(/\/$/, "");
  const link = m.portal_token && site ? `\n\nSee your numbers: ${site}/m/${m.portal_token}` : "";
  try {
    await sendText(
      m.phone.replace(/\D/g, ""),
      `Hi ${m.name.split(" ")[0]}, we've sent you *${formatNaira(p.amount_kobo)}* commission for ${p.booking_refs.length} booking${p.booking_refs.length === 1 ? "" : "s"} (ref ${p.reference}). Thank you!${link}`,
    );
  } catch (err) {
    console.error("Marketer payout message failed", err);
  }
}

/** One line per marketer paid or held back, after each payout run. */
export async function notifyPayoutRun(r: PayoutRunReport) {
  if (!r.sent.length && !r.errors.length) return;
  const lines = [
    ...r.sent.map((s) => `${s.code} ${s.name}: ${formatNaira(s.amountKobo)} (${s.status})`),
    ...r.skipped.map((s) => `${s.code} held ${formatNaira(s.readyKobo)}: ${s.reason}`),
    ...r.errors.map((e) => `Problem: ${e}`),
  ];
  await toOps(`Marketer payouts\n${lines.join("\n")}`);
}
