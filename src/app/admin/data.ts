import "server-only";
import { computeStats } from "@/lib/admin/stats";
import { computePerks } from "@/lib/growth";
import { getStore } from "@/lib/store";

/** Everything the dashboard needs in one go. Fine at MVP volumes (a few thousand rows). */
export async function loadAdminData() {
  const store = getStore();
  const [listings, bookings, owners, marketers, categories, promotions, marketerPayouts] = await Promise.all([
    store.listAllListings(),
    store.listBookings(),
    store.listOwners(),
    store.listMarketers(),
    store.listCategories(),
    store.listPromotions(),
    store.listMarketerPayouts(),
  ]);
  return {
    demo: store.kind === "memory",
    listings,
    bookings,
    owners,
    marketers,
    categories,
    promotions,
    marketerPayouts,
    perks: computePerks(promotions),
    stats: computeStats(listings, bookings, owners, marketers, new Date(), promotions),
  };
}
