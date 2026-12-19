-- PrimeMach: paid owner products (featured, sponsored search, banners, Verified Gold, Pro and Fleet plans,
-- inspections, GPS trackers), owner portal and storefronts, premium cover, delivery quotes,
-- instant payouts and financing leads.
-- Additive only: the shared Supabase project holds other products' live data.

-- Owners: storefront, private portal link and instant payout opt-in.
alter table public.equip_owners add column if not exists slug text;
alter table public.equip_owners add column if not exists bio text;
alter table public.equip_owners add column if not exists portal_token text;
alter table public.equip_owners add column if not exists instant_payout boolean not null default false;
create unique index if not exists equip_owners_slug_key on public.equip_owners (slug) where slug is not null;
create unique index if not exists equip_owners_portal_token_key on public.equip_owners (portal_token) where portal_token is not null;

-- Bookings: cover tier (premium adds theft), instant payout fee, and what delivery cost us.
alter table public.equip_bookings add column if not exists cover_tier text;
alter table public.equip_bookings add column if not exists payout_fee_kobo bigint not null default 0;
alter table public.equip_bookings add column if not exists delivery_cost_kobo bigint;
do $$ begin
  alter table public.equip_bookings add constraint equip_bookings_cover_tier_check
    check (cover_tier is null or cover_tier in ('none', 'standard', 'premium'));
exception when duplicate_object then null; end $$;

-- One row per purchase of a paid owner product. Live = status 'active' and now between starts_at and ends_at.
create table if not exists public.equip_promotions (
  id                uuid primary key default gen_random_uuid(),
  reference         text not null unique,
  owner_id          uuid not null references public.equip_owners(id) on delete cascade,
  listing_id        bigint references public.equip_listings(id) on delete cascade,
  kind              text not null check (kind in ('featured', 'category_top', 'sponsored', 'banner', 'gold', 'pro', 'fleet', 'inspection', 'gps')),
  quantity          int not null default 1 check (quantity between 1 and 366),
  amount_kobo       bigint not null check (amount_kobo >= 0),
  status            text not null default 'awaiting_payment' check (status in ('awaiting_payment', 'paid', 'active', 'expired', 'cancelled')),
  keywords          text,
  headline          text,
  starts_at         timestamptz,
  ends_at           timestamptz,
  payment_reference text,
  paid_at           timestamptz,
  admin_note        text,
  created_at        timestamptz not null default now()
);
create index if not exists equip_promotions_owner_idx on public.equip_promotions (owner_id, created_at desc);
create index if not exists equip_promotions_live_idx on public.equip_promotions (ends_at) where status = 'active';
alter table public.equip_promotions enable row level security;

-- Financing and lease-to-own requests, referred to partner banks and lessors.
create table if not exists public.equip_finance_leads (
  id                uuid primary key default gen_random_uuid(),
  name              text not null,
  phone             text not null,
  email             text,
  business_name     text,
  kind              text not null check (kind in ('lease_to_own', 'loan', 'refinance')),
  equipment         text not null,
  amount_kobo       bigint,
  timeline          text,
  owner_id          uuid references public.equip_owners(id) on delete set null,
  status            text not null default 'new' check (status in ('new', 'contacted', 'referred', 'won', 'lost')),
  partner           text,
  referral_fee_kobo bigint,
  note              text,
  created_at        timestamptz not null default now()
);
alter table public.equip_finance_leads enable row level security;
-- No public policies: both tables are read and written only by the server with the service role key.
