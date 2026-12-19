import { requireAdmin } from "@/lib/admin/auth";
import { siteUrl } from "@/lib/bookings";
import type { Marketer } from "@/lib/types";
import { saveMarketer } from "../actions";
import { BankFields, BankSummary, banksOrNull } from "../bank";
import { loadAdminData } from "../data";
import { Flash, MarketerTag, Naira, PageHead, SmallButton, Table, Td, WhatsApp, type AdminSearch } from "../ui";
import type { Bank } from "@/lib/paystack";

export const dynamic = "force-dynamic";

export default async function AdminMarketers({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const [{ stats, marketers }, banks] = await Promise.all([loadAdminData(), banksOrNull()]);
  const site = siteUrl();
  const byCode = new Map(marketers.map((m) => [m.code, m]));

  return (
    <>
      <PageHead title="Marketers" />
      <Flash searchParams={searchParams} />
      <div className="mb-6 max-w-3xl space-y-2 text-sm text-muted">
        <p>
          Each marketer has a code. Anything they bring in is credited to them in three ways: owners they sign up open{" "}
          <code>{site}/r/CODE</code> (goes to the listing form), renters open <code>{site}/r/CODE?to=equipment</code>,
          or the owner types the code on the listing form. A booking on a marketer&apos;s listing is credited to them too.
        </p>
        <p>Commission is worked out on the rental value of paid bookings. Pay it by hand for now and keep the bank details here.</p>
      </div>

      <Table head={["Marketer", "Links", "Listings", "Paid bookings", "Commission earned", "Payout account", ""]} empty={!stats.marketers.length}>
        {stats.marketers.map((row) => {
          const m = byCode.get(row.code);
          return (
            <tr key={row.code}>
              <Td>
                <MarketerTag code={row.code} /> {row.name}
                {m && !m.active && <span className="ml-1 text-xs text-muted">inactive</span>}
                {!row.known && <p className="text-xs text-red-700">Code used but not set up. Add it below.</p>}
                {m?.phone && <p><WhatsApp phone={m.phone} /></p>}
                {m?.area && <p className="text-xs text-muted">{m.area}</p>}
              </Td>
              <Td className="text-xs">
                <p className="break-all">{site}/r/{row.code}</p>
                <p className="break-all text-muted">{site}/r/{row.code}?to=equipment</p>
              </Td>
              <Td>{row.listings} <span className="text-xs text-muted">({row.listingsLive} live, {row.listingsPending} to review)</span></Td>
              <Td>{row.paidBookings} <span className="text-xs text-muted">of {row.bookings} · <Naira kobo={row.paidRentalKobo} /></span></Td>
              <Td><Naira kobo={row.earnedKobo} /> <span className="text-xs text-muted">at {Math.round(row.rate * 1000) / 10}%</span></Td>
              <Td>{m ? <BankSummary p={m} /> : "—"}</Td>
              <Td>
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted">{m ? "Edit" : "Set up"}</summary>
                  <MarketerForm m={m ?? null} code={row.code} banks={banks} />
                </details>
              </Td>
            </tr>
          );
        })}
      </Table>

      <h2 className="mb-3 mt-10 text-xl">Add a marketer</h2>
      <div className="glass-light max-w-3xl rounded-2xl p-5 text-sm">
        <MarketerForm m={null} banks={banks} />
      </div>
    </>
  );
}

function MarketerForm({ m, code, banks }: { m: Marketer | null; code?: string; banks: Bank[] | null }) {
  const input = "field !px-3 !py-1.5 !text-xs";
  return (
    <form action={saveMarketer} className="mt-2 space-y-2">
      <input type="hidden" name="back" value="/admin/marketers" />
      <div className="flex flex-wrap gap-2">
        <input name="code" defaultValue={m?.code ?? code ?? ""} readOnly={Boolean(m)} required placeholder="Code, e.g. LEKKI1" className={`${input} !w-32`} />
        <input name="name" defaultValue={m?.name ?? ""} required placeholder="Name" className={`${input} !w-44`} />
        <input name="phone" defaultValue={m?.phone ?? ""} placeholder="Phone" className={`${input} !w-36`} />
        <input name="area" defaultValue={m?.area ?? ""} placeholder="Area, e.g. Lekki" className={`${input} !w-32`} />
        <label className="flex items-center gap-1">
          <input name="ratePct" type="number" step="0.5" min="0" max="49" defaultValue={m ? Math.round(m.commission_rate * 1000) / 10 : 3} className={`${input} !w-20`} />% of rental
        </label>
      </div>
      <BankFields banks={banks} current={m ?? {}} />
      <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={m?.active ?? true} /> Active</label>
      <SmallButton tone="brand">{m ? "Save" : "Add marketer"}</SmallButton>
    </form>
  );
}
