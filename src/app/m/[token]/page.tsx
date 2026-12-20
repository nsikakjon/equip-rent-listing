import { notFound } from "next/navigation";
import { siteUrl } from "@/lib/bookings";
import { autoPayoutsOn, marketerLedger, minimumPayoutKobo, type LineState } from "@/lib/marketer-payouts";
import { formatNaira } from "@/lib/pricing";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your numbers · PrimeMach", robots: { index: false, follow: false } };

const DAY = 24 * 60 * 60 * 1000;
const thirtyDaysAgo = (now = new Date()) => now.getTime() - 30 * DAY;
const day = (iso: string | null | undefined) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "—";
const N = ({ k }: { k: number }) => <span className="naira">{formatNaira(k)}</span>;
const firstName = (name: string) => name.trim().split(/\s+/)[0] || "Renter";

const STATE: Record<LineState, { label: string; cls: string }> = {
  waiting: { label: "On hire", cls: "bg-amber-50 text-amber-800 border-amber-200" },
  ready: { label: "Next payout", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  sending: { label: "Being sent", cls: "bg-blue-50 text-blue-800 border-blue-200" },
  paid: { label: "Paid", cls: "bg-green-50 text-ok border-green-200" },
};

/** A field marketer's own numbers, reached by the private link we send them on WhatsApp. */
export default async function MarketerPage({ params }: PageProps<"/m/[token]">) {
  const { token } = await params;
  const store = getStore();
  const m = /^[A-Za-z0-9_-]{8,64}$/.test(token) ? await store.getMarketerByToken(token) : null;
  if (!m) notFound();

  const [listings, bookings, payouts] = await Promise.all([
    store.listAllListings(),
    store.listBookings(10_000),
    store.listMarketerPayouts({ code: m.code }),
  ]);
  const ledger = marketerLedger(m, bookings, payouts);
  const mine = listings.filter((l) => l.marketer_code === m.code);
  const theirBookings = bookings.filter((b) => b.marketer_code === m.code);
  const titleOf = new Map(listings.map((l) => [l.id, l.title]));
  const since = thirtyDaysAgo();
  const recent = (iso: string | null | undefined) => Boolean(iso) && new Date(iso as string).getTime() >= since;
  const paid30 = ledger.lines.filter((l) => recent(l.booking.paid_at ?? l.booking.created_at));
  const sentPayouts = payouts.filter((p) => p.status === "success" || p.status === "processing" || p.status === "otp");
  const site = siteUrl();
  const rate = Math.round(m.commission_rate * 1000) / 10;
  const min = minimumPayoutKobo();

  return (
    <div className="relative mx-auto max-w-5xl px-4 py-8">
      <div className="pointer-events-none absolute right-0 top-10 -z-10 h-80 w-80 rounded-full bg-brand opacity-25 blur-[110px]" />
      <p className="text-sm text-muted">Marketer · code {m.code}</p>
      <h1 className="text-2xl md:text-4xl">{m.name}</h1>
      <p className="mt-2 text-sm text-muted">
        You earn {rate}% of the rental value on every paid booking you bring in.
        {!m.active && <span className="ml-1 text-red-700">Your code is paused. Talk to PrimeMach.</span>}
      </p>

      <section className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Paid to you" value={<N k={ledger.paidKobo} />} hint={ledger.sendingKobo ? <>Being sent: <N k={ledger.sendingKobo} /></> : `${sentPayouts.length} payout${sentPayouts.length === 1 ? "" : "s"} so far`} />
        <Stat
          label="Next payout"
          value={<N k={ledger.readyKobo} />}
          hint={autoPayoutsOn() ? (ledger.readyKobo >= min ? "Goes out Monday morning" : <>Goes out once it reaches <N k={min} /></>) : "Sent by the PrimeMach team"}
        />
        <Stat label="Still on hire" value={<N k={ledger.waitingKobo} />} hint="Payable once the machine is back" />
        <Stat label="Earned in total" value={<N k={ledger.earnedKobo} />} hint={`${ledger.lines.length} paid booking${ledger.lines.length === 1 ? "" : "s"}`} />
      </section>

      <section className="mt-4 grid gap-4 sm:grid-cols-3">
        <Stat label="Machines you brought in" value={String(mine.length)} hint={`${mine.filter((l) => l.status === "active").length} live · ${mine.filter((l) => l.status === "pending").length} in review`} />
        <Stat label="Booking requests" value={String(theirBookings.length)} hint={`${ledger.lines.length} paid`} />
        <Stat label="Last 30 days" value={`${paid30.length} paid`} hint={<>Commission <N k={paid30.reduce((a, l) => a + l.commissionKobo, 0)} /> · {mine.filter((l) => recent(l.created_at)).length} new machines</>} />
      </section>

      <section className="glass-light mt-8 rounded-2xl p-5 text-sm">
        <h2 className="text-lg">Your links</h2>
        <p className="mt-2">For equipment owners: <a className="break-all underline" href={`${site}/r/${m.code}`}>{site}/r/{m.code}</a></p>
        <p className="mt-1">For renters: <a className="break-all underline" href={`${site}/r/${m.code}?to=equipment`}>{site}/r/{m.code}?to=equipment</a></p>
        <p className="mt-2 text-muted">Or ask the owner to type <strong>{m.code}</strong> on the listing form. Bookings on machines you brought in count for you too.</p>
      </section>

      <section className="mt-10">
        <h2 className="text-xl">Your bookings</h2>
        <div className="glass-light mt-4 overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[600px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>
                {["Paid on", "Machine", "Renter", "Rental value", "Your commission", "Status"].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}
              </tr>
            </thead>
            <tbody className="divide-y divide-line">
              {ledger.lines.map((l) => (
                <tr key={l.booking.reference}>
                  <td className="whitespace-nowrap px-4 py-3">{day(l.booking.paid_at ?? l.booking.created_at)}<p className="text-xs text-muted">{l.booking.reference}</p></td>
                  <td className="px-4 py-3">{titleOf.get(l.booking.listing_id) ?? `Machine #${l.booking.listing_id}`}<p className="text-xs text-muted">{l.booking.days} day{l.booking.days === 1 ? "" : "s"}</p></td>
                  <td className="px-4 py-3">{firstName(l.booking.renter_name)}</td>
                  <td className="px-4 py-3"><N k={l.booking.rental_kobo} /></td>
                  <td className="px-4 py-3"><N k={l.commissionKobo} /></td>
                  <td className="px-4 py-3">
                    <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs ${STATE[l.state].cls}`}>{STATE[l.state].label}</span>
                    {l.state === "paid" && l.payout?.settled_at && <p className="mt-1 text-xs text-muted">{day(l.payout.settled_at)}</p>}
                  </td>
                </tr>
              ))}
              {!ledger.lines.length && <tr><td colSpan={6} className="px-4 py-6 text-center text-muted">No paid bookings yet. Share your links to get started.</td></tr>}
            </tbody>
          </table>
        </div>
      </section>

      <section className="mt-10">
        <h2 className="text-xl">Payouts</h2>
        <div className="glass-light mt-4 overflow-x-auto rounded-2xl">
          <table className="w-full min-w-[480px] text-left text-sm">
            <thead className="border-b border-line text-muted">
              <tr>{["Date", "Amount", "Bookings", "Status"].map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-line">
              {sentPayouts.map((p) => (
                <tr key={p.reference}>
                  <td className="px-4 py-3">{day(p.settled_at ?? p.created_at)}</td>
                  <td className="px-4 py-3"><N k={p.amount_kobo} /></td>
                  <td className="px-4 py-3">{p.booking_refs.length}</td>
                  <td className="px-4 py-3">{p.status === "success" ? "In your account" : "On its way"}</td>
                </tr>
              ))}
              {!sentPayouts.length && <tr><td colSpan={4} className="px-4 py-6 text-center text-muted">No payouts yet.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-sm text-muted">
          Paid to: {m.account_number ? `${m.account_name ?? ""} · ${m.bank_name ?? ""} · ••••${m.account_number.slice(-4)}` : "no bank account on file yet. Send your details to PrimeMach."}
        </p>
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
