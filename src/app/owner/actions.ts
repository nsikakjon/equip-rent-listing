"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { newPromotionReference, priceFor, PRODUCTS, slugify } from "@/lib/growth";
import { ownerForPortal } from "@/lib/auth/user";
import { photosOf, reorderPhotos } from "@/lib/photos";
import { getStore } from "@/lib/store";
import type { ProductKind } from "@/lib/types";

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Works for both ways into the portal: the older secret link (token field) or the login cookie. */
async function ownerFrom(fd: FormData) {
  const token = str(fd, "token") || null;
  const owner = await ownerForPortal(token);
  if (!owner) redirect(token ? "/grow" : "/login?next=/owner");
  return { owner, token };
}

function back(token: string | null, note: { ok?: string; err?: string }, hash = ""): never {
  const path = token ? `/owner/${token}` : "/owner";
  revalidatePath(path);
  const qs = new URLSearchParams(note.ok ? { ok: note.ok } : { err: note.err ?? "Something went wrong." });
  redirect(`${path}?${qs}${hash}`);
}

/** Owner picks a product in their portal; we create the purchase and send them to pay for it. */
export async function buyProduct(fd: FormData): Promise<void> {
  const store = getStore();
  const { owner, token } = await ownerFrom(fd);
  const kind = str(fd, "kind") as ProductKind;
  const product = PRODUCTS[kind];
  if (!product) back(token, { err: "Pick something to buy." }, "#grow");
  const quantity = Number(str(fd, "quantity") || product.min);
  if (!Number.isInteger(quantity) || quantity < product.min || quantity > product.max) {
    back(token, { err: `${product.name}: choose between ${product.min} and ${product.max}.` }, "#grow");
  }

  let listingId: number | null = null;
  let categoryKind: "heavy_plant" | "small_tools" | undefined;
  if (product.perListing) {
    const listing = await store.getListing(Number(str(fd, "listingId")));
    if (!listing || listing.owner_id !== owner.id) back(token, { err: "Choose one of your machines." }, "#grow");
    if (listing.status !== "active" && kind !== "inspection" && kind !== "gps") {
      back(token, { err: `"${listing.title}" isn't live yet, so it can't be promoted. We'll WhatsApp you once it's approved.` }, "#grow");
    }
    listingId = listing.id;
    categoryKind = (await store.getCategory(listing.category_slug))?.kind;
  }

  const keywords = kind === "sponsored" ? str(fd, "keywords").slice(0, 120) || null : null;
  const headline = kind === "banner" ? str(fd, "headline").slice(0, 90) : null;
  if (kind === "banner" && (!headline || headline.length < 10)) back(token, { err: "Write a banner headline of at least 10 characters." }, "#grow");

  let ref: string;
  try {
    const promo = await store.createPromotion({
      reference: newPromotionReference(),
      owner_id: owner.id,
      listing_id: listingId,
      kind,
      quantity,
      amount_kobo: priceFor(kind, quantity, categoryKind),
      keywords,
      headline,
    });
    ref = promo.reference;
  } catch (err) {
    console.error(err);
    back(token, { err: "We couldn't start that purchase just now. Please message us on WhatsApp." }, "#grow");
  }
  redirect(`/grow/${ref}`);
}

export async function saveOwnerSettings(fd: FormData): Promise<void> {
  const store = getStore();
  const { owner, token } = await ownerFrom(fd);
  const rawSlug = str(fd, "slug");
  const slug = rawSlug ? slugify(rawSlug) : null;
  if (rawSlug && (!slug || slug.length < 3)) back(token, { err: "Use at least 3 letters or numbers for your storefront address." }, "#settings");
  if (slug && slug !== owner.slug) {
    const taken = await store.getOwnerBySlug(slug);
    if (taken && taken.id !== owner.id) back(token, { err: `primemach.ng/yards/${slug} is taken. Try another.` }, "#settings");
  }
  try {
    await store.updateOwner(owner.id, {
      slug,
      bio: str(fd, "bio").slice(0, 400) || null,
      instant_payout: fd.get("instantPayout") === "on",
    });
  } catch (err) {
    console.error(err);
    back(token, { err: "Settings couldn't be saved yet. Please try again later." }, "#settings");
  }
  back(token, { ok: "Settings saved." }, "#settings");
}

/** Make a photo the cover, or remove it. */
export async function editPhoto(fd: FormData): Promise<void> {
  const store = getStore();
  const { owner, token } = await ownerFrom(fd);
  const listing = await store.getListing(Number(str(fd, "listingId")));
  if (!listing || listing.owner_id !== owner.id) back(token, { err: "Choose one of your machines." }, "#photos");
  const op = str(fd, "op") === "remove" ? "remove" : "cover";
  const url = str(fd, "url");
  const before = photosOf(listing);
  if (!before.includes(url)) back(token, { err: "That photo has already gone." }, "#photos");
  const photos = reorderPhotos(before, url, op);
  try {
    await store.updateListing(listing.id, { photo_urls: photos, image_url: photos[0] ?? null });
  } catch (err) {
    console.error(err);
    back(token, { err: "Photos aren't switched on yet. Please send them to us on WhatsApp." }, "#photos");
  }
  if (op === "remove") await store.deletePhoto(url);
  revalidatePath(`/equipment/${listing.id}`);
  back(token, { ok: op === "remove" ? "Photo removed." : "Cover photo updated." }, "#photos");
}
