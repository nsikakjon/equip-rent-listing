/**
 * Paid owner products, modelled on what big marketplaces sell to their sellers:
 *  - Visibility: featured listings, top spot in a category, sponsored search, homepage banners (Alibaba, Amazon, Coupang).
 *  - Trust: Verified Gold badge (Alibaba Gold Supplier), inspection and certification.
 *  - Subscriptions: Owner Pro and Fleet plans with lower commission, a storefront and a calendar (EquipmentShare, Klarx).
 *  - Services: GPS tracker rental, instant payout.
 * Prices are a starting point in naira. Change them here; bookings and purchases freeze the price they were made at.
 * All amounts are integer kobo.
 */
import type { CategoryKind, Listing, Owner, ProductKind, Promotion } from "./types";

export type Unit = "day" | "week" | "month" | "year" | "once";

export interface Product {
  kind: ProductKind;
  name: string;
  /** One line for owners. */
  blurb: string;
  /** What the renter or owner sees in return, for the pricing page. */
  perks: string[];
  unit: Unit;
  /** Price per unit. For inspection the price depends on the category (see priceFor). */
  priceKobo: number;
  /** Bought for one listing (true) or for the whole owner account (false). */
  perListing: boolean;
  /** Needs PrimeMach to act before it goes live (an inspection visit, a tracker install, a banner check). */
  needsReview: boolean;
  /** Smallest and largest quantity in one purchase. */
  min: number;
  max: number;
  group: "visibility" | "trust" | "plans" | "services";
}

const N = (naira: number) => naira * 100;

export const PRODUCTS: Record<ProductKind, Product> = {
  featured: {
    kind: "featured", group: "visibility", name: "Featured listing",
    blurb: "Shown on the homepage, the Featured page and first in browse, with a Featured tag.",
    perks: ["Homepage and Featured page", "First in browse results", "Featured tag on the listing"],
    unit: "week", priceKobo: N(7_500), perListing: true, needsReview: false, min: 1, max: 12,
  },
  category_top: {
    kind: "category_top", group: "visibility", name: "Top of category",
    blurb: "Pinned to the top of its category page, e.g. the first excavator renters see.",
    perks: ["Pinned first in its category", "Top pick tag"],
    unit: "week", priceKobo: N(12_000), perListing: true, needsReview: false, min: 1, max: 12,
  },
  sponsored: {
    kind: "sponsored", group: "visibility", name: "Sponsored search",
    blurb: "Shows first when renters search words you choose, like \"excavator Lekki\".",
    perks: ["First in matching searches", "You pick the search words", "Sponsored tag"],
    unit: "day", priceKobo: N(2_500), perListing: true, needsReview: false, min: 7, max: 90,
  },
  banner: {
    kind: "banner", group: "visibility", name: "Homepage banner",
    blurb: "A banner with your headline on the app's front page. Good for seasonal promos.",
    perks: ["Your headline on the front page", "Links to your storefront", "Checked by us before it goes live"],
    unit: "week", priceKobo: N(60_000), perListing: false, needsReview: true, min: 1, max: 8,
  },
  gold: {
    kind: "gold", group: "trust", name: "Verified Gold",
    blurb: "A yearly Gold badge after we visit your yard and check your papers and machines.",
    perks: ["Gold badge on every listing", "Yard visit and document check", "Ranked ahead of unverified owners"],
    unit: "year", priceKobo: N(75_000), perListing: false, needsReview: true, min: 1, max: 1,
  },
  pro: {
    kind: "pro", group: "plans", name: "Owner Pro",
    blurb: "Lower commission, unlimited listings, your own storefront page and a booking calendar.",
    perks: ["2 points off commission (12% becomes 10%)", "Unlimited listings", "Storefront page", "Booking calendar"],
    unit: "month", priceKobo: N(15_000), perListing: false, needsReview: false, min: 1, max: 12,
  },
  fleet: {
    kind: "fleet", group: "plans", name: "Fleet",
    blurb: "Everything in Pro plus fleet stats and idle-machine alerts, for owners with 5 or more machines.",
    perks: ["Everything in Pro", "3 points off commission (12% becomes 9%)", "Earnings and use per machine", "Idle-machine alerts"],
    unit: "month", priceKobo: N(45_000), perListing: false, needsReview: false, min: 1, max: 12,
  },
  inspection: {
    kind: "inspection", group: "trust", name: "Inspection and certification",
    blurb: "We inspect the machine, take photos and check the operator. Certified for 12 months.",
    perks: ["Inspected badge for 12 months", "Photo report", "Operator check"],
    unit: "once", priceKobo: N(20_000), perListing: true, needsReview: true, min: 1, max: 1,
  },
  gps: {
    kind: "gps", group: "services", name: "GPS tracker",
    blurb: "We fit a tracker so you can see where your machine is while it's on hire.",
    perks: ["Tracker fitted by our partner", "Live location while on hire", "GPS tracked badge"],
    unit: "month", priceKobo: N(12_000), perListing: true, needsReview: true, min: 1, max: 12,
  },
};

