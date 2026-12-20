import Link from "next/link";
import { FREE_LISTING_LIMIT, INSPECTION_PRICE, INSTANT_PAYOUT, PRODUCT_ORDER, PRODUCTS, UNIT_LABEL, type Product } from "@/lib/growth";
import { formatNaira } from "@/lib/pricing";

export const metadata = {
  title: "Grow with PrimeMach: plans and add-ons for equipment owners",
  description: "Featured listings, sponsored search, Verified Gold, Owner Pro and more for Lagos equipment owners.",
};

const GROUPS: { key: Product["group"]; title: string; intro: string }[] = [
  { key: "visibility", title: "Get seen first", intro: "Put your machines in front of contractors who are ready to book." },
  { key: "trust", title: "Earn trust", intro: "Contractors book verified, inspected machines faster." },
  { key: "plans", title: "Plans", intro: `Free accounts list up to ${FREE_LISTING_LIMIT} machines at the standard commission.` },
  { key: "services", title: "Services", intro: "Protect your machines and get paid sooner." },
];

function price(p: Product) {
  if (p.kind === "inspection") {
    return (
      <>
        <span className="naira">{formatNaira(INSPECTION_PRICE.heavy_plant)}</span> heavy plant ·{" "}
        <span className="naira">{formatNaira(INSPECTION_PRICE.small_tools)}</span> small tools
      </>
    );
  }
  return (
    <>
      <span className="naira text-2xl">{formatNaira(p.priceKobo)}</span>
      <span className="text-muted"> / {p.unit === "once" ? "machine" : UNIT_LABEL[p.unit][0]}</span>
      {p.perListing && p.unit !== "once" && <span className="text-muted"> per machine</span>}
    </>
  );
}

function whatsapp(text: string): string | null {
  const n = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  return n ? `https://wa.me/${n.replace(/\D/g, "")}?text=${encodeURIComponent(text)}` : null;
}

export default function Grow() {
  const wa = whatsapp("Hi PrimeMach, I'd like to grow my listings. Please send my owner portal link.");
  return (
    <div className="relative mx-auto max-w-6xl px-4 py-10">
      <div className="pointer-events-none absolute right-0 top-10 -z-10 h-96 w-96 rounded-full bg-brand opacity-25 blur-[120px]" />
      <p className="text-xs uppercase tracking-[0.22em] text-muted">For equipment owners</p>
      <h1 className="mt-2 text-3xl md:text-5xl">Grow with PrimeMach</h1>
      <p className="mt-4 max-w-2xl text-lg text-muted">
        Listing is free. When you want more bookings, pay only for what helps: a featured spot, a Gold badge, or a plan with
        lower commission.
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/list" className="btn">List your equipment free</Link>
        {wa && <a href={wa} className="btn-ghost" target="_blank" rel="noreferrer">Get my owner portal link</a>}
      </div>

      {GROUPS.map((g) => (
        <section key={g.key} id={g.key} className="mt-14 scroll-mt-28">
          <h2 className="text-2xl">{g.title}</h2>
          <p className="mt-1 text-muted">{g.intro}</p>
          <div className="mt-5 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {PRODUCT_ORDER.filter((k) => PRODUCTS[k].group === g.key).map((k) => {
              const p = PRODUCTS[k];
              return (
                <article key={k} className={`glass-light flex flex-col rounded-2xl p-6 ${k === "pro" ? "ring-2 ring-brand" : ""}`}>
                  <h3>{p.name}</h3>
                  <p className="mt-2 text-sm text-muted">{p.blurb}</p>
                  <p className="mt-4">{price(p)}</p>
                  <ul className="mt-4 space-y-1 text-sm">
                    {p.perks.map((x) => (
                      <li key={x} className="flex gap-2"><span className="text-brand">●</span>{x}</li>
                    ))}
                  </ul>
                </article>
              );
            })}
            {g.key === "services" && (
              <article className="glass-light flex flex-col rounded-2xl p-6">
                <h3>Instant payout</h3>
                <p className="mt-2 text-sm text-muted">Get paid as soon as your machine is on hire, instead of after it&apos;s returned.</p>
                <p className="mt-4"><span className="text-2xl">{INSTANT_PAYOUT.rate * 100}%</span><span className="text-muted"> of the payout, min <span className="naira">{formatNaira(INSTANT_PAYOUT.minKobo)}</span></span></p>
              </article>
            )}
            {g.key === "services" && (
              <article className="glass-light flex flex-col rounded-2xl p-6">
                <h3>Equipment financing</h3>
                <p className="mt-2 text-sm text-muted">Want to add a machine to your fleet? We connect you with banks and lessors for loans and lease-to-own.</p>
                <p className="mt-4 text-sm">Free to ask.</p>
                <Link href="/finance" className="mt-4 text-sm underline">Ask about financing →</Link>
              </article>
            )}
          </div>
        </section>
      ))}

      <section className="glass-light mt-16 rounded-3xl p-8">
        <h2 className="text-2xl">How to buy</h2>
        <ol className="mt-4 list-decimal space-y-2 pl-5 text-muted">
          <li>List your machine. We verify it, usually within one working day.</li>
          <li>We WhatsApp you a private owner portal link.</li>
          <li>In the portal, pick what you want and pay with Paystack. Featured spots, sponsored search and plans go live at once.</li>
          <li>Verified Gold, inspections, GPS trackers and banners go live once our team has visited or checked them.</li>
        </ol>
      </section>
    </div>
  );
}
