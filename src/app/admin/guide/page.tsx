import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { STATUS_LABEL } from "@/lib/bookings";
import {
  FREE_LISTING_LIMIT,
  IDLE_DAYS,
  INSPECTION_PRICE,
  INSTANT_PAYOUT,
  PLAN_COMMISSION_DISCOUNT,
  PRODUCT_ORDER,
  PRODUCTS,
  UNIT_LABEL,
} from "@/lib/growth";
import { DELIVERY_ESTIMATE, deliveryPrice, FEES, formatNaira, quote } from "@/lib/pricing";
import { minimumPayoutKobo } from "@/lib/marketer-payouts";
import { REF_COOKIE_MAX_AGE } from "@/lib/referral";
import type { BookingStatus } from "@/lib/types";
import { PageHead } from "../ui";

export const metadata = { title: "Product guide · Admin · PrimeMach", robots: { index: false, follow: false } };

/**
 * The product guide: what every part of PrimeMach does and how the team runs it.
 * Prices, fees and rates are read from the code (pricing.ts, growth.ts), so this page
 * stays right when they change. Update the words here when a feature changes.
 */

const N = (naira: number) => naira * 100;
const pct = (rate: number) => `${Math.round(rate * 1000) / 10}%`;
const naira = (kobo: number) => <span className="naira">{formatNaira(kobo)}</span>;

const SECTIONS = [
  ["overview", "What PrimeMach is"],
  ["map", "The parts of the product"],
  ["renters-web", "Renters: booking on the web"],
  ["renters-whatsapp", "Renters: booking on WhatsApp"],
  ["lifecycle", "A booking from request to payout"],
  ["fees", "Fees, cover and deposits"],
  ["owners", "Owners: listing and getting paid"],
  ["portal", "The owner portal"],
  ["products", "Paid owner products"],
  ["marketers", "Field marketers"],
  ["admin", "The admin, tab by tab"],
  ["alerts", "WhatsApp alerts and the inbox"],
  ["routine", "Daily routine"],
  ["setup", "Settings and setup"],
  ["glossary", "Glossary"],
  ["not-built", "Not built yet"],
] as const;

