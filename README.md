# PrimeMach Equipments

Construction equipment rental marketplace for Lagos. Owners list equipment, contractors book and pay on the
web or over WhatsApp, and PrimeMach holds the money until the equipment is returned and inspected.
Based on the *Construction Equipment Rental Marketplace — Lagos Business Model* plan.

**Stack:** Next.js 16 (App Router) · Supabase Postgres · WhatsApp Cloud API · Paystack · hosted on Railway.

The business was renamed from EquipRent to **PrimeMach Equipments** (primemach.ng). Database tables keep their
`equip_` prefix so the live Supabase project needs no migration.

## Repo layout

| Folder | What it is |
| --- | --- |
| `src/` | The booking web app (Next.js), meant for `app.primemach.ng` |
| `website/` | The marketing site for `primemach.ng`: plain HTML/CSS/JS, upload to Hostinger as is. See `website/README.md` |

Both use the brand palette (ink `#1c1b18`, paper `#f7f6f2`, yellow `#f2b705`) and the Polarix typeface
(CC BY-SA 3.0, Alex Richards; licence files sit next to the font files).

## What's in this first cut

| Area | What it does |
| --- | --- |
| Web | Home, browse/search by category and area, listing page with a live price quote, booking request, booking page with Paystack checkout, "list your equipment" form for owners |
| WhatsApp | Webhook at `/api/whatsapp/webhook`. Menu → category or free-text search → `book 7` → `25/11 5` → quote and payment link. `status`, `list`, `cancel` also work |
| Payments | Paystack checkout into our own account (no split), verified server-side via webhook (`/api/paystack/webhook`) and the redirect. Owner payout is released after return, escrow-style |
| Fees | `src/lib/pricing.ts`: 12% commission on heavy plant, 20% on small tools, none on own stock; 5% renter service fee; 10% damage waiver (default on); deposit of 1× daily rate with the waiver, or the higher of 3× daily rate / 15% of value without it. Matches the plan's 5-day excavator example (tested) |
| Ops alerts | New bookings, listings and payments are sent to `OPS_WHATSAPP_NUMBER` |

Owner phone numbers are never shown to renters, to reduce off-platform deals. New owner listings go in as
`pending` until someone verifies them and sets `status = 'active'` in Supabase.

## Admin dashboard (`/admin`)

Sign in with `ADMIN_PASSWORD`. Tabs:

| Tab | What it shows |
| --- | --- |
| Overview | Money collected, PrimeMach revenue (commission + service fee + waivers), owner payouts due, deposits held, listing and booking counts, a per-marketer table and the latest activity |
| Listings | Every listing with owner contact, marketer and status. **Make live** / **Pause**, edit the marketer code, add an internal note. Filter by status, marketer or search |
| Bookings | Every booking from web and WhatsApp with the next step: confirm, mark paid (bank transfer), on hire, returned, then **pay the owner** |
| Marketers | Add marketers with a code and commission rate (default 3% of rental). Shows their links, listings, paid bookings and commission earned |
| Owners | Owner profiles, what they've earned and are owed, and their payout bank account |
| Renters | One profile per phone number across web and WhatsApp: bookings, spend, how they came in |
| Guide | The product guide: every feature and section of the app, fees, booking statuses, owner products and the daily routine. Live prices are read from the code. Update its text (`src/app/admin/guide/page.tsx`) when a feature changes |

WhatsApp conversations are handled in the yarnoga back office; the admin links to it (`WHATSAPP_INBOX_URL`).

**Marketer attribution.** A marketer shares `app.primemach.ng/r/CODE` with owners (opens the listing form with
their code filled in) or `app.primemach.ng/r/CODE?to=equipment` with renters. The code is remembered for 30 days.
Owners can also type the code on the listing form. A booking is credited to the renter's marketer, otherwise to
the marketer who brought in the listing.

**Payouts.** Renters pay PrimeMach up front through Paystack. After the equipment is returned and inspected,
**Pay owner** sends the owner's share by Paystack Transfer to the bank account saved on the Owners tab (saving
checks the account name with Paystack). Transfers must be enabled on the Paystack account, and transfer OTP
turned off for one-click payouts. Without Paystack, pay by hand and record the transfer reference.

