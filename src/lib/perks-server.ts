import "server-only";
import { computePerks, type Perks } from "./growth";
import type { Store } from "./store/types";

/** Every live paid product, for ranking and badges. One query; fine at MVP volumes. */
export async function loadPerks(store: Store): Promise<Perks> {
  try {
    return computePerks(await store.listPromotions());
  } catch (err) {
    // Paid placement must never take the public pages down.
    console.error("Couldn't load promotions", err);
    return computePerks([]);
  }
}
