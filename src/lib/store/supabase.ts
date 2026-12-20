import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import type { Booking, Category, Listing, LoginCode, Marketer, MarketerPayout, Owner, Promotion } from "../types";
import type { Store } from "./types";

// Postgres bigint comes back as number for values below 2^53, which covers any naira amount.
function must<T>(res: { data: T | null; error: { message: string } | null }): T {
  if (res.error) throw new Error(res.error.message);
  return res.data as T;
}

/** True when a table or column from a migration that hasn't been applied yet is missing. */
function missingSchema(error: { message: string; code?: string } | null): boolean {
  if (!error) return false;
  return ["42P01", "42703", "PGRST204", "PGRST205"].includes(error.code ?? "") || /does not exist|schema cache/i.test(error.message);
}

/** Public Supabase Storage bucket for owner photos (created by the logins-and-photos migration). */
export const PHOTO_BUCKET = "equip-photos";

/** Escapes LIKE wildcards so an email is matched literally (case-insensitively). */
const likeLiteral = (v: string) => v.replace(/[\\%_]/g, (c) => `\\${c}`);

/** Server-side store using the service role key. Never import this from client components. */
export function createSupabaseStore(url: string, serviceRoleKey: string): Store {
  const db: SupabaseClient = createClient(url, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return {
    kind: "supabase",
    async listCategories() {
      return must(await db.from("equip_categories").select("*").order("sort_order")) as Category[];
    },
    async getCategory(slug) {
      return must(await db.from("equip_categories").select("*").eq("slug", slug).maybeSingle()) as Category | null;
    },
    async listListings(filter = {}, limit = 50) {
      let q = db.from("equip_listings").select("*").eq("status", "active");
      if (filter.category) q = q.eq("category_slug", filter.category);
      if (filter.area) q = q.ilike("area", `%${filter.area}%`);
      if (filter.q) {
        const term = filter.q.replace(/[%,()]/g, " ").trim();
        if (term) q = q.or(`title.ilike.%${term}%,description.ilike.%${term}%`);
      }
      return must(await q.order("created_at", { ascending: false }).limit(limit)) as Listing[];
    },
    async getListing(id) {
      return must(await db.from("equip_listings").select("*").eq("id", id).maybeSingle()) as Listing | null;
    },
    async getOwner(id) {
      return must(await db.from("equip_owners").select("*").eq("id", id).maybeSingle()) as Owner | null;
    },
    async createListing(input) {
      let owner = must(
        await db.from("equip_owners").select("*").eq("phone", input.owner.phone).maybeSingle(),
      ) as Owner | null;
      if (!owner) {
        owner = must(
          await db
            .from("equip_owners")
            .insert({
              name: input.owner.name,
              business_name: input.owner.business_name || null,
              phone: input.owner.phone,
              email: input.owner.email || null,
            })
            .select()
            .single(),
        ) as Owner;
      }
      const { owner: _owner, ...fields } = input;
      void _owner;
      return must(
        await db
          .from("equip_listings")
          .insert({
            ...fields,
            // Only send the new columns when set, so inserts work before the Dec 2026 migration runs.
            marketer_code: fields.marketer_code || undefined,
            source: fields.source && fields.source !== "web" ? fields.source : undefined,
            owner_id: owner.id,
            is_own_inventory: false,
            status: "pending",
          })
          .select()
          .single(),
      ) as Listing;
    },
    async createBooking(input) {
      // New columns are sent only when they differ from their default, so bookings work before the growth migration runs.
      const row = {
        ...input,
        marketer_code: input.marketer_code || undefined,
        cover_tier: input.cover_tier === "premium" ? "premium" : undefined,
      };
      return must(await db.from("equip_bookings").insert(row).select().single()) as Booking;
    },
    async getBookingByReference(reference) {
      return must(
        await db.from("equip_bookings").select("*").eq("reference", reference).maybeSingle(),
      ) as Booking | null;
    },
    async latestBookingForPhone(phone) {
      return must(
        await db
          .from("equip_bookings")
          .select("*")
          .eq("renter_phone", phone)
          .order("created_at", { ascending: false })
          .limit(1)
          .maybeSingle(),
      ) as Booking | null;
    },
    async updateBooking(reference, patch) {
      return must(
        await db.from("equip_bookings").update(patch).eq("reference", reference).select().maybeSingle(),
      ) as Booking | null;
    },
    async getSession(phone) {
      const row = must(
        await db.from("equip_whatsapp_sessions").select("state").eq("phone", phone).maybeSingle(),
      ) as { state: Record<string, unknown> } | null;
      return row?.state ?? {};
    },
    async setSession(phone, state) {
      must(
        await db
          .from("equip_whatsapp_sessions")
          .upsert({ phone, state, updated_at: new Date().toISOString() })
          .select(),
      );
    },
    async listAllListings(limit = 1000) {
      return must(
        await db.from("equip_listings").select("*").order("created_at", { ascending: false }).limit(limit),
      ) as Listing[];
    },
    async updateListing(id, patch) {
      return must(await db.from("equip_listings").update(patch).eq("id", id).select().maybeSingle()) as Listing | null;
    },
    async listOwners() {
      return must(await db.from("equip_owners").select("*").order("created_at", { ascending: false })) as Owner[];
    },
    async updateOwner(id, patch) {
      return must(await db.from("equip_owners").update(patch).eq("id", id).select().maybeSingle()) as Owner | null;
    },
    async listBookings(limit = 2000) {
      return must(
        await db.from("equip_bookings").select("*").order("created_at", { ascending: false }).limit(limit),
      ) as Booking[];
    },
    async listMarketers() {
      return must(await db.from("equip_marketers").select("*").order("name")) as Marketer[];
    },
    async getMarketer(code) {
      return must(await db.from("equip_marketers").select("*").eq("code", code).maybeSingle()) as Marketer | null;
    },
    async upsertMarketer(m) {
      return must(await db.from("equip_marketers").upsert(m).select().single()) as Marketer;
    },
    async getMarketerByToken(token) {
      if (!token) return null;
      const res = await db.from("equip_marketers").select("*").eq("portal_token", token).maybeSingle();
      if (missingSchema(res.error)) return null;
      return must(res) as Marketer | null;
    },
    async listMarketerPayouts(filter = {}) {
      let q = db.from("equip_marketer_payouts").select("*");
      if (filter.code) q = q.eq("marketer_code", filter.code);
      const res = await q.order("created_at", { ascending: false }).limit(2000);
      if (missingSchema(res.error)) return [];
      return must(res) as MarketerPayout[];
    },
    async getMarketerPayout(reference) {
      const res = await db.from("equip_marketer_payouts").select("*").eq("reference", reference).maybeSingle();
      if (missingSchema(res.error)) return null;
      return must(res) as MarketerPayout | null;
    },
    async createMarketerPayout(p) {
      return must(await db.from("equip_marketer_payouts").insert(p).select().single()) as MarketerPayout;
    },
    async updateMarketerPayout(reference, patch) {
      return must(
        await db.from("equip_marketer_payouts").update(patch).eq("reference", reference).select().maybeSingle(),
      ) as MarketerPayout | null;
    },
    async claimMarketerCommission(claims, payoutRef) {
      const claimed: string[] = [];
      for (const c of claims) {
        // "is null" in the filter makes the claim atomic per booking: a second run gets no row back.
        const rows = must(
          await db
            .from("equip_bookings")
            .update({ marketer_payout_ref: payoutRef, marketer_commission_kobo: c.commissionKobo })
            .eq("reference", c.reference)
            .is("marketer_payout_ref", null)
            .select("reference"),
        ) as { reference: string }[];
        if (rows.length) claimed.push(c.reference);
      }
      return claimed;
    },
    async releaseMarketerCommission(payoutRef) {
      must(
        await db
          .from("equip_bookings")
          .update({ marketer_payout_ref: null, marketer_commission_kobo: null })
          .eq("marketer_payout_ref", payoutRef)
          .select("reference"),
      );
    },
    async getOwnerByPhone(phone) {
      return must(await db.from("equip_owners").select("*").eq("phone", phone).maybeSingle()) as Owner | null;
    },
    async getOwnerByToken(token) {
      if (!token) return null;
      const res = await db.from("equip_owners").select("*").eq("portal_token", token).maybeSingle();
      if (missingSchema(res.error)) return null;
      return must(res) as Owner | null;
    },
    async getOwnerBySlug(slug) {
      const res = await db.from("equip_owners").select("*").eq("slug", slug).maybeSingle();
      if (missingSchema(res.error)) return null;
      return must(res) as Owner | null;
    },
    async listPromotions(filter = {}) {
      let q = db.from("equip_promotions").select("*");
      if (filter.ownerId) q = q.eq("owner_id", filter.ownerId);
      const res = await q.order("created_at", { ascending: false }).limit(5000);
      if (missingSchema(res.error)) return [];
      return must(res) as Promotion[];
    },
    async getPromotion(reference) {
      const res = await db.from("equip_promotions").select("*").eq("reference", reference).maybeSingle();
      if (missingSchema(res.error)) return null;
      return must(res) as Promotion | null;
    },
    async createPromotion(input) {
      return must(await db.from("equip_promotions").insert(input).select().single()) as Promotion;
    },
    async updatePromotion(reference, patch) {
      return must(
        await db.from("equip_promotions").update(patch).eq("reference", reference).select().maybeSingle(),
      ) as Promotion | null;
    },
    async getOwnerByEmail(email) {
      const res = await db.from("equip_owners").select("*").ilike("email", likeLiteral(email.trim())).order("created_at").limit(1);
      return (must(res) as Owner[])[0] ?? null;
    },
    async listBookingsForRenter({ phone, email }) {
      // Two simple queries rather than one or() filter, so nothing in an email can change the filter.
      const [byPhone, byEmail] = await Promise.all([
        phone ? db.from("equip_bookings").select("*").eq("renter_phone", phone).limit(200) : null,
        email ? db.from("equip_bookings").select("*").ilike("renter_email", likeLiteral(email.trim())).limit(200) : null,
      ]);
      const seen = new Map<string, Booking>();
      for (const res of [byPhone, byEmail]) if (res) for (const b of must(res) as Booking[]) seen.set(b.id, b);
      return [...seen.values()].sort((x, y) => y.created_at.localeCompare(x.created_at));
    },
    async createLoginCode(input) {
      const res = await db.from("equip_login_codes").insert(input).select().single();
      if (missingSchema(res.error)) throw new Error("LOGINS_NOT_SET_UP");
      return must(res) as LoginCode;
    },
    async recentLoginCodes(phone, sinceIso) {
      const res = await db
        .from("equip_login_codes")
        .select("*")
        .eq("phone", phone)
        .gte("created_at", sinceIso)
        .order("created_at", { ascending: false })
        .limit(20);
      if (missingSchema(res.error)) return [];
      return must(res) as LoginCode[];
    },
    async updateLoginCode(id, patch) {
      must(await db.from("equip_login_codes").update(patch).eq("id", id).select());
    },
    async savePhoto(path, bytes, contentType) {
      const { error } = await db.storage.from(PHOTO_BUCKET).upload(path, bytes, { contentType, upsert: false, cacheControl: "31536000" });
      if (error) throw new Error(error.message);
      return db.storage.from(PHOTO_BUCKET).getPublicUrl(path).data.publicUrl;
    },
    async deletePhoto(url) {
      const marker = `/storage/v1/object/public/${PHOTO_BUCKET}/`;
      const i = url.indexOf(marker);
      if (i < 0) return;
      const { error } = await db.storage.from(PHOTO_BUCKET).remove([decodeURIComponent(url.slice(i + marker.length))]);
      if (error) console.error("Photo delete failed", error.message);
    },
  };
}
