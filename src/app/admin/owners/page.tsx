import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { isPaid } from "@/lib/admin/stats";
import { siteUrl } from "@/lib/bookings";
import { ownerPerks, PRODUCTS } from "@/lib/growth";
import { resetPortalLink, saveOwner } from "../actions";
import { BankFields, BankSummary, banksOrNull } from "../bank";
import { loadAdminData } from "../data";
import { Flash, Naira, PageHead, SmallButton, Table, Td, WhatsApp, when, type AdminSearch } from "../ui";

export const dynamic = "force-dynamic";

export default async function AdminOwners({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const [{ owners, listings, bookings, perks }, banks] = await Promise.all([loadAdminData(), banksOrNull()]);
  const listingOwner = new Map(listings.map((l) => [l.id, l.owner_id]));

  return (
    <>
      <PageHead title="Owners" />
      <Flash searchParams={searchParams} />
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Owners are paid by bank transfer after the equipment is returned and inspected. Add their account here once;
        {banks ? " saving checks the account name with Paystack and sets them up for one-click payouts." : " Paystack isn't connected, so record payouts you make by hand on the Bookings tab."}
      </p>
      <Table head={["Owner", "Plan", "Listings", "Earned", "Payout account", ""]} empty={!owners.length}>
        {owners.map((o) => {
          const theirs = listings.filter((l) => l.owner_id === o.id);
          const theirBookings = bookings.filter((b) => listingOwner.get(b.listing_id) === o.id && isPaid(b));
          const released = theirBookings.filter((b) => b.status === "payout_released").reduce((a, b) => a + b.owner_payout_kobo, 0);
          const due = theirBookings.filter((b) => b.status !== "payout_released" && !b.payout_reference).reduce((a, b) => a + b.owner_payout_kobo, 0);
          const op = ownerPerks(perks, o.id);
          const portal = o.portal_token ? `${siteUrl()}/owner/${o.portal_token}` : null;
          const waText = portal ? `Hi ${o.name}, here is your private PrimeMach owner portal: ${portal}\nSee your bookings and earnings, and get your machines featured. Please keep this link to yourself.` : "";
          return (
            <tr key={o.id} id={`o${o.id}`}>
              <Td>
                <p>{o.name}{o.verified && <span className="ml-1 text-xs text-ok">verified</span>}</p>
                {o.business_name && <p className="text-xs text-muted">{o.business_name}</p>}
                <WhatsApp phone={o.phone} />
                {o.email && <p className="text-xs text-muted">{o.email}</p>}
                <p className="text-xs text-muted">since {when(o.created_at)}</p>
              </Td>
              <Td className="text-xs">
                <p className="text-sm">{op.plan === "free" ? "Free" : PRODUCTS[op.plan].name}</p>
                {op.gold && <p>★ Gold</p>}
                {o.instant_payout && <p className="text-muted">Instant payout on</p>}
                {o.slug && <p><Link href={`/yards/${o.slug}`} target="_blank" className="text-muted hover:underline">/yards/{o.slug}</Link></p>}
                {portal ? (
                  <p className="mt-1 flex flex-wrap gap-2">
                    <a href={portal} target="_blank" rel="noreferrer" className="underline">Portal</a>
                    <a href={`https://wa.me/${o.phone}?text=${encodeURIComponent(waText)}`} target="_blank" rel="noreferrer" className="underline">Send on WhatsApp</a>
                  </p>
                ) : null}
                <form action={resetPortalLink} className="mt-1">
                  <input type="hidden" name="id" value={o.id} />
                  <input type="hidden" name="back" value="/admin/owners" />
                  <SmallButton>{portal ? "New portal link" : "Create portal link"}</SmallButton>
                </form>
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
                    <label className="block">
                      <span className="text-muted">Login email (their Google account)</span>
                      <input name="email" type="email" defaultValue={o.email ?? ""} className="field !w-52 !px-3 !py-1.5 !text-xs" />
                    </label>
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
