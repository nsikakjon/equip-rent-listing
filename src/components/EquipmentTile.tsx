import type { Listing } from "@/lib/types";

/** Placeholder visual until owners upload photos. */
export function EquipmentTile({ listing, categoryName, large = false }: { listing: Listing; categoryName: string; large?: boolean }) {
  if (listing.image_url) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={listing.image_url} alt={listing.title} className={`w-full object-cover ${large ? "h-80 rounded-3xl" : "h-44 transition duration-700 group-hover:scale-105"}`} />;
  }
  return (
    <div className={`relative isolate flex w-full items-end overflow-hidden bg-brand-ink bg-[radial-gradient(circle_at_90%_0%,rgb(242_183_5/0.32),transparent_55%)] ${large ? "h-80 rounded-3xl" : "h-44"}`}>
      <div className="grid-lines absolute inset-0 -z-10" />
      <div className="hazard absolute inset-x-0 top-0 h-2 opacity-90" />
      <span className={`p-5 font-bold uppercase leading-none text-brand transition duration-500 group-hover:translate-x-1 ${large ? "text-5xl" : "text-xl"} [overflow-wrap:anywhere]`}>
        {categoryName}
      </span>
    </div>
  );
}
