import type { Booking, Category, Listing, ListingFilter, LoginCode, Marketer, MarketerPayout, Owner, Promotion } from "../types";
import type { Store } from "./types";
import { DEMO_CATEGORIES, DEMO_LISTINGS, DEMO_MARKETERS, DEMO_OWNERS, demoPromotions } from "./demo-data";

/**
 * In-process store seeded with demo data. Used when Supabase is not configured,
 * so the app runs locally and in tests with no setup. Data resets on restart.
 */
export function createMemoryStore(): Store {
  const categories: Category[] = structuredClone(DEMO_CATEGORIES);
  const owners: Owner[] = structuredClone(DEMO_OWNERS);
  const listings: Listing[] = structuredClone(DEMO_LISTINGS);
  const marketers: Marketer[] = structuredClone(DEMO_MARKETERS);
  const bookings: Booking[] = [];
  const promotions: Promotion[] = demoPromotions();
  const marketerPayouts: MarketerPayout[] = [];
  const sessions = new Map<string, Record<string, unknown>>();
  const loginCodes: LoginCode[] = [];
  // Demo photos live in memory as data URLs, so they vanish on restart like everything else here.
  const photos = new Map<string, string>();
  let nextListingId = Math.max(0, ...listings.map((l) => l.id)) + 1;

  const matches = (l: Listing, f: ListingFilter) => {
    if (l.status !== "active") return false;
    if (f.category && l.category_slug !== f.category) return false;
    if (f.area && !l.area.toLowerCase().includes(f.area.toLowerCase())) return false;
    if (f.q) {
      const hay = `${l.title} ${l.description} ${l.category_slug}`.toLowerCase();
      if (!f.q.toLowerCase().split(/\s+/).every((w) => hay.includes(w))) return false;
    }
    return true;
  };

  return {
    kind: "memory",
    async listCategories() {
      return [...categories].sort((a, b) => a.sort_order - b.sort_order);
    },
    async getCategory(slug) {
      return categories.find((c) => c.slug === slug) ?? null;
    },
    async listListings(filter = {}, limit = 50) {
      return listings
        .filter((l) => matches(l, filter))
        .sort((a, b) => b.created_at.localeCompare(a.created_at))
        .slice(0, limit);
    },
    async getListing(id) {
      return listings.find((l) => l.id === id) ?? null;
    },
    async getOwner(id) {
      return owners.find((o) => o.id === id) ?? null;
    },
    async createListing(input) {
      let owner = owners.find((o) => o.phone === input.owner.phone);
      if (!owner) {
        owner = {
          id: crypto.randomUUID(),
          name: input.owner.name,
          business_name: input.owner.business_name ?? null,
          phone: input.owner.phone,
          email: input.owner.email ?? null,
          verified: false,
          created_at: new Date().toISOString(),
        };
        owners.push(owner);
      }
      const listing: Listing = {
        id: nextListingId++,
        owner_id: owner.id,
        is_own_inventory: false,
        category_slug: input.category_slug,
        title: input.title,
        description: input.description,
        area: input.area,
        daily_rate_kobo: input.daily_rate_kobo,
        equipment_value_kobo: input.equipment_value_kobo,
        operator_available: input.operator_available,
        operator_daily_kobo: input.operator_daily_kobo,
        delivery_available: input.delivery_available,
        image_url: null,
        status: "pending",
        marketer_code: input.marketer_code ?? null,
        source: input.source ?? "web",
        admin_note: null,
        created_at: new Date().toISOString(),
      };
      listings.push(listing);
      return listing;
    },
    async createBooking(input) {
      const booking: Booking = {
        ...input,
        id: crypto.randomUUID(),
        delivery_kobo: null,
        status: "requested",
        payment_provider: null,
        payment_reference: null,
        paid_at: null,
        marketer_code: input.marketer_code ?? null,
        payout_reference: null,
        payout_at: null,
        payout_fee_kobo: 0,
        delivery_cost_kobo: null,
        created_at: new Date().toISOString(),
      };
      bookings.push(booking);
      return booking;
    },
    async getBookingByReference(reference) {
      return bookings.find((b) => b.reference === reference) ?? null;
    },
    async latestBookingForPhone(phone) {
      return [...bookings].reverse().find((b) => b.renter_phone === phone) ?? null;
    },
    async updateBooking(reference, patch) {
      const b = bookings.find((x) => x.reference === reference);
      if (!b) return null;
      Object.assign(b, patch);
      return b;
    },
    async getSession(phone) {
      return sessions.get(phone) ?? {};
    },
    async setSession(phone, state) {
      sessions.set(phone, state);
    },
    async listAllListings(limit = 1000) {
      return [...listings].sort((a, b) => b.created_at.localeCompare(a.created_at)).slice(0, limit);
    },
    async updateListing(id, patch) {
      const l = listings.find((x) => x.id === id);
      if (!l) return null;
      Object.assign(l, patch);
      return l;
    },
    async listOwners() {
      return [...owners];
    },
    async updateOwner(id, patch) {
      const o = owners.find((x) => x.id === id);
      if (!o) return null;
      Object.assign(o, patch);
      return o;
    },
    async listBookings(limit = 2000) {
      return [...bookings].reverse().slice(0, limit);
    },
    async listMarketers() {
      return [...marketers].sort((a, b) => a.name.localeCompare(b.name));
    },
    async getMarketer(code) {
      return marketers.find((m) => m.code === code) ?? null;
    },
    async upsertMarketer(m) {
      const existing = marketers.find((x) => x.code === m.code);
      if (existing) {
        Object.assign(existing, m);
        return existing;
      }
      const created: Marketer = { ...m, created_at: m.created_at ?? new Date().toISOString() };
      marketers.push(created);
      return created;
    },
    async getMarketerByToken(token) {
      return (token && marketers.find((m) => m.portal_token === token)) || null;
    },
    async listMarketerPayouts(filter = {}) {
      return marketerPayouts
        .filter((p) => !filter.code || p.marketer_code === filter.code)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getMarketerPayout(reference) {
      return marketerPayouts.find((p) => p.reference === reference) ?? null;
    },
    async createMarketerPayout(p) {
      if (marketerPayouts.some((x) => x.reference === p.reference)) throw new Error(`Payout ${p.reference} already exists`);
      const row: MarketerPayout = { settled_at: null, ...p, created_at: new Date().toISOString() };
      marketerPayouts.push(row);
      return row;
    },
    async updateMarketerPayout(reference, patch) {
      const p = marketerPayouts.find((x) => x.reference === reference);
      if (!p) return null;
      Object.assign(p, patch);
      return p;
    },
    async claimMarketerCommission(claims, payoutRef) {
      const claimed: string[] = [];
      for (const c of claims) {
        const b = bookings.find((x) => x.reference === c.reference);
        if (!b || b.marketer_payout_ref) continue;
        b.marketer_payout_ref = payoutRef;
        b.marketer_commission_kobo = c.commissionKobo;
        claimed.push(c.reference);
      }
      return claimed;
    },
    async releaseMarketerCommission(payoutRef) {
      for (const b of bookings) {
        if (b.marketer_payout_ref === payoutRef) {
          b.marketer_payout_ref = null;
          b.marketer_commission_kobo = null;
        }
      }
    },
    async getOwnerByPhone(phone) {
      return owners.find((o) => o.phone === phone) ?? null;
    },
    async getOwnerByToken(token) {
      return (token && owners.find((o) => o.portal_token === token)) || null;
    },
    async getOwnerBySlug(slug) {
      return owners.find((o) => o.slug === slug) ?? null;
    },
    async listPromotions(filter = {}) {
      return promotions
        .filter((p) => !filter.ownerId || p.owner_id === filter.ownerId)
        .sort((a, b) => b.created_at.localeCompare(a.created_at));
    },
    async getPromotion(reference) {
      return promotions.find((p) => p.reference === reference) ?? null;
    },
    async createPromotion(input) {
      const p: Promotion = {
        id: crypto.randomUUID(),
        status: "awaiting_payment",
        starts_at: null,
        ends_at: null,
        payment_reference: null,
        paid_at: null,
        admin_note: null,
        created_at: new Date().toISOString(),
        ...input,
      };
      promotions.push(p);
      return p;
    },
    async updatePromotion(reference, patch) {
      const p = promotions.find((x) => x.reference === reference);
      if (!p) return null;
      Object.assign(p, patch);
      return p;
    },
    async getOwnerByEmail(email) {
      const e = email.trim().toLowerCase();
      return owners.find((o) => o.email?.toLowerCase() === e) ?? null;
    },
    async listBookingsForRenter({ phone, email }) {
      const e = email?.toLowerCase();
      return [...bookings]
        .reverse()
        .filter((b) => (phone && b.renter_phone === phone) || (e && b.renter_email?.toLowerCase() === e));
    },
    async createLoginCode(input) {
      const c: LoginCode = { ...input, id: crypto.randomUUID(), attempts: 0, used_at: null, created_at: new Date().toISOString() };
      loginCodes.push(c);
      return c;
    },
    async recentLoginCodes(phone, sinceIso) {
      return loginCodes.filter((c) => c.phone === phone && c.created_at >= sinceIso).reverse();
    },
    async updateLoginCode(id, patch) {
      const c = loginCodes.find((x) => x.id === id);
      if (c) Object.assign(c, patch);
    },
    async savePhoto(path, bytes, contentType) {
      const url = `data:${contentType};base64,${Buffer.from(bytes).toString("base64")}`;
      photos.set(path, url);
      return url;
    },
    async deletePhoto() {},
  };
}