export const PRODUCT_ORDER: ProductKind[] = ["featured", "category_top", "sponsored", "banner", "gold", "inspection", "pro", "fleet", "gps"];

/** Inspection costs less for small tools. */
export const INSPECTION_PRICE: Record<CategoryKind, number> = { heavy_plant: N(20_000), small_tools: N(7_500) };

/** Free owners may list this many machines; Pro and Fleet are unlimited. */
export const FREE_LISTING_LIMIT = 3;

/** Commission points taken off for each plan (0.02 = 12% becomes 10%). */
export const PLAN_COMMISSION_DISCOUNT = { free: 0, pro: 0.02, fleet: 0.03 } as const;

/** Instant payout: owner is paid once the machine is on hire instead of after return. */
export const INSTANT_PAYOUT = { rate: 0.02, minKobo: N(500) } as const;

/** A listing with no paid booking for this long gets an idle alert on the Fleet dashboard. */
export const IDLE_DAYS = 14;

export type Plan = keyof typeof PLAN_COMMISSION_DISCOUNT;

export const UNIT_LABEL: Record<Unit, [string, string]> = {
  day: ["day", "days"], week: ["week", "weeks"], month: ["month", "months"], year: ["year", "years"], once: ["one-off", "one-off"],
};

export function unitText(unit: Unit, n: number): string {
  if (unit === "once") return "one-off";
  return `${n} ${UNIT_LABEL[unit][n === 1 ? 0 : 1]}`;
}

export function priceFor(kind: ProductKind, quantity: number, categoryKind?: CategoryKind): number {
  const p = PRODUCTS[kind];
  const q = Math.min(p.max, Math.max(p.min, Math.floor(quantity)));
  const unit = kind === "inspection" ? INSPECTION_PRICE[categoryKind ?? "heavy_plant"] : p.priceKobo;
  return unit * q;
}

const DAY = 24 * 60 * 60 * 1000;

/** When a purchase that starts now ends. Inspections are certified for a year. */
export function endsAt(kind: ProductKind, quantity: number, start: Date): Date {
  const unit = PRODUCTS[kind].unit;
  const d = new Date(start);
  switch (unit) {
    case "day": return new Date(d.getTime() + quantity * DAY);
    case "week": return new Date(d.getTime() + quantity * 7 * DAY);
    case "month": d.setUTCMonth(d.getUTCMonth() + quantity); return d;
    case "year": d.setUTCFullYear(d.getUTCFullYear() + quantity); return d;
    case "once": d.setUTCFullYear(d.getUTCFullYear() + 1); return d;
  }
}

/**
 * Start and end for a purchase that has just been paid or approved. A renewal of
 * a plan, badge or listing boost that's still running starts when the old one ends.
 */
export function activationWindow(p: Promotion, all: Promotion[], now: Date = new Date()): { starts_at: string; ends_at: string } {
  const sameThing = all.filter(
    (x) => x.id !== p.id && x.kind === p.kind && x.owner_id === p.owner_id && x.listing_id === p.listing_id && isLive(x, now),
  );
  const latestEnd = Math.max(now.getTime(), ...sameThing.map((x) => new Date(x.ends_at as string).getTime()));
  const start = new Date(latestEnd);
  return { starts_at: start.toISOString(), ends_at: endsAt(p.kind, p.quantity, start).toISOString() };
}

export function isLive(p: Promotion, now: Date = new Date()): boolean {
  if (p.status !== "active" || !p.starts_at || !p.ends_at) return false;
  const t = now.getTime();
  return new Date(p.starts_at).getTime() <= t && new Date(p.ends_at).getTime() > t;
}

export interface OwnerPerks {
  plan: Plan;
  planEndsAt: string | null;
  gold: boolean;
  goldEndsAt: string | null;
  banner: Promotion | null;
}

