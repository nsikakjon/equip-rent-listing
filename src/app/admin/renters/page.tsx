import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { loadAdminData } from "../data";
import { MarketerTag, Naira, PageHead, Table, Td, WhatsApp, when } from "../ui";

export const dynamic = "force-dynamic";

/** One profile per phone number, built from bookings on the web and WhatsApp. */
export default async function AdminRenters() {
  await requireAdmin();
  const { stats } = await loadAdminData();
  const renters = stats.renters;
  return (
    <>
      <PageHead title="Renters" />
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Every renter gets a profile from their phone number, so a contractor who books on the website and on WhatsApp shows up once.
        Renters pay up front through Paystack; their deposit is refunded after the equipment is returned and inspected.
      </p>
      <Table head={["Renter", "Bookings (paid)", "Spent", "Channels", "First / last booking", "Came via"]} empty={!renters.length}>
        {renters.map((r) => (
          <tr key={r.phone} id={`r${r.phone}`}>
            <Td>
              <p>{r.name}</p>
              <WhatsApp phone={r.phone} />
              {r.email && <p className="text-xs text-muted">{r.email}</p>}
            </Td>
            <Td><Link href={`/admin/bookings?phone=${r.phone}`} className="hover:underline">{r.bookings} ({r.paidBookings})</Link></Td>
            <Td><Naira kobo={r.spentKobo} /></Td>
            <Td>{r.channels.join(", ")}</Td>
            <Td className="text-xs text-muted">{when(r.firstAt)}<br />{when(r.lastAt)}</Td>
            <Td><MarketerTag code={r.marketerCode} /></Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
