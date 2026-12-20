import { isPaid } from "./admin/stats";
import { initiateTransfer, paystackConfigured, verifyTransfer, type TransferResult } from "./paystack";
import type { Store } from "./store/types";
import type { Booking, Marketer, MarketerPayout, MarketerPayoutStatus } from "./types";

/**
 * Marketer commission is paid once the hire is over (equipment back), so a cancelled
 * or refunded rental never costs us a commission we can't claw back.
 */
export const COMMISSION_PAYABLE: Booking["status"][] = ["returned", "payout_released"];

/** Smallest transfer worth sending; smaller balances roll over to the next run. Env: MARKETER_PAYOUT_MIN_NAIRA. */
export function minimumPayoutKobo(): number {
  const naira = Number(process.env.MARKETER_PAYOUT_MIN_NAIRA);
  return Number.isFinite(naira) && naira >= 0 ? Math.round(naira * 100) : 2_000_00;
}

/** The weekly run only sends money when MARKETER_PAYOUTS_AUTO=on. Otherwise it reports what it would send. */
export function autoPayoutsOn(): boolean {
  return (process.env.MARKETER_PAYOUTS_AUTO ?? "").trim().toLowerCase() === "on";
}

export const PAYOUT_REF_PREFIX = "mkt_";
export const isMarketerPayoutReference = (ref: string | null | undefined) => Boolean(ref?.startsWith(PAYOUT_REF_PREFIX));

/** Paystack wants transfer references of 16 to 50 lowercase letters, digits, - or _. */
export function newPayoutReference(code: string, now = new Date()): string {
  const day = now.toISOString().slice(0, 10).replace(/-/g, "");
  const rand = Buffer.from(crypto.getRandomValues(new Uint8Array(4))).toString("hex");
  return `${PAYOUT_REF_PREFIX}${code.toLowerCase()}_${day}_${rand}`;
}

export const commissionFor = (b: Booking, rate: number) => b.marketer_commission_kobo ?? Math.round(b.rental_kobo * rate);

export type LineState = "waiting" | "ready" | "sending" | "paid";

export interface LedgerLine {
  booking: Booking;
  commissionKobo: number;
  state: LineState;
  payout: MarketerPayout | null;
}

export interface MarketerLedger {
  lines: LedgerLine[];
  /** All commission on paid bookings, whatever stage it's at. */
  earnedKobo: number;
  paidKobo: number;
  sendingKobo: number;
  /** Hire is over and nothing has been sent yet: goes out in the next run. */
  readyKobo: number;
  /** Renter has paid but the machine isn't back yet. */
  waitingKobo: number;
}

/** Where every paid booking credited to this marketer stands. */
export function marketerLedger(m: Marketer, bookings: Booking[], payouts: MarketerPayout[]): MarketerLedger {
  const byRef = new Map(payouts.map((p) => [p.reference, p]));
  const lines: LedgerLine[] = bookings
    .filter((b) => b.marketer_code === m.code && isPaid(b))
    .map((b) => {
      const payout = b.marketer_payout_ref ? byRef.get(b.marketer_payout_ref) ?? null : null;
      let state: LineState;
      if (payout?.status === "success") state = "paid";
      else if (b.marketer_payout_ref && payout?.status !== "failed" && payout?.status !== "reversed") state = "sending";
      else state = COMMISSION_PAYABLE.includes(b.status) ? "ready" : "waiting";
      return { booking: b, commissionKobo: commissionFor(b, m.commission_rate), state, payout };
    })
    .sort((a, b) => (b.booking.paid_at ?? b.booking.created_at).localeCompare(a.booking.paid_at ?? a.booking.created_at));
  const total = (s: LineState) => lines.filter((l) => l.state === s).reduce((a, l) => a + l.commissionKobo, 0);
  return {
    lines,
    earnedKobo: lines.reduce((a, l) => a + l.commissionKobo, 0),
    paidKobo: total("paid"),
    sendingKobo: total("sending"),
    readyKobo: total("ready"),
    waitingKobo: total("waiting"),
  };
}