export interface ListingPerks {
  featured: boolean;
  categoryTop: boolean;
  sponsored: Promotion | null;
  inspected: boolean;
  gps: boolean;
}

/** What each owner and listing has paid for and is live right now. */
export interface Perks {
  owners: Map<string, OwnerPerks>;
  listings: Map<number, ListingPerks>;
  live: Promotion[];
}

export const NO_OWNER_PERKS: OwnerPerks = { plan: "free", planEndsAt: null, gold: false, goldEndsAt: null, banner: null };
export const NO_LISTING_PERKS: ListingPerks = { featured: false, categoryTop: false, sponsored: null, inspected: false, gps: false };

export function computePerks(promotions: Promotion[], now: Date = new Date()): Perks {
  const live = promotions.filter((p) => isLive(p, now));
  const owners = new Map<string, OwnerPerks>();
  const listings = new Map<number, ListingPerks>();
  const later = (a: string | null, b: string | null) => (!a ? b : !b ? a : a > b ? a : b);
  for (const p of live) {
    const o = owners.get(p.owner_id) ?? { ...NO_OWNER_PERKS };
    if (p.kind === "fleet") {
      o.plan = "fleet";
      o.planEndsAt = later(o.planEndsAt, p.ends_at);
    } else if (p.kind === "pro") {
      if (o.plan !== "fleet") o.plan = "pro";
      o.planEndsAt = later(o.planEndsAt, p.ends_at);
    } else if (p.kind === "gold") {
      o.gold = true;
      o.goldEndsAt = later(o.goldEndsAt, p.ends_at);
    } else if (p.kind === "banner") {
      o.banner = o.banner ?? p;
    }
    owners.set(p.owner_id, o);

    if (p.listing_id != null) {
      const l = listings.get(p.listing_id) ?? { ...NO_LISTING_PERKS };
      if (p.kind === "featured") l.featured = true;
      if (p.kind === "category_top") l.categoryTop = true;
      if (p.kind === "sponsored") l.sponsored = p;
      if (p.kind === "inspection") l.inspected = true;
      if (p.kind === "gps") l.gps = true;
      listings.set(p.listing_id, l);
    }
  }
  return { owners, listings, live };
}

export const ownerPerks = (perks: Perks, ownerId: string | null | undefined): OwnerPerks =>
  (ownerId && perks.owners.get(ownerId)) || NO_OWNER_PERKS;
export const listingPerks = (perks: Perks, listingId: number): ListingPerks => perks.listings.get(listingId) || NO_LISTING_PERKS;

/** One paid homepage banner at a time, rotating daily when several are booked. */
export function todaysBanner(perks: Perks, now: Date = new Date()): Promotion | null {
  const banners = perks.live.filter((p) => p.kind === "banner" && p.headline);
  return banners.length ? banners[Math.floor(now.getTime() / DAY) % banners.length] : null;
}

/** The owner commission after their plan's discount. Never below zero. */
export function effectiveCommissionRate(categoryRate: number, plan: Plan): number {
  return Math.max(0, Math.round((categoryRate - PLAN_COMMISSION_DISCOUNT[plan]) * 10000) / 10000);
}

export function instantPayoutFee(payoutKobo: number): number {
  if (payoutKobo <= 0) return 0;
  return Math.min(payoutKobo, Math.max(INSTANT_PAYOUT.minKobo, Math.round(payoutKobo * INSTANT_PAYOUT.rate)));
}

export type PromoTag = "Sponsored" | "Top pick" | "Featured" | null;

export interface RankedListing {
  listing: Listing;
  tag: PromoTag;
}

const words = (s: string | null | undefined) => (s ?? "").toLowerCase().split(/[\s,]+/).filter((w) => w.length > 1);

/**
 * Orders browse and search results: sponsored listings that match the search first (up to 2),
 * then the category's top picks (up to 3), then featured listings, then Gold owners, then the rest.
 * Each paid tier only lifts listings that already match what the renter asked for.
 */
