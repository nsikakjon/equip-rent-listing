import Link from "next/link";
import { notFound } from "next/navigation";
import { PRODUCTS } from "@/lib/growth";
import { formatNaira } from "@/lib/pricing";
import { describePromotion } from "@/lib/promotions";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your PrimeMach purchase", robots: { index: false } };

const STATUS: Record<string, string> = {
  awaiting_payment: "Awaiting payment",
  paid: "Paid: we're arranging it",
  active: "Live",
  expired: "Ended",
  cancelled: "Cancelled",
};

const day = (iso: string | null) =>
  iso ? new Date(iso).toLocaleDateString("en-GB", { dateStyle: "medium", timeZone: "Africa/Lagos" }) : "—";

export default async function PromotionPage({ params, searchParams }: PageProps<"/grow/[ref]">) {
  const { ref } = await params;
  const sp = await searchParams;
  const store = getStore();
  const promo = /^PMG-[A-Z0-9]+$/.test(ref) ? await store.getPromotion(ref) : null;
  if (!promo) notFound();
  const [owner, listing] = await Promise.all([
    store.getOwner(promo.owner_id),
    promo.listing_id ? store.getListing(promo.listing_id) : null,
  ]);
  const product = PRODUCTS[promo.kind];

  return (
    <div className="relative mx-auto max-w-2xl px-4 py-10">
      {sp.paid && <p className="mb-6 rounded-xl bg-green-50 px-4 py-3 text-ok">Payment received. Thank you!</p>}
      {sp.pay === "unavailable" && (
        <p className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-amber-800">
          Online payment isn&apos;t switched on yet. We&apos;ll WhatsApp you bank details for this purchase.
        </p>
      )}
      {(sp.pay === "failed" || sp.pay === "pending") && (
        <p className="mb-6 rounded-xl bg-amber-50 px-4 py-3 text-amber-800">
          We couldn&apos;t confirm your payment yet. If you were charged, it will show here within a few minutes.
        </p>
      )}
      <p className="text-sm text-muted">Purchase {promo.reference}</p>
      <h1 className="text-2xl md:text-3xl">{describePromotion(promo)}</h1>
      <p className="mt-2 inline-block rounded-full bg-brand px-3 py-1 text-sm text-brand-ink">{STATUS[promo.status]}</p>

      <dl className="glass-light mt-6 space-y-2 rounded-2xl p-5 text-sm">
        <Row k="Owner" v={owner?.business_name || owner?.name || "—"} />
        {listing && <Row k="Machine" v={<Link className="underline" href={`/equipment/${listing.id}`}>{listing.title}</Link>} />}
        {promo.keywords && <Row k="Search words" v={promo.keywords} />}
        {promo.headline && <Row k="Banner headline" v={promo.headline} />}
        {promo.status === "active" && <Row k="Live" v={`${day(promo.starts_at)} to ${day(promo.ends_at)}`} />}
        <div className="flex justify-between border-t border-line pt-2 text-base">
          <dt>Total</dt>
          <dd className="naira">{formatNaira(promo.amount_kobo)}</dd>
        </div>
      </dl>
      <p className="mt-3 text-sm text-muted">{product.blurb}</p>
      {product.needsReview && promo.status !== "active" && (
        <p className="mt-2 text-sm text-muted">This goes live once our team has {promo.kind === "banner" ? "checked your banner" : "visited"}. We&apos;ll WhatsApp you to arrange it.</p>
      )}

      {promo.status === "awaiting_payment" && (
        <form action={`/grow/${promo.reference}/pay`} method="post" className="mt-6">
          <button className="btn w-full py-3">Pay <span className="naira mx-1">{formatNaira(promo.amount_kobo)}</span> with Paystack</button>
        </form>
      )}
      {owner?.portal_token && (
        <p className="mt-6 text-sm"><Link href={`/owner/${owner.portal_token}`} className="underline">← Back to your owner portal</Link></p>
      )}
    </div>
  );
}

function Row({ k, v }: { k: string; v: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-muted">{k}</dt>
      <dd className="text-right">{v}</dd>
    </div>
  );
}
