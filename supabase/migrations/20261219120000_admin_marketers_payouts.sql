-- PrimeMach: admin dashboard, marketer attribution and payouts.
-- Additive only: the shared Supabase project holds other products' live data.

-- Field marketers (e.g. the Lekki partner). Their code goes on the listings and bookings they bring in.
create table if not exists public.equip_marketers (
  code                    text primary key check (code ~ '^[A-Z0-9]{2,16}$'),
  name                    text not null,
  phone                   text,
  area                    text,
  commission_rate         numeric(5,4) not null default 0.03 check (commission_rate >= 0 and commission_rate < 0.5),
  active                  boolean not null default true,
  bank_name               text,
  bank_code               text,
  account_number          text,
  account_name            text,
  paystack_recipient_code text,
  created_at              timestamptz not null default now()
);
alter table public.equip_marketers enable row level security;

-- Where a listing came from, and which marketer (if any) brought it in.
alter table public.equip_listings add column if not exists marketer_code text;
alter table public.equip_listings add column if not exists source text not null default 'web';
alter table public.equip_listings add column if not exists admin_note text;
create index if not exists equip_listings_marketer_idx on public.equip_listings (marketer_code) where marketer_code is not null;

-- Owner bank details for payouts (Paystack Transfers).
alter table public.equip_owners add column if not exists bank_name text;
alter table public.equip_owners add column if not exists bank_code text;
alter table public.equip_owners add column if not exists account_number text;
alter table public.equip_owners add column if not exists account_name text;
alter table public.equip_owners add column if not exists paystack_recipient_code text;

-- Marketer credited on a booking (the renter's referral link, else the listing's marketer), and the owner payout record.
alter table public.equip_bookings add column if not exists marketer_code text;
alter table public.equip_bookings add column if not exists payout_reference text;
alter table public.equip_bookings add column if not exists payout_at timestamptz;
create index if not exists equip_bookings_marketer_idx on public.equip_bookings (marketer_code) where marketer_code is not null;
