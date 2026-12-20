-- PrimeMach: automatic marketer payouts (Paystack Transfers) and each marketer's own stats page.
-- Additive only: the shared Supabase project holds other products' live data.

-- Secret link for the marketer's own page: app.primemach.ng/m/<token>
alter table public.equip_marketers add column if not exists portal_token text;
create unique index if not exists equip_marketers_portal_token_idx on public.equip_marketers (portal_token) where portal_token is not null;

-- One row per transfer to a marketer. A transfer pays the commission on one or more bookings.
create table if not exists public.equip_marketer_payouts (
  reference      text primary key,
  marketer_code  text not null references public.equip_marketers (code),
  amount_kobo    bigint not null check (amount_kobo > 0),
  booking_refs   text[] not null,
  status         text not null default 'processing' check (status in ('processing', 'otp', 'success', 'failed', 'reversed')),
  trigger        text not null default 'auto' check (trigger in ('auto', 'admin')),
  transfer_code  text,
  failure_reason text,
  created_at     timestamptz not null default now(),
  settled_at     timestamptz
);
alter table public.equip_marketer_payouts enable row level security;
create index if not exists equip_marketer_payouts_code_idx on public.equip_marketer_payouts (marketer_code, created_at desc);

-- Which payout covered a booking's commission, and the amount locked in at the time.
alter table public.equip_bookings add column if not exists marketer_commission_kobo bigint;
alter table public.equip_bookings add column if not exists marketer_payout_ref text;
create index if not exists equip_bookings_marketer_payout_idx on public.equip_bookings (marketer_payout_ref) where marketer_payout_ref is not null;