export function rankListings(
  listings: Listing[],
  perks: Perks,
  filter: { category?: string; q?: string; area?: string } = {},
): RankedListing[] {
  const used = new Set<number>();
  const out: RankedListing[] = [];
  const take = (l: Listing, tag: PromoTag) => {
    used.add(l.id);
    out.push({ listing: l, tag });
  };
  const searching = Boolean(filter.q || filter.area);
  const query = words(`${filter.q ?? ""} ${filter.area ?? ""}`);

  if (searching) {
    let n = 0;
    for (const l of listings) {
      const s = listingPerks(perks, l.id).sponsored;
      if (!s || n >= 2) continue;
      const kw = words(s.keywords);
      if (kw.length === 0 || kw.some((w) => query.some((q) => q.includes(w) || w.includes(q)))) {
        take(l, "Sponsored");
        n++;
      }
    }
  }
  if (filter.category) {
    let n = 0;
    for (const l of listings) {
      if (used.has(l.id) || n >= 3) continue;
      if (l.category_slug === filter.category && listingPerks(perks, l.id).categoryTop) {
        take(l, "Top pick");
        n++;
      }
    }
  }
  for (const l of listings) if (!used.has(l.id) && listingPerks(perks, l.id).featured) take(l, "Featured");
  for (const l of listings) if (!used.has(l.id) && ownerPerks(perks, l.owner_id).gold) take(l, null);
  for (const l of listings) if (!used.has(l.id)) take(l, null);
  return out;
}

/** Fleet dashboard numbers for one owner over the last `days` days. */
export interface MachineStats {
  listing: Listing;
  bookedDays: number;
  utilisation: number;
  earnedKobo: number;
  lastHireAt: string | null;
  idle: boolean;
}

export function machineStats(
  listings: Listing[],
  bookings: { listing_id: number; start_date: string; days: number; status: string; owner_payout_kobo: number; paid_at: string | null; created_at: string }[],
  now: Date = new Date(),
  days = 30,
): MachineStats[] {
  const windowStart = now.getTime() - days * DAY;
  const paidLike = new Set(["paid", "on_hire", "returned", "payout_released"]);
  return listings.map((l) => {
    const mine = bookings.filter((b) => b.listing_id === l.id && paidLike.has(b.status));
    let bookedDays = 0;
    for (const b of mine) {
      const s = new Date(b.start_date + "T00:00:00Z").getTime();
      const e = s + b.days * DAY;
      const overlap = Math.min(e, now.getTime()) - Math.max(s, windowStart);
      if (overlap > 0) bookedDays += Math.round(overlap / DAY);
    }
    bookedDays = Math.min(days, bookedDays);
    const earnedKobo = mine.reduce((a, b) => a + b.owner_payout_kobo, 0);
    const last = mine.map((b) => b.start_date).sort().at(-1) ?? null;
    const lastT = last ? new Date(last + "T00:00:00Z").getTime() : new Date(l.created_at).getTime();
    const idle = l.status === "active" && now.getTime() - lastT > IDLE_DAYS * DAY;
    return { listing: l, bookedDays, utilisation: bookedDays / days, earnedKobo, lastHireAt: last, idle };
  });
}

/** Booked days for each listing over the next `days` days, for the owner calendar. */
export function calendar(
  listings: Listing[],
  bookings: { listing_id: number; start_date: string; days: number; status: string; reference: string }[],
  fromIso: string,
  days = 28,
): { dates: string[]; rows: { listing: Listing; cells: (string | null)[] }[] } {
  const from = new Date(fromIso + "T00:00:00Z").getTime();
  const dates = Array.from({ length: days }, (_, i) => new Date(from + i * DAY).toISOString().slice(0, 10));
  const live = new Set(["confirmed", "paid", "on_hire", "returned"]);
  const rows = listings.map((l) => {
    const cells: (string | null)[] = dates.map(() => null);
    for (const b of bookings) {
      if (b.listing_id !== l.id || !live.has(b.status)) continue;
      const s = new Date(b.start_date + "T00:00:00Z").getTime();
      for (let i = 0; i < days; i++) {
        const t = from + i * DAY;
        if (t >= s && t < s + b.days * DAY) cells[i] = b.reference;
      }
    }
    return { listing: l, cells };
  });
  return { dates, rows };
}

/** Storefront address from a business name: "Demo Plant Hire Ltd" → "demo-plant-hire-ltd". */
export function slugify(raw: string): string {
  return raw.toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "").slice(0, 40);
}

export function newPromotionReference(): string {
  const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.getRandomValues(new Uint8Array(8));
  return "PMG-" + Array.from(bytes, (b) => alphabet[b % alphabet.length]).join("");
}

export function newPortalToken(): string {
  const bytes = crypto.getRandomValues(new Uint8Array(18));
  return Buffer.from(bytes).toString("base64url");
}

export const ownerDisplayName = (o: Pick<Owner, "name" | "business_name">) => o.business_name || o.name;
