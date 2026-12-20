import Link from "next/link";
import { notFound } from "next/navigation";
import { BookingForm } from "@/components/BookingForm";
import { EquipmentTile } from "@/components/EquipmentTile";
import { Badge, GoldBadge } from "@/components/ListingCard";
import { commissionRateFor, lagosTodayIso } from "@/lib/bookings";
import { listingPerks, ownerDisplayName, ownerPerks } from "@/lib/growth";
import { loadPerks } from "@/lib/perks-server";
import { photosOf } from "@/lib/photos";
import { DELIVERY_ESTIMATE, formatNaira } from "@/lib/pricing";
import { getStore } from "@/lib/store";
import { storefrontPath } from "@/lib/storefront";

export const dynamic = "force-dynamic";

export default async function ListingPage({ params }: PageProps<"/equipment/[id]">) {
  const { id } = await params;
  const store = getStore();
  const listing = /^\d+$/.test(id) ? await store.getListing(Number(id)) : null;
  if (!listing || listing.status !== "active") notFound();
  const [category, owner, perks] = await Promise.all([
    store.getCategory(listing.category_slug),
    listing.owner_id ? store.getOwner(listing.owner_id) : null,
    loadPerks(store),
  ]);
  const minDate = lagosTodayIso();
  const lp = listingPerks(perks, listing.id);
  const op = ownerPerks(perks, listing.owner_id);
  const storefront = owner ? storefrontPath(owner, op) : null;
  const commissionRate = category ? await commissionRateFor(store, listing, category.commission_rate) : 0;
  const photos = photosOf(listing);
  const delivery = DELIVERY_ESTIMATE[category?.kind ?? "heavy_plant"];

  return (
    <div className="relative mx-auto max-w-6xl px-4 py-8">
      <div className="pointer-events-none absolute right-0 top-40 -z-10 h-96 w-96 rounded-full bg-brand opacity-25 blur-[120px]" />
      <nav className="mb-4 text-sm text-muted">
        <Link href="/equipment" className="hover:underline">Equipment</Link>
        {category && (
          <>
            {" / "}
            <Link href={`/equipment?category=${category.slug}`} className="hover:underline">{category.name}</Link>
          </>
        )}
      </nav>
      <div className="grid gap-8 lg:grid-cols-[1fr_420px]">
        <div>
          <EquipmentTile listing={listing} categoryName={category?.name ?? ""} large />
          {photos.length > 1 && (
            <div className="mt-3 grid grid-cols-4 gap-2 sm:grid-cols-6">
              {photos.slice(1).map((url, i) => (
                <a key={url} href={url} target="_blank" rel="noreferrer" className="overflow-hidden rounded-xl">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={url} alt={`${listing.title}, photo ${i + 2}`} loading="lazy" className="aspect-square w-full object-cover transition hover:scale-105" />
                </a>
              ))}
            </div>
          )}
          <h1 className="mt-6 text-2xl md:text-3xl">{listing.title}</h1>
          <p className="mt-1 text-muted">{listing.area}, Lagos</p>
          <div className="mt-3 flex flex-wrap gap-1.5 text-xs">
            {op.gold && <GoldBadge />}
            {listing.is_own_inventory ? <Badge>PrimeMach stock</Badge> : owner?.verified && !op.gold && <Badge>Verified owner</Badge>}
            {lp.inspected && <Badge>Inspected and certified</Badge>}
            {listing.operator_available && <Badge>Operator available</Badge>}
            {listing.delivery_available && <Badge>Delivery across Lagos</Badge>}
            {lp.gps && <Badge>GPS tracked</Badge>}
          </div>
          {owner && storefront && (
            <p className="mt-3 text-sm">
              Listed by{" "}
              <Link href={storefront} className="underline">
                {ownerDisplayName(owner)}
              </Link>
            </p>
          )}
          {listing.description && <p className="mt-6 max-w-prose leading-relaxed">{listing.description}</p>}
          <div className="mt-8 grid max-w-prose gap-4 text-sm sm:grid-cols-2">
            <Info title="How it works">
              Request a booking and pay through Paystack. We confirm with the owner, arrange delivery and send an operator if you
              asked for one. Owner contact details are shared once you&apos;ve paid.
            </Info>
            <Info title="Protection">
              The damage waiver covers accidental damage during your hire. Premium cover adds theft. Your deposit is refunded
              after the equipment is returned and inspected.
            </Info>
            {listing.delivery_available && (
              <Info title="Delivery">
                We book the {delivery.vehicle} and quote you before you pay. Typical Lagos delivery starts from{" "}
                <span className="naira">{formatNaira(delivery.fromKobo)}</span>.
              </Info>
            )}
            {listing.operator_available && (
              <Info title="Operator">
                Add a trained operator for <span className="naira">{formatNaira(listing.operator_daily_kobo)}</span> a day. We
                check their experience before the hire.
              </Info>
            )}
          </div>
        </div>
        <aside className="glass-light h-fit rounded-3xl p-6 lg:sticky lg:top-24">
          <p className="mb-4">
            <span className="text-3xl font-bold">{formatNaira(listing.daily_rate_kobo)}</span>
            <span className="text-muted"> / day</span>
          </p>
          <BookingForm listing={listing} commissionRate={commissionRate} minDate={minDate} deliveryFromKobo={delivery.fromKobo} />
        </aside>
      </div>
    </div>
  );
}

function Info({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass-light rounded-2xl p-5">
      <h2 className="mb-1 font-semibold">{title}</h2>
      <p className="text-muted">{children}</p>
    </div>
  );
}
