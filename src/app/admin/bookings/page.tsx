import Link from "next/link";
import { requireAdmin } from "@/lib/admin/auth";
import { paystackConfigured } from "@/lib/paystack";
import type { Booking } from "@/lib/types";
import { instantPayoutFee } from "@/lib/growth";
import { COVER_LABEL, coverTierOf, DELIVERY_ESTIMATE, deliveryPrice, FEES } from "@/lib/pricing";
import { releaseInstantPayout, releasePayout, setBookingStatus, setDeliveryQuote } from "../actions";
import { loadAdminData } from "../data";
import { Flash, MarketerTag, Naira, PageHead, Pill, SmallButton, Table, Td, WhatsApp, one, when, type AdminSearch } from "../ui";

export const dynamic = "force-dynamic";

const STATUSES: Booking["status"][] = ["requested", "confirmed", "paid", "on_hire", "returned", "payout_released", "cancelled"];
const BACK = "/admin/bookings";

export default async function AdminBookings({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const sp = await searchParams;
  const status = one(sp.status);
  const channel = one(sp.channel);
  const marketer = one(sp.marketer).toUpperCase();
  const phone = one(sp.phone);
  const { bookings, listings, owners, marketers, categories } = await loadAdminData();
  const kindOf = new Map(categories.map((c) => [c.slug, c.kind]));
  const listingById = new Map(listings.map((l) => [l.id, l]));
  const ownerById = new Map(owners.map((o) => [o.id, o]));
  const paystack = paystackConfigured();

  const rows = bookings.filter(
    (b) =>
      (!status || b.status === status) &&
      (!channel || b.channel === channel) &&
      (!phone || b.renter_phone === phone) &&
      (marketer === "ANY" ? Boolean(b.marketer_code) : !marketer || b.marketer_code === marketer),
  );

  return (
    <>
      <PageHead title="Bookings">
        <form className="flex flex-wrap gap-2 text-sm" action="/admin/bookings">
          <select name="status" defaultValue={status} className="field !w-auto !py-2">
            <option value="">All statuses</option>
            {STATUSES.map((s) => <option key={s} value={s}>{s.replace("_", " ")}</option>)}
          </select>
          <select name="channel" defaultValue={channel} className="field !w-auto !py-2">
            <option value="">Web and WhatsApp</option>
            <option value="web">Web</option>
            <option value="whatsapp">WhatsApp</option>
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
        {rows.length} of {bookings.length} bookings.{" "}
        {(status || channel || marketer || phone) && <Link href="/admin/bookings" className="underline">Clear filters</Link>}
      </p>

      <Table head={["Booking", "Renter", "Hire", "Money", "Status", "Marketer", "Next step"]} empty={!rows.length}>
        {rows.map((b) => {
          const l = listingById.get(b.listing_id);
          const owner = l?.owner_id ? ownerById.get(l.owner_id) : null;
          return (
            <tr key={b.id} id={b.reference}>
              <Td>
                <Link href={`/bookings/${b.reference}`} target="_blank" className="hover:underline">{b.reference}</Link>
                <p className="text-xs text-muted">#{b.listing_id} {l?.title ?? ""}</p>
                <p className="text-xs text-muted">{l?.is_own_inventory ? "PrimeMach stock" : `Owner: ${owner?.name ?? "—"}`}</p>
              </Td>
              <Td>
                <Link href={`/admin/renters#r${b.renter_phone}`} className="hover:underline">{b.renter_name}</Link>
                <p><WhatsApp phone={b.renter_phone} /></p>
                {b.renter_email && <p className="text-xs text-muted">{b.renter_email}</p>}
                <p className="text-xs text-muted">{b.channel} · {when(b.created_at)}</p>
              </Td>
              <Td className="whitespace-nowrap">
                {b.start_date} · {b.days}d
                <p className="text-xs text-muted">
                  {[b.with_operator && "operator", b.wants_delivery && "delivery", COVER_LABEL[coverTierOf(b.damage_waiver, b.cover_tier)]].filter(Boolean).join(" · ")}
                </p>
                {b.site_address && <p className="max-w-[12rem] whitespace-normal text-xs text-muted">{b.site_address}</p>}
              </Td>
              <Td className="whitespace-nowrap text-xs">
                <p className="text-sm">Due <Naira kobo={b.total_due_kobo} /></p>
                <p className="text-muted">Ours <Naira kobo={b.commission_kobo + b.service_fee_kobo + b.waiver_kobo} /></p>
                <p className="text-muted">Owner <Naira kobo={b.owner_payout_kobo} /></p>
                {b.deposit_kobo > 0 && <p className="text-muted">Deposit <Naira kobo={b.deposit_kobo} /></p>}
                {b.delivery_kobo != null && <p className="text-muted">Delivery <Naira kobo={b.delivery_kobo} />{b.delivery_cost_kobo != null && <> (cost <Naira kobo={b.delivery_cost_kobo} />)</>}</p>}
                {b.wants_delivery && b.delivery_kobo == null && ["requested", "confirmed"].includes(b.status) && (
                  <details className="mt-1">
                    <summary className="cursor-pointer text-muted">Quote delivery</summary>
                    <form action={setDeliveryQuote} className="mt-1 flex flex-wrap gap-1.5">
                      <input type="hidden" name="reference" value={b.reference} />
                      <input type="hidden" name="back" value={BACK} />
                      <input name="haulage" required placeholder="Haulage cost ₦" className="field !w-32 !px-3 !py-1.5 !text-xs" />
                      <SmallButton>Add +{FEES.deliveryMarginRate * 100}%</SmallButton>
                    </form>
                    <p className="mt-1 text-muted">
                      Typical: {DELIVERY_ESTIMATE[kindOf.get(l?.category_slug ?? "") ?? "heavy_plant"].vehicle}, renter pays from{" "}
                      <Naira kobo={deliveryPrice(DELIVERY_ESTIMATE[kindOf.get(l?.category_slug ?? "") ?? "heavy_plant"].fromKobo)} />
                    </p>
                  </details>
                )}
              </Td>
              <Td>
                <Pill status={b.status} />
                {b.paid_at && <p className="mt-1 text-xs text-muted">paid {when(b.paid_at)}</p>}
                {b.payout_reference && <p className="mt-1 max-w-[10rem] break-all text-xs text-muted">payout {b.payout_reference}</p>}
              </Td>
              <Td><MarketerTag code={b.marketer_code} /></Td>
              <Td>
                <NextStep b={b} paystack={paystack} ownerReady={Boolean(owner?.paystack_recipient_code) || Boolean(l?.is_own_inventory)} />
                {b.status === "on_hire" && owner?.instant_payout && !b.payout_reference && b.owner_payout_kobo > 0 && (
                  <div className="mt-2 text-xs">
                    <p className="text-muted">Owner wants instant payout: <Naira kobo={b.owner_payout_kobo - instantPayoutFee(b.owner_payout_kobo)} /> after fee.</p>
                    {paystack && owner.paystack_recipient_code && (
                      <form action={releaseInstantPayout} className="mt-1">
                        <input type="hidden" name="reference" value={b.reference} />
                        <input type="hidden" name="back" value={BACK} />
                        <SmallButton tone="brand">Pay owner now via Paystack</SmallButton>
                      </form>
                    )}
                    <form action={releaseInstantPayout} className="mt-1 flex gap-1.5">
                      <input type="hidden" name="reference" value={b.reference} />
                      <input type="hidden" name="back" value={BACK} />
                      <input name="manualRef" required placeholder="Transfer ref" className="field !w-28 !px-3 !py-1.5 !text-xs" />
                      <SmallButton>Record early payout</SmallButton>
                    </form>
                  </div>
                )}
              </Td>
            </tr>
          );
        })}
      </Table>
    </>
  );
}

function Move({ reference, status, label, brand, children }: { reference: string; status: string; label: string; brand?: boolean; children?: React.ReactNode }) {
  return (
    <form action={setBookingStatus} className="flex flex-wrap items-center gap-1.5">
      <input type="hidden" name="reference" value={reference} />
      <input type="hidden" name="status" value={status} />
      <input type="hidden" name="back" value={BACK} />
      {children}
      <SmallButton tone={brand ? "brand" : "ghost"}>{label}</SmallButton>
    </form>
  );
}

function NextStep({ b, paystack, ownerReady }: { b: Booking; paystack: boolean; ownerReady: boolean }) {
  const r = b.reference;
  switch (b.status) {
    case "requested":
      return (
        <div className="flex flex-col items-start gap-1.5">
          <Move reference={r} status="confirmed" label="Confirm availability" brand />
          <Move reference={r} status="cancelled" label="Cancel" />
        </div>
      );
    case "confirmed":
      return (
        <div className="flex flex-col items-start gap-1.5">
          <p className="text-xs text-muted">Waiting for Paystack payment.</p>
          <details className="text-xs">
            <summary className="cursor-pointer text-muted">Paid by bank transfer?</summary>
            <Move reference={r} status="paid" label="Mark paid">
              <input name="paymentRef" placeholder="Transfer ref" className="field !w-32 !px-3 !py-1.5 !text-xs" />
            </Move>
          </details>
          <Move reference={r} status="cancelled" label="Cancel" />
        </div>
      );
    case "paid":
      return <Move reference={r} status="on_hire" label="Delivered: on hire" brand />;
    case "on_hire":
      return <Move reference={r} status="returned" label="Returned and inspected" brand />;
    case "returned":
      if (b.payout_reference) {
        return (
          <form action={releasePayout}>
            <input type="hidden" name="reference" value={r} />
            <input type="hidden" name="back" value={BACK} />
            <SmallButton tone="brand">Close (owner paid early)</SmallButton>
          </form>
        );
      }
      if (b.owner_payout_kobo <= 0) {
        return (
          <form action={releasePayout}>
            <input type="hidden" name="reference" value={r} />
            <input type="hidden" name="back" value={BACK} />
            <SmallButton tone="brand">Close (own stock)</SmallButton>
          </form>
        );
      }
      return (
        <div className="flex flex-col items-start gap-1.5">
          {paystack && ownerReady && (
            <form action={releasePayout}>
              <input type="hidden" name="reference" value={r} />
              <input type="hidden" name="back" value={BACK} />
              <SmallButton tone="brand">Pay owner <Naira kobo={b.owner_payout_kobo} /> via Paystack</SmallButton>
            </form>
          )}
          {!ownerReady && <p className="text-xs text-muted">Owner has no verified bank account yet.</p>}
          <details className="text-xs" open={!paystack || !ownerReady}>
            <summary className="cursor-pointer text-muted">Paid by hand?</summary>
            <form action={releasePayout} className="mt-1 flex flex-wrap gap-1.5">
              <input type="hidden" name="reference" value={r} />
              <input type="hidden" name="back" value={BACK} />
              <input name="manualRef" required placeholder="Transfer ref" className="field !w-32 !px-3 !py-1.5 !text-xs" />
              <SmallButton>Record payout</SmallButton>
            </form>
          </details>
        </div>
      );
    default:
      return <span className="text-xs text-muted">—</span>;
  }
}
