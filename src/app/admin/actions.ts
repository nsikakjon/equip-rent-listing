"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { checkPassword, endSession, requireAdmin, startSession } from "@/lib/admin/auth";
import { normalizePhone } from "@/lib/bookings";
import {
  createTransferRecipient,
  initiateTransfer,
  paystackConfigured,
  resolveAccount,
} from "@/lib/paystack";
import { normalizeMarketerCode } from "@/lib/referral";
import { getStore } from "@/lib/store";
import type { Booking, ListingStatus, PayoutDetails } from "@/lib/types";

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
