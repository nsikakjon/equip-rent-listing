import { notFound } from "next/navigation";
import { GoldBadge, ListingCard } from "@/components/ListingCard";
import { listingPerks, ownerDisplayName, ownerPerks } from "@/lib/growth";
import { loadPerks } from "@/lib/perks-server";
import { getStore } from "@/lib/store";
import { hasStorefront } from "@/lib/storefront";

export const dynamic = "force-dynamic";

async function load(slug: string) {
  const store = getStore();
  const owner = /^[a-z0-9-]{2,40}$/.test(slug) ? await store.getOwnerBySlug(slug) : null;
  if (!owner) return null;
  const perks = await loadPerks(store);
  const op = ownerPerks(perks, owner.id);
  if (!hasStorefront(op)) return null;
  return { store, owner, perks, op };
}

export async function generateMetadata({ params }: PageProps<"/yards/[slug]">) {
  const data = await load((await params).slug);
  return data ? { title: `${ownerDisplayName(data.owner)} · PrimeMach`, description: data.owner.bio ?? undefined } : {};
}

/** An owner's storefront: their machines on one page they can share. Comes with Pro, Fleet and Verified Gold. */
export default async function Storefront({ params }: PageProps<"/yards/[slug]">) {
  const data = await load((await params).slug);
  if (!data) notFound();
  const { store, owner, perks, op } = data;
  const [categories, listings] = await Promise.all([store.listCategories(), store.listAllListings()]);
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const theirs = listings.filter((l) => l.owner_id === owner.id && l.status === "active");
  const areas = [...new Set(theirs.map((l) => l.area))];

  return (
    <div>
      <section className="ambient -mt-24 bg-brand-ink pt-24 text-background">
        <div className="mx-auto max-w-6xl px-4 py-14">
          <p className="text-xs uppercase tracking-[0.22em] text-background/60">Equipment yard · Lagos</p>
          <h1 className="mt-2 text-3xl md:text-5xl">{ownerDisplayName(owner)}</h1>
          <div className="mt-4 flex flex-wrap gap-2 text-sm">
            {op.gold && <GoldBadge />}
            {owner.verified && !op.gold && <span className="rounded-full border border-white/20 px-3 py-0.5">Verified owner</span>}
            <span className="rounded-full border border-white/20 px-3 py-0.5">{theirs.length} machine{theirs.length === 1 ? "" : "s"}</span>
            {areas.length > 0 && <span className="rounded-full border border-white/20 px-3 py-0.5">{areas.join(", ")}</span>}
          </div>
          {owner.bio && <p className="mt-5 max-w-2xl text-lg text-background/75">{owner.bio}</p>}
        </div>
      </section>
      <section className="mx-auto max-w-6xl px-4 py-12">
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {theirs.map((l) => (
            <ListingCard key={l.id} listing={l} categoryName={catName.get(l.category_slug) ?? ""} perks={listingPerks(perks, l.id)} gold={op.gold} />
          ))}
        </div>
        {!theirs.length && <p className="text-muted">No machines available right now.</p>}
        <p className="mt-10 text-sm text-muted">Bookings and payment go through PrimeMach. The owner is paid after the machine comes back in good shape.</p>
      </section>
    </div>
  );
}