export default async function AdminGuide() {
  await requireAdmin();

  // The business plan's 5-day excavator example, worked out live with today's fee rules.
  const example = {
    dailyRateKobo: N(290_000),
    days: 5,
    commissionRate: 0.12,
    isOwnInventory: false,
    equipmentValueKobo: N(60_000_000),
    withOperator: false,
    operatorDailyKobo: 0,
  };
  const withWaiver = quote({ ...example, damageWaiver: true, coverTier: "standard" });
  const withPremium = quote({ ...example, damageWaiver: true, coverTier: "premium" });
  const noCover = quote({ ...example, damageWaiver: false, coverTier: "none" });

  const statuses: { s: BookingStatus; who: string; how: string }[] = [
    { s: "requested", who: "Renter", how: "Booking made on the web or WhatsApp. The renter can already pay; ops checks the owner still has the machine free on those dates." },
    { s: "confirmed", who: "Admin", how: "Bookings → Confirm availability. Add a delivery quote now if the renter asked for delivery. The renter pays by Paystack, or you mark a bank transfer as paid." },
    { s: "paid", who: "Paystack or admin", how: "Set automatically when Paystack confirms payment (webhook or redirect). Ops and the renter get a WhatsApp message. Arrange delivery or collection." },
    { s: "on_hire", who: "Admin", how: "Bookings → Delivered: on hire, once the machine reaches site. If the owner has instant payout on, you can pay them now." },
    { s: "returned", who: "Admin", how: "Bookings → Returned and inspected, once the machine is back and checked. Refund the deposit by hand (not built in yet)." },
    { s: "payout_released", who: "Admin", how: "Bookings → Pay owner (Paystack transfer) or record a payout made by hand. The booking is then complete." },
    { s: "cancelled", who: "Admin", how: "Bookings → Cancel, from requested or confirmed only. Refund any money received by hand." },
  ];

  return (
    <>
      <PageHead title="Product guide" />
      <p className="mb-8 max-w-3xl text-muted">
        How every part of PrimeMach works, for the team running it: what renters, owners and marketers see, how money moves,
        and what each admin tab is for. Prices and fee rates on this page are read from the app itself, so they are always the
        ones in force.
      </p>

      <div className="grid gap-10 lg:grid-cols-[14rem_minmax(0,1fr)]">
        <nav aria-label="Guide sections" className="text-sm lg:sticky lg:top-28 lg:self-start">
          <p className="mb-2 text-xs uppercase tracking-wider text-muted">On this page</p>
          <ol className="space-y-1.5">
            {SECTIONS.map(([id, label], i) => (
              <li key={id}>
                <a href={`#${id}`} className="text-muted hover:text-foreground">
                  <span className="mr-1.5 tabular-nums">{i + 1}.</span>{label}
                </a>
              </li>
            ))}
          </ol>
        </nav>

        <article className="max-w-3xl space-y-14 leading-relaxed [&_h3]:mt-6 [&_h3]:text-lg [&_li]:mt-1.5 [&_li]:pl-1 [&_ol]:list-decimal [&_ol]:pl-6 [&_ul]:list-disc [&_ul]:pl-6">
          {/* 1 */}
          <Section id="overview" n={1} title="What PrimeMach is">
            <p>
              PrimeMach Equipments is a construction equipment rental marketplace for Lagos. Equipment owners (plant hire yards and
              individuals) list their machines. Contractors find and book them on the web or on WhatsApp and pay up front. PrimeMach
              holds the money until the machine comes back and passes inspection, then pays the owner their share. We also rent out a
              small stock of our own fast-moving site equipment (mixers, vibrators, compactors, scaffolding, formwork, generators).
            </p>
            <p>PrimeMach earns from:</p>
            <ul>
              <li><strong>Commission</strong> on each rental, taken from the owner&apos;s side ({pct(0.12)} heavy plant, {pct(0.2)} small tools, less on paid plans).</li>
              <li><strong>A service fee</strong> of {pct(FEES.serviceFeeRate)} paid by the renter.</li>
              <li><strong>Damage cover</strong> paid by the renter ({pct(FEES.damageWaiverRate)} waiver or {pct(FEES.premiumCoverRate)} premium cover), which funds claims.</li>
              <li><strong>Delivery margin</strong> of {pct(FEES.deliveryMarginRate)} on top of what haulage costs us.</li>
              <li><strong>Paid owner products</strong>: featured spots, sponsored search, Verified Gold, Pro and Fleet plans, inspections, GPS trackers.</li>
              <li><strong>Instant payout fee</strong> ({pct(INSTANT_PAYOUT.rate)})</li>
              <li>The full rental on <strong>our own stock</strong>.</li>
            </ul>
            <Callout>
              The rule behind everything: renters never get the owner&apos;s phone number, and all money goes through PrimeMach. That
              keeps deals on the platform and lets us protect both sides.
            </Callout>
          </Section>

          {/* 2 */}
          <Section id="map" n={2} title="The parts of the product">
            <GuideTable head={["Part", "Address", "Who uses it", "What it is for"]}>
              <Row c={["Website", "primemach.ng", "Everyone", "The marketing site: what we do, featured machines, how it works, owner pitch, FAQ and a support chat. Every Book or List button goes to the app."]} />
              <Row c={["Booking app", "app.primemach.ng", "Renters, owners", "Browse and search equipment, see a live price, book and pay, list equipment, owner products."]} />
              <Row c={["WhatsApp assistant", "Business WhatsApp number", "Renters, owners", "The same browse and book flow by chat, with a payment link at the end."]} />
              <Row c={["Log in", "app.primemach.ng/login", "Renters, owners", "One login for everyone: Continue with Google. No passwords."]} />
              <Row c={["Your account", "app.primemach.ng/account", "Renters, owners", "A renter's bookings (matched by the email they booked with), and a button into the owner portal for owners."]} />
              <Row c={["Owner portal", "app.primemach.ng/owner", "Each owner", "Their machines, photos, bookings, earnings, calendar, settings, and where they buy paid products. Owners log in; the older secret link /owner/<secret> still works."]} />
              <Row c={["Marketer page", "app.primemach.ng/m/<secret>", "Each field marketer", "Their own numbers: commission paid, what's in the next payout, bookings and machines they brought in, and their links. No password: the link is the key."]} />
              <Row c={["Storefronts", "app.primemach.ng/yards/<name>", "Renters", "A public page per owner with all their machines. Comes with Pro, Fleet or Verified Gold."]} />
              <Row c={["Admin", "app.primemach.ng/admin", "PrimeMach team", "Run the business: review listings, move bookings along, pay owners, track marketers, approve owner products."]} />
              <Row c={["WhatsApp inbox", "yarnoga back office", "PrimeMach team", "Where the team reads and answers WhatsApp chats. Linked from the admin menu."]} />
            </GuideTable>
            <h3>Pages in the booking app</h3>
            <GuideTable head={["Page", "What it shows"]}>
              <Row c={["/ (home)", "Hero, today's paid banner (or a \"Your ad can be here\" spot), featured machines and what is available now."]} />
              <Row c={["/equipment", "Browse and search by category, area and words. Paid placements come first (see section 9)."]} />
              <Row c={["/equipment/<id>", "One machine: photos, rate, badges (PrimeMach stock, Verified owner, Gold, Inspected), operator and delivery options, and the booking form with a live price."]} />
              <Row c={["/login", "Continue with Google, for renters and owners. The header's \"Log in\" link goes here."]} />
              <Row c={["/account", "After logging in: a renter's bookings, and a way into the owner portal for owners."]} />
              <Row c={["/owner", "The owner portal for a logged-in owner, matched by their Google email."]} />
              <Row c={["/owner/<secret>", "The same portal through a private link, for owners who don't log in."]} />
              <Row c={["/bookings/<PM-ref>", "The renter's booking: details, price breakdown, options they can still change, and the Pay button."]} />
              <Row c={["/list", "The free listing form for owners."]} />
              <Row c={["/featured", "All featured machines and yards on PrimeMach."]} />
              <Row c={["/grow", "Public price list of paid owner products."]} />
              <Row c={["/grow/<PMG-ref>", "Checkout and receipt for one owner purchase."]} />
              <Row c={["/m/<secret>", "A marketer's private page with their commission and bookings."]} />
              <Row c={["/r/<CODE>", "A marketer's referral link. Remembers the code, then opens the listing form or browse."]} />
              <Row c={["/api/health", "Quick check that the app is up."]} />
            </GuideTable>
          </Section>

          {/* 3 */}
          <Section id="renters-web" n={3} title="Renters: booking on the web">
            <ol>
              <li><strong>Find a machine.</strong> Browse by category or area, or search (&ldquo;mixer lekki&rdquo;). Only listings an admin has made live appear.</li>
              <li><strong>Open the listing.</strong> The page shows the daily rate, badges, whether an operator and delivery are available, and a typical delivery price.</li>
              <li>
                <strong>Fill in the booking form:</strong> name, WhatsApp phone, optional email, start date, number of days (1 to 365),
                site address, and the options: add an operator, deliver to my site, and the cover choice (no cover, damage waiver, or premium cover).
                The total updates as they choose. Nothing is charged yet.
              </li>
              <li><strong>Booking page.</strong> They get a reference like <Code>PM-7KQ2XH</Code> and a page with the full breakdown. They can still change the operator, cover, site address and email.</li>
              <li><strong>Pay.</strong> The Pay button opens Paystack checkout. When Paystack confirms, the booking becomes <em>paid</em> and the renter gets a WhatsApp confirmation.</li>
              <li><strong>Delivery</strong>, if asked for, is quoted by the team once haulage is arranged and added to the bill before payment.</li>
            </ol>
            <p>
              Renters don&apos;t need an account to book. If they log in with Google (<Code>/login</Code>), <Code>/account</Code> lists
              their bookings, matched by the email they booked with.
            </p>
            <p>Phone numbers are stored as <Code>234XXXXXXXXXX</Code>. A renter who books on the web and on WhatsApp with the same number is one renter in the admin.</p>
            <p>If the renter came in through a marketer&apos;s link in the last {Math.round(REF_COOKIE_MAX_AGE / 86400)} days, the booking is credited to that marketer.</p>
          </Section>

          {/* 4 */}
          <Section id="renters-whatsapp" n={4} title="Renters: booking on WhatsApp">
            <p>Messages to the business number are answered by the booking assistant. What people can send:</p>
            <GuideTable head={["They send", "The assistant replies with"]}>
              <Row c={["hi, hello, menu, start, help or 0", "A welcome and a numbered list of categories."]} />
              <Row c={["A number, e.g. 3", "Up to 5 live machines in that category, each with its # number, rate, area and web link."]} />
              <Row c={["Words, e.g. mixer lekki or excavator", "Matching machines, or the category with that name."]} />
              <Row c={["book 12", "The machine's details, then asks when and for how long."]} />
              <Row c={["25/11 5 or tomorrow 3", "Creates the booking (with the damage waiver on) and sends the price breakdown and a payment link to the booking page."]} />
              <Row c={["status", "Their latest booking and where it is."]} />
              <Row c={["list", "The link to the owner listing form."]} />
              <Row c={["cancel or stop", "Clears the conversation."]} />
            </GuideTable>
            <p>
              On the booking page they can add an operator or change the cover before paying. Anything the assistant can&apos;t handle
              is answered by the team in the WhatsApp inbox (yarnoga).
            </p>
          </Section>

          {/* 5 */}
          <Section id="lifecycle" n={5} title="A booking from request to payout">
            <p>Every booking moves through these statuses. The admin&apos;s Bookings tab shows the right button for the next step.</p>
            <GuideTable head={["Status", "Renter sees", "Who moves it", "What happens"]}>
              {statuses.map(({ s, who, how }) => (
                <Row key={s} c={[s.replace("_", " "), STATUS_LABEL[s], who, how]} />
              ))}
            </GuideTable>
            <Callout>
              Owners are paid <strong>after</strong> the machine is returned and inspected, unless they turned on instant payout. The
              deposit is held the whole time and refunded after inspection.
            </Callout>
          </Section>

          {/* 6 */}
          <Section id="fees" n={6} title="Fees, cover and deposits">
            <GuideTable head={["Charge", "Rule", "Who pays", "Where it goes"]}>
              <Row c={["Rental", "Daily rate × days", "Renter", "Owner, minus commission"]} />
              <Row c={["Operator", "Operator daily rate × days (optional)", "Renter", "Owner in full, no commission"]} />
              <Row c={["Commission", `${pct(0.12)} of rental on heavy plant, ${pct(0.2)} on small tools. Owner Pro takes ${PLAN_COMMISSION_DISCOUNT.pro * 100} points off, Fleet ${PLAN_COMMISSION_DISCOUNT.fleet * 100}. None on our own stock.`, "Owner (deducted)", "PrimeMach"]} />
              <Row c={["Service fee", `${pct(FEES.serviceFeeRate)} of rental plus operator`, "Renter", "PrimeMach"]} />
              <Row c={["Damage waiver", `${pct(FEES.damageWaiverRate)} of rental. On by default. Covers accidental damage.`, "Renter", "Claims pool"]} />
              <Row c={["Premium cover", `${pct(FEES.premiumCoverRate)} of rental instead of the waiver. Covers damage and theft.`, "Renter", "Claims pool"]} />
              <Row c={["Deposit (refundable)", `With cover: ${FEES.depositDaysWithWaiver} day's rent. Without cover: the higher of ${FEES.depositDaysWithoutWaiver} days' rent or ${pct(FEES.depositValueRateWithoutWaiver)} of the machine's value.`, "Renter", "Held, refunded after inspection"]} />
              <Row c={["Delivery", `Haulage cost plus ${pct(FEES.deliveryMarginRate)}. Typical: ${DELIVERY_ESTIMATE.heavy_plant.vehicle} for heavy plant from ${formatNaira(deliveryPrice(DELIVERY_ESTIMATE.heavy_plant.fromKobo))}, ${DELIVERY_ESTIMATE.small_tools.vehicle} for small tools from ${formatNaira(deliveryPrice(DELIVERY_ESTIMATE.small_tools.fromKobo))}.`, "Renter", "Haulier, margin to PrimeMach"]} />
            </GuideTable>

            <h3>Worked example</h3>
            <p>A CAT excavator at {naira(example.dailyRateKobo)} a day for {example.days} days, worth {naira(example.equipmentValueKobo)}, from a free-plan owner:</p>
            <GuideTable head={["", "Damage waiver", "Premium cover", "No cover"]}>
              <Row c={["Rental", naira(withWaiver.rentalKobo), naira(withPremium.rentalKobo), naira(noCover.rentalKobo)]} />
              <Row c={["Service fee", naira(withWaiver.serviceFeeKobo), naira(withPremium.serviceFeeKobo), naira(noCover.serviceFeeKobo)]} />
              <Row c={["Cover", naira(withWaiver.waiverKobo), naira(withPremium.waiverKobo), naira(noCover.waiverKobo)]} />
              <Row c={["Deposit", naira(withWaiver.depositKobo), naira(withPremium.depositKobo), naira(noCover.depositKobo)]} />
              <Row c={[<strong key="t">Renter pays now</strong>, <strong key="a">{naira(withWaiver.totalDueKobo)}</strong>, <strong key="b">{naira(withPremium.totalDueKobo)}</strong>, <strong key="c">{naira(noCover.totalDueKobo)}</strong>]} />
              <Row c={["Commission (12%)", naira(withWaiver.commissionKobo), naira(withPremium.commissionKobo), naira(noCover.commissionKobo)]} />
              <Row c={["Owner is paid", naira(withWaiver.ownerPayoutKobo), naira(withPremium.ownerPayoutKobo), naira(noCover.ownerPayoutKobo)]} />
              <Row c={["PrimeMach keeps (commission + fee)", naira(withWaiver.platformTakeKobo), naira(withPremium.platformTakeKobo), naira(noCover.platformTakeKobo)]} />
            </GuideTable>
            <p className="text-sm text-muted">Fee rules live in <Code>src/lib/pricing.ts</Code>. A booking keeps the prices it was made at, even if the rules change later.</p>
          </Section>

          {/* 7 */}
          <Section id="owners" n={7} title="Owners: listing and getting paid">
            <ol>
              <li>
                <strong>List.</strong> The owner fills in <Code>/list</Code> (or a marketer sends them their <Code>/r/CODE</Code> link):
                name, phone, business name, category, title, description, area, daily rate, rough machine value, operator rate if they
                offer one, whether they deliver, and a marketer code if they have one. Listing is free.
              </li>
              <li><strong>Photos.</strong> After listing, the owner is invited to log in with Google (using the email they gave) and add up to 8 photos in the owner portal. The first photo is the cover.</li>
              <li><strong>Review.</strong> The listing arrives as <em>to review</em> and ops gets a WhatsApp alert. Someone checks the owner and the machine, then clicks <em>Make live</em> in Admin → Listings. Aim for one working day.</li>
              <li><strong>Limit.</strong> Free owners can have {FREE_LISTING_LIMIT} listings that aren&apos;t paused. Owner Pro and Fleet are unlimited.</li>
              <li><strong>Bookings.</strong> We handle the renter, payment and delivery. The owner sees each booking in their portal.</li>
              <li>
                <strong>Getting paid.</strong> After return and inspection, the admin pays the owner&apos;s share by Paystack transfer to the
                bank account saved in Admin → Owners. With instant payout on, they are paid when the machine goes on hire, less{" "}
                {pct(INSTANT_PAYOUT.rate)} (minimum {naira(INSTANT_PAYOUT.minKobo)}).
              </li>
            </ol>
            <p>
              <strong>Verified owner</strong> is a free tick the admin sets in Admin → Owners after checking someone out; it shows a badge on
              their listings. <strong>Verified Gold</strong> is the paid, yearly version with a yard visit (section 9).
            </p>
          </Section>

          {/* 8 */}
          <Section id="portal" n={8} title="The owner portal">
            <p>
              Owners log in at <Code>/owner</Code> with Continue with Google. The Google email must match the email on their owner
              account: set or fix it in Admin → Owners → Edit (Login email). Someone who logs in with an email that has no owner account
              is told to message us. Owners without a Google account can keep using their private link.
            </p>
            <p>
              The older private link <Code>/owner/&lt;secret&gt;</Code> still works. Create it in Admin → Owners and send it with the
              &ldquo;Send on WhatsApp&rdquo; button. Anyone with the link can see the page, so if it leaks, click &ldquo;New portal link&rdquo;:
              the old one stops working at once. Prefer telling owners to log in.
            </p>
            <GuideTable head={["Section", "What the owner sees or does"]}>
              <Row c={["Header", "Their plan (Free, Owner Pro or Fleet) and end date, Gold badge, link to their storefront."]} />
              <Row c={["Numbers", "Machines live, paid bookings, money paid to them and money held until return, and how booked their machines were in the last 30 days."]} />
              <Row c={["Your machines", `Each machine's status and boosts. On Fleet, also booked days, earnings, last hire and an idle alert after ${IDLE_DAYS} days without a hire.`]} />
              <Row c={["Photos", "Up to 8 photos per machine, uploaded from their phone (shrunk before upload). The first is the cover renters see in search; they can change the cover or remove photos. Photos go live straight away, so check them when you review a listing."]} />
              <Row c={["Booking calendar", "Pro and Fleet: the next 4 weeks per machine, booked days in yellow. To block days, they tell us on WhatsApp."]} />
              <Row c={["Recent bookings", "Last 20 bookings with their payout and status. Renters show by first name only."]} />
              <Row c={["Grow your bookings", "Buy any paid product for a machine or the whole account, then pay with Paystack."]} />
              <Row c={["Settings", "Storefront address (/yards/<name>), a short bio, and the instant payout switch."]} />
              <Row c={["Purchases", "Everything they have bought and whether it is live."]} />
            </GuideTable>
          </Section>

          {/* 9 */}
          <Section id="products" n={9} title="Paid owner products">
            <p>
              Owners buy these in their portal (or you give them one in Admin → Growth). Purchases have references starting{" "}
              <Code>PMG-</Code>. Products marked &ldquo;needs us&rdquo; wait in Admin → Growth until someone has done the visit, fitted the
              tracker or checked the banner; everything else goes live as soon as it is paid. A renewal starts when the current one ends.
            </p>
            <GuideTable head={["Product", "Price", "For", "Live", "What they get"]}>
              {PRODUCT_ORDER.map((k) => {
                const p = PRODUCTS[k];
                const price =
                  k === "inspection"
                    ? `${formatNaira(INSPECTION_PRICE.heavy_plant)} heavy plant, ${formatNaira(INSPECTION_PRICE.small_tools)} small tools`
                    : `${formatNaira(p.priceKobo)} / ${p.unit === "once" ? "one-off" : UNIT_LABEL[p.unit][0]}${p.min > 1 ? ` (min ${p.min} ${UNIT_LABEL[p.unit][1]})` : ""}`;
                return (
                  <Row
                    key={k}
                    c={[<strong key="n">{p.name}</strong>, price, p.perListing ? "One machine" : "Whole account", p.needsReview ? "Needs us" : "At once", p.perks.join(" · ")]}
                  />
                );
              })}
            </GuideTable>
            <h3>How paid placement orders search results</h3>
            <ol>
              <li>Up to 2 <em>Sponsored</em> machines whose search words match what the renter typed.</li>
              <li>Up to 3 <em>Top pick</em> machines when browsing their category.</li>
              <li>All <em>Featured</em> machines.</li>
              <li>Machines from Verified Gold owners.</li>
              <li>Everything else.</li>
            </ol>
            <p>
              A paid spot only lifts a machine that already matches the search, so renters never see an unrelated machine at the top.
              Homepage banners show one at a time and rotate daily if several are booked. Featured machines also appear on the
              website&apos;s Featured section. Prices live in <Code>src/lib/growth.ts</Code>.
            </p>
            <h3>Empty spots advertise themselves</h3>
            <p>
              When a paid spot hasn&apos;t been sold, renters see a dashed yellow &ldquo;Your ad can be here&rdquo; box in its place, with
              the starting price and a link to the price list (<Code>/grow</Code>). It disappears as soon as an owner buys the spot.
            </p>
            <GuideTable head={["Spot", "Where", "Shown when"]}>
              <Row c={["Homepage banner", "Top of the app's home page", "No banner is live today"]} />
              <Row c={["Featured spot", "Featured row on the home page, /featured and the website's Featured section", "Fewer than 4 machines are featured; the empty places fill the row up to 4"]} />
              <Row c={["Top of category", "Above the results on a category page", "No machine is pinned to that category"]} />
              <Row c={["Sponsored search", "Above search results", "No sponsored machine matches what the renter typed"]} />
            </GuideTable>
          </Section>

          {/* 10 */}
          <Section id="marketers" n={10} title="Field marketers">
            <p>Marketers sign up owners and bring in renters on the ground. Each has a code such as <Code>LEKKI1</Code>.</p>
            <ul>
              <li><strong>Owner link:</strong> <Code>app.primemach.ng/r/CODE</Code> opens the listing form with the code remembered.</li>
              <li><strong>Renter link:</strong> <Code>app.primemach.ng/r/CODE?to=equipment</Code> opens browse with the code remembered.</li>
              <li>The code is remembered in the browser for {Math.round(REF_COOKIE_MAX_AGE / 86400)} days. Owners can also type it on the listing form.</li>
              <li>
                <strong>Who gets credit for a booking:</strong> the marketer whose link the renter used; if none, the marketer who brought
                in the listing.
              </li>
              <li>
                <strong>Commission:</strong> a rate per marketer (default 3%) of the rental value of paid bookings they are credited with.
                It becomes payable once the equipment is back (status Returned), so a cancelled hire never costs a commission.
              </li>
              <li>
                <strong>Automatic payouts:</strong> every Monday at 9 AM Lagos time, each active marketer with at least{" "}
                {formatNaira(minimumPayoutKobo())} ready and a verified bank account gets one Paystack transfer covering all their ready
                bookings, and a WhatsApp message. Smaller balances roll over. The run only sends money when{" "}
                <Code>MARKETER_PAYOUTS_AUTO</Code> is <Code>on</Code>; Admin → Marketers also has <em>Pay now</em> per marketer.
                A failed or reversed transfer frees its bookings and is retried next run.
              </li>
              <li>
                <strong>Their own page:</strong> <Code>app.primemach.ng/m/&lt;secret&gt;</Code> shows a marketer what they&apos;ve
                been paid, what&apos;s in the next payout, what&apos;s still on hire, their bookings (renter first names only), machines
                they brought in and their links. Make or replace the link in Admin → Marketers and send it on WhatsApp.
              </li>
            </ul>
            <p>If a code is used but nobody set it up, Admin → Marketers flags it in red so you can add the person.</p>
          </Section>

          {/* 11 */}
          <Section id="admin" n={11} title="The admin, tab by tab">
            <p>Sign in at <Code>/admin</Code> with the admin password. A session lasts 12 hours. Changing the password signs everyone out.</p>
            <AdminTab href="/admin" name="Overview">
              The health of the business at a glance: money collected from renters, PrimeMach revenue split by source, owner payouts
              due, deposits held, listing and booking counts (with a link to listings waiting for review), owners, renters, a row of
              booking statuses you can click, the marketer league table, and the latest listings and bookings. A yellow &ldquo;Demo
              data&rdquo; tag means the database isn&apos;t connected.
            </AdminTab>
            <AdminTab href="/admin/listings" name="Listings">
              Every listing with its owner and WhatsApp link, rate, status, marketer and where it came from. Filter by status or
              marketer, or search by title, owner or phone. <em>Make live</em> publishes a listing, <em>Pause</em> hides it.
              &ldquo;Edit marketer / note&rdquo; fixes the marketer code or adds an internal note (e.g. &ldquo;photos checked&rdquo;).
            </AdminTab>
            <AdminTab href="/admin/bookings" name="Bookings">
              Every booking from the web and WhatsApp: renter, dates, options, money (what&apos;s due, our share, the owner&apos;s,
              deposit and delivery) and the next-step buttons from section 5. Quote delivery from here by typing the haulage cost; the
              {" "}{pct(FEES.deliveryMarginRate)} margin is added for you. Bank transfers can be marked paid with their reference. Owner payouts
              go by Paystack in one click when the owner has a verified account, or you record a manual transfer.
            </AdminTab>
            <AdminTab href="/admin/marketers" name="Marketers">
              Add or edit a marketer: code, name, phone, area, commission rate and bank account. Each row shows their two links,
              listings, paid bookings, commission (paid, ready, still on hire), a <em>Pay now</em> button, and their private page
              link. Below is every payout sent, with its Paystack status.
            </AdminTab>
            <AdminTab href="/admin/owners" name="Owners">
              Every owner with their plan and Gold status, listings, money paid out and held, and payout bank account. Save a bank
              account once: with Paystack connected, it checks the account name and sets them up for one-click payouts. Tick
              &ldquo;Verified owner&rdquo; to show the badge. Set their <em>Login email</em> (the Google account they log in with) so the owner portal finds them. Create, resend or replace their private portal link here.
            </AdminTab>
            <AdminTab href="/admin/renters" name="Renters">
              One profile per phone number across web and WhatsApp: bookings (paid), total spent, channels used, first and last
              booking, and the marketer who brought them. Click the booking count to see their bookings.
            </AdminTab>
            <AdminTab href="/admin/growth" name="Growth">
              Paid owner products. Numbers for revenue, what&apos;s live, what&apos;s waiting for approval and unpaid checkouts. Filter
              by those. Approve a paid Gold visit, inspection, GPS tracker or banner to put it live; mark a bank-transfer purchase as
              paid; cancel. &ldquo;Give an owner a product&rdquo; grants one for free (launch offers) or records one sold offline.
            </AdminTab>
            <AdminTab href="/admin/guide" name="Guide">This page.</AdminTab>
            <p>
              <strong>WhatsApp inbox (yarnoga) ↗</strong> opens the back office where the team reads and answers WhatsApp chats. Any
              phone number in the admin is a <Code>wa.me</Code> link that opens a chat with that person.
            </p>
          </Section>

          {/* 12 */}
          <Section id="alerts" n={12} title="WhatsApp alerts and the inbox">
            <p>The app sends WhatsApp messages to the ops number and to customers:</p>
            <GuideTable head={["When", "Ops number gets", "Customer gets"]}>
              <Row c={["New booking", "Reference, machine, renter, dates, amount, operator and delivery address", "Web: nothing yet. WhatsApp: the price and payment link"]} />
              <Row c={["Booking paid", "PAID alert: arrange delivery", "Renter: payment received, we'll call to confirm delivery"]} />
              <Row c={["New listing", "Listing to review, with owner phone and marketer", "Owner sees a thank-you on screen"]} />
              <Row c={["Owner product paid, needs us", "Purchase to action in Admin → Growth", "Owner: payment received, we'll arrange it"]} />
              <Row c={["Owner product live", "Purchase live", "Owner: it's live until <date>"]} />
              <Row c={["Weekly marketer payout run", "Who was paid, whose balance was held back and why, and any problems", "Each marketer paid: the amount, how many bookings it covers, and a link to their page"]} />
            </GuideTable>
            <Callout>
              WhatsApp only delivers free-form messages within 24 hours of the person last messaging the business number. Renters
              who just booked are inside that window. For ops alerts to arrive reliably, the ops phone should message the business
              number once a day, until we switch to approved message templates.
            </Callout>
          </Section>

          {/* 13 */}
          <Section id="routine" n={13} title="Daily routine">
            <ol>
              <li><Link href="/admin" className="underline">Overview</Link>: check the numbers and the &ldquo;to review&rdquo; count.</li>
              <li><Link href="/admin/listings?status=pending" className="underline">Listings to review</Link>: call or WhatsApp the owner, check the machine and price, check its photos, make it live or leave a note.</li>
              <li><Link href="/admin/bookings?status=requested" className="underline">Requested bookings</Link>: confirm with the owner, quote delivery, confirm.</li>
              <li><Link href="/admin/bookings?status=paid" className="underline">Paid bookings</Link>: arrange delivery, then mark on hire.</li>
              <li><Link href="/admin/bookings?status=returned" className="underline">Returned bookings</Link>: refund the deposit, pay the owner.</li>
              <li><Link href="/admin/growth?show=approve" className="underline">Growth to approve</Link>: book yard visits, inspections and tracker installs; check banner text.</li>
              <li>WhatsApp inbox: answer anything the assistant couldn&apos;t.</li>
              <li>Mondays: check the marketer payout alert. Fix anyone held back (usually a missing or unverified bank account) on the Marketers tab, then use <em>Pay now</em> or let next week&apos;s run pick them up.</li>
            </ol>
          </Section>

          {/* 14 */}
          <Section id="setup" n={14} title="Settings and setup">
            <p>The app is set up with environment variables on the host (Hostinger, app.primemach.ng). Never put them in the code.</p>
            <GuideTable head={["Setting", "What it does"]}>
              <Row c={[<Code key="k">PUBLIC_SITE_URL</Code>, "The app's own address, used in WhatsApp replies, payment links and marketer links."]} />
              <Row c={[<Code key="k">NEXT_PUBLIC_WEBSITE_URL</Code>, "The website the app's logo and footer link back to (primemach.ng)."]} />
              <Row c={[<Code key="k">SUPABASE_URL</Code>, "With the service role key, connects the real database. Without them, the app runs on demo data."]} />
              <Row c={[<Code key="k">WHATSAPP_ACCESS_TOKEN</Code>, "With the phone number id, app secret and verify token, connects the WhatsApp assistant. Without it, replies are only logged."]} />
              <Row c={[<Code key="k">NEXT_PUBLIC_WHATSAPP_NUMBER</Code>, "The number behind the \"Book on WhatsApp\" button."]} />
              <Row c={[<Code key="k">OPS_WHATSAPP_NUMBER</Code>, "Where ops alerts go."]} />
              <Row c={[<Code key="k">PAYSTACK_SECRET_KEY</Code>, "Turns on card payments and owner transfers. Transfers must be enabled on the Paystack account, with transfer OTP off for one-click payouts."]} />
              <Row c={[<Code key="k">MARKETER_PAYOUTS_AUTO</Code>, "Set to on to let the weekly run send marketer commission. Off, the run only reports what it would pay."]} />
              <Row c={[<Code key="k">CRON_SECRET</Code>, "Long random password the weekly payout run sends. Also saved as a GitHub repository secret, with PRIMEMACH_APP_URL."]} />
              <Row c={[<Code key="k">MARKETER_PAYOUT_MIN_NAIRA</Code>, "Smallest weekly transfer to a marketer, default 2000. Smaller balances roll over."]} />
              <Row c={[<Code key="k">ADMIN_PASSWORD</Code>, "The admin password, 8 characters or more. The admin is off until it is set."]} />
              <Row c={[<Code key="k">GOOGLE_CLIENT_ID</Code>, "With GOOGLE_CLIENT_SECRET, turns on logging in (Continue with Google). Until both are set, the login page says logging in is off. The Google OAuth client needs the redirect address <PUBLIC_SITE_URL>/auth/google/callback."]} />
              <Row c={[<Code key="k">AUTH_SECRET</Code>, "Optional, 16+ random characters. Signs login cookies; without it a key is derived from the Supabase service key. Changing it logs everyone out."]} />
              <Row c={[<Code key="k">WHATSAPP_INBOX_URL</Code>, "Where the WhatsApp inbox button goes (the yarnoga back office)."]} />
            </GuideTable>
            <p>
              Webhooks to set: Meta (WhatsApp) to <Code>/api/whatsapp/webhook</Code>, Paystack to <Code>/api/paystack/webhook</Code>
              (it also confirms marketer transfers). The weekly payout run is a GitHub Action that calls{" "}
              <Code>/api/cron/marketer-payouts</Code>.
              Category names and commission rates are in the database (<Code>equip_categories</Code>); everything else is in the code.
            </p>
          </Section>

          {/* 15 */}
          <Section id="glossary" n={15} title="Glossary">
            <dl className="grid gap-x-6 gap-y-3 sm:grid-cols-[11rem_1fr]">
              <Term t="PM-XXXXXX">A booking reference. Renters quote it on WhatsApp.</Term>
              <Term t="PMG-XXXXXXXX">An owner purchase (paid product) reference.</Term>
              <Term t="Own stock">Equipment PrimeMach owns. No owner payout; we keep the rental.</Term>
              <Term t="Heavy plant">Excavators, cranes, loaders and backhoes, tippers and trucks.</Term>
              <Term t="Small tools">Scaffolding, formwork, mixers, vibrators, compactors, generators and pumps.</Term>
              <Term t="Live">A listing renters can see and book (status active).</Term>
              <Term t="To review">A new listing waiting for an admin check (status pending).</Term>
              <Term t="Damage waiver">Optional cover a renter pays for that lowers their deposit.</Term>
              <Term t="Deposit">Refundable money held until the machine is back and inspected.</Term>
              <Term t="Payout">The owner&apos;s share, sent after return (or on hire with instant payout).</Term>
              <Term t="Marketer code">A field marketer&apos;s ID, used in links and on the listing form.</Term>
              <Term t="Marketer page">A field marketer&apos;s private page at /m/&lt;secret&gt;. Treat it like a password.</Term>
              <Term t="Ad placeholder">A &ldquo;Your ad can be here&rdquo; box shown in a paid spot nobody has bought yet.</Term>
              <Term t="Login email">The Google email an owner logs in with. Set in Admin → Owners; it links their login to their machines.</Term>
              <Term t="Portal link">An owner&apos;s private page address. Treat it like a password.</Term>
              <Term t="Storefront">An owner&apos;s public page at /yards/&lt;name&gt;.</Term>
              <Term t="Kobo">The app stores money in kobo (₦1 = 100 kobo) to avoid rounding errors.</Term>
            </dl>
          </Section>

          {/* 16 */}
          <Section id="not-built" n={16} title="Not built yet">
            <ul>
              <li>Refunding deposits from the admin (do it by hand in Paystack or by transfer).</li>
              <li>Logging in with a WhatsApp code (Google login only for now).</li>
              <li>Flutterwave as a second way to pay.</li>
              <li>Equipment financing and lease-to-own leads (built, then paused in December 2026; ask to bring it back).</li>
              <li>Operator booking fee and corporate credit accounts.</li>
              <li>Approved WhatsApp message templates for alerts outside the 24-hour window.</li>
            </ul>
          </Section>
        </article>
      </div>
    </>
  );
}

