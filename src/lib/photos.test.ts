import { describe, expect, it } from "vitest";
import { photosOf, reorderPhotos, sniffImage } from "./photos";

describe("photos", () => {
  it("recognises real image bytes only", () => {
    expect(sniffImage(new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0]))?.type).toBe("image/jpeg");
    expect(sniffImage(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0]))?.type).toBe("image/png");
    expect(sniffImage(new TextEncoder().encode("RIFF\0\0\0\0WEBPVP8 "))?.type).toBe("image/webp");
    expect(sniffImage(new TextEncoder().encode("<svg onload=alert(1)>"))).toBeNull();
  });

  it("falls back to the old single image", () => {
    expect(photosOf({ image_url: "a", photo_urls: null })).toEqual(["a"]);
    expect(photosOf({ image_url: "a", photo_urls: ["b", "c"] })).toEqual(["b", "c"]);
    expect(photosOf({ image_url: null })).toEqual([]);
  });

  it("moves a photo to cover or removes it", () => {
    expect(reorderPhotos(["a", "b", "c"], "c", "cover")).toEqual(["c", "a", "b"]);
    expect(reorderPhotos(["a", "b", "c"], "a", "remove")).toEqual(["b", "c"]);
    expect(reorderPhotos(["a"], "z", "remove")).toEqual(["a"]);
  });
});
