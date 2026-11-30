import Link from "next/link";
import { formatNaira } from "@/lib/pricing";
import type { Listing } from "@/lib/types";
import { EquipmentTile } from "./EquipmentTile";

export function ListingCard({ listing, categoryName }: { listing: Listing; categoryName: string }) {
  return (
    <Link
      href={`/equipment/${listing.id}`}
      className="group glass-light overflow-hidden rounded-2xl transition duration-500 hover:-translate-y-1.5 hover:shadow-[0_30px_60px_-30px_rgb(28_27_24/0.5)]"
    >
      <EquipmentTile listing={listing} categoryName={categoryName} />
      <div className="space-y-1 p-4">
        <h3 className="font-semibold leading-snug">{listing.title}</h3>
        <p className="text-sm text-muted">{listing.area}</p>
        <p className="pt-1">
          <span className="text-lg font-bold">{formatNaira(listing.daily_rate_kobo)}</span>
          <span className="text-sm text-muted"> / day</span>
        </p>
        <div className="flex flex-wrap gap-1.5 pt-1 text-xs">
          {listing.is_own_inventory && <Badge>PrimeMach stock</Badge>}
          {listing.operator_available && <Badge>Operator available</Badge>}
          {listing.delivery_available && <Badge>Delivery</Badge>}
        </div>
      </div>
    </Link>
  );
}

export function Badge({ children }: { children: React.ReactNode }) {
  return <span className="rounded-full border border-line bg-surface/60 px-2.5 py-0.5 text-muted">{children}</span>;
}
