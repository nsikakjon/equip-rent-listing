import type { Metadata } from "next";
import { Geist_Mono } from "next/font/google";
import localFont from "next/font/local";
import Link from "next/link";
import "./globals.css";

// Polarix (CC BY-SA 3.0, Alex Richards): regular for body text, Polarix X for bold headings.
const polarix = localFont({
  variable: "--font-polarix",
  src: [
    { path: "./fonts/polarix-regular.woff2", weight: "400", style: "normal" },
    { path: "./fonts/polarix-x.woff2", weight: "700", style: "normal" },
  ],
});
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "PrimeMach Equipments: construction equipment hire in Lagos",
  description:
    "Book excavators, cranes, mixers, scaffolding and more across Lagos. Clear prices, damage protection and delivery.",
};

function whatsappLink(): string | null {
  const n = process.env.NEXT_PUBLIC_WHATSAPP_NUMBER;
  return n ? `https://wa.me/${n.replace(/\D/g, "")}?text=Hi` : null;
}

// The marketing website (primemach.ng). The logo and footer link back to it.
const websiteEnv = process.env.NEXT_PUBLIC_WEBSITE_URL;
const WEBSITE_URL = (websiteEnv && websiteEnv !== "off" ? websiteEnv : "https://primemach.ng").replace(/\/$/, "");
const SUPPORT_EMAIL = "support@primemach.ng";

function Logo() {
  return (
    <a href={WEBSITE_URL} className="flex shrink-0 items-center gap-2.5" aria-label="PrimeMach home">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src="/logo-mark.png" alt="" width={32} height={32} className="rounded-lg" />
      <span className="text-base font-bold tracking-[0.08em] max-sm:hidden">PRIMEMACH</span>
    </a>
  );
}

export default function RootLayout({ children }: LayoutProps<"/">) {
  const wa = whatsappLink();
  return (
    <html lang="en" className={`${polarix.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="fixed inset-x-0 top-3 z-50 px-4">
          <nav className="glass mx-auto flex max-w-6xl items-center gap-4 rounded-full bg-brand-ink/85 py-2 pl-3 pr-5 text-background sm:pl-4 sm:pr-2">
            <Logo />
            <div className="ml-auto flex items-center gap-4 whitespace-nowrap text-sm sm:gap-5">
              <Link href="/equipment" className="opacity-80 transition hover:opacity-100">
                Browse
              </Link>
              <Link href="/list" className="opacity-80 transition hover:opacity-100">
                List equipment
              </Link>
              {wa ? (
                <a href={wa} className="btn hidden sm:inline-flex" target="_blank" rel="noreferrer">
                  Book on WhatsApp
                </a>
              ) : (
                <Link href="/equipment" className="btn hidden sm:inline-flex">
                  Book now
                </Link>
              )}
            </div>
          </nav>
        </header>
        <main className="flex-1 pt-20">{children}</main>
        <footer className="ambient bg-brand-ink text-background">
          <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 pt-12 text-sm">
            <Logo />
            <span className="text-background/60">Payments held until your equipment is returned and inspected.</span>
          </div>
          <nav aria-label="Footer" className="mx-auto flex max-w-6xl flex-wrap gap-x-6 gap-y-2 px-4 pt-6 text-sm text-background/70">
            <a href={WEBSITE_URL} className="hover:text-background">Home</a>
            <a href={`${WEBSITE_URL}/#how`} className="hover:text-background">How it works</a>
            <a href={`${WEBSITE_URL}/#owners`} className="hover:text-background">For owners</a>
            <a href={`${WEBSITE_URL}/#faq`} className="hover:text-background">FAQ</a>
            <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-background">{SUPPORT_EMAIL}</a>
          </nav>
          <p
            aria-hidden="true"
            className="select-none overflow-hidden whitespace-nowrap px-2 pt-8 text-center text-[13vw] font-bold leading-[0.85] text-transparent [-webkit-text-stroke:1px_rgb(242_183_5/0.35)] lg:text-[11rem]"
          >
            PRIMEMACH
          </p>
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-2 px-4 py-6 text-xs text-background/50">
            <span>© {new Date().getFullYear()} PrimeMach Equipments · Lagos, Nigeria</span>
            <span>Typeface: Polarix by Alex Richards, CC BY-SA 3.0</span>
          </div>
        </footer>
      </body>
    </html>
  );
}