export interface PayoutPlan {
  marketer: Marketer;
  claims: { reference: string; commissionKobo: number }[];
  amountKobo: number;
}

export interface SkippedMarketer {
  code: string;
  name: string;
  readyKobo: number;
  reason: string;
}

/** Who gets paid in this run, and why anyone with money waiting doesn't. */
export function planMarketerPayouts(
  marketers: Marketer[],
  bookings: Booking[],
  payouts: MarketerPayout[],
  opts: { minKobo: number; only?: string },
): { plans: PayoutPlan[]; skipped: SkippedMarketer[] } {
  const plans: PayoutPlan[] = [];
  const skipped: SkippedMarketer[] = [];
  for (const m of marketers) {
    if (opts.only && m.code !== opts.only) continue;
    const ready = marketerLedger(m, bookings, payouts).lines.filter((l) => l.state === "ready" && l.commissionKobo > 0);
    const readyKobo = ready.reduce((a, l) => a + l.commissionKobo, 0);
    if (!readyKobo) continue;
    const skip = (reason: string) => skipped.push({ code: m.code, name: m.name, readyKobo, reason });
    if (!m.active) skip("Marketer is marked inactive.");
    else if (!m.paystack_recipient_code) skip("No verified bank account. Add it in Admin → Marketers.");
    else if (readyKobo < opts.minKobo && !opts.only) skip("Below the minimum payout; it rolls over to the next run.");
    else {
      plans.push({
        marketer: m,
        claims: ready.map((l) => ({ reference: l.booking.reference, commissionKobo: l.commissionKobo })),
        amountKobo: readyKobo,
      });
    }
  }
  return { plans, skipped };
}

export interface SentPayout {
  code: string;
  name: string;
  reference: string;
  amountKobo: number;
  bookings: number;
  status: MarketerPayoutStatus;
  note?: string;
}

export interface PayoutRunReport {
  dryRun: boolean;
  sent: SentPayout[];
  /** What a dry run would have sent. */
  planned: { code: string; name: string; amountKobo: number; bookings: number }[];
  skipped: SkippedMarketer[];
  errors: string[];
}

type Notify = (m: Marketer, p: MarketerPayout) => Promise<void>;

const fromTransfer = (status: string): MarketerPayoutStatus =>
  status === "success" ? "success" : status === "otp" ? "otp" : status === "failed" ? "failed" : status === "reversed" ? "reversed" : "processing";

/**
 * Pays every marketer whose commission is ready, one Paystack transfer each.
 * Bookings are claimed before the transfer, so two runs at once can't pay the same booking twice.
 */
