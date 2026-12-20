"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/admin/auth";
import { normalizePhone, quoteDelivery } from "@/lib/bookings";
import { instantPayoutFee, newPortalToken, newPromotionReference, PRODUCTS } from "@/lib/growth";
import { runMarketerPayouts } from "@/lib/marketer-payouts";
import { notifyMarketerPaid, notifyPayoutRun, notifyPromotion } from "@/lib/notify";
import { formatNaira, parseNairaToKobo } from "@/lib/pricing";
import { goLive } from "@/lib/promotions";
import {
  createTransferRecipient,
  initiateTransfer,
  paystackConfigured,
  resolveAccount,
} from "@/lib/paystack";
import { normalizeMarketerCode } from "@/lib/referral";
import { getStore } from "@/lib/store";
import type { Booking, FinanceLeadStatus, ListingStatus, PayoutDetails, ProductKind } from "@/lib/types";

export type LoginState = { error?: string };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Sends the admin back to the page they acted on, with a short note shown at the top. */
function back(fd: FormData, note: { ok?: string; err?: string }): never {
  const raw = str(fd, "back");
  const path = raw.startsWith("/admin") && !raw.startsWith("//") ? raw.split("?")[0] : "/admin";
  revalidatePath("/admin", "layout");
  const qs = new URLSearchParams(note.ok ? { ok: note.ok } : { err: note.err ?? "Something went wrong." });
  redirect(`${path}?${qs}`);
}

export async function login(_prev: LoginState, fd: FormData): Promise<LoginState> {
  if (!checkPassword(str(fd, "password"))) {
    await new Promise((r) => setTimeout(r, 600)); // slow down guessing
    return { error: "That password isn't right." };
  }
  await startSession();
  redirect("/admin");
}

export async function logout(): Promise<void> {
  await endSession();
  redirect("/admin/login");
}

// ---------- Listings ----------

export async function setListingStatus(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(str(fd, "id"));
  const status = str(fd, "status") as ListingStatus;
  if (!["pending", "active", "paused"].includes(status)) back(fd, { err: "Unknown status." });
  const listing = await getStore().updateListing(id, { status });
  if (!listing) back(fd, { err: `Listing #${id} not found.` });
  back(fd, { ok: `#${id} ${listing.title} is now ${status === "active" ? "live" : status}.` });
}

export async function saveListingAdmin(fd: FormData): Promise<void> {
  await requireAdmin();
  const id = Number(str(fd, "id"));
  const raw = str(fd, "marketerCode");
  const code = normalizeMarketerCode(raw);
  if (raw && !code) back(fd, { err: "Marketer codes are 2 to 16 letters or numbers." });
  const listing = await getStore().updateListing(id, { marketer_code: code, admin_note: str(fd, "note") || null });
  if (!listing) back(fd, { err: `Listing #${id} not found.` });
  back(fd, { ok: `Saved #${id}.` });
}

// ---------- Bookings ----------

const NEXT_STATUS: Partial<Record<Booking["status"], Booking["status"][]>> = {
  requested: ["confirmed", "cancelled"],
  confirmed: ["paid", "cancelled"], // "paid" here is for a bank transfer received outside Paystack
  paid: ["on_hire"],
  on_hire: ["returned"],
};

export async function setBookingStatus(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const reference = str(fd, "reference");
  const status = str(fd, "status") as Booking["status"];
  const booking = await store.getBookingByReference(reference);
  if (!booking) back(fd, { err: `Booking ${reference} not found.` });
  if (!NEXT_STATUS[booking.status]?.includes(status)) {
    back(fd, { err: `Can't move ${reference} from ${booking.status} to ${status}.` });
  }
  const patch: Partial<Booking> = { status };
  if (status === "paid") {
    patch.paid_at = new Date().toISOString();
    patch.payment_reference = str(fd, "paymentRef") || "manual";
  }
  await store.updateBooking(reference, patch);
  back(fd, { ok: `${reference} is now ${status.replace("_", " ")}.` });
}

/**
 * Pays the owner their share once the equipment is back and inspected.
 * With Paystack and the owner's bank details, it sends a Paystack transfer.
 * Otherwise (own stock, or paid by hand) it records the reference you give it.
 */
