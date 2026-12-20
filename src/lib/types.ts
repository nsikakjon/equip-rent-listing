export type CategoryKind = "heavy_plant" | "small_tools";

export interface Category {
  slug: string;
  name: string;
  kind: CategoryKind;
  commission_rate: number;
  sort_order: number;
}

export type ListingStatus = "pending" | "active" | "paused";

export interface Listing {
  id: number;
  owner_id: string | null;
  is_own_inventory: boolean;
  category_slug: string;
  title: string;
  description: string;
  area: string;
  daily_rate_kobo: number;
  equipment_value_kobo: number;
  operator_available: boolean;
  operator_daily_kobo: number;
  delivery_available: boolean;
  image_url: string | null;
  status: ListingStatus;
  /** Code of the field marketer who brought this listing in, if any. */
  marketer_code?: string | null;
  source?: ListingSource;
  admin_note?: string | null;
  created_at: string;
}

export type ListingSource = "web" | "whatsapp" | "admin";

/** Bank details used to pay owners and marketers through Paystack Transfers. */
export interface PayoutDetails {
  bank_name?: string | null;
  bank_code?: string | null;
  account_number?: string | null;
  account_name?: string | null;
  paystack_recipient_code?: string | null;
}

export interface Marketer extends PayoutDetails {
  code: string;
  name: string;
  phone: string | null;
  area: string | null;
  /** Share of the rental value earned on each paid booking they're credited with. */
  commission_rate: number;
  active: boolean;
  /** Secret part of the marketer's own stats page link (/m/<token>). */
  portal_token?: string | null;
  created_at: string;
}

export type MarketerPayoutStatus = "processing" | "otp" | "success" | "failed" | "reversed";

/** One Paystack transfer to a marketer, covering one or more bookings' commission. */
export interface MarketerPayout {
  reference: string;
  marketer_code: string;
  amount_kobo: number;
  booking_refs: string[];
  status: MarketerPayoutStatus;
  /** "auto" (the weekly run) or "admin" (Pay now in the admin). */
  trigger: "auto" | "admin";
  transfer_code: string | null;
  failure_reason: string | null;
  created_at: string;
  settled_at: string | null;
}

export interface Owner extends PayoutDetails {
  id: string;
  name: string;
  business_name: string | null;
  phone: string;
  email: string | null;
  verified: boolean;
  created_at?: string;
  /** Public storefront address: app.primemach.ng/yards/<slug> (Pro and Fleet plans). */
  slug?: string | null;
  bio?: string | null;
  /** Secret part of the owner's portal link (/owner/<token>), sent to them on WhatsApp. */
  portal_token?: string | null;
  /** Owner opted in to being paid once the machine is on hire, for a small fee. */
  instant_payout?: boolean;
}

/** Damage cover a renter picks: none (bigger deposit), standard (accidental damage) or premium (damage and theft). */
export type CoverTier = "none" | "standard" | "premium";

/** Paid products owners buy to grow. Prices and rules live in src/lib/growth.ts. */
export type ProductKind =
  | "featured"
  | "category_top"
  | "sponsored"
  | "banner"
  | "gold"
  | "pro"
  | "fleet"
  | "inspection"
  | "gps";

export type PromotionStatus = "awaiting_payment" | "paid" | "active" | "expired" | "cancelled";

/** One purchase of a paid owner product (a featured week, a Pro month, an inspection...). */
export interface Promotion {
  id: string;
  reference: string;
  owner_id: string;
  listing_id: number | null;
  kind: ProductKind;
  /** Units bought: weeks, months, days or years depending on the product. */
  quantity: number;
  amount_kobo: number;
  status: PromotionStatus;
  /** Sponsored search: words renters type that should show this listing first. */
  keywords: string | null;
  /** Homepage banner text. */
  headline: string | null;
  starts_at: string | null;
  ends_at: string | null;
  payment_reference: string | null;
  paid_at: string | null;
  admin_note: string | null;
  created_at: string;
}

export type NewPromotionInput = Pick<Promotion, "reference" | "owner_id" | "listing_id" | "kind" | "quantity" | "amount_kobo" | "keywords" | "headline"> &
  Partial<Pick<Promotion, "status" | "starts_at" | "ends_at" | "admin_note" | "payment_reference" | "paid_at">>;

export type FinanceLeadStatus = "new" | "contacted" | "referred" | "won" | "lost";

/** Someone asking for equipment financing or lease-to-own, passed to partner banks for a referral fee. */
export interface FinanceLead {
  id: string;
  name: string;
  phone: string;
  email: string | null;
  business_name: string | null;
  kind: "lease_to_own" | "loan" | "refinance";
  equipment: string;
  amount_kobo: number | null;
  timeline: string | null;
  owner_id: string | null;
  status: FinanceLeadStatus;
  partner: string | null;
  referral_fee_kobo: number | null;
  note: string | null;
  created_at: string;
}

export type NewFinanceLeadInput = Pick<FinanceLead, "name" | "phone" | "email" | "business_name" | "kind" | "equipment" | "amount_kobo" | "timeline" | "owner_id">;

export type BookingStatus =
  | "requested"
  | "confirmed"
  | "paid"
  | "on_hire"
  | "returned"
  | "payout_released"
  | "cancelled";

export interface Booking {
  id: string;
  reference: string;
  listing_id: number;
  channel: "web" | "whatsapp";
  renter_name: string;
  renter_phone: string;
  renter_email: string | null;
  site_address: string;
  start_date: string;
  days: number;
  with_operator: boolean;
  wants_delivery: boolean;
  damage_waiver: boolean;
  /** Older rows have no tier: read them as "standard" when damage_waiver is on. */
  cover_tier?: CoverTier;
  rental_kobo: number;
  operator_kobo: number;
  service_fee_kobo: number;
  waiver_kobo: number;
  deposit_kobo: number;
  delivery_kobo: number | null;
  commission_kobo: number;
  owner_payout_kobo: number;
  total_due_kobo: number;
  status: BookingStatus;
  payment_provider: "paystack" | "flutterwave" | null;
  payment_reference: string | null;
  paid_at: string | null;
  /** Marketer credited: the renter's referral link, else the listing's marketer. */
  marketer_code?: string | null;
  payout_reference?: string | null;
  payout_at?: string | null;
  /** Fee kept for paying the owner early (instant payout), in kobo. */
  payout_fee_kobo?: number;
  /** Marketer commission locked in when it was paid out (rate can change later). */
  marketer_commission_kobo?: number | null;
  /** The marketer payout (MarketerPayout.reference) that paid this booking's commission. */
  marketer_payout_ref?: string | null;
  /** What haulage costs us; delivery_kobo is that plus our margin. */
  delivery_cost_kobo?: number | null;
  created_at: string;
}

export interface ListingFilter {
  category?: string;
  area?: string;
  q?: string;
}

export interface NewListingInput {
  owner: { name: string; business_name?: string; phone: string; email?: string };
  category_slug: string;
  title: string;
  description: string;
  area: string;
  daily_rate_kobo: number;
  equipment_value_kobo: number;
  operator_available: boolean;
  operator_daily_kobo: number;
  delivery_available: boolean;
  marketer_code?: string | null;
  source?: ListingSource;
}

export type NewBookingInput = Omit<
  Booking,
    | "id"
  | "status"
  | "payment_provider"
  | "payment_reference"
  | "paid_at"
  | "created_at"
  | "delivery_kobo"
  | "payout_reference"
  | "payout_at"
  | "payout_fee_kobo"
  | "delivery_cost_kobo"
  | "marketer_commission_kobo"
  | "marketer_payout_ref"
>;
