import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { isPaid } from "@/lib/admin/stats";
import { saveOwner } from "../actions";
import { BankFields, BankSummary, banksOrNull } from "../bank";
import { loadAdminData } from "../data";
import { Flash, Naira, PageHead, SmallButton, Table, Td, WhatsApp, when, type AdminSearch } from "../ui";

export const dynamic = "force-dynamic";

export default async function AdminOwners({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const [{ owners, listings, bookings }, banks] = await Promise.all([loadAdminData(), banksOrNull()]);
  const listingOwner = new Map(listings.map((l) => [l.id, l.owner_id]));

  return (
    <>
      <PageHead title="Owners" />
      <Flash searchParams={searchParams} />
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Owners are paid by bank transfer after the equipment is returned and inspected. Add their account here once;
        {banks ? " saving checks the account name with Paystack and sets them up for one-click payouts." : " Paystack isn't connected, so record payouts you make by hand on the Bookings tab."}
      </p>
      <Table head={["Owner", "Listings", "Earned", "Payout account", ""]} empty={!owners.length}>
        {owners.map((o) => {
          const theirs = listings.filter((l) => l.owner_id === o.id);
          const theirBookings = bookings.filter((b) => listingOwner.get(b.listing_id) === o.id && isPaid(b));
          const released = theirBookings.filter((b) => b.status === "payout_released").reduce((a, b) => a + b.owner_payout_kobo, 0);
          const due = theirBookings.filter((b) => b.status !== "payout_released").reduce((a, b) => a + b.owner_payout_kobo, 0);
          return (
            <tr key={o.id} id={`o${o.id}`}>
              <Td>
                <p>{o.name}{o.verified && <span className="ml-1 text-xs text-ok">verified</span>}</p>
                {o.business_name && <p className="text-xs text-muted">{o.business_name}</p>}
                <WhatsApp phone={o.phone} />
                {o.email && <p className="text-xs text-muted">{o.email}</p>}
                <p className="text-xs text-muted">since {when(o.created_at)}</p>
              </Td>
              <Td>
                <Link href={`/admin/listings?q=${o.phone}`} className="hover:underline">
                  {theirs.length} ({theirs.filter((l) => l.status === "active").length} live)
                </Link>
              </Td>
              <Td className="whitespace-nowrap text-xs">
                <p>Paid out <Naira kobo={released} /></p>
                <p className="text-muted">Held <Naira kobo={due} /></p>
              </Td>
              <Td><BankSummary p={o} /></Td>
              <Td>
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted">Edit</summary>
                  <form action={saveOwner} className="mt-2 space-y-2">
                    <input type="hidden" name="id" value={o.id} />
                    <input type="hidden" name="back" value="/admin/owners" />
                    <BankFields banks={banks} current={o} />
                    <label className="flex items-center gap-2"><input type="checkbox" name="verified" defaultChecked={o.verified} /> Verified owner (badge on listings)</label>
                    <SmallButton tone="brand">Save</SmallButton>
                  </form>
                </details>
              </Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}
