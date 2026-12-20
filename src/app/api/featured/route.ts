import { NextResponse } from "next/server";
import { listingPerks, ownerPerks } from "@/lib/growth";
import { loadPerks } from "@/lib/perks-server";
import { siteUrl } from "@/lib/bookings";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

/** Featured machines for the primemach.ng website, which renders them in its Featured section. */
export async function GET() {
  const store = getStore();
  const [categories, listings, perks] = await Promise.all([store.listCategories(), store.listListings({}, 200), loadPerks(store)]);
  const catName = new Map(categories.map((c) => [c.slug, c.name]));
  const items = listings
    .filter((l) => listingPerks(perks, l.id).featured)
    .slice(0, 8)
    .map((l) => ({
      id: l.id,
      title: l.title,
      area: l.area,
      category: catName.get(l.category_slug) ?? "",
      daily_rate_naira: Math.round(l.daily_rate_kobo / 100),
      image_url: l.image_url,
      gold: ownerPerks(perks, l.owner_id).gold,
      inspected: listingPerks(perks, l.id).inspected,
      url: `${siteUrl()}/equipment/${l.id}`,
    }));
  return NextResponse.json(
    { items },
    { headers: { "Access-Control-Allow-Origin": "*", "Cache-Control": "public, max-age=300, s-maxage=300" } },
  );
}
