import Link from "next/link";
import { GoldBadge } from "@/components/ListingCard";
import { lagosTodayIso } from "@/lib/bookings";
import {
  calendar,
  computePerks,
  effectiveCommissionRate,
  FREE_LISTING_LIMIT,
  IDLE_DAYS,
  INSPECTION_PRICE,
  INSTANT_PAYOUT,
  isLive,
  listingPerks,
  machineStats,
  ownerDisplayName,
  ownerPerks,
  PRODUCT_ORDER,
  PRODUCTS,
  UNIT_LABEL,
} from "@/lib/growth";
import { formatNaira } from "@/lib/pricing";
import { describePromotion } from "@/lib/promotions";
import { MAX_PHOTOS, photosOf } from "@/lib/photos";
import { getStore } from "@/lib/store";
import { hasStorefront } from "@/lib/storefront";
import type { Owner } from "@/lib/types";
import { buyProduct, saveOwnerSettings } from "./actions";
import { PhotoManager } from "./PhotoManager";

const PAID = new Set(["paid", "on_hire", "returned", "payout_released"]);
const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", timeZone: "Africa/Lagos" }) : "—";
const N = ({ k }: { k: number }) => <span className="naira">{formatNaira(k)}</span>;

/**
 * The owner's private dashboard. Reached either by logging in (/owner) or by the older
 * secret link we send on WhatsApp (/owner/<token>), which keeps working. token is set only for the latter.
 */
