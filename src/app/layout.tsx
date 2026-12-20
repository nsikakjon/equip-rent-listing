import type { Metadata } from "next";
import { Krona_One, Share_Tech } from "next/font/google";
import localFont from "next/font/local";
import Link from "next/link";
import { currentUser } from "@/lib/auth/user";
import "./globals.css";

// Same type as primemach.ng: Krona One headlines, Share Tech body text,
// and Polarix X (CC BY-SA 3.0, Alex Richards) only for the PRIMEMACH wordmark.
const krona = Krona_One({ variable: "--font-krona", weight: "400", subsets: ["latin"] });
const shareTech = Share_Tech({ variable: "--font-share-tech", weight: "400", subsets: ["latin"] });
const polarixX = localFont({ variable: "--font-polarix-x", src: "./fonts/polarix-x.woff2" });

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
      <span className="wordmark text-[1.05rem] max-sm:hidden">PRIMEMACH</span>
    </a>
  );
}

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const wa = whatsappLink();
  const loggedIn = Boolean(await currentUser());
  return (
    <html lang="en" className={`${krona.variable} ${shareTech.variable} ${polarixX.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col font-sans">
        <header className="fixed inset-x-0 top-3 z-50 px-4">
          <nav className="glass mx-auto flex max-w-6xl items-center gap-4 rounded-full bg-brand-ink/75 py-2 pl-4 pr-5 text-background sm:pr-2">
            <Logo />
            <div className="ml-auto flex items-center gap-4 whitespace-nowrap text-[0.95rem] sm:gap-7">
              <Link href="/equipment" className="opacity-70 transition hover:opacity-100">
                Browse
              </Link>
              <Link href="/featured" className="opacity-70 transition hover:opacity-100 max-sm:hidden">
                Featured
              </Link>
              <Link href="/list" className="opacity-70 transition hover:opacity-100">
                List equipment
              </Link>
              <Link href="/account" className="opacity-70 transition hover:opacity-100">
                {loggedIn ? "Account" : "Log in"}
              </Link>
              {wa ? (
                <a href={wa} className="btn hidden px-5 py-2.5 sm:inline-flex" target="_blank" rel="noreferrer">
                  Book on WhatsApp
                </a>
              ) : (
                <Link href="/equipment" className="btn hidden px-5 py-2.5 sm:inline-flex">
                  Book now
                </Link>
              )}
            </div>
          </nav>
        </header>
        <main className="flex-1 pt-24">{children}</main>
        {/* Footer: light and quiet, same as primemach.ng */}
        <footer className="border-t border-line">
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-8 px-5 pb-7 pt-14">
            <div>
              <Logo />
              <p className="mt-3 text-sm text-muted">PrimeMach Equipments · Lagos, Nigeria</p>
            </div>
            <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-2 text-muted">
              <a href={WEBSITE_URL} className="hover:text-foreground">Home</a>
              <a href={`${WEBSITE_URL}/#how`} className="hover:text-foreground">How it works</a>
              <a href={`${WEBSITE_URL}/#owners`} className="hover:text-foreground">For owners</a>
              <a href={`${WEBSITE_URL}/#faq`} className="hover:text-foreground">FAQ</a>
              <Link href="/grow" className="hover:text-foreground">Owner plans</Link>
              <a href={`mailto:${SUPPORT_EMAIL}`} className="hover:text-foreground">{SUPPORT_EMAIL}</a>
            </nav>
          </div>
          <div className="mx-auto flex max-w-6xl flex-wrap justify-between gap-3 px-5 pb-7 pt-5 text-sm text-muted">
            <span>© {new Date().getFullYear()} PrimeMach Equipments</span>
            <span>
              Wordmark set in{" "}
              <a href="https://fontstruct.com/fontstructions/show/2075715" className="underline" rel="noopener">
                Polarix X
              </a>{" "}
              by Alex Richards, CC BY-SA 3.0
            </span>
          </div>
        </footer>
      </body>
    </html>
  );
}
