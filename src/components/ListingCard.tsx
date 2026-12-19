import Link from "next/link";
import type { ListingPerks, PromoTag } from "@/lib/growth";
import { formatNaira } from "@/lib/pricing";
import type { Listing } from "@/lib/types";
import { EquipmentTile } from "./EquipmentTile";

export function ListingCard({
  listing,
  categoryName,
  tag = null,
  perks,
  gold = false,
}: {
  listing: Listing;
  categoryName: string;
  /** Paid placement label: Featured, Sponsored or Top pick. */
  tag?: PromoTag;
  perks?: ListingPerks;
  /** Owner holds the Verified Gold badge. */
  gold?: boolean;
}) {
  return (
    <Link
      href={`/equipment/${listing.id}`}
      className={`group relative overflow-hidden rounded-2xl border bg-surface transition duration-300 hover:border-foreground/40 ${tag ? "border-brand" : "border-line"}`}
    >
      {tag && (
        <span className="absolute left-3 top-3 z-10 rounded-full bg-brand px-2.5 py-0.5 text-xs text-brand-ink">{tag}</span>
      )}
      <EquipmentTile listing={listing} categoryName={categoryName} />
      <div className="space-y-1 p-4">
        <h3>{listing.title}</h3>
        <p className="text-sm text-muted">{listing.area}</p>
        <p className="pt-1">
          <span className="naira text-lg">{formatNaira(listing.daily_rate_kobo)}</span>
          <span className="text-sm text-muted"> / day</span>
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1 text-xs">
          {gold && <GoldBadge />}
          {perks?.inspected && <Badge>Inspected</Badge>}
          {listing.is_own_inventory && <Badge>PrimeMach stock</Badge>}
          {listing.operator_available && <Badge>Operator available</Badge>}
          {listing.delivery_available && <Badge>Delivery</Badge>}
          {perks?.gps && <Badge>GPS tracked</Badge>}
        </div>
      </div>
    </Link>
  );
}

export function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-line bg-surface/60 px-2.5 py-0.5 text-muted">{children}</span>;
}

export function GoldBadge({ children = "Verified Gold" }: { children?: React.ReactNode }) {
  return (
    <span className="rounded-full border border-brand bg-brand/20 px-2.5 py-0.5 text-brand-ink">
      <span aria-hidden="true">★ </span>
      {children}
    </span>
  );
}