The admin needs the `20261219120000_admin_marketers_payouts.sql` migration (additive: a marketers table and new
columns on listings, owners and bookings).

## Run locally

```bash
npm install
npm run dev        # http://localhost:3000, uses built-in demo data when Supabase isn't configured
npm test           # pricing, WhatsApp bot and signature tests
```

Without WhatsApp credentials, bot replies are printed to the server log, so you can try the bot by POSTing a
webhook payload to `/api/whatsapp/webhook` (see `src/lib/whatsapp/bot.test.ts` for the shape).

## Deploy

1. **Supabase:** (already applied to the existing `whatsapp-platform` project on 2026-11-18; tables are prefixed `equip_`.) For a fresh project, run `supabase/migrations/20261118120000_init.sql`, then `supabase/seed.sql` (SQL editor, or
   `supabase db push`). Copy the project URL and **service role** key.
2. **Hosting at app.primemach.ng (Hostinger Node.js web app):** in hPanel, add a Node.js web app on the
   subdomain `app.primemach.ng`, connected to this GitHub repo, branch `main`. Settings: root directory `/`
   (the repo root, not `website`), framework Next.js, Node 22, build `npm run build`, start `npm start`.
   Add the variables from `.env.example` in its environment settings (never in code). Hostinger adds the
   DNS record and SSL for the subdomain. Check `https://app.primemach.ng/api/health` afterwards.
   (Railway also works: `railway.json` sets the build and start commands.)
3. **Website link-up:** the website (`website/config.js` → `appUrl`) sends every Book / List button to
   `https://app.primemach.ng`. The app sends its logo, footer and front page back to
   `NEXT_PUBLIC_WEBSITE_URL` (default `https://primemach.ng`).
4. **WhatsApp (Meta app):** set the webhook callback to `https://<your-domain>/api/whatsapp/webhook`, with the
   same verify token as `WHATSAPP_VERIFY_TOKEN`, and subscribe to `messages`. Use a permanent system-user
   token for `WHATSAPP_ACCESS_TOKEN`.
5. **Paystack:** set the webhook URL to `https://<your-domain>/api/paystack/webhook` and add
   `PAYSTACK_SECRET_KEY`.

Note: free-form WhatsApp messages only deliver inside the 24-hour window after the person last messaged us.
Renter replies are always inside it; ops alerts need the ops phone to message the business number daily
until we switch them to approved templates.

## Not built yet

- Quoting delivery and refunding deposits from the admin
- Marketer self-service page and automatic marketer payouts (commission is shown; pay it by hand)
- Owner and renter logins (WhatsApp one-time code), photo uploads
- Flutterwave as a second payment option
- Operator booking fee, verification badges, featured listings, corporate credit accounts

## Paid owner products (growth)

Owners can pay to grow their bookings. Prices and rules are in `src/lib/growth.ts`.

- **Visibility:** featured listing (homepage, `/featured`, the website's Featured section), top of category, sponsored search, homepage banner.
- **Trust:** Verified Gold (yearly, after a yard visit) and inspection and certification (12 months).
- **Plans:** Owner Pro and Fleet: lower commission, unlimited listings (free owners get 3), a storefront at `/yards/<slug>`, a booking calendar, and for Fleet, use and idle alerts per machine.
- **Services:** GPS tracker, instant payout (2%, min ₦500), financing and lease-to-own leads at `/finance`.
- **Renters:** premium cover (damage and theft, 15%) alongside the 10% damage waiver, and delivery quotes added before payment.

Owners buy in their private portal (`/owner/<token>`). Create the link in Admin → Owners and send it on WhatsApp.
Purchases are paid with Paystack (references start `PMG-`) and go live at once; Gold, inspections, GPS and banners wait in Admin → Growth for approval.
Without Supabase, open `/owner/demo-owner` to try it on demo data. Run `supabase/migrations/20261220120000_owner_growth.sql` before using it live; until then the public site works as before.
