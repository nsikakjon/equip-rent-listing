import type {
  Booking,
  Category,
  NewPromotionInput,
  Promotion,
  Listing,
  LoginCode,
  Marketer,
  MarketerPayout,
  ListingFilter,
  NewBookingInput,
  NewListingInput,
  Owner,
} from "../types";

/** Data access used by the web app, the WhatsApp bot and the payment webhooks. */
export interface Store {
  readonly kind: "supabase" | "memory";
  listCategories(): Promise<Category[]>;
  getCategory(slug: string): Promise<Category | null>;
  listListings(filter?: ListingFilter, limit?: number): Promise<Listing[]>;
  getListing(id: number): Promise<Listing | null>;
  getOwner(id: string): Promise<Owner | null>;
  /** Creates (or reuses by phone) the owner and a listing pending review. */
  createListing(input: NewListingInput): Promise<Listing>;
  createBooking(input: NewBookingInput): Promise<Booking>;
  getBookingByReference(reference: string): Promise<Booking | null>;
  latestBookingForPhone(phone: string): Promise<Booking | null>;
  updateBooking(reference: string, patch: Partial<Booking>): Promise<Booking | null>;
  getSession(phone: string): Promise<Record<string, unknown>>;
  setSession(phone: string, state: Record<string, unknown>): Promise<void>;

  // ---- Admin (server-side only, behind the admin login) ----
  /** Every listing whatever its status, newest first. */
  listAllListings(limit?: number): Promise<Listing[]>;
  updateListing(id: number, patch: Partial<Listing>): Promise<Listing | null>;
  listOwners(): Promise<Owner[]>;
  updateOwner(id: string, patch: Partial<Owner>): Promise<Owner | null>;
  /** Bookings newest first. */
  listBookings(limit?: number): Promise<Booking[]>;
  listMarketers(): Promise<Marketer[]>;
  getMarketer(code: string): Promise<Marketer | null>;
  upsertMarketer(m: Omit<Marketer, "created_at"> & { created_at?: string }): Promise<Marketer>;

  // ---- Marketer payouts and the marketer's own page ----
  getMarketerByToken(token: string): Promise<Marketer | null>;
  /** Newest first. Returns [] if the payouts table doesn't exist yet. */
  listMarketerPayouts(filter?: { code?: string }): Promise<MarketerPayout[]>;
  getMarketerPayout(reference: string): Promise<MarketerPayout | null>;
  createMarketerPayout(p: Omit<MarketerPayout, "created_at" | "settled_at"> & { settled_at?: string | null }): Promise<MarketerPayout>;
  updateMarketerPayout(reference: string, patch: Partial<MarketerPayout>): Promise<MarketerPayout | null>;
  /**
   * Marks bookings as covered by a payout, only where no payout covers them yet (so two runs can't pay twice).
   * Returns the references actually claimed.
   */
  claimMarketerCommission(claims: { reference: string; commissionKobo: number }[], payoutRef: string): Promise<string[]>;
  /** Frees the bookings of a failed or reversed payout so the next run pays them again. */
  releaseMarketerCommission(payoutRef: string): Promise<void>;

  // ---- Paid owner products, and storefronts ----
  getOwnerByPhone(phone: string): Promise<Owner | null>;
  getOwnerByToken(token: string): Promise<Owner | null>;
  getOwnerBySlug(slug: string): Promise<Owner | null>;
  /** All purchases, newest first. Returns [] if the growth tables don't exist yet. */
  listPromotions(filter?: { ownerId?: string }): Promise<Promotion[]>;
  getPromotion(reference: string): Promise<Promotion | null>;
  createPromotion(input: NewPromotionInput): Promise<Promotion>;
  updatePromotion(reference: string, patch: Partial<Promotion>): Promise<Promotion | null>;

  // ---- Logins (WhatsApp code or Google) and owner photos ----
  getOwnerByEmail(email: string): Promise<Owner | null>;
  /** A renter's bookings, matched by phone and/or email, newest first. */
  listBookingsForRenter(who: { phone?: string | null; email?: string | null }): Promise<Booking[]>;
  /** Throws "LOGINS_NOT_SET_UP" when the login table doesn't exist yet. */
  createLoginCode(input: Pick<LoginCode, "phone" | "code_hash" | "expires_at">): Promise<LoginCode>;
  /** Codes sent to this phone since the given time, newest first. */
  recentLoginCodes(phone: string, sinceIso: string): Promise<LoginCode[]>;
  updateLoginCode(id: string, patch: Partial<Pick<LoginCode, "attempts" | "used_at">>): Promise<void>;
  /** Saves an uploaded photo and returns its public URL. */
  savePhoto(path: string, bytes: Uint8Array, contentType: string): Promise<string>;
  /** Removes a photo saved by savePhoto. Missing files are ignored. */
  deletePhoto(url: string): Promise<void>;
}
