import Link from "next/link";
import { isAdmin } from "@/lib/admin/auth";
import { logout } from "./actions";

export const metadata = { title: "Admin · PrimeMach", robots: { index: false, follow: false } };

const TABS = [
  ["/admin", "Overview"],
  ["/admin/listings", "Listings"],
  ["/admin/bookings", "Bookings"],
  ["/admin/marketers", "Marketers"],
  ["/admin/owners", "Owners"],
  ["/admin/renters", "Renters"],
  ["/admin/growth", "Growth"],
  ["/admin/finance", "Finance"],
  ["/admin/guide", "Guide"],
] as const;

// WhatsApp conversations live in the yarnoga back office; the dashboard links out to it.
const WHATSAPP_INBOX_URL = process.env.WHATSAPP_INBOX_URL || "https://app.yarnoga.com";

export default async function AdminLayout({ children }: LayoutProps<"/admin">) {
  const signedIn = await isAdmin();
  return (
    <div className="mx-auto max-w-7xl px-4 pb-16 pt-6">
      {signedIn && (
        <nav className="mb-8 flex flex-wrap items-center gap-2 text-sm" aria-label="Admin">
          {TABS.map(([href, label]) => (
            <Link key={href} href={href} className="rounded-full border border-line bg-surface px-4 py-1.5 transition hover:border-foreground">
              {label}
            </Link>
          ))}
          <a href={WHATSAPP_INBOX_URL} target="_blank" rel="noreferrer" className="rounded-full border border-line px-4 py-1.5 text-muted transition hover:border-foreground hover:text-foreground">
            WhatsApp inbox (yarnoga) ↗
          </a>
          <form action={logout} className="ml-auto">
            <button className="text-muted hover:text-foreground">Sign out</button>
          </form>
        </nav>
      )}
      {children}
    </div>
  );
}
