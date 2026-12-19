import { ListingForm } from "@/components/ListingForm";
import { cookies } from "next/headers";
import { normalizeMarketerCode, REF_COOKIE } from "@/lib/referral";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";

export const metadata = { title: "List your equipment · PrimeMach" };

export default async function ListPage() {
  const categories = await getStore().listCategories();
  const marketerCode = normalizeMarketerCode((await cookies()).get(REF_COOKIE)?.value);
  return (
    <div className="relative mx-auto grid max-w-5xl gap-10 px-4 py-10 lg:grid-cols-[1fr_1.4fr]">
      <div className="pointer-events-none absolute right-0 top-20 -z-10 h-96 w-96 rounded-full bg-brand opacity-25 blur-[120px]" />
      <div>
        <h1 className="text-3xl md:text-4xl">Earn from idle equipment</h1>
        <p className="mt-3 text-muted">Listing is free. We only earn when your equipment is rented.</p>
        <ul className="mt-6 space-y-4 text-sm">
          <Point title="Renters pay up front">Every booking is paid through Paystack before your equipment leaves the yard.</Point>
          <Point title="Protected hires">Renters take a damage waiver or pay a deposit, and we hold payment until the equipment is back and inspected.</Point>
          <Point title="Simple commission">12% on heavy plant and 20% on small tools and site equipment, taken from the rental. Operator pay goes to you in full.</Point>
          <Point title="We find the work">Contractors find you on the web and on WhatsApp. We handle the calls, invoices and delivery.</Point>
        </ul>
      </div>
      <ListingForm categories={categories} marketerCode={marketerCode} />
    </div>
  );
}

function Point({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <li className="border-l-4 border-brand pl-3">
      <p className="font-semibold">{title}</p>
      <p className="text-muted">{children}</p>
    </li>
  );
}
