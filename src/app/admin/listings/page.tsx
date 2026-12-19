import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { saveListingAdmin, setListingStatus } from "../actions";
import { loadAdminData } from "../data";
import { Flash, MarketerTag, Naira, PageHead, Pill, SmallButton, Table, Td, WhatsApp, one, when, type AdminSearch } from "../ui";

export const dynamic = "force-dynamic";

export default async function AdminListings({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = one(sp.status);
  const marketer = one(sp.marketer).toUpperCase();
  const q = one(sp.q).toLowerCase();
  const { listings, owners, categories, marketers } = await loadAdminData();
  const ownerById = new Map(owners.map((o) => [o.id, o]));
  const catName = new Map(categories.map((c) => [c.slug, c.name]));

  const rows = listings.filter((l) => {
    if (status && l.status !== status) return false;
    if (marketer === "ANY" ? !l.marketer_code : marketer && l.marketer_code !== marketer) return false;
    if (q) {
      const o = l.owner_id ? ownerById.get(l.owner_id) : null;
      const hay = `${l.id} ${l.title} ${l.area} ${o?.name ?? ""} ${o?.business_name ?? ""} ${o?.phone ?? ""}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
  const backTo = "/admin/listings";

  return (
    <>
      <PageHead title="Listings">
        <form className="flex flex-wrap gap-2 text-sm" action="/admin/listings">
          <input name="q" defaultValue={one(sp.q)} placeholder="Search title, owner, phone" className="field !w-56 !py-2" />
          <select name="status" defaultValue={status} className="field !w-auto !py-2">
            <option value="">All statuses</option>
            <option value="pending">To review</option>
            <option value="active">Live</option>
            <option value="paused">Paused</option>
          </select>
          <select name="marketer" defaultValue={marketer} className="field !w-auto !py-2">
            <option value="">Everyone</option>
            <option value="ANY">Any marketer</option>
            {marketers.map((m) => <option key={m.code} value={m.code}>{m.name} ({m.code})</option>)}
          </select>
          <button className="btn !px-5 !py-2 !text-sm">Filter</button>
        </form>
      </PageHead>
      <Flash searchParams={searchParams} />
      <p className="mb-3 text-sm text-muted">
        {rows.length} of {listings.length} listings. New listings stay hidden from renters until you make them live.
        {(status || marketer || q) && <> <Link href="/admin/listings" className="underline">Clear filters</Link></>}
      </p>

      <Table head={["Listing", "Owner", "Rate", "Status", "Marketer", "Submitted", ""]} empty={!rows.length}>
        {rows.map((l) => {
          const o = l.owner_id ? ownerById.get(l.owner_id) : null;
          return (
            <tr key={l.id} id={`l${l.id}`}>
              <Td>
                <p>#{l.id} {l.title}</p>
                <p className="text-xs text-muted">{catName.get(l.category_slug) ?? l.category_slug} · {l.area}{l.operator_available ? " · operator" : ""}{l.delivery_available ? " · delivery" : ""}</p>
                {l.description && <p className="mt-1 max-w-md text-xs text-muted">{l.description}</p>}
                <details className="mt-2 text-xs">
                  <summary className="cursor-pointer text-muted">Edit marketer / note{l.admin_note ? " · has note" : ""}</summary>
                  <form action={saveListingAdmin} className="mt-2 flex flex-wrap items-end gap-2">
                    <input type="hidden" name="id" value={l.id} />
                    <input type="hidden" name="back" value={backTo} />
                    <input name="marketerCode" defaultValue={l.marketer_code ?? ""} placeholder="Marketer code" className="field !w-32 !px-3 !py-1.5 !text-xs" />
                    <input name="note" defaultValue={l.admin_note ?? ""} placeholder="Internal note (checked, photos…)" className="field !w-64 !px-3 !py-1.5 !text-xs" />
                    <SmallButton>Save</SmallButton>
                  </form>
                </details>
              </Td>
              <Td>
                {l.is_own_inventory ? <span className="text-muted">PrimeMach stock</span> : (
                  <>
                    <p>{o?.name ?? "—"}{o?.verified && <span className="ml-1 text-xs text-ok">verified</span>}</p>
                    {o?.business_name && <p className="text-xs text-muted">{o.business_name}</p>}
                    <WhatsApp phone={o?.phone} />
                  </>
                )}
              </Td>
              <Td>
                <Naira kobo={l.daily_rate_kobo} /><span className="text-muted">/day</span>
                {l.equipment_value_kobo > 0 && <p className="text-xs text-muted">value <Naira kobo={l.equipment_value_kobo} /></p>}
              </Td>
              <Td><Pill status={l.status}>{l.status === "pending" ? "to review" : l.status === "active" ? "live" : l.status}</Pill></Td>
              <Td><MarketerTag code={l.marketer_code} /></Td>
              <Td className="whitespace-nowrap text-muted">{when(l.created_at)}<p className="text-xs">{l.source ?? "web"}</p></Td>
              <Td>
                <div className="flex flex-col items-start gap-1.5">
                  {l.status !== "active" && <StatusButton id={l.id} status="active" label="Make live" brand back={backTo} />}
                  {l.status === "active" && <StatusButton id={l.id} status="paused" label="Pause" back={backTo} />}
                  {l.status === "active" && <a href={`/equipment/${l.id}`} target="_blank" className="text-xs underline">View</a>}
                </div>
              </Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}

function StatusButton({ id, status, label, brand, back }: { id: number; status: string; label: string; brand?: boolean; back: string }) {
  return (
    <form action={setListingStatus}>
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="back" value={back} />
      <SmallButton tone={brand ? "brand" : "ghost"}>{label}</SmallButton>
    </form>
  );
}
