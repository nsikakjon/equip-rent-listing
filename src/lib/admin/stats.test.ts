import { describe, expect, it } from "vitest";
import type { Booking, Listing, Marketer, Owner } from "../types";
import { computeStats } from "./stats";
import { normalizeMarketerCode } from "../referral";

const now = new Date("2026-12-19T12:00:00Z");
const listing = (id: number, p: Partial<Listing> = {}): Listing => ({
  id, owner_id: "o1", is_own_inventory: false, category_slug: "excavators", title: `L${id}`, description: "", area: "Lekki",
  daily_rate_kobo: 100_00, equipment_value_kobo: 0, operator_available: false, operator_daily_kobo: 0,
  delivery_available: true, image_url: null, status: "active", created_at: "2026-12-10T00:00:00Z", ...p,
});
const booking = (ref: string, p: Partial<Booking> = {}): Booking => ({
  id: ref, reference: ref, listing_id: 1, channel: "web", renter_name: "Ada", renter_phone: "2348011111111", renter_email: null,
  site_address: "", start_date: "2026-12-20", days: 2, with_operator: false, wants_delivery: false, damage_waiver: true,
  rental_kobo: 1_000_000, operator_kobo: 0, service_fee_kobo: 50_000, waiver_kobo: 100_000, deposit_kobo: 20_000,
  delivery_kobo: null, commission_kobo: 120_000, owner_payout_kobo: 880_000, total_due_kobo: 1_170_000, status: "requested",
  payment_provider: null, payment_reference: null, paid_at: null, created_at: "2026-12-11T00:00:00Z", ...p,
});
const owners: Owner[] = [{ id: "o1", name: "Yard", business_name: null, phone: "2348000000001", email: null, verified: true }];
const marketers: Marketer[] = [
  { code: "LEKKI1", name: "Tunde", phone: null, area: "Lekki", commission_rate: 0.03, active: true, created_at: "2026-12-01T00:00:00Z" },
];

describe("computeStats", () => {
  const s = computeStats(
    [listing(1, { marketer_code: "LEKKI1" }), listing(2, { status: "pending", marketer_code: "TYPO" }), listing(3)],
    [
      booking("A", { status: "paid", marketer_code: "LEKKI1", paid_at: "2026-12-12T00:00:00Z" }),
      booking("B", { status: "payout_released", channel: "whatsapp", paid_at: "2026-10-01T00:00:00Z", created_at: "2026-10-01T00:00:00Z" }),
      booking("C", { status: "cancelled", renter_phone: "2348022222222" }),
    ],
    owners,
    marketers,
    now,
  );

  it("counts money only from paid bookings", () => {
    expect(s.money.collectedKobo).toBe(2 * 1_170_000);
    expect(s.money.revenueKobo).toBe(2 * (120_000 + 50_000 + 100_000));
    expect(s.money.payoutsDueKobo).toBe(880_000);
    expect(s.money.payoutsReleasedKobo).toBe(880_000);
    expect(s.money.depositsHeldKobo).toBe(20_000);
    expect(s.last30d.paidBookings).toBe(1);
  });

  it("credits marketers and flags unknown codes", () => {
    const lekki = s.marketers.find((m) => m.code === "LEKKI1")!;
    expect(lekki.listings).toBe(1);
    expect(lekki.paidBookings).toBe(1);
    expect(lekki.earnedKobo).toBe(30_000); // 3% of ₦10,000 rental
    const typo = s.marketers.find((m) => m.code === "TYPO")!;
    expect(typo.known).toBe(false);
    expect(typo.listingsPending).toBe(1);
  });

  it("builds one renter profile per phone across channels", () => {
    expect(s.renters).toHaveLength(2);
    const ada = s.renters.find((r) => r.phone === "2348011111111")!;
    expect(ada.bookings).toBe(2);
    expect(ada.channels.sort()).toEqual(["web", "whatsapp"]);
  });
});

describe("normalizeMarketerCode", () => {
  it("uppercases and strips spaces", () => {
    expect(normalizeMarketerCode(" lekki-1 ")).toBe("LEKKI1");
    expect(normalizeMarketerCode("x")).toBeNull();
    expect(normalizeMarketerCode(undefined)).toBeNull();
  });
});
