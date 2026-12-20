-- PrimeMach: owner and renter logins (WhatsApp code or Google) and owner photo uploads.
-- Additive only: the shared Supabase project holds other products' live data.
-- Nothing here touches Supabase Auth: logins are handled by the app itself.

-- One-time WhatsApp login codes. Applied Dec 20 2026, then WhatsApp login was dropped the same day (Google only):
-- the table is unused and empty. Kept here because it already exists in the database.
create table if not exists public.equip_login_codes (
  id          uuid primary key default gen_random_uuid(),
  phone       text not null,
  code_hash   text not null,
  attempts    int not null default 0,
  expires_at  timestamptz not null,
  used_at     timestamptz,
  created_at  timestamptz not null default now()
);
create index if not exists equip_login_codes_phone_idx on public.equip_login_codes (phone, created_at desc);
-- Service role only (the app server); no policies means no access through the public API keys.
alter table public.equip_login_codes enable row level security;

-- Owner logins match owners by phone (and by email for Google). Speeds up the email lookup.
create index if not exists equip_owners_email_lower_idx on public.equip_owners (lower(email)) where email is not null;
-- Renters' "Your bookings" looks bookings up by phone and email.
create index if not exists equip_bookings_renter_phone_idx on public.equip_bookings (renter_phone);

-- Listing photos, cover first. image_url keeps holding the cover so cards and feeds don't change.
alter table public.equip_listings add column if not exists photo_urls jsonb not null default '[]'::jsonb;

-- Public bucket for listing photos (anyone can view; only the app server uploads, with the service key).
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('equip-photos', 'equip-photos', true, 5242880, array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do nothing;