function Section({ id, n, title, children }: { id: string; n: number; title: string; children: React.ReactNode }) {
  return (
    <section id={id} className="scroll-mt-28 space-y-4">
      <h2 className="text-xl md:text-2xl">
        <span className="mr-2 text-muted">{n}.</span>
        {title}
      </h2>
      {children}
    </section>
  );
}

function GuideTable({ head, children }: { head: string[]; children: React.ReactNode }) {
  return (
    <div className="glass-light overflow-x-auto rounded-2xl">
      <table className="w-full text-left text-sm">
        <thead className="border-b border-line text-muted">
          <tr>{head.map((h, i) => <th key={i} className="px-4 py-3 font-normal">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line align-top">{children}</tbody>
      </table>
    </div>
  );
}

function Row({ c }: { c: React.ReactNode[] }) {
  return (
    <tr>
      {c.map((cell, i) => (
        <td key={i} className={`px-4 py-3 ${i === 0 ? "whitespace-nowrap" : ""}`}>{cell}</td>
      ))}
    </tr>
  );
}

function AdminTab({ href, name, children }: { href: string; name: string; children: React.ReactNode }) {
  return (
    <div className="glass-light rounded-2xl p-5">
      <h3 className="!mt-0">
        <Link href={href} className="underline decoration-line underline-offset-4 hover:decoration-foreground">{name}</Link>
      </h3>
      <p className="mt-1 text-sm">{children}</p>
    </div>
  );
}

function Callout({ children }: { children: React.ReactNode }) {
  return <p className="rounded-2xl border border-brand/60 bg-brand/10 px-5 py-4 text-sm">{children}</p>;
}

function Code({ children }: { children: React.ReactNode }) {
  return <code className="rounded bg-line/60 px-1.5 py-0.5 text-[0.9em]">{children}</code>;
}

function Term({ t, children }: { t: string; children: React.ReactNode }) {
  return (
    <>
      <dt className="font-semibold">{t}</dt>
      <dd className="text-muted">{children}</dd>
    </>
  );
}
