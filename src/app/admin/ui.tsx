import Link from "next/link";
import { formatNaira } from "@/lib/pricing";

export type AdminSearch = Promise<Record<string, string | string[] | undefined>>;

export const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? "";

export function Naira({ kobo }: { kobo: number | null | undefined }) {
  return <span className="naira">{kobo == null ? "—" : formatNaira(kobo)}</span>;
}

export function PageHead({ title, children }: { title: string; children?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
      <h1 className="text-2xl md:text-3xl">{title}</h1>
      {children}
    </div>
  );
}

/** The one-line result of the last action (?ok= or ?err=). */
export async function Flash({ searchParams }: { searchParams: AdminSearch }) {
  const sp = await searchParams;
  const ok = one(sp.ok);
  const err = one(sp.err);
  if (!ok && !err) return null;
  return (
    <p className={`mb-5 rounded-xl px-4 py-3 text-sm ${err ? "bg-red-50 text-red-700" : "bg-green-50 text-ok"}`} role="status">
      {err || ok}
    </p>
  );
}

export function Stat({ label, value, hint }: { label: string; value: React.ReactNode; hint?: React.ReactNode }) {
  return (
    <div className="glass-light rounded-2xl p-5">
      <p className="text-sm text-muted">{label}</p>
      <p className="mt-1 text-2xl">{value}</p>
      {hint && <p className="mt-1 text-xs text-muted">{hint}</p>}
    </div>
  );
}

export function Table({ head, children, empty, compact }: { head: string[]; children: React.ReactNode; empty?: boolean; compact?: boolean }) {
  return (
    <div className="glass-light overflow-x-auto rounded-2xl">
      <table className={`w-full text-left text-sm ${compact ? "" : "min-w-[720px]"}`}>
        <thead className="border-b border-line text-muted">
          <tr>{head.map((h) => <th key={h} className="px-4 py-3 font-normal">{h}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-line align-top">
          {empty ? (
            <tr><td colSpan={head.length} className="px-4 py-8 text-center text-muted">Nothing here yet.</td></tr>
          ) : children}
        </tbody>
      </table>
    </div>
  );
}

export function Td({ children, className = "" }: { children?: React.ReactNode; className?: string }) {
  return <td className={`px-4 py-3 ${className}`}>{children}</td>;
}

const TONE: Record<string, string> = {
  active: "bg-green-50 text-ok border-green-200",
  paid: "bg-green-50 text-ok border-green-200",
  on_hire: "bg-green-50 text-ok border-green-200",
  payout_released: "bg-surface text-muted border-line",
  pending: "bg-amber-50 text-amber-800 border-amber-200",
  requested: "bg-amber-50 text-amber-800 border-amber-200",
  confirmed: "bg-amber-50 text-amber-800 border-amber-200",
  returned: "bg-blue-50 text-blue-800 border-blue-200",
  paused: "bg-surface text-muted border-line",
  cancelled: "bg-surface text-muted border-line",
};

export function Pill({ status, children }: { status: string; children?: React.ReactNode }) {
  return (
    <span className={`inline-block whitespace-nowrap rounded-full border px-2.5 py-0.5 text-xs ${TONE[status] ?? "border-line"}`}>
      {children ?? status.replace("_", " ")}
    </span>
  );
}

export function MarketerTag({ code }: { code?: string | null }) {
  if (!code) return <span className="text-muted">—</span>;
  return (
    <Link href={`/admin/listings?marketer=${code}`} className="rounded-md bg-brand/25 px-1.5 py-0.5 text-xs hover:bg-brand/40">
      {code}
    </Link>
  );
}

/** Chat link. WhatsApp conversations themselves are handled in the yarnoga back office. */
export function WhatsApp({ phone }: { phone: string | null | undefined }) {
  if (!phone) return <span className="text-muted">—</span>;
  return (
    <a href={`https://wa.me/${phone}`} target="_blank" rel="noreferrer" className="whitespace-nowrap underline decoration-line underline-offset-2 hover:decoration-foreground">
      +{phone}
    </a>
  );
}

export function when(iso: string | null | undefined): string {
  if (!iso) return "—";
  return new Date(iso).toLocaleString("en-NG", { timeZone: "Africa/Lagos", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function SmallButton({ children, tone = "ghost", ...rest }: { tone?: "ghost" | "brand" } & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const cls = tone === "brand" ? "bg-brand text-brand-ink hover:bg-[#ffc61a] border-brand" : "bg-surface hover:border-foreground border-line";
  return (
    <button {...rest} className={`whitespace-nowrap rounded-full border px-3 py-1 text-xs transition ${cls}`}>
      {children}
    </button>
  );
}