export async function releasePayout(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const reference = str(fd, "reference");
  const manualRef = str(fd, "manualRef");
  const booking = await store.getBookingByReference(reference);
  if (!booking) back(fd, { err: `Booking ${reference} not found.` });
  if (booking.status !== "returned") back(fd, { err: "Release payouts only after the equipment is returned and inspected." });

  const listing = await store.getListing(booking.listing_id);
  const owner = listing?.owner_id ? await store.getOwner(listing.owner_id) : null;
  const done = (payoutRef: string, note: string) =>
    store
      .updateBooking(reference, { status: "payout_released", payout_reference: payoutRef, payout_at: new Date().toISOString() })
      .then(() => back(fd, { ok: note }));

  if (booking.payout_reference) {
    await store.updateBooking(reference, { status: "payout_released" });
    back(fd, { ok: `${reference} closed. The owner was already paid early (instant payout).` });
  }
  if (booking.owner_payout_kobo <= 0 || listing?.is_own_inventory) {
    return done("own-stock", `${reference} closed. Own stock, so there is no owner payout.`);
  }
  if (manualRef) return done(`manual:${manualRef}`, `${reference} marked as paid out by hand (${manualRef}).`);
  if (!paystackConfigured()) back(fd, { err: "Paystack isn't set up. Pay by hand and enter the transfer reference." });
  if (!owner?.paystack_recipient_code) back(fd, { err: "Add and verify the owner's bank account first (Owners tab)." });

  let result;
  try {
    result = await initiateTransfer(
      owner.paystack_recipient_code,
      booking.owner_payout_kobo,
      `payout-${reference.toLowerCase()}`,
      `PrimeMach payout ${reference}`,
    );
  } catch (err) {
    back(fd, { err: (err as Error).message });
  }
  if (result.status === "otp") {
    back(fd, { err: "Paystack wants an OTP for transfers. Turn off transfer OTP in Paystack settings, or pay by hand." });
  }
  return done(result.reference, `Sent ${reference} payout to ${owner.account_name ?? owner.name} (${result.status}).`);
}

// ---------- Owners and marketers: bank details ----------

/** Checks the account with Paystack (name lookup) and creates a transfer recipient, when Paystack is set up. */
async function bankDetails(fd: FormData, fallbackName: string): Promise<PayoutDetails | { error: string }> {
  const accountNumber = str(fd, "accountNumber").replace(/\D/g, "");
  const [bankCode, bankNameFromList] = str(fd, "bank").split("|");
  const bankName = bankNameFromList || str(fd, "bankName");
  if (!accountNumber) return { bank_name: null, bank_code: null, account_number: null, account_name: null, paystack_recipient_code: null };
  if (!/^\d{10}$/.test(accountNumber)) return { error: "Account numbers (NUBAN) are 10 digits." };
  if (!paystackConfigured() || !bankCode) {
    return {
      bank_name: bankName || null, bank_code: bankCode || null, account_number: accountNumber,
      account_name: str(fd, "accountName") || fallbackName, paystack_recipient_code: null,
    };
  }
  try {
    const accountName = await resolveAccount(accountNumber, bankCode);
    const recipient = await createTransferRecipient(accountName, accountNumber, bankCode);
    return { bank_name: bankName, bank_code: bankCode, account_number: accountNumber, account_name: accountName, paystack_recipient_code: recipient };
  } catch (err) {
    return { error: `Couldn't verify that account: ${(err as Error).message}` };
  }
}

export async function saveOwner(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const id = str(fd, "id");
  const owner = await store.getOwner(id);
  if (!owner) back(fd, { err: "Owner not found." });
  const bank = await bankDetails(fd, owner.business_name || owner.name);
  if ("error" in bank) back(fd, { err: String(bank.error) });
  await store.updateOwner(id, { ...bank, verified: fd.get("verified") === "on" });
  back(fd, { ok: `Saved ${owner.name}${bank.account_name ? ` · account: ${bank.account_name}` : ""}.` });
}

export async function saveMarketer(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const code = normalizeMarketerCode(str(fd, "code"));
  const name = str(fd, "name");
  const ratePct = Number(str(fd, "ratePct") || "3");
  if (!code) back(fd, { err: "Give the marketer a code of 2 to 16 letters or numbers, e.g. LEKKI1." });
  if (name.length < 2) back(fd, { err: "Enter the marketer's name." });
  if (!(ratePct >= 0 && ratePct < 50)) back(fd, { err: "Commission should be between 0 and 50%." });
  const phoneRaw = str(fd, "phone");
  const phone = phoneRaw ? normalizePhone(phoneRaw) : null;
  if (phoneRaw && !phone) back(fd, { err: "That phone number doesn't look Nigerian, e.g. 0803 123 4567." });
  const existing = await store.getMarketer(code);
  const bank = fd.has("accountNumber") ? await bankDetails(fd, name) : {};
  if ("error" in bank) back(fd, { err: String(bank.error) });
  await store.upsertMarketer({
    ...(existing ?? {}),
    ...bank,
    code,
    name,
    phone,
    area: str(fd, "area") || null,
    commission_rate: Math.round(ratePct * 100) / 10000,
    active: fd.get("active") === "on",
  });
  back(fd, { ok: `${existing ? "Updated" : "Added"} ${name} (${code}).` });
}

// ---------- Marketer payouts and marketer pages ----------

