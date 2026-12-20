import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { createMemoryStore } from "./store/memory";
import type { Store } from "./store/types";
import type { Booking, Marketer, NewBookingInput } from "./types";
import { marketerLedger, newPayoutReference, planMarketerPayouts, runMarketerPayouts, settleMarketerPayout } from "./marketer-payouts";

vi.mock("./paystack", () => ({
  paystackConfigured: () => true,
  initiateTransfer: vi.fn(),
  verifyTransfer: vi.fn(),
}));
import { initiateTransfer, verifyTransfer } from "./paystack";

const tunde: Marketer = {
  code: "LEKKI1", name: "Tunde", phone: "2348000000002", area: "Lekki", commission_rate: 0.03, active: true,
  paystack_recipient_code: "RCP_test", created_at: "2026-12-01T00:00:00Z",
};

const input = (p: Partial<NewBookingInput> = {}): NewBookingInput => ({
  reference: `PM-${Math.random().toString(36).slice(2, 8).toUpperCase()}`, listing_id: 1, channel: "web", renter_name: "Ada Obi",
  renter_phone: "2348011111111", renter_email: null, site_address: "", start_date: "2026-12-20", days: 2, with_operator: false,
  wants_delivery: false, damage_waiver: false, rental_kobo: 1_000_000_00, operator_kobo: 0, service_fee_kobo: 0, waiver_kobo: 0,
  deposit_kobo: 0, commission_kobo: 0, owner_payout_kobo: 0, total_due_kobo: 1_000_000_00, marketer_code: "LEKKI1", ...p,
});

async function seed(store: Store, status: Booking["status"], p: Partial<NewBookingInput> = {}) {
  const b = await store.createBooking(input(p));
  return (await store.updateBooking(b.reference, { status, paid_at: "2026-12-15T00:00:00Z" })) as Booking;
}

let store: Store;
beforeEach(async () => {
  store = createMemoryStore();
  await store.upsertMarketer(tunde);
  vi.mocked(initiateTransfer).mockReset();
  vi.mocked(verifyTransfer).mockReset();
});
afterEach(() => vi.unstubAllEnvs());

describe("marketer payouts", () => {
  it("pays only finished hires, at the marketer's rate, once", async () => {
    const done = await seed(store, "returned");
    await seed(store, "on_hire");
    await seed(store, "requested");
    vi.mocked(initiateTransfer).mockImplementation(async (_r, _a, reference) => ({ reference, status: "pending", transferCode: "TRF_1" }));

    const r = await runMarketerPayouts(store, { trigger: "auto" });
    expect(r.errors).toEqual([]);
    expect(r.sent).toHaveLength(1);
    expect(r.sent[0].amountKobo).toBe(30_000_00); // 3% of ₦1m
    expect(vi.mocked(initiateTransfer).mock.calls[0][1]).toBe(30_000_00);
    expect((await store.getBookingByReference(done.reference))?.marketer_payout_ref).toBe(r.sent[0].reference);

    // A second run finds nothing new to pay.
    const again = await runMarketerPayouts(store, { trigger: "auto" });
    expect(again.sent).toHaveLength(0);
    expect(initiateTransfer).toHaveBeenCalledTimes(1);

    // The webhook confirms it, and the ledger shows it as paid.
    const onPaid = vi.fn(async () => {});
    await settleMarketerPayout(store, r.sent[0].reference, "success", { onPaid });
    expect(onPaid).toHaveBeenCalledTimes(1);
    const ledger = marketerLedger(tunde, await store.listBookings(), await store.listMarketerPayouts());
    expect(ledger.paidKobo).toBe(30_000_00);
    expect(ledger.waitingKobo).toBe(30_000_00);
    expect(ledger.readyKobo).toBe(0);
  });

  it("frees the bookings of a failed transfer so the next run retries", async () => {
    await seed(store, "returned");
    vi.mocked(initiateTransfer).mockImplementation(async (_r, _a, reference) => ({ reference, status: "pending" }));
    const r = await runMarketerPayouts(store, { trigger: "auto" });
    await settleMarketerPayout(store, r.sent[0].reference, "failed", { reason: "bank down" });
    expect(marketerLedger(tunde, await store.listBookings(), await store.listMarketerPayouts()).readyKobo).toBe(30_000_00);
    const retry = await runMarketerPayouts(store, { trigger: "auto" });
    expect(retry.sent).toHaveLength(1);
    expect(retry.sent[0].reference).not.toBe(r.sent[0].reference);
  });

  it("doesn't free bookings when it can't tell whether a transfer went", async () => {
    await seed(store, "returned");
    vi.mocked(initiateTransfer).mockRejectedValue(new Error("timeout"));
    vi.mocked(verifyTransfer).mockRejectedValue(new Error("timeout"));
    const r = await runMarketerPayouts(store, { trigger: "auto" });
    expect(r.errors[0]).toMatch(/Not sure/);
    expect(marketerLedger(tunde, await store.listBookings(), await store.listMarketerPayouts()).sendingKobo).toBe(30_000_00);
  });

  it("treats a lost request that Paystack did receive as sent", async () => {
    await seed(store, "returned");
    vi.mocked(initiateTransfer).mockRejectedValue(new Error("socket hang up"));
    vi.mocked(verifyTransfer).mockImplementation(async (reference) => ({ reference, status: "success" }));
    const r = await runMarketerPayouts(store, { trigger: "auto" });
    expect(r.sent[0].status).toBe("success");
  });

  it("holds back small balances, missing bank accounts and dry runs", async () => {
    const small = await seed(store, "returned", { rental_kobo: 10_000_00 }); // ₦300 commission
    let plan = planMarketerPayouts([tunde], await store.listBookings(), [], { minKobo: 2_000_00 });
    expect(plan.plans).toHaveLength(0);
    expect(plan.skipped[0].reason).toMatch(/minimum/);
    // Pay now for one marketer ignores the minimum.
    plan = planMarketerPayouts([tunde], await store.listBookings(), [], { minKobo: 2_000_00, only: "LEKKI1" });
    expect(plan.plans[0].claims.map((c) => c.reference)).toEqual([small.reference]);

    plan = planMarketerPayouts([{ ...tunde, paystack_recipient_code: null }], await store.listBookings(), [], { minKobo: 0 });
    expect(plan.skipped[0].reason).toMatch(/bank/);

    await seed(store, "returned");
    const dry = await runMarketerPayouts(store, { trigger: "auto", dryRun: true });
    expect(dry.planned[0].amountKobo).toBe(30_300_00);
    expect(initiateTransfer).not.toHaveBeenCalled();
  });

  it("makes Paystack-safe references", () => {
    const ref = newPayoutReference("LEKKI1", new Date("2026-12-21T08:00:00Z"));
    expect(ref).toMatch(/^[a-z0-9_-]{16,50}$/);
    expect(ref.startsWith("mkt_lekki1_20261221_")).toBe(true);
  });
});
