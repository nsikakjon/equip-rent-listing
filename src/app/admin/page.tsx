import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { loadAdminData } from "./data";
import { Flash, MarketerTag, Naira, PageHead, Pill, Stat, Table, Td, when, type AdminSearch } from "./ui";

export const dynamic = "force-dynamic";

export default async function AdminHome({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const { stats: s, listings, bookings, demo } = await loadAdminData();
  const pct = (x: number) => `${Math.round(x * 100)}%`;
  const recentListings = listings.slice(0, 6);
  const recentBookings = bookings.slice(0, 6);

  return (
    <>
      <PageHead title="Overview">
        {demo && <Pill status="pending">Demo data: Supabase isn&apos;t connected</Pill>}
      </PageHead>
      <Flash searchParams={searchParams} />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Collected from renters" value={<Naira kobo={s.money.collectedKobo} />} hint={<>Last 30 days: <Naira kobo={s.last30d.collectedKobo} /></>} />
        <Stat
          label="PrimeMach revenue"
          value={<Naira kobo={s.money.revenueKobo} />}
          hint={<>Commission <Naira kobo={s.money.commissionKobo} /> · fees <Naira kobo={s.money.serviceFeeKobo} /> · cover <Naira kobo={s.money.waiverKobo} /> · <Link className="underline" href="/admin/growth">owner products</Link> <Naira kobo={s.money.growthKobo} /> · delivery <Naira kobo={s.money.deliveryMarginKobo} /> · instant payout <Naira kobo={s.money.payoutFeesKobo} /></>}
        />
        <Stat label="Owner payouts due" value={<Naira kobo={s.money.payoutsDueKobo} />} hint={<>Released so far <Naira kobo={s.money.payoutsReleasedKobo} /></>} />
        <Stat label="Deposits held" value={<Naira kobo={s.money.depositsHeldKobo} />} hint="Refund after return and inspection" />
        <Stat
          label="Listings"
          value={`${s.listings.active} live`}
          hint={<><Link className="underline" href="/admin/listings?status=pending">{s.listings.pending} to review</Link> · {s.listings.paused} paused · {s.listings.viaMarketers} via marketers</>}
        />
        <Stat
          label="Bookings"
          value={s.bookings.total}
          hint={`${s.bookings.web} web · ${s.bookings.whatsapp} WhatsApp · ${pct(s.bookings.conversion)} paid`}
        />
        <Stat label="Owners" value={s.owners.total} hint={`${s.owners.verified} verified · ${s.owners.withBank} with bank details`} />
        <Stat label="Renters" value={s.renters.length} hint={`${s.renters.filter((r) => r.paidBookings > 1).length} have paid more than once`} />
      </section>

      <section className="mt-6 flex flex-wrap gap-2 text-sm">
        {(["requested", "confirmed", "paid", "on_hire", "returned", "payout_released", "cancelled"] as const).map((st) => (
          <Link key={st} href={`/admin/bookings?status=${st}`}>
            <Pill status={st}>{st.replace("_", " ")}: {s.bookings.byStatus[st]}</Pill>
          </Link>
        ))}
      </section>

      <h2 className="mb-3 mt-10 text-xl">Marketers</h2>
      <Table head={["Marketer", "Listings (live / to review)", "Last 30 days", "Bookings (paid)", "Paid rental value", "Commission earned"]} empty={!s.marketers.length}>
        {s.marketers.map((m) => (
          <tr key={m.code}>
            <Td>
              <MarketerTag code={m.code} /> {m.name}
              {!m.known && <span className="ml-1 text-xs text-red-700">not set up</span>}
            </Td>
            <Td>{m.listings} ({m.listingsLive} / {m.listingsPending})</Td>
            <Td>{m.listings30d} listings · {m.paidBookings30d} paid bookings</Td>
            <Td>{m.bookings} ({m.paidBookings})</Td>
            <Td><Naira kobo={m.paidRentalKobo} /></Td>
            <Td><Naira kobo={m.earnedKobo} /> <span className="text-xs text-muted">at {Math.round(m.rate * 1000) / 10}%</span></Td>
          </tr>
        ))}
      </Table>

      <div className="mt-10 grid gap-6 lg:grid-cols-2">
        <div>
          <h2 className="mb-3 text-xl">Latest listings</h2>
          <Table compact head={["Listing", "Status", "Marketer", "When"]} empty={!recentListings.length}>
            {recentListings.map((l) => (
              <tr key={l.id}>
                <Td><Link href={`/admin/listings#l${l.id}`} className="hover:underline">#{l.id} {l.title}</Link></Td>
                <Td><Pill status={l.status}>{l.status === "pending" ? "to review" : l.status === "active" ? "live" : l.status}</Pill></Td>
                <Td><MarketerTag code={l.marketer_code} /></Td>
                <Td className="text-muted">{when(l.created_at)}</Td>
              </tr>
            ))}
          </Table>
        </div>
        <div>
          <h2 className="mb-3 text-xl">Latest bookings</h2>
          <Table compact head={["Booking", "Status", "Due", "When"]} empty={!recentBookings.length}>
            {recentBookings.map((b) => (
              <tr key={b.id}>
                <Td><Link href={`/admin/bookings#${b.reference}`} className="hover:underline">{b.reference}</Link> <span className="text-muted">{b.renter_name}</span></Td>
                <Td><Pill status={b.status} /></Td>
                <Td><Naira kobo={b.total_due_kobo} /></Td>
                <Td className="text-muted">{when(b.created_at)}</Td>
              </tr>
            ))}
          </Table>
        </div>
      </div>
    </>
  );
}
