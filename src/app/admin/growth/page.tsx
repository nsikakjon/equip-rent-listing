import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { isLive, PRODUCT_ORDER, PRODUCTS, unitText } from "@/lib/growth";
import { approvePromotion, cancelPromotion, grantPromotion, markPromotionPaid } from "../actions";
import { loadAdminData } from "../data";
import { Flash, Naira, PageHead, Pill, SmallButton, Stat, Table, Td, one, when, type AdminSearch } from "../ui";

export const dynamic = "force-dynamic";
const BACK = "/admin/growth";
const date = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "Africa/Lagos" }) : "—";

export default async function AdminGrowth({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const sp = await searchParams;
  const show = one(sp.show);
  const { promotions, owners, listings, stats } = await loadAdminData();
  const ownerById = new Map(owners.map((o) => [o.id, o]));
  const listingById = new Map(listings.map((l) => [l.id, l]));
  const live = promotions.filter((p) => isLive(p));
  const toApprove = promotions.filter((p) => p.status === "paid");
  const unpaid = promotions.filter((p) => p.status === "awaiting_payment");
  const rows =
    show === "approve" ? toApprove : show === "live" ? live : show === "unpaid" ? unpaid : promotions;
  const byKind = PRODUCT_ORDER.map((k) => ({ k, n: live.filter((p) => p.kind === k).length })).filter((x) => x.n);

  return (
    <>
      <PageHead title="Growth: paid owner products">
        <Link href="/grow" target="_blank" className="text-sm underline">Public price list ↗</Link>
      </PageHead>
      <Flash searchParams={searchParams} />
      <section className="mb-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Stat label="Owner product revenue" value={<Naira kobo={stats.money.growthKobo} />} hint="Paid purchases, all time" />
        <Stat label="Live now" value={live.length} hint={byKind.map((x) => `${x.n} ${PRODUCTS[x.k].name}`).join(" · ") || "Nothing live"} />
        <Stat label="To approve" value={<Link className="underline" href="?show=approve">{toApprove.length}</Link>} hint="Paid, waiting for a visit, install or check" />
        <Stat label="Awaiting payment" value={<Link className="underline" href="?show=unpaid">{unpaid.length}</Link>} hint="Started checkout but not paid" />
      </section>

      <p className="mb-3 flex flex-wrap gap-3 text-sm">
        {[["", "All"], ["approve", "To approve"], ["live", "Live"], ["unpaid", "Awaiting payment"]].map(([v, label]) => (
          <Link key={v} href={v ? `?show=${v}` : BACK} className={show === v ? "font-semibold" : "text-muted hover:text-foreground"}>{label}</Link>
        ))}
      </p>

      <Table head={["Purchase", "Owner", "For", "Amount", "Status", "Next step"]} empty={!rows.length}>
        {rows.map((p) => {
          const o = ownerById.get(p.owner_id);
          const l = p.listing_id ? listingById.get(p.listing_id) : null;
          const product = PRODUCTS[p.kind];
          return (
            <tr key={p.id}>
              <Td>
                <Link href={`/grow/${p.reference}`} target="_blank" className="hover:underline">{p.reference}</Link>
                <p>{product.name} · {unitText(product.unit, p.quantity)}</p>
                <p className="text-xs text-muted">{when(p.created_at)}</p>
              </Td>
              <Td>
                <Link href={`/admin/owners#o${p.owner_id}`} className="hover:underline">{o?.business_name || o?.name || "—"}</Link>
              </Td>
              <Td className="max-w-[16rem] text-xs">
                {l ? <>#{l.id} {l.title}</> : "Whole account"}
                {p.keywords && <p className="text-muted">Search: {p.keywords}</p>}
                {p.headline && <p className="text-muted">&ldquo;{p.headline}&rdquo;</p>}
                {p.admin_note && <p className="text-muted">Note: {p.admin_note}</p>}
              </Td>
              <Td className="whitespace-nowrap"><Naira kobo={p.amount_kobo} />{p.payment_reference && <p className="max-w-[9rem] truncate text-xs text-muted">{p.payment_reference}</p>}</Td>
              <Td>
                <Pill status={isLive(p) ? "active" : p.status === "awaiting_payment" ? "pending" : p.status === "paid" ? "returned" : "paused"}>
                  {isLive(p) ? "live" : p.status === "active" ? "scheduled" : p.status.replace("_", " ")}
                </Pill>
                {p.ends_at && <p className="mt-1 text-xs text-muted">{date(p.starts_at)} → {date(p.ends_at)}</p>}
              </Td>
              <Td>
                <div className="flex flex-col items-start gap-1.5">
                  {p.status === "paid" && (
                    <form action={approvePromotion}>
                      <input type="hidden" name="reference" value={p.reference} />
                      <input type="hidden" name="back" value={BACK} />
                      <SmallButton tone="brand">{p.kind === "banner" ? "Approve banner" : p.kind === "gps" ? "Tracker fitted: go live" : "Visit done: go live"}</SmallButton>
                    </form>
                  )}
                  {p.status === "awaiting_payment" && (
                    <details className="text-xs">
                      <summary className="cursor-pointer text-muted">Paid by bank transfer?</summary>
                      <form action={markPromotionPaid} className="mt-1 flex gap-1.5">
                        <input type="hidden" name="reference" value={p.reference} />
                        <input type="hidden" name="back" value={BACK} />
                        <input name="paymentRef" placeholder="Transfer ref" className="field !w-28 !px-3 !py-1.5 !text-xs" />
                        <SmallButton>Mark paid</SmallButton>
                      </form>
                    </details>
                  )}
                  {(p.status === "awaiting_payment" || p.status === "paid" || p.status === "active") && (
                    <form action={cancelPromotion}>
                      <input type="hidden" name="reference" value={p.reference} />
                      <input type="hidden" name="back" value={BACK} />
                      <SmallButton>Cancel</SmallButton>
                    </form>
                  )}
                </div>
              </Td>
            </tr>
          );
        })}
      </Table>

      <details className="glass-light mt-8 rounded-2xl p-5 text-sm">
        <summary className="cursor-pointer">Give an owner a product (free launch offer, or sold offline)</summary>
        <form action={grantPromotion} className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <input type="hidden" name="back" value={BACK} />
          <select name="ownerId" required className="field !py-2">
            <option value="">Owner…</option>
            {owners.map((o) => <option key={o.id} value={o.id}>{o.business_name || o.name}</option>)}
          </select>
          <select name="kind" required className="field !py-2">
            {PRODUCT_ORDER.map((k) => <option key={k} value={k}>{PRODUCTS[k].name} (per {PRODUCTS[k].unit})</option>)}
          </select>
          <input name="listingId" placeholder="Listing # (if per machine)" className="field !py-2" />
          <input name="quantity" type="number" min={1} defaultValue={1} placeholder="Quantity" className="field !py-2" />
          <input name="keywords" placeholder="Search words (sponsored)" className="field !py-2" />
          <input name="headline" placeholder="Headline (banner)" className="field !py-2" />
          <input name="amount" placeholder="Amount paid, ₦ (blank = free)" className="field !py-2" />
          <input name="note" placeholder="Note" className="field !py-2" />
          <SmallButton tone="brand">Give and go live</SmallButton>
        </form>
      </details>
    </>
  );
}