/** Sends ready commission now: one marketer ("code"), or everyone over the minimum. */
export async function payMarketersNow(fd: FormData): Promise<void> {
  await requireAdmin();
  const only = normalizeMarketerCode(str(fd, "code")) ?? undefined;
  const r = await runMarketerPayouts(getStore(), { trigger: "admin", only, onPaid: notifyMarketerPaid });
  await notifyPayoutRun(r);
  const naira = (k: number) => formatNaira(k);
  const parts = [
    ...r.sent.map((s) => `${s.code}: ${naira(s.amountKobo)} for ${s.bookings} booking${s.bookings === 1 ? "" : "s"} (${s.status}${s.note ? `, ${s.note}` : ""})`),
    ...r.skipped.map((s) => `${s.code} not paid: ${s.reason}`),
  ];
  if (r.errors.length) back(fd, { err: [...r.errors, ...parts].join(" · ") });
  back(fd, { ok: parts.length ? parts.join(" · ") : "Nothing ready to pay. Commission becomes payable once the equipment is returned." });
}

/** Creates (or replaces) the secret link to a marketer's own stats page. */
export async function makeMarketerLink(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const m = await store.getMarketer(normalizeMarketerCode(str(fd, "code")) ?? "");
  if (!m) back(fd, { err: "Marketer not found." });
  try {
    await store.upsertMarketer({ ...m, portal_token: newPortalToken() });
  } catch (err) {
    back(fd, { err: `Couldn't save the link (${(err as Error).message}). Has the marketer payouts migration been applied?` });
  }
  back(fd, { ok: `New page link for ${m.name}. ${m.portal_token ? "The old link no longer works. " : ""}Send it to them on WhatsApp.` });
}

// ---------- Growth: paid owner products ----------

export async function approvePromotion(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const p = await store.getPromotion(str(fd, "reference"));
  if (!p) back(fd, { err: "Purchase not found." });
  if (p.status !== "paid") back(fd, { err: `${p.reference} is ${p.status.replace("_", " ")}, not waiting for approval.` });
  const live = await goLive(store, p, { force: true });
  if (live) await notifyPromotion(live, await store.getOwner(live.owner_id));
  back(fd, { ok: `${p.reference} is live until ${live?.ends_at?.slice(0, 10)}.` });
}

/** For an owner who paid by bank transfer instead of Paystack. */
export async function markPromotionPaid(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const p = await store.getPromotion(str(fd, "reference"));
  if (!p) back(fd, { err: "Purchase not found." });
  if (p.status !== "awaiting_payment") back(fd, { err: `${p.reference} is already ${p.status.replace("_", " ")}.` });
  const paid = await store.updatePromotion(p.reference, {
    payment_reference: `manual:${str(fd, "paymentRef") || "transfer"}`,
    paid_at: new Date().toISOString(),
  });
  const live = paid && (await goLive(store, paid));
  if (live) await notifyPromotion(live, await store.getOwner(live.owner_id));
  back(fd, { ok: `${p.reference} marked paid${live?.status === "active" ? " and live" : ". Approve it once arranged"}.` });
}

export async function cancelPromotion(fd: FormData): Promise<void> {
  await requireAdmin();
  const p = await getStore().updatePromotion(str(fd, "reference"), { status: "cancelled", admin_note: str(fd, "note") || null });
  if (!p) back(fd, { err: "Purchase not found." });
  back(fd, { ok: `${p.reference} cancelled. Refund any payment by hand in Paystack.` });
}

/** Gives an owner a product for free (a launch offer, a make-good) or records one sold offline. */
export async function grantPromotion(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const kind = str(fd, "kind") as ProductKind;
  const product = PRODUCTS[kind];
  const owner = await store.getOwner(str(fd, "ownerId"));
  if (!product || !owner) back(fd, { err: "Choose an owner and a product." });
  const quantity = Number(str(fd, "quantity") || product.min);
  if (!Number.isInteger(quantity) || quantity < 1 || quantity > Math.max(product.max, 12)) back(fd, { err: "Quantity doesn't look right." });
  let listingId: number | null = null;
  if (product.perListing) {
    const listing = await store.getListing(Number(str(fd, "listingId")));
    if (!listing || listing.owner_id !== owner.id) back(fd, { err: `Give a listing number that belongs to ${owner.name}.` });
    listingId = listing.id;
  }
  const headline = kind === "banner" ? str(fd, "headline") || null : null;
  if (kind === "banner" && !headline) back(fd, { err: "A banner needs a headline." });
  const amountRaw = str(fd, "amount");
  const amount = amountRaw ? parseNairaToKobo(amountRaw) : 0;
  if (amount === null) back(fd, { err: "Enter the amount in naira, or 0 for free." });
  let created;
  try {
    created = await store.createPromotion({
      reference: newPromotionReference(),
      owner_id: owner.id,
      listing_id: listingId,
      kind,
      quantity,
      amount_kobo: amount,
      keywords: kind === "sponsored" ? str(fd, "keywords") || null : null,
      headline,
      admin_note: str(fd, "note") || (amount ? "Sold offline" : "Free"),
      payment_reference: amount ? `manual:${str(fd, "paymentRef") || "offline"}` : "comp",
      paid_at: new Date().toISOString(),
    });
  } catch (err) {
    back(fd, { err: `Couldn't save: ${(err as Error).message}. Has the growth migration been run?` });
  }
  const live = await goLive(store, created, { force: true });
  back(fd, { ok: `${product.name} given to ${owner.name}, live until ${live?.ends_at?.slice(0, 10)}.` });
}

