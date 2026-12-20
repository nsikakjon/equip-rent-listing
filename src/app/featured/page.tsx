import Link from "next/link";
import { ListingCard } from "@/components/ListingCard";
import { listingPerks, ownerDisplayName, ownerPerks } from "@/lib/growth";
import { loadPerks } from "@/lib/perks-server";
import { getStore } from "@/lib/store";
import { storefrontPath } from "@/lib/storefront";

export const dynamic = "force-dynamic";
export const metadata = { title: "Featured machines · PrimeMach" };

export default async function Featured() {
  const store = getStore();
  const [categories, listings, perks, owners] = await Promise.all([
    store.listCategories(),
    store.listListings({}, 200),
    loadPerks(store),
    store.listOwners(),
  ]);
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const featured = listings.filter((l) => listingPerks(perks, l.id).featured || listingPerks(perks, l.id).categoryTop);
  const yards = owners
    .map((o) => ({ o, href: storefrontPath(o, ownerPerks(perks, o.id)), gold: ownerPerks(perks, o.id).gold }))
    .filter((y) => y.href)
    .sort((a, b) => Number(b.gold) - Number(a.gold));

  return (
    <div className="relative mx-auto max-w-6xl px-4 py-10">
      <div className="pointer-events-none absolute right-0 top-10 -z-10 h-80 w-80 rounded-full bg-brand opacity-25 blur-[110px]" />
      <h1 className="text-3xl md:text-4xl">Featured machines</h1>
      <p className="mt-2 max-w-2xl text-muted">Hand-picked equipment from Lagos yards, ready to book.</p>

      {featured.length ? (
        <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {featured.map((l) => (
            <ListingCard
              key={l.id}
              listing={l}
              categoryName={catName.get(l.category_slug) ?? ""}
              tag="Featured"
              perks={listingPerks(perks, l.id)}
              gold={ownerPerks(perks, l.owner_id).gold}
            />
          ))}
        </div>
      ) : (
        <div className="glass-light mt-8 rounded-2xl p-10 text-center text-muted">
          No featured machines this week. <Link href="/equipment" className="underline">Browse everything</Link>.
        </div>
      )}

      {yards.length > 0 && (
        <section className="mt-16">
          <h2 className="text-2xl">Yards on PrimeMach</h2>
          <div className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {yards.map(({ o, href, gold }) => (
              <Link key={o.id} href={href as string} className="glass-light rounded-2xl p-5 transition hover:-translate-y-0.5">
                <p className="font-[family-name:var(--font-head)]">{ownerDisplayName(o)}</p>
                {gold && <p className="mt-1 text-sm">★ Verified Gold</p>}
                {o.bio && <p className="mt-2 line-clamp-2 text-sm text-muted">{o.bio}</p>}
              </Link>
            ))}
          </div>
        </section>
      )}

      <div className="ambient mt-16 flex flex-col items-start justify-between gap-4 rounded-3xl bg-brand-ink p-8 text-white md:flex-row md:items-center">
        <div>
          <h2 className="text-2xl">Own equipment? Get it featured.</h2>
          <p className="mt-1 text-white/70">From <span className="naira">₦7,500</span> a week. More views, more bookings.</p>
        </div>
        <Link href="/grow" className="btn">See owner plans</Link>
      </div>
    </div>
  );
}
