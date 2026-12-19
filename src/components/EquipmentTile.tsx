import type { Listing } from "@/lib/types";

/** Placeholder visual until owners upload photos. */
export function EquipmentTile({ listing, categoryName, large = false }: { listing: Listing; categoryName: string; large?: boolean }) {
  if (listing.image_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={listing.image_url} alt={listing.title} className={`w-full object-cover ${large ? "h-80 rounded-3xl" : "h-44 transition duration-700 group-hover:scale-105"}`} />;
  }
  return (
    <div className={`relative isolate flex w-full items-end overflow-hidden bg-brand-ink bg-[radial-gradient(circle_at_100%_0%,rgb(242_183_5/0.3),transparent_60%)] ${large ? "h-80 rounded-3xl" : "h-40"}`}>
      <span className={`p-5 font-[family-name:var(--font-head)] leading-tight text-background/90 ${large ? "text-3xl" : "text-base"} [overflow-wrap:anywhere]`}>
        {categoryName}
      </span>
    </div>
  );
}
