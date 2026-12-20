import { describe, expect, it } from "vitest";
import {
  activationWindow,
  calendar,
  computePerks,
  effectiveCommissionRate,
  endsAt,
  instantPayoutFee,
  isLive,
  machineStats,
  priceFor,
  rankListings,
  slugify,
} from "./growth";
import { quote } from "./pricing";
import type { Listing, Promotion } from "./types";

const NOW = new Date("2026-12-20T12:00:00Z");
const day = 86_400_000;
const iso = (offsetDays: number) => new Date(NOW.getTime() + offsetDays * day).toISOString();

const listing = (id: number, extra: Partial<Listing> = {}): Listing => ({
  id, owner_id: "o1", is_own_inventory: false, category_slug: "excavators", title: `Machine ${id}`, description: "",
  area: "Lekki", daily_rate_kobo: 100_000_00, equipment_value_kobo: 0, operator_available: false, operator_daily_kobo: 0,
  delivery_available: true, image_url: null, status: "active", created_at: iso(-60), ...extra,
});

const promo = (p: Partial<Promotion>): Promotion => ({
  id: crypto.randomUUID(), reference: "PMG-X", owner_id: "o1", listing_id: null, kind: "featured", quantity: 1,
  amount_kobo: 0, status: "active", keywords: null, headline: null, starts_at: iso(-1), ends_at: iso(6),
  payment_reference: null, paid_at: iso(-1), admin_note: null, created_at: iso(-1), ...p,
});

describe("prices and durations", () => {
  it("prices per unit and clamps quantity", () => {
    expect(priceFor("featured", 2)).toBe(15_000_00);
    expect(priceFor("sponsored", 1)).toBe(7 * 2_500_00); // minimum 7 days
    expect(priceFor("inspection", 1, "small_tools")).toBe(7_500_00);
  });
  it("ends weeks, months and one-off inspections at the right time", () => {
    expect(endsAt("featured", 2, NOW).toISOString()).toBe(iso(14));
    expect(endsAt("pro", 1, NOW).toISOString()).toBe("2027-01-20T12:00:00.000Z");
    expect(endsAt("inspection", 1, NOW).toISOString()).toBe("2027-12-20T12:00:00.000Z");
  });
  it("stacks a renewal after the one still running", () => {
    const running = promo({ kind: "pro", ends_at: iso(10) });
    const renewal = promo({ kind: "pro", status: "paid", starts_at: null, ends_at: null });
    const w = activationWindow(renewal, [running, renewal], NOW);
    expect(w.starts_at).toBe(iso(10));
  });
});

describe("perks", () => {
  it("only counts live, active purchases", () => {
    expect(isLive(promo({}), NOW)).toBe(true);
    expect(isLive(promo({ ends_at: iso(-0.5) }), NOW)).toBe(false);
    expect(isLive(promo({ status: "paid" }), NOW)).toBe(false);
  });
  it("fleet beats pro and lowers commission", () => {
    const perks = computePerks([promo({ kind: "pro" }), promo({ kind: "fleet" }), promo({ kind: "gold" })], NOW);
    const o = perks.owners.get("o1");
    expect(o?.plan).toBe("fleet");
    expect(o?.gold).toBe(true);
    expect(effectiveCommissionRate(0.12, "pro")).toBe(0.1);
    expect(effectiveCommissionRate(0.12, "fleet")).toBe(0.09);
    expect(effectiveCommissionRate(0.01, "fleet")).toBe(0);
  });
  it("Pro owners keep more of each rental", () => {
    const base = { dailyRateKobo: 100_000_00, days: 1, isOwnInventory: false, equipmentValueKobo: 0, damageWaiver: true, withOperator: false, operatorDailyKobo: 0 };
    const free = quote({ ...base, commissionRate: 0.12 });
    const pro = quote({ ...base, commissionRate: effectiveCommissionRate(0.12, "pro") });
    expect(pro.ownerPayoutKobo - free.ownerPayoutKobo).toBe(2_000_00);
  });
});

describe("ranking", () => {
  const ls = [listing(1), listing(2), listing(3, { owner_id: "o2" }), listing(4, { category_slug: "cranes" })];
  it("puts sponsored first only when the search matches its words", () => {
    const perks = computePerks([promo({ listing_id: 3, kind: "sponsored", keywords: "excavator lekki" })], NOW);
    expect(rankListings(ls, perks, { q: "excavator" })[0]).toEqual({ listing: ls[2], tag: "Sponsored" });
    expect(rankListings(ls, perks, { q: "crane" })[0].tag).toBeNull();
    expect(rankListings(ls, perks, {})[0].tag).toBeNull(); // not searching
  });
  it("pins category top picks, then featured, then Gold owners", () => {
    const perks = computePerks(
      [
        promo({ listing_id: 2, kind: "category_top" }),
        promo({ listing_id: 4, kind: "featured" }),
        promo({ owner_id: "o2", kind: "gold" }),
      ],
      NOW,
    );
    const ranked = rankListings(ls, perks, { category: "excavators" });
    expect(ranked.map((r) => [r.listing.id, r.tag])).toEqual([[2, "Top pick"], [4, "Featured"], [3, null], [1, null]]);
  });
});

describe("owner tools", () => {
  it("charges 2% for instant payout with a ₦500 minimum", () => {
    expect(instantPayoutFee(1_000_000_00)).toBe(20_000_00);
    expect(instantPayoutFee(10_000_00)).toBe(500_00);
    expect(instantPayoutFee(0)).toBe(0);
  });
  it("works out use and idle machines", () => {
    const stats = machineStats(
      [listing(1), listing(2)],
      [{ listing_id: 1, start_date: iso(-10).slice(0, 10), days: 6, status: "returned", owner_payout_kobo: 500_00, paid_at: iso(-10), created_at: iso(-11) }],
      NOW,
    );
    expect(stats[0].bookedDays).toBe(6);
    expect(stats[0].idle).toBe(false);
    expect(stats[1].idle).toBe(true);
  });
  it("marks booked days on the calendar", () => {
    const cal = calendar([listing(1)], [{ listing_id: 1, start_date: "2026-12-21", days: 2, status: "paid", reference: "PM-A" }], "2026-12-20", 5);
    expect(cal.rows[0].cells).toEqual([null, "PM-A", "PM-A", null, null]);
  });
  it("makes storefront addresses", () => {
    expect(slugify("Demo Plant Hire Ltd.")).toBe("demo-plant-hire-ltd");
  });
});