// ---------- Owner portal links ----------

export async function resetPortalLink(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const owner = await store.getOwner(str(fd, "id"));
  if (!owner) back(fd, { err: "Owner not found." });
  try {
    await store.updateOwner(owner.id, { portal_token: newPortalToken() });
  } catch (err) {
    back(fd, { err: `Couldn't save: ${(err as Error).message}. Has the growth migration been run?` });
  }
  back(fd, { ok: `New portal link for ${owner.name}. Any old link stops working.` });
}

// ---------- Delivery quotes and instant payouts ----------

export async function setDeliveryQuote(fd: FormData): Promise<void> {
  await requireAdmin();
  const reference = str(fd, "reference");
  const cost = parseNairaToKobo(str(fd, "haulage"));
  if (cost === null) back(fd, { err: "Enter what the haulage costs us, in naira." });
  let b;
  try {
    b = await quoteDelivery(getStore(), reference, cost);
  } catch (err) {
    back(fd, { err: `Couldn't save: ${(err as Error).message}. Has the growth migration been run?` });
  }
  if (!b) back(fd, { err: "Delivery can only be quoted before the renter pays." });
  back(fd, { ok: `${reference}: delivery ${formatNaira(b.delivery_kobo ?? 0)} added. Renter now owes ${formatNaira(b.total_due_kobo)}.` });
}

/** Pays an owner who opted into instant payout while the machine is still on hire, keeping a small fee. */
export async function releaseInstantPayout(fd: FormData): Promise<void> {
  await requireAdmin();
  const store = getStore();
  const reference = str(fd, "reference");
  const manualRef = str(fd, "manualRef");
  const booking = await store.getBookingByReference(reference);
  if (!booking) back(fd, { err: `Booking ${reference} not found.` });
  if (booking.status !== "on_hire") back(fd, { err: "Instant payouts are for machines on hire." });
  if (booking.payout_reference) back(fd, { err: "This owner has already been paid." });
  const listing = await store.getListing(booking.listing_id);
  const owner = listing?.owner_id ? await store.getOwner(listing.owner_id) : null;
  if (!owner?.instant_payout) back(fd, { err: "This owner hasn't opted into instant payout." });
  const fee = instantPayoutFee(booking.owner_payout_kobo);
  const net = booking.owner_payout_kobo - fee;
  const done = (payoutRef: string) =>
    store
      .updateBooking(reference, { payout_reference: payoutRef, payout_at: new Date().toISOString(), payout_fee_kobo: fee })
      .then(() => back(fd, { ok: `Paid ${owner.name} ${formatNaira(net)} early for ${reference} (fee ${formatNaira(fee)}).` }));
  if (manualRef) return done(`manual:${manualRef}`);
  if (!paystackConfigured() || !owner.paystack_recipient_code) back(fd, { err: "Pay by hand and enter the transfer reference, or add the owner's bank account." });
  let result;
  try {
    result = await initiateTransfer(owner.paystack_recipient_code, net, `payout-${reference.toLowerCase()}`, `PrimeMach instant payout ${reference}`);
  } catch (err) {
    back(fd, { err: (err as Error).message });
  }
  if (result.status === "otp") back(fd, { err: "Paystack wants an OTP for transfers. Turn it off in Paystack settings, or pay by hand." });
  return done(result.reference);
}

// ---------- Financing leads ----------

export async function updateFinanceLead(fd: FormData): Promise<void> {
  await requireAdmin();
  const status = str(fd, "status") as FinanceLeadStatus;
  if (!["new", "contacted", "referred", "won", "lost"].includes(status)) back(fd, { err: "Unknown status." });
  const feeRaw = str(fd, "fee");
  const fee = feeRaw ? parseNairaToKobo(feeRaw) : null;
  if (feeRaw && fee === null) back(fd, { err: "Enter the referral fee in naira." });
  const lead = await getStore().updateFinanceLead(str(fd, "id"), {
    status,
    partner: str(fd, "partner") || null,
    referral_fee_kobo: fee,
    note: str(fd, "note") || null,
  });
  if (!lead) back(fd, { err: "Lead not found." });
  back(fd, { ok: `Saved ${lead.name}.` });
}
