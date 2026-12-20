import { requireAdmin } from "@/lib/admin/auth";
import { getStore } from "@/lib/store";
import { updateFinanceLead } from "../actions";
import { Flash, Naira, PageHead, SmallButton, Table, Td, WhatsApp, when, type AdminSearch } from "../ui";

export const dynamic = "force-dynamic";
const BACK = "/admin/finance";
const KIND = { lease_to_own: "Lease-to-own", loan: "Loan", refinance: "Refinance" } as const;

export default async function AdminFinance({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const leads = await getStore().listFinanceLeads();
  const fees = leads.filter((l) => l.status === "won").reduce((a, l) => a + (l.referral_fee_kobo ?? 0), 0);
  return (
    <>
      <PageHead title="Financing leads" />
      <Flash searchParams={searchParams} />
      <p className="mb-4 max-w-3xl text-sm text-muted">
        Requests from <a href="/finance" target="_blank" className="underline">/finance</a>. Pass them to a bank or lessor and record the referral fee when a deal closes.
        Fees earned so far: <Naira kobo={fees} />.
      </p>
      <Table head={["Who", "Wants", "Status", "Update"]} empty={!leads.length}>
        {leads.map((l) => (
          <tr key={l.id}>
            <Td>
              <p>{l.name}{l.owner_id && <span className="ml-1 text-xs text-ok">owner</span>}</p>
              {l.business_name && <p className="text-xs text-muted">{l.business_name}</p>}
              <WhatsApp phone={l.phone} />
              {l.email && <p className="text-xs text-muted">{l.email}</p>}
              <p className="text-xs text-muted">{when(l.created_at)}</p>
            </Td>
            <Td>
              <p>{KIND[l.kind]}: {l.equipment}</p>
              <p className="text-xs text-muted">{l.amount_kobo ? <Naira kobo={l.amount_kobo} /> : "No amount"}{l.timeline ? ` · ${l.timeline}` : ""}</p>
            </Td>
            <Td>
              <p>{l.status}</p>
              {l.partner && <p className="text-xs text-muted">{l.partner}</p>}
              {l.referral_fee_kobo != null && <p className="text-xs text-muted">Fee <Naira kobo={l.referral_fee_kobo} /></p>}
            </Td>
            <Td>
              <form action={updateFinanceLead} className="flex flex-wrap gap-1.5 text-xs">
                <input type="hidden" name="id" value={l.id} />
                <input type="hidden" name="back" value={BACK} />
                <select name="status" defaultValue={l.status} className="field !w-auto !px-2 !py-1.5 !text-xs">
                  {["new", "contacted", "referred", "won", "lost"].map((s) => <option key={s}>{s}</option>)}
                </select>
                <input name="partner" defaultValue={l.partner ?? ""} placeholder="Partner" className="field !w-28 !px-2 !py-1.5 !text-xs" />
                <input name="fee" defaultValue={l.referral_fee_kobo != null ? String(l.referral_fee_kobo / 100) : ""} placeholder="Fee ₦" className="field !w-24 !px-2 !py-1.5 !text-xs" />
                <input name="note" defaultValue={l.note ?? ""} placeholder="Note" className="field !w-32 !px-2 !py-1.5 !text-xs" />
                <SmallButton>Save</SmallButton>
              </form>
            </Td>
          </tr>
        ))}
      </Table>
    </>
  );
}
