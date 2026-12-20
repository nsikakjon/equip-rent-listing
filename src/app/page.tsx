import Link from "next/link";
import { BannerPlaceholder, FeaturedPlaceholder } from "@/components/AdSlot";
import { ListingCard } from "@/components/ListingCard";
import { listingPerks, ownerPerks, rankListings, todaysBanner } from "@/lib/growth";
import { loadPerks } from "@/lib/perks-server";
import { getStore } from "@/lib/store";
import { storefrontPath } from "@/lib/storefront";

export const dynamic = "force-dynamic";

const PROMISES = [
  { title: "Prices up front", body: "Every listing shows a daily rate and the full cost before you book. No \"contact for price\"." },
  { title: "Damage protection", body: "Our damage waiver covers accidental damage, so you avoid a huge deposit." },
  { title: "Paid safely", body: "Pay by card or transfer through Paystack. Owners are paid only after the equipment comes back in good shape." },
  { title: "Delivered to site", body: "We arrange haulage across Lagos and can send a vetted operator with heavy plant." },
];

export default async function Home() {
  const store = getStore();
  const [categories, all, perks] = await Promise.all([store.listCategories(), store.listListings({}, 60), loadPerks(store)]);
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const featured = all.filter((l) => listingPerks(perks, l.id).featured).slice(0, 4);
  const featuredIds = new Set(featured.map((l) => l.id));
  const listings = rankListings(all.filter((l) => !featuredIds.has(l.id)), perks).slice(0, 8);
  const banner = todaysBanner(perks);
  const bannerOwner = banner ? await store.getOwner(banner.owner_id) : null;
  const bannerHref = bannerOwner ? storefrontPath(bannerOwner, ownerPerks(perks, bannerOwner.id)) ?? "/featured" : "/featured";

  return (
    <>
      {/* Dark hero: ambient yellow light, grid, glass search */}
      <section className="ambient -mt-20 bg-brand-ink pt-20 text-background">
        <div className="grid-lines pointer-events-none absolute inset-0 -z-10" />
        <div className="mx-auto grid max-w-6xl grid-cols-1 gap-10 px-4 py-16 md:grid-cols-[1.3fr_1fr] md:items-center md:py-24">
          <div>
            <p className="rise mb-5 flex items-center gap-2.5 text-xs uppercase tracking-[0.22em] text-background/65">
              <span className="h-2 w-2 rounded-full bg-brand" />
              Lagos construction equipment hire
            </p>
            <h1 className="rise rise-2 text-4xl font-bold uppercase leading-[0.95] sm:text-5xl md:text-7xl">
              Book the <span className="text-brand">machine.</span>
              <br />
              We handle the rest.
            </h1>
            <p className="rise rise-3 mt-6 max-w-xl text-lg text-background/70">
              Excavators, cranes, mixers, scaffolding and more from vetted Lagos yards, with clear prices, damage
              protection and delivery to your site.
            </p>
            <form action="/equipment" className="glass rise rise-3 mt-8 flex max-w-xl gap-2 rounded-full p-2">
              <label htmlFor="hero-q" className="sr-only">What do you need?</label>
              <input
                id="hero-q"
                name="q"
                placeholder="e.g. excavator, mixer"
                className="min-w-0 flex-1 bg-transparent px-4 text-base text-background outline-none placeholder:text-background/50"
              />
              <button className="btn px-6">Search</button>
            </form>
          </div>
          <div className="glass rise rise-3 grid grid-cols-2 gap-2 rounded-3xl p-3">
            {categories.slice(0, 8).map((c) => (
              <Link
                key={c.slug}
                href={`/equipment?category=${c.slug}`}
                className="rounded-2xl border border-white/10 px-3 py-3 text-sm transition duration-300 hover:-translate-y-0.5 hover:border-brand hover:bg-brand hover:text-brand-ink"
              >
                {c.name}
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-10">
        {!banner && <BannerPlaceholder />}
        {banner && (
          <Link
            href={bannerHref}
            className="glass-light flex flex-col items-start justify-between gap-3 rounded-3xl border-l-4 !border-l-brand p-6 transition hover:-translate-y-0.5 md:flex-row md:items-center"
          >
            <div>
              <p className="text-xs uppercase tracking-[0.18em] text-muted">Sponsored · {bannerOwner?.business_name || bannerOwner?.name}</p>
              <p className="mt-1 font-[family-name:var(--font-head)] text-lg md:text-xl">{banner.headline}</p>
            </div>
            <span className="btn-ghost shrink-0 !py-2">See their machines →</span>
          </Link>
        )}
      </section>

      <section className="mx-auto max-w-6xl px-4 pt-14">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-3xl md:text-4xl">Featured</h2>
          <Link href="/featured" className="text-sm font-medium hover:underline">
            All featured →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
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
          {Array.from({ length: Math.max(0, 4 - featured.length) }, (_, i) => (
            <FeaturedPlaceholder key={`slot${i}`} />
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 py-16">
        <div className="mb-8 flex items-end justify-between gap-4">
          <h2 className="text-3xl font-bold uppercase md:text-4xl">Available now</h2>
          <Link href="/equipment" className="text-sm font-medium hover:underline">
            See all equipment →
          </Link>
        </div>
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {listings.map(({ listing: l, tag }) => (
            <ListingCard
              key={l.id}
              listing={l}
              categoryName={catName.get(l.category_slug) ?? ""}
              tag={tag}
              perks={listingPerks(perks, l.id)}
              gold={ownerPerks(perks, l.owner_id).gold}
            />
          ))}
        </div>
      </section>

      <section className="relative mx-auto max-w-6xl px-4 pb-16">
        <div className="pointer-events-none absolute -top-10 right-0 -z-10 h-80 w-80 rounded-full bg-brand opacity-30 blur-[100px]" />
        <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((p) => (
            <div key={p.title} className="glass-light rounded-2xl p-6 transition duration-500 hover:-translate-y-1">
              <div className="hazard mb-5 h-2 w-12 rounded-full" />
              <h3 className="font-bold uppercase">{p.title}</h3>
              <p className="mt-2 text-sm text-muted">{p.body}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="mx-auto max-w-6xl px-4 pb-20">
        <div className="ambient flex flex-col items-start justify-between gap-6 rounded-3xl bg-brand-ink p-8 text-white md:flex-row md:items-center md:p-12">
          <div>
            <h2 className="text-3xl font-bold uppercase">
              Own equipment <span className="text-brand">that sits idle?</span>
            </h2>
            <p className="mt-2 text-white/70">
              List it free. We find renters, handle payment and protect your machine. Want more bookings? Get featured,
              verified or go Pro.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/list" className="btn">
              List your equipment
            </Link>
            <Link href="/grow" className="inline-flex items-center rounded-full border border-white/25 px-6 py-3 transition hover:border-white">
              Grow with PrimeMach
            </Link>
          </div>
        </div>
      </section>
    </>
  );
}