export async function runMarketerPayouts(
  store: Store,
  opts: { trigger: MarketerPayout["trigger"]; only?: string; dryRun?: boolean; onPaid?: Notify; now?: Date },
): Promise<PayoutRunReport> {
  const [marketers, bookings, payouts] = await Promise.all([
    store.listMarketers(),
    store.listBookings(10_000),
    store.listMarketerPayouts(),
  ]);
  const { plans, skipped } = planMarketerPayouts(marketers, bookings, payouts, { minKobo: minimumPayoutKobo(), only: opts.only });
  const report: PayoutRunReport = {
    dryRun: Boolean(opts.dryRun),
    sent: [],
    planned: plans.map((p) => ({ code: p.marketer.code, name: p.marketer.name, amountKobo: p.amountKobo, bookings: p.claims.length })),
    skipped,
    errors: [],
  };
  if (opts.dryRun || !plans.length) return report;
  if (!paystackConfigured()) {
    report.errors.push("Paystack isn't set up (PAYSTACK_SECRET_KEY), so nothing was sent.");
    return report;
  }

  for (const plan of plans) {
    const m = plan.marketer;
    const reference = newPayoutReference(m.code, opts.now);
    try {
      await store.createMarketerPayout({
        reference,
        marketer_code: m.code,
        amount_kobo: plan.amountKobo,
        booking_refs: plan.claims.map((c) => c.reference),
        status: "processing",
        trigger: opts.trigger,
        transfer_code: null,
        failure_reason: null,
      });
    } catch (err) {
      report.errors.push(`${m.code}: couldn't record the payout (${(err as Error).message}). Has the payouts migration been applied?`);
      continue;
    }

    const claimedRefs = await store.claimMarketerCommission(plan.claims, reference);
    const claimed = plan.claims.filter((c) => claimedRefs.includes(c.reference));
    const amountKobo = claimed.reduce((a, c) => a + c.commissionKobo, 0);
    if (!amountKobo) {
      await store.releaseMarketerCommission(reference);
      await store.updateMarketerPayout(reference, { status: "failed", failure_reason: "Already being paid by another run." });
      continue;
    }
    if (claimed.length !== plan.claims.length) {
      await store.updateMarketerPayout(reference, { amount_kobo: amountKobo, booking_refs: claimed.map((c) => c.reference) });
    }

    const reason = `PrimeMach commission ${m.code}, ${claimed.length} booking${claimed.length === 1 ? "" : "s"}`;
    let result: TransferResult | null = null;
    let sendError: string | null = null;
    try {
      result = await initiateTransfer(m.paystack_recipient_code as string, amountKobo, reference, reason);
    } catch (err) {
      sendError = (err as Error).message;
      // A timeout can hide a transfer that went through: ask Paystack before treating it as failed.
      try {
        result = await verifyTransfer(reference);
      } catch {
        await store.updateMarketerPayout(reference, {
          failure_reason: `Couldn't confirm with Paystack (${sendError}). Check this reference in the Paystack dashboard.`,
        });
        report.errors.push(`${m.code}: ${sendError}. Not sure if it went; left as processing. Check ${reference} in Paystack.`);
        continue;
      }
    }

    if (!result) {
      await store.releaseMarketerCommission(reference);
      await store.updateMarketerPayout(reference, { status: "failed", failure_reason: sendError ?? "Paystack has no such transfer." });
      report.errors.push(`${m.code}: ${sendError ?? "transfer not created"}. Will retry next run.`);
      continue;
    }

    const status = fromTransfer(result.status);
    const settled = await settleMarketerPayout(store, reference, status, {
      transferCode: result.transferCode,
      reason: status === "otp" ? "Paystack wants an OTP. Turn off OTP for transfers in Paystack settings, then finalise it there." : undefined,
      onPaid: opts.onPaid,
    });
    report.sent.push({
      code: m.code,
      name: m.name,
      reference,
      amountKobo,
      bookings: claimed.length,
      status: settled?.status ?? status,
      note: settled?.failure_reason ?? undefined,
    });
  }
  return report;
}

/**
 * Records a transfer's outcome (from the send itself or Paystack's transfer.* webhook).
 * Failed and reversed payouts free their bookings so the next run pays them again.
 */
export async function settleMarketerPayout(
  store: Store,
  reference: string,
  status: MarketerPayoutStatus,
  extra: { transferCode?: string; reason?: string; onPaid?: Notify } = {},
): Promise<MarketerPayout | null> {
  const payout = await store.getMarketerPayout(reference);
  if (!payout) return null;
  const before = payout.status;
  if (payout.status === status && !extra.transferCode) return payout; // webhook retries
  if (payout.status === "success" && status !== "reversed") return payout; // never step back from paid
  const patch: Partial<MarketerPayout> = { status };
  if (extra.transferCode) patch.transfer_code = extra.transferCode;
  if (extra.reason !== undefined) patch.failure_reason = extra.reason;
  if (status === "success" || status === "failed" || status === "reversed") patch.settled_at = new Date().toISOString();
  if (status === "failed" || status === "reversed") await store.releaseMarketerCommission(reference);
  const updated = await store.updateMarketerPayout(reference, patch);
  if (updated && status === "success" && before !== "success" && extra.onPaid) {
    const m = await store.getMarketer(updated.marketer_code);
    if (m) await extra.onPaid(m, updated).catch((err) => console.error("Marketer payout notice failed", err));
  }
  return updated;
}
