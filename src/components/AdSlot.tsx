import Link from "next/link";
import { PRODUCTS, UNIT_LABEL } from "@/lib/growth";
import { formatNaira } from "@/lib/pricing";
import type { ProductKind } from "@/lib/types";

/** "From ₦7,500 a week" for a paid owner product. */
function from(kind: ProductKind) {
  const p = PRODUCTS[kind];
  return (
    <>
      from <span className="naira">{formatNaira(p.priceKobo)}</span> a {UNIT_LABEL[p.unit][0]}
    </>
  );
}

/** Empty homepage banner slot, selling itself to owners until one is booked. */
export function BannerPlaceholder() {
  return (
    <Link
      href="/grow#visibility"
      className="flex flex-col items-start justify-between gap-3 rounded-3xl border-2 border-dashed border-brand/70 bg-brand/5 p-6 transition hover:-translate-y-0.5 hover:bg-brand/10 md:flex-row md:items-center"
    >
      <div>
        <p className="text-xs uppercase tracking-[0.18em] text-muted">Advertise here · homepage banner</p>
        <p className="mt-1 font-[family-name:var(--font-head)] text-lg md:text-xl">Your ad can be here.</p>
        <p className="mt-1 text-sm text-muted">Put your yard in front of every contractor who opens PrimeMach, {from("banner")}.</p>
      </div>
      <span className="btn shrink-0 !py-2">Book this spot</span>
    </Link>
  );
}

/** Empty featured slot in a grid of listing cards. */
export function FeaturedPlaceholder() {
  return (
    <Link
      href="/grow#visibility"
      className="group flex min-h-[19rem] flex-col overflow-hidden rounded-2xl border-2 border-dashed border-brand/70 bg-brand/5 transition hover:-translate-y-0.5 hover:bg-brand/10"
    >
      <div className="flex h-40 items-center justify-center">
        <span className="rounded-full border border-brand bg-surface px-3 py-1 text-xs uppercase tracking-[0.18em]">Featured spot</span>
      </div>
      <div className="mt-auto space-y-1 p-4">
        <h3>Your machine can be here</h3>
        <p className="text-sm text-muted">Get featured {from("featured")}.</p>
        <p className="pt-1 text-sm underline decoration-brand underline-offset-4">Advertise here →</p>
      </div>
    </Link>
  );
}

/** Slim strip above search or category results while the paid spot there is free. */
export function SpotPlaceholder({ kind, label }: { kind: "category_top" | "sponsored"; label: string }) {
  return (
    <Link
      href="/grow#visibility"
      className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-dashed border-brand/70 bg-brand/5 px-4 py-3 text-sm transition hover:bg-brand/10"
    >
      <span>
        <strong className="font-normal">Your ad can be here.</strong> <span className="text-muted">{label}, {from(kind)}.</span>
      </span>
      <span className="underline decoration-brand underline-offset-4">Advertise here →</span>
    </Link>
  );
}