export async function OwnerPortal({ owner, token, sp }: { owner: Owner; token: string | null; sp: Record<string, string | string[] | undefined> }) {
  const store = getStore();

  const [allListings, bookings, promotions, categories] = await Promise.all([
    store.listAllListings(),
    store.listBookings(),
    store.listPromotions({ ownerId: owner.id }),
    store.listCategories(),
  ]);
  const perks = computePerks(promotions);
  const op = ownerPerks(perks, owner.id);
  const listings = allListings.filter((l) => l.owner_id === owner.id);
  const ids = new Set(listings.map((l) => l.id));
  const mine = bookings.filter((b) => ids.has(b.listing_id));
  const paid = mine.filter((b) => PAID.has(b.status));
  const released = paid.filter((b) => b.status === "payout_released" || b.payout_reference);
  const held = paid.filter((b) => !(b.status === "payout_released" || b.payout_reference));
  const stats = machineStats(listings, mine);
  const avgUse = stats.length ? stats.reduce((a, s) => a + s.utilisation, 0) / stats.length : 0;
  const idle = stats.filter((s) => s.idle);
  const cal = calendar(listings.filter((l) => l.status === "active"), mine, lagosTodayIso());
  const catById = new Map(categories.map((c) => [c.slug, c]));
  const pro = op.plan !== "free";
  const fleet = op.plan === "fleet";
  const titleOf = new Map(listings.map((l) => [l.id, l.title]));
  const msg = typeof sp.ok === "string" ? sp.ok : null;
  const err = typeof sp.err === "string" ? sp.err : null;
  const heavy = catById.get("excavators")?.commission_rate ?? 0.12;

  return (
    <div className="relative mx-auto max-w-6xl px-4 py-8">
      <div className="pointer-events-none absolute right-0 top-10 -z-10 h-80 w-80 rounded-full bg-brand opacity-25 blur-[110px]" />
      {(msg || err) && (
        <p className={`mb-6 rounded-xl px-4 py-3 text-sm ${err ? "bg-red-50 text-red-700" : "bg-green-50 text-ok"}`} role="status">{err || msg}</p>
      )}
      <p className="text-sm text-muted">Owner portal</p>
      <h1 className="text-2xl md:text-4xl">{ownerDisplayName(owner)}</h1>
      <div className="mt-3 flex flex-wrap items-center gap-2 text-sm">
        <span className="rounded-full bg-brand-ink px-3 py-0.5 text-background">
          {op.plan === "free" ? "Free plan" : `${PRODUCTS[op.plan].name} until ${day(op.planEndsAt)}`}
        </span>
        {op.gold && <GoldBadge>Verified Gold until {day(op.goldEndsAt)}</GoldBadge>}
        {hasStorefront(op) && owner.slug && (
          <Link href={`/yards/${owner.slug}`} className="underline">Your storefront ↗</Link>
        )}
      </div>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Machines live" value={`${listings.filter((l) => l.status === "active").length} of ${listings.length}`} hint={pro ? "Unlimited listings" : `Free plan: up to ${FREE_LISTING_LIMIT}`} />
        <Stat label="Paid bookings" value={String(paid.length)} hint={`${mine.length} requests in total`} />
        <Stat label="Paid to you" value={<N k={released.reduce((a, b) => a + b.owner_payout_kobo - (b.payout_fee_kobo ?? 0), 0)} />} hint={<>Held until return: <N k={held.reduce((a, b) => a + b.owner_payout_kobo, 0)} /></>} />
        <Stat label="Booked days, last 30" value={`${Math.round(avgUse * 100)}%`} hint="Average across your machines" />
      </section>

      {/* Fleet dashboard */}
      <section className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-2">
          <h2 className="text-xl">Your machines</h2>
          {!fleet && <p className="text-sm text-muted">Fleet plan adds earnings, use and idle alerts per machine.</p>}
        </div>
        {fleet && idle.length > 0 && (
          <div className="mt-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
            <strong>{idle.length} machine{idle.length === 1 ? " has" : "s have"} had no hire for {IDLE_DAYS}+ days:</strong>{" "}
            {idle.map((s) => s.listing.title).join(", ")}. Try a featured week, sponsored search or a lower daily rate.
          </div>
        )}
        <div className="glass-light mt-4 overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                <th className="px-4 py-3 font-normal">Machine</th>
                <th className="px-4 py-3 font-normal">Status</th>
                <th className="px-4 py-3 font-normal">Boosts and badges</th>
                {fleet && <th className="px-4 py-3 font-normal">Booked, 30 days</th>}
                {fleet && <th className="px-4 py-3 font-normal">Earned</th>}
                {fleet && <th className="px-4 py-3 font-normal">Last hire</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {stats.map((s) => {
                const lp = listingPerks(perks, s.listing.id);
                const tags = [lp.featured && "Featured", lp.categoryTop && "Top of category", lp.sponsored && "Sponsored", lp.inspected && "Inspected", lp.gps && "GPS"].filter(Boolean);
                return (
                  <tr key={s.listing.id}>
                    <td className="px-4 py-3">
                      {s.listing.status === "active" ? <Link className="underline" href={`/equipment/${s.listing.id}`}>{s.listing.title}</Link> : s.listing.title}
                      <p className="text-xs text-muted"><N k={s.listing.daily_rate_kobo} /> / day · {s.listing.area}</p>
                    </td>
                    <td className="px-4 py-3">{s.listing.status === "active" ? "Live" : s.listing.status === "pending" ? "In review" : "Paused"}</td>
                    <td className="px-4 py-3 text-xs">{tags.length ? tags.join(" · ") : <span className="text-muted">None</span>}</td>
                    {fleet && <td className="px-4 py-3">{s.bookedDays} days ({Math.round(s.utilisation * 100)}%){s.idle && <span className="ml-1 text-amber-700">idle</span>}</td>}
                    {fleet && <td className="px-4 py-3"><N k={s.earnedKobo} /></td>}
                    {fleet && <td className="px-4 py-3">{s.lastHireAt ?? "Never"}</td>}
                  </tr>
                );
              })}
              {!stats.length && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">No machines yet. <Link href="/list" className="underline">List one</Link>.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {/* Photos */}
      <section className="mt-10" id="photos">
        <h2 className="text-xl">Photos</h2>
        <p className="mt-1 text-sm text-muted">
          Clear photos get more bookings. Add up to {MAX_PHOTOS} per machine: the first is the cover renters see in search.
        </p>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {listings.map((l) => (
            <PhotoManager key={l.id} listingId={l.id} title={l.title} photos={photosOf(l)} token={token} max={MAX_PHOTOS} />
          ))}
          {!listings.length && <p className="text-sm text-muted">List a machine first, then add its photos here.</p>}
        </div>
      </section>

      {/* Booking calendar */}
      <section className="mt-10">
        <h2 className="text-xl">Booking calendar, next 4 weeks</h2>
        {pro ? (
          <div className="glass-light mt-4 overflow-x-auto rounded-2xl p-4">
            <table className="text-xs">
              <thead>
                <tr>
                  <th className="pr-3 text-left font-normal text-muted">Machine</th>
                  {cal.dates.map((d) => (
                    <th key={d} className="w-7 px-0.5 text-center font-normal text-muted">{Number(d.slice(8))}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {cal.rows.map((r) => (
                  <tr key={r.listing.id}>
                    <td className="max-w-[12rem] truncate py-1 pr-3">{r.listing.title}</td>
                    {r.cells.map((c, i) => (
                      <td key={i} className="px-0.5 py-1">
                        <div title={c ? `${cal.dates[i]}: ${c}` : cal.dates[i]} className={`h-5 w-6 rounded ${c ? "bg-brand" : "bg-line/70"}`} />
                      </td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="mt-3 text-xs text-muted">Yellow days are booked (confirmed or paid). Tell us on WhatsApp to block days you need the machine yourself.</p>
          </div>
        ) : (
          <p className="mt-2 text-sm text-muted">The booking calendar comes with Owner Pro and Fleet.</p>
        )}
      </section>

      {/* Bookings */}
      <section className="mt-10">
        <h2 className="text-xl">Recent bookings</h2>
        <div className="glass-light mt-4 overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[640px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>{["Ref", "Machine", "Dates", "Renter", "Your payout", "Status"].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {mine.slice(0, 20).map((b) => (
                <tr key={b.id}>
                  <td className="px-4 py-3">{b.reference}</td>
                  <td className="px-4 py-3">{titleOf.get(b.listing_id)}</td>
                  <td className="px-4 py-3">{b.start_date} · {b.days}d</td>
                  <td className="px-4 py-3">{b.renter_name.split(" ")[0]}</td>
                  <td className="px-4 py-3"><N k={b.owner_payout_kobo - (b.payout_fee_kobo ?? 0)} /></td>
                  <td className="px-4 py-3">{b.payout_reference ? "Paid to you" : b.status.replace("_", " ")}</td>
                </tr>
              ))}
              {!mine.length && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">No bookings yet.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      {/* Grow */}
      <section className="mt-12" id="grow">
        <h2 className="text-xl">Grow your bookings</h2>
        <p className="mt-1 text-sm text-muted">
          Pay with Paystack. Featured spots, sponsored search and plans go live straight away. <Link href="/grow" className="underline">Compare everything</Link>.
        </p>
        <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {PRODUCT_ORDER.map((k) => {
            const p = PRODUCTS[k];
            const choices = listings.filter((l) => l.status === "active" || k === "inspection" || k === "gps");
            if (p.perListing && !choices.length) return null;
            const runningPlan = (k === "pro" || k === "fleet") && op.plan === k;
            return (
              <form key={k} action={buyProduct} className="glass-light flex flex-col gap-3 rounded-2xl p-5 text-sm">
                {token && <input type="hidden" name="token" value={token} />}
                <input type="hidden" name="kind" value={k} />
                <div>
                  <h3>{p.name}</h3>
                  <p className="mt-1 text-muted">{p.blurb}</p>
                  {k === "pro" && <p className="mt-1 text-xs">Excavators: {Math.round(heavy * 100)}% becomes {Math.round(effectiveCommissionRate(heavy, "pro") * 100)}% commission.</p>}
                </div>
                <p>
                  {k === "inspection" ? (
                    <><N k={INSPECTION_PRICE.heavy_plant} /> heavy plant · <N k={INSPECTION_PRICE.small_tools} /> small tools</>
                  ) : (
                    <><N k={p.priceKobo} /> <span className="text-muted">/ {p.unit === "once" ? "machine" : UNIT_LABEL[p.unit][0]}</span></>
                  )}
                </p>
                {p.perListing && (
                  <select name="listingId" className="field !py-2" required>
                    {choices.map((l) => <option key={l.id} value={l.id}>{l.title}</option>)}
                  </select>
                )}
                {p.max > 1 && (
                  <label className="flex items-center gap-2">
                    <input name="quantity" type="number" min={p.min} max={p.max} defaultValue={p.min} className="field !w-24 !py-2" />
                    <span className="text-muted">{UNIT_LABEL[p.unit][1]}</span>
                  </label>
                )}
                {k === "sponsored" && <input name="keywords" placeholder="Search words, e.g. excavator lekki" className="field !py-2" />}
                {k === "banner" && <input name="headline" required minLength={10} maxLength={90} placeholder="Headline, e.g. Cranes ready for the dry season" className="field !py-2" />}
                <button className="btn mt-auto !py-2">{runningPlan ? "Extend" : "Continue to payment"}</button>
              </form>
            );
          })}
        </div>
        <p className="mt-4 text-sm"><Link href="/finance" className="underline">Want to add a machine to your fleet? Ask about financing →</Link></p>
      </section>

      {/* Settings */}
      <section className="mt-12 grid gap-6 md:grid-cols-2" id="settings">
        <form action={saveOwnerSettings} className="glass-light space-y-4 rounded-2xl p-5 text-sm">
          <h2 className="text-xl">Settings</h2>
          {token && <input type="hidden" name="token" value={token} />}
          <div>
            <label className="label" htmlFor="slug">Storefront address</label>
            <div className="flex items-center gap-1">
              <span className="text-muted">app.primemach.ng/yards/</span>
              <input id="slug" name="slug" defaultValue={owner.slug ?? ""} placeholder="your-yard" className="field !py-2" />
            </div>
            {!hasStorefront(op) && <p className="mt-1 text-xs text-muted">Your storefront goes public with Owner Pro, Fleet or Verified Gold.</p>}
          </div>
          <div>
            <label className="label" htmlFor="bio">About your yard</label>
            <textarea id="bio" name="bio" rows={3} maxLength={400} defaultValue={owner.bio ?? ""} className="field" />
          </div>
          <label className="flex items-start gap-2">
            <input type="checkbox" name="instantPayout" defaultChecked={Boolean(owner.instant_payout)} className="mt-1" />
            <span>
              <strong>Instant payout.</strong> Get paid once the machine is on hire instead of after it comes back. Fee: {INSTANT_PAYOUT.rate * 100}% of the payout (min <N k={INSTANT_PAYOUT.minKobo} />).
            </span>
          </label>
          <button className="btn !py-2">Save settings</button>
        </form>

        <div className="glass-light rounded-2xl p-5 text-sm">
          <h2 className="text-xl">Purchases</h2>
          <ul className="mt-3 divide-y divide-line">
            {promotions.slice(0, 15).map((p) => (
              <li key={p.id} className="flex justify-between gap-3 py-2">
                <span>
                  <Link href={`/grow/${p.reference}`} className="underline">{describePromotion(p)}</Link>
                  {p.listing_id && <span className="block text-xs text-muted">{titleOf.get(p.listing_id)}</span>}
                </span>
                <span className="text-right text-xs text-muted">
                  {isLive(p) ? `Live to ${day(p.ends_at)}` : p.status.replace("_", " ")}
                  <span className="block"><N k={p.amount_kobo} /></span>
                </span>
              </li>
            ))}
            {!promotions.length && <li className="py-2 text-muted">Nothing yet.</li>}
          </ul>
          {token ? (
            <p className="mt-4 text-xs text-muted">
              Keep this page private: anyone with the link can see it. Easier and safer:{" "}
              <Link href="/login?next=/owner" className="underline">log in with your WhatsApp number</Link> instead.
            </p>
          ) : (
            <p className="mt-4 text-xs text-muted">Logged in as {owner.phone ? `+${owner.phone}` : owner.email}. <Link href="/account" className="underline">Your account</Link></p>
          )}
        </div>
      </section>
    </div>
  );
}

function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="glass-light rounded-2xl p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}
