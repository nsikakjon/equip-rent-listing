import type { Booking, Listing, Marketer, Owner, Promotion } from "../types";

/** Bookings where the renter has paid (money has come in). */
export const PAID_STATUSES: Booking["status"][] = ["paid", "on_hire", "returned", "payout_released"];
export const isPaid = (b: Booking) => PAID_STATUSES.includes(b.status);

export interface MarketerRow {
  code: string;
  name: string;
  known: boolean; // false when a code was used that isn't in the marketers table (typo or not set up yet)
  rate: number;
  listings: number;
  listingsLive: number;
  listingsPending: number;
  bookings: number;
  paidBookings: number;
  paidRentalKobo: number;
  /** rate × rental value on paid bookings credited to them. */
  earnedKobo: number;
  /** Listings and bookings from the last 30 days. */
  listings30d: number;
  paidBookings30d: number;
}

export interface RenterRow {
  phone: string;
  name: string;
  email: string | null;
  bookings: number;
  paidBookings: number;
  spentKobo: number;
  channels: string[];
  firstAt: string;
  lastAt: string;
  marketerCode: string | null;
}

export interface DashboardStats {
  listings: { total: number; active: number; pending: number; paused: number; viaMarketers: number };
  owners: { total: number; verified: number; withBank: number };
  bookings: {
    total: number;
    byStatus: Record<Booking["status"], number>;
    web: number;
    whatsapp: number;
    viaMarketers: number;
    /** Share of booking requests that were paid. */
    conversion: number;
  };
  money: {
    /** Everything renters have paid (rental, fees, waiver, deposit). */
    collectedKobo: number;
    /** PrimeMach's own revenue: commission + renter service fee + waiver. */
    revenueKobo: number;
    commissionKobo: number;
    serviceFeeKobo: number;
    waiverKobo: number;
    /** Owner money we're holding: paid but not yet released. */
    payoutsDueKobo: number;
    payoutsReleasedKobo: number;
    depositsHeldKobo: number;
    marketerEarnedKobo: number;
    /** Instant payout fees kept. */
    payoutFeesKobo: number;
    /** Paid owner products: featured spots, plans, badges, inspections... */
    growthKobo: number;
    deliveryMarginKobo: number;
  };
  last30d: { listings: number; bookings: number; paidBookings: number; collectedKobo: number; revenueKobo: number };
  marketers: MarketerRow[];
  renters: RenterRow[];
}

const DAY = 24 * 60 * 60 * 1000;

