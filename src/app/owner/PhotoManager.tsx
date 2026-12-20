"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { editPhoto } from "./actions";

const MAX_EDGE = 1600;

/** Shrinks a phone photo to at most 1600px on the long side as a JPEG, so uploads are quick on mobile data. */
async function shrink(file: File): Promise<Blob> {
  try {
    const bitmap = await createImageBitmap(file, { imageOrientation: "from-image" });
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height));
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(bitmap.width * scale);
    canvas.height = Math.round(bitmap.height * scale);
    canvas.getContext("2d")?.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    bitmap.close();
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.82));
    return blob ?? file;
  } catch {
    return file; // Browser can't decode it (e.g. HEIC): send as is and let the server decide.
  }
}

export function PhotoManager({ listingId, title, photos, token, max }: { listingId: number; title: string; photos: string[]; token: string | null; max: number }) {
  const router = useRouter();
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setError(null);
    const list = [...files].slice(0, max - photos.length);
    for (let i = 0; i < list.length; i++) {
      setBusy(`Uploading ${i + 1} of ${list.length}…`);
      const fd = new FormData();
      fd.set("listingId", String(listingId));
      if (token) fd.set("token", token);
      fd.set("file", await shrink(list[i]), "photo.jpg");
      try {
        const res = await fetch("/api/owner/photos", { method: "POST", body: fd });
        if (!res.ok) {
          setError(((await res.json().catch(() => ({}))) as { error?: string }).error ?? "Upload failed. Please try again.");
          break;
        }
      } catch {
        setError("Upload failed. Check your connection and try again.");
        break;
      }
    }
    setBusy(null);
    router.refresh();
  }

  const hidden = (
    <>
      <input type="hidden" name="listingId" value={listingId} />
      {token && <input type="hidden" name="token" value={token} />}
    </>
  );

  return (
    <div className="glass-light rounded-2xl p-4 text-sm">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="truncate">{title}</h3>
        <span className="shrink-0 text-xs text-muted">{photos.length} of {max}</span>
      </div>
      <div className="mt-3 grid grid-cols-3 gap-2 sm:grid-cols-4">
        {photos.map((url, i) => (
          <figure key={url} className="group relative overflow-hidden rounded-xl bg-line/50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={url} alt={`${title}, photo ${i + 1}`} className="aspect-square w-full object-cover" />
            {i === 0 && <span className="absolute left-1 top-1 rounded-full bg-brand px-2 text-[0.7rem] text-brand-ink">Cover</span>}
            <figcaption className="absolute inset-x-0 bottom-0 flex justify-between gap-1 bg-brand-ink/70 p-1 text-[0.7rem] text-background">
              {i > 0 ? (
                <form action={editPhoto}>
                  {hidden}
                  <input type="hidden" name="url" value={url} />
                  <input type="hidden" name="op" value="cover" />
                  <button className="underline">Make cover</button>
                </form>
              ) : <span />}
              <form action={editPhoto} onSubmit={(e) => { if (!confirm("Remove this photo?")) e.preventDefault(); }}>
                {hidden}
                <input type="hidden" name="url" value={url} />
                <input type="hidden" name="op" value="remove" />
                <button className="underline" aria-label={`Remove photo ${i + 1}`}>Remove</button>
              </form>
            </figcaption>
          </figure>
        ))}
        {photos.length < max && (
          <label className={`flex aspect-square cursor-pointer flex-col items-center justify-center rounded-xl border-2 border-dashed border-line text-center text-xs text-muted transition hover:border-foreground ${busy ? "pointer-events-none opacity-60" : ""}`}>
            <span className="text-2xl leading-none">+</span>
            <span className="mt-1 px-1">{busy ?? "Add photos"}</span>
            <input type="file" accept="image/jpeg,image/png,image/webp,image/*" multiple className="sr-only" disabled={Boolean(busy)} onChange={(e) => { void upload(e.target.files); e.target.value = ""; }} />
          </label>
        )}
      </div>
      {error && <p className="mt-2 rounded-lg bg-red-50 px-3 py-2 text-red-700" role="alert">{error}</p>}
    </div>
  );
}
