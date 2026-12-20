import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { NextResponse, type NextRequest } from "next/server";
import { ownerForPortal } from "@/lib/auth/user";
import { MAX_PHOTO_BYTES, MAX_PHOTOS, photosOf, sniffImage } from "@/lib/photos";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

const fail = (error: string, status = 400) => NextResponse.json({ error }, { status });

/** Owner uploads one photo for one of their machines. The browser resizes it first (PhotoManager). */
export async function POST(req: NextRequest) {
  // Same-origin only: the login cookie must not let another site post photos.
  const origin = req.headers.get("origin");
  if (origin && origin !== req.nextUrl.origin && origin !== process.env.PUBLIC_SITE_URL?.replace(/\/$/, "")) {
    return fail("Not allowed.", 403);
  }
  let fd: FormData;
  try {
    fd = await req.formData();
  } catch {
    return fail("Upload didn't arrive. Please try again.");
  }
  const token = String(fd.get("token") ?? "").trim() || null;
  const owner = await ownerForPortal(token);
  if (!owner) return fail("Please log in again.", 401);

  const store = getStore();
  const listing = await store.getListing(Number(fd.get("listingId")));
  if (!listing || listing.owner_id !== owner.id) return fail("Choose one of your machines.", 403);
  const photos = photosOf(listing);
  if (photos.length >= MAX_PHOTOS) return fail(`That machine already has ${MAX_PHOTOS} photos. Remove one first.`);

  const file = fd.get("file");
  if (!(file instanceof File) || !file.size) return fail("Choose a photo.");
  if (file.size > MAX_PHOTO_BYTES) return fail("That photo is too large. Try a smaller one.");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const kind = sniffImage(bytes);
  if (!kind) return fail("Use a JPG, PNG or WebP photo.");

  try {
    const url = await store.savePhoto(`listings/${listing.id}/${randomUUID()}.${kind.ext}`, bytes, kind.type);
    const next = [...photos, url];
    await store.updateListing(listing.id, { photo_urls: next, image_url: next[0] });
    revalidatePath(`/equipment/${listing.id}`);
    return NextResponse.json({ photos: next });
  } catch (err) {
    console.error("Photo upload failed", err);
    return fail("We couldn't save that photo just now. Please try again, or send it to us on WhatsApp.", 500);
  }
}