export function computeStats(
  listings: Listing[],
  bookings: Booking[],
  owners: Owner[],
  marketers: Marketer[],
  now: Date = new Date(),
  promotions: Promotion[] = [],
): DashboardStats {
  const since = now.getTime() - 30 * DAY;
  const recent = (iso: string | null | undefined) => Boolean(iso) && new Date(iso as string).getTime() >= since;
  const paid = bookings.filter(isPaid);
  const deliveryMargin = (b: Booking) =>
    b.delivery_kobo != null && b.delivery_cost_kobo != null ? Math.max(0, b.delivery_kobo - b.delivery_cost_kobo) : 0;
  const revenue = (b: Booking) =>
    b.commission_kobo + b.service_fee_kobo + b.waiver_kobo + (b.payout_fee_kobo ?? 0) + deliveryMargin(b);
  const paidPromos = promotions.filter((p) => p.paid_at && p.status !== "cancelled" && p.amount_kobo > 0);
  const collected = (b: Booking) => b.total_due_kobo; // what went through Paystack (delivery is settled separately)

  const byStatus = {
    requested: 0, confirmed: 0, paid: 0, on_hire: 0, returned: 0, payout_released: 0, cancelled: 0,
  } as Record<Booking["status"], number>;
  for (const b of bookings) byStatus[b.status]++;

  // Marketers: start with the known ones, then add any unknown codes seen on listings or bookings.
  const rows = new Map<string, MarketerRow>();
  const row = (code: string): MarketerRow => {
    let r = rows.get(code);
    if (!r) {
      const m = marketers.find((x) => x.code === code);
      r = {
        code,
        name: m?.name ?? "Unknown code",
        known: Boolean(m),
        rate: m?.commission_rate ?? 0,
        listings: 0, listingsLive: 0, listingsPending: 0,
        bookings: 0, paidBookings: 0, paidRentalKobo: 0, earnedKobo: 0,
        listings30d: 0, paidBookings30d: 0,
      };
      rows.set(code, r);
    }
    return r;
  };
  for (const m of marketers) row(m.code);
  for (const l of listings) {
    if (!l.marketer_code) continue;
    const r = row(l.marketer_code);
    r.listings++;
    if (l.status === "active") r.listingsLive++;
    if (l.status === "pending") r.listingsPending++;
    if (recent(l.created_at)) r.listings30d++;
  }
  for (const b of bookings) {
    if (!b.marketer_code) continue;
    const r = row(b.marketer_code);
    r.bookings++;
    if (isPaid(b)) {
      r.paidBookings++;
      r.paidRentalKobo += b.rental_kobo;
      r.earnedKobo += b.marketer_commission_kobo ?? Math.round(b.rental_kobo * r.rate);
      if (recent(b.paid_at ?? b.created_at)) r.paidBookings30d++;
    }
  }

  // Renters: one profile per phone number, across web and WhatsApp.
  const renters = new Map<string, RenterRow>();
  for (const b of [...bookings].sort((x, y) => x.created_at.localeCompare(y.created_at))) {
    let r = renters.get(b.renter_phone);
    if (!r) {
      r = {
        phone: b.renter_phone, name: b.renter_name, email: b.renter_email, bookings: 0, paidBookings: 0, spentKobo: 0,
        channels: [], firstAt: b.created_at, lastAt: b.created_at, marketerCode: b.marketer_code ?? null,
      };
      renters.set(b.renter_phone, r);
    }
    r.name = b.renter_name || r.name;
    r.email = b.renter_email || r.email;
    r.bookings++;
    r.lastAt = b.created_at;
    if (!r.channels.includes(b.channel)) r.channels.push(b.channel);
    if (isPaid(b)) {
      r.paidBookings++;
      r.spentKobo += collected(b);
    }
  }

  const sum = (xs: Booking[], f: (b: Booking) => number) => xs.reduce((a, b) => a + f(b), 0);
  const heldStatuses: Booking["status"][] = ["paid", "on_hire", "returned"];
  const held = paid.filter((b) => heldStatuses.includes(b.status));
  const ownerHeld = held.filter((b) => !b.payout_reference); // instant payouts have already left
  const marketerRows = [...rows.values()].sort((a, b) => b.paidRentalKobo - a.paidRentalKobo || b.listings - a.listings);

  return {
    listings: {
      total: listings.length,
      active: listings.filter((l) => l.status === "active").length,
      pending: listings.filter((l) => l.status === "pending").length,
      paused: listings.filter((l) => l.status === "paused").length,
      viaMarketers: listings.filter((l) => l.marketer_code).length,
    },
    owners: {
      total: owners.length,
      verified: owners.filter((o) => o.verified).length,
      withBank: owners.filter((o) => o.account_number).length,
    },
    bookings: {
      total: bookings.length,
      byStatus,
      web: bookings.filter((b) => b.channel === "web").length,
      whatsapp: bookings.filter((b) => b.channel === "whatsapp").length,
      viaMarketers: bookings.filter((b) => b.marketer_code).length,
      conversion: bookings.length ? paid.length / bookings.length : 0,
    },
    money: {
      collectedKobo: sum(paid, collected),
      revenueKobo: sum(paid, revenue) + paidPromos.reduce((a, p) => a + p.amount_kobo, 0),
      commissionKobo: sum(paid, (b) => b.commission_kobo),
      serviceFeeKobo: sum(paid, (b) => b.service_fee_kobo),
      waiverKobo: sum(paid, (b) => b.waiver_kobo),
      payoutsDueKobo: sum(ownerHeld, (b) => b.owner_payout_kobo),
      payoutsReleasedKobo: sum(
        paid.filter((b) => b.status === "payout_released" || b.payout_reference),
        (b) => b.owner_payout_kobo - (b.payout_fee_kobo ?? 0),
      ),
      depositsHeldKobo: sum(held, (b) => b.deposit_kobo),
      marketerEarnedKobo: marketerRows.reduce((a, r) => a + r.earnedKobo, 0),
      payoutFeesKobo: sum(paid, (b) => b.payout_fee_kobo ?? 0),
      growthKobo: paidPromos.reduce((a, p) => a + p.amount_kobo, 0),
      deliveryMarginKobo: sum(paid, deliveryMargin),
    },
    last30d: {
      listings: listings.filter((l) => recent(l.created_at)).length,
      bookings: bookings.filter((b) => recent(b.created_at)).length,
      paidBookings: paid.filter((b) => recent(b.paid_at ?? b.created_at)).length,
      collectedKobo: sum(paid.filter((b) => recent(b.paid_at ?? b.created_at)), collected),
      revenueKobo:
        sum(paid.filter((b) => recent(b.paid_at ?? b.created_at)), revenue) +
        paidPromos.filter((p) => recent(p.paid_at)).reduce((a, p) => a + p.amount_kobo, 0),
    },
    marketers: marketerRows,
    renters: [...renters.values()].sort((a, b) => b.lastAt.localeCompare(a.lastAt)),
  };
}
