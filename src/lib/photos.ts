import type { Listing } from "./types";

export const MAX_PHOTOS = 8;
/** Photos are resized in the browser first, so real uploads are far below this. */
export const MAX_PHOTO_BYTES = 5 * 1024 * 1024;

/** A listing's photos, cover first. Older listings only have image_url. */
export function photosOf(l: Pick<Listing, "image_url" | "photo_urls">): string[] {
  if (Array.isArray(l.photo_urls) && l.photo_urls.length) return l.photo_urls;
  return l.image_url ? [l.image_url] : [];
}

/** Checks the file's first bytes rather than trusting its name or the browser's type. */
export function sniffImage(bytes: Uint8Array): { type: string; ext: string } | null {
  const b = bytes;
  if (b.length > 3 && b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff) return { type: "image/jpeg", ext: "jpg" };
  if (b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47) return { type: "image/png", ext: "png" };
  if (b.length > 12 && String.fromCharCode(...b.slice(0, 4)) === "RIFF" && String.fromCharCode(...b.slice(8, 12)) === "WEBP") {
    return { type: "image/webp", ext: "webp" };
  }
  return null;
}

/** Moves one photo to the front (cover) or removes it; returns the new list. */
export function reorderPhotos(photos: string[], url: string, op: "cover" | "remove"): string[] {
  if (!photos.includes(url)) return photos;
  const rest = photos.filter((p) => p !== url);
  return op === "cover" ? [url, ...rest] : rest;
}
