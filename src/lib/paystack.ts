import { createHmac, timingSafeEqual } from "node:crypto";
import type { Booking } from "./types";

const API = "https://api.paystack.co";

function secretKey(): string {
  const key = process.env.PAYSTACK_SECRET_KEY;
  if (!key) throw new Error("PAYSTACK_SECRET_KEY is not set");
  return key;
}

export function paystackConfigured(): boolean {
  return Boolean(process.env.PAYSTACK_SECRET_KEY);
}

/**
 * Paystack needs an email. WhatsApp renters often have none, so we fall back to a
 * phone-based address on our own domain (receipts then go nowhere, which is fine:
 * we send our own receipt over WhatsApp).
 */
export function payerEmail(booking: Pick<Booking, "renter_email" | "renter_phone">): string {
  if (booking.renter_email) return booking.renter_email;
  const domain = process.env.PAYSTACK_FALLBACK_EMAIL_DOMAIN || "renters.primemach.ng";
  return `${booking.renter_phone}@${domain}`;
}

/**
 * Starts a Paystack checkout. Money settles into our own account (no split), and the
 * owner payout is released manually after return and inspection, escrow-style.
 */
export async function initializeCheckout(booking: Booking, callbackUrl: string): Promise<string> {
  return initializeTransaction({
    email: payerEmail(booking),
    amountKobo: booking.total_due_kobo,
    baseReference: booking.reference,
    callbackUrl,
    metadata: { booking_reference: booking.reference, renter_phone: booking.renter_phone },
  });
}

/** Checkout for an owner buying a paid product (featured week, Pro month...). */
export async function initializePromotionCheckout(
  promo: { reference: string; amount_kobo: number },
  owner: { phone: string; email: string | null },
  callbackUrl: string,
): Promise<string> {
  const domain = process.env.PAYSTACK_FALLBACK_EMAIL_DOMAIN || "renters.primemach.ng";
  return initializeTransaction({
    email: owner.email || `${owner.phone}@${domain}`,
    amountKobo: promo.amount_kobo,
    baseReference: promo.reference,
    callbackUrl,
    metadata: { promotion_reference: promo.reference, owner_phone: owner.phone },
  });
}

async function initializeTransaction(t: {
  email: string;
  amountKobo: number;
  baseReference: string;
  callbackUrl: string;
  metadata: Record<string, string>;
}): Promise<string> {
  // Paystack references are single-use, so add a suffix in case the payer retries.
  const reference = `${t.baseReference}-${Date.now().toString(36).toUpperCase()}`;
  const res = await fetch(`${API}/transaction/initialize`, {
    method: "POST",
    headers: { Authorization: `Bearer ${secretKey().trim()}`, "Content-Type": "application/json" },
    body: JSON.stringify({
      email: t.email,
      amount: t.amountKobo,
      currency: "NGN",
      reference,
      callback_url: t.callbackUrl,
      metadata: t.metadata,
    }),
  });
  const body = (await res.json()) as { status: boolean; message: string; data?: { authorization_url: string } };
  if (!res.ok || !body.status || !body.data) throw new Error(`Paystack: ${body.message}`);
  return body.data.authorization_url;
}

export interface VerifiedTransaction {
  reference: string;
  amountKobo: number;
  bookingReference: string | null;
  promotionReference: string | null;
  paidAt: string | null;
}

/** Confirms a transaction with Paystack's API. Never trust a webhook body or redirect alone. */
export async function verifyTransaction(reference: string): Promise<VerifiedTransaction | null> {
  const res = await fetch(`${API}/transaction/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey().trim()}` },
    cache: "no-store",
  });
  if (!res.ok) return null;
  const body = (await res.json()) as {
    data?: {
      status: string;
      reference: string;
      amount: number;
      currency: string;
      paid_at: string | null;
      metadata?: { booking_reference?: string; promotion_reference?: string } | string | null;
    };
  };
  const d = body.data;
  if (!d || d.status !== "success" || d.currency !== "NGN") return null;
  const meta = typeof d.metadata === "object" && d.metadata ? d.metadata : {};
  return {
    reference: d.reference,
    amountKobo: d.amount,
    bookingReference: meta.booking_reference ?? null,
    promotionReference: meta.promotion_reference ?? null,
    paidAt: d.paid_at,
  };
}

