import type { OwnerPerks } from "./growth";
import type { Owner } from "./types";

/** Storefronts come with Pro, Fleet and Verified Gold. */
export const hasStorefront = (perks: OwnerPerks) => perks.plan !== "free" || perks.gold;

export function storefrontPath(owner: Pick<Owner, "slug">, perks: OwnerPerks): string | null {
  return owner.slug && hasStorefront(perks) ? `/yards/${owner.slug}` : null;
}
