import Link from "next/link";
import { logout } from "@/app/login/actions";
import { ownerFor, requireUser } from "@/lib/auth/user";
import { STATUS_LABEL } from "@/lib/bookings";
import { ownerDisplayName } from "@/lib/growth";
import { formatNaira } from "@/lib/pricing";
import { getStore } from "@/lib/store";

export const dynamic = "force-dynamic";
export const metadata = { title: "Your account · PrimeMach", robots: { index: false, follow: false } };

/** Renter's bookings, plus a way into the owner portal for anyone who owns listed machines. */
export default async function AccountPage() {
  const user = await requireUser("/account");
  const store = getStore();
  const [bookings, owner] = await Promise.all([
    store.listBookingsForRenter({ phone: user.phone, email: user.email }),
    ownerFor(user),
  ]);
  const titles = new Map<number, string>();
  for (const id of new Set(bookings.map((b) => b.listing_id))) {
    const l = await store.getListing(id);
    if (l) titles.set(id, l.title);
  }
  const who = [user.phone && `+${user.phone}`, user.email].filter(Boolean).join(" · ");

  return (
    <div className="relative mx-auto max-w-4xl px-4 py-8">
      <div className="pointer-events-none absolute right-0 top-10 -z-10 h-80 w-80 rounded-full bg-brand opacity-25 blur-[110px]" />
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-muted">
            Logged in as {who}
            {!user.phone && <> · <Link href="/login?next=/account" className="underline">add WhatsApp number</Link></>}
          </p>
          <h1 className="text-2xl md:text-4xl">{user.name ? `Hi ${user.name.split(" ")[0]}` : "Your account"}</h1>
        </div>
        <form action={logout}>
          <button className="btn-ghost !px-4 !py-2 text-sm">Log out</button>
        </form>
      </div>

      {owner ? (
        <section className="glass-light mt-8 flex flex-wrap items-center justify-between gap-4 rounded-2xl p-5">
          <div>
            <h2 className="text-xl">{ownerDisplayName(owner)}</h2>
            <p className="text-sm text-muted">Your machines, bookings, earnings and photos.</p>
          </div>
          <Link href="/owner" className="btn !py-2">Open owner portal</Link>
        </section>
      ) : (
        <p className="mt-6 text-sm text-muted">
          Own equipment? <Link href="/list" className="underline">List it</Link>
          {user.phone ? " to manage it here." : <> or <Link href="/login?next=/account" className="underline">add the WhatsApp number</Link> your machines are listed under.</>}
        </p>
      )}

      <section className="mt-10">
        <h2 className="text-xl">Your bookings</h2>
        <div className="mt-4 space-y-3">
          {bookings.map((b) => (
            <Link key={b.id} href={`/bookings/${b.reference}`} className="glass-light flex flex-wrap items-center justify-between gap-3 rounded-2xl p-4 transition hover:-translate-y-px">
              <span>
                <span className="block">{titles.get(b.listing_id) ?? `Listing #${b.listing_id}`}</span>
                <span className="text-sm text-muted">{b.reference} · from {b.start_date} · {b.days} day{b.days === 1 ? "" : "s"}</span>
              </span>
              <span className="text-right text-sm">
                <span className="naira block">{formatNaira(b.total_due_kobo)}</span>
                <span className="text-muted">{STATUS_LABEL[b.status]}</span>
              </span>
            </Link>
          ))}
          {!bookings.length && (
            <p className="glass-light rounded-2xl p-5 text-sm text-muted">
              No bookings {user.phone ? "under this number" : "under this email"} yet. <Link href="/equipment" className="underline">Browse equipment</Link>.
            </p>
          )}
        </div>
      </section>
    </div>
  );
}