/** Paystack signs webhooks with HMAC-SHA512 of the raw body using the secret key. */
export function isValidPaystackSignature(rawBody: string, signature: string | null, key = secretKey()): boolean {
  if (!signature) return false;
  const expected = createHmac("sha512", key).update(rawBody).digest("hex");
  const a = Buffer.from(expected);
  const b = Buffer.from(signature);
  return a.length === b.length && timingSafeEqual(a, b);
}

// ---------- Payouts (Paystack Transfers) ----------
// Transfers come out of the Paystack balance. They must be enabled on the account
// (Settings → Preferences), and OTP for transfers turned off for one-click payouts from the admin.

async function paystackCall<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${API}${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${secretKey().trim()}`, "Content-Type": "application/json" },
    cache: "no-store",
  });
  const body = (await res.json().catch(() => ({}))) as { status?: boolean; message?: string; data?: T };
  if (!res.ok || !body.status || body.data === undefined) throw new Error(`Paystack: ${body.message ?? res.statusText}`);
  return body.data;
}

export interface Bank {
  name: string;
  code: string;
}

/** Nigerian banks that accept NUBAN transfers, for the payout details form. */
export async function listBanks(): Promise<Bank[]> {
  const banks = await paystackCall<{ name: string; code: string; active: boolean }[]>(
    "/bank?country=nigeria&currency=NGN&perPage=200",
  );
  return banks.filter((b) => b.active).map(({ name, code }) => ({ name, code }));
}

/** Looks up the account holder's name, so we never pay a mistyped account. */
export async function resolveAccount(accountNumber: string, bankCode: string): Promise<string> {
  const d = await paystackCall<{ account_name: string }>(
    `/bank/resolve?account_number=${encodeURIComponent(accountNumber)}&bank_code=${encodeURIComponent(bankCode)}`,
  );
  return d.account_name;
}

export async function createTransferRecipient(name: string, accountNumber: string, bankCode: string): Promise<string> {
  const d = await paystackCall<{ recipient_code: string }>("/transferrecipient", {
    method: "POST",
    body: JSON.stringify({ type: "nuban", name, account_number: accountNumber, bank_code: bankCode, currency: "NGN" }),
  });
  return d.recipient_code;
}

export interface TransferResult {
  reference: string;
  status: string; // "success", "pending", "otp", "failed" or "reversed"
  transferCode?: string;
}

/** Sends money from the Paystack balance. The reference makes retries safe: Paystack rejects a reused one. */
export async function initiateTransfer(
  recipientCode: string,
  amountKobo: number,
  reference: string,
  reason: string,
): Promise<TransferResult> {
  const d = await paystackCall<{ reference: string; status: string; transfer_code?: string }>("/transfer", {
    method: "POST",
    body: JSON.stringify({ source: "balance", amount: amountKobo, recipient: recipientCode, reference, reason, currency: "NGN" }),
  });
  return { reference: d.reference, status: d.status, transferCode: d.transfer_code };
}

/**
 * Looks a transfer up by our reference. Returns null when Paystack has no such transfer,
 * which tells a lost request ("did it go?") apart from one that went through.
 */
export async function verifyTransfer(reference: string): Promise<TransferResult | null> {
  const res = await fetch(`${API}/transfer/verify/${encodeURIComponent(reference)}`, {
    headers: { Authorization: `Bearer ${secretKey().trim()}` },
    cache: "no-store",
  });
  if (res.status === 404 || res.status === 400) return null;
  const body = (await res.json().catch(() => ({}))) as {
    status?: boolean;
    message?: string;
    data?: { reference: string; status: string; transfer_code?: string };
  };
  if (!res.ok || !body.status || !body.data) throw new Error(`Paystack: ${body.message ?? res.statusText}`);
  return { reference: body.data.reference, status: body.data.status, transferCode: body.data.transfer_code };
}
