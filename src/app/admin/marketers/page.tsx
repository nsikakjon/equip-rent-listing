import { requireAdmin } from "@/lib/admin/auth";
import { siteUrl } from "@/lib/bookings";
import { autoPayoutsOn, marketerLedger, minimumPayoutKobo } from "@/lib/marketer-payouts";
import type { Marketer, MarketerPayout } from "@/lib/types";
import { makeMarketerLink, payMarketersNow, saveMarketer } from "../actions";
import { BankFields, BankSummary, banksOrNull } from "../bank";
import { loadAdminData } from "../data";
import { Flash, MarketerTag, Naira, PageHead, Pill, SmallButton, Table, Td, WhatsApp, type AdminSearch } from "../ui";
import type { Bank } from "@/lib/paystack";

export const dynamic = "force-dynamic";

export default async function AdminMarketers({ searchParams }: { searchParams: AdminSearch }) {
  await requireAdmin();
  const [{ stats, marketers, bookings, marketerPayouts }, banks] = await Promise.all([loadAdminData(), banksOrNull()]);
  const site = siteUrl();
  const byCode = new Map(marketers.map((m) => [m.code, m]));
  const ledgers = new Map(marketers.map((m) => [m.code, marketerLedger(m, bookings, marketerPayouts)]));
  const readyTotal = [...ledgers.values()].reduce((a, l) => a + l.readyKobo, 0);
  const auto = autoPayoutsOn();

  return (
    <>
      <PageHead title="Marketers">
        {readyTotal > 0 && (
          <form action={payMarketersNow}>
            <input type="hidden" name="back" value="/admin/marketers" />
            <SmallButton tone="brand">Pay everyone ready now · <Naira kobo={readyTotal} /></SmallButton>
          </form>
        )}
      </PageHead>
      <Flash searchParams={searchParams} />
      <div className="mb-6 max-w-3xl space-y-2 text-sm text-muted">
        <p>
          Each marketer has a code. Anything they bring in is credited to them in three ways: owners they sign up open{" "}
          <code>{site}/r/CODE</code> (goes to the listing form), renters open <code>{site}/r/CODE?to=equipment</code>,
          or the owner types the code on the listing form. A booking on a marketer&apos;s listing is credited to them too.
        </p>
        <p>
          Commission is worked out on the rental value of paid bookings and becomes payable once the equipment is back.{" "}
          {auto ? (
            <>Automatic payouts are <strong>on</strong>: every Monday at 9 AM, each marketer with at least <Naira kobo={minimumPayoutKobo()} /> ready and a verified bank account gets one Paystack transfer, and a WhatsApp message.</>
          ) : (
            <>Automatic payouts are <strong>off</strong> (set <code>MARKETER_PAYOUTS_AUTO=on</code> to turn them on). Use Pay now meanwhile.</>
          )}{" "}
          Each marketer can see their own numbers on their private page link.
        </p>
      </div>

      <Table head={["Marketer", "Links", "Listings", "Paid bookings", "Commission", "Payout account", ""]} empty={!stats.marketers.length}>
        {stats.marketers.map((row) => {
          const m = byCode.get(row.code);
          const ledger = ledgers.get(row.code);
          return (
            <tr key={row.code}>
              <Td>
                <MarketerTag code={row.code} /> {row.name}
                {m && !m.active && <span className="ml-1 text-xs text-muted">inactive</span>}
                {!row.known && <p className="text-xs text-red-700">Code used but not set up. Add it below.</p>}
                {m?.phone && <p><WhatsApp phone={m.phone} /></p>}
                {m?.area && <p className="text-xs text-muted">{m.area}</p>}
              </Td>
              <Td className="text-xs">
                <p className="break-all">{site}/r/{row.code}</p>
                <p className="break-all text-muted">{site}/r/{row.code}?to=equipment</p>
              </Td>
              <Td>{row.listings} <span className="text-xs text-muted">({row.listingsLive} live, {row.listingsPending} to review)</span></Td>
              <Td>{row.paidBookings} <span className="text-xs text-muted">of {row.bookings} · <Naira kobo={row.paidRentalKobo} /></span></Td>
              <Td>
                <Naira kobo={row.earnedKobo} /> <span className="text-xs text-muted">at {Math.round(row.rate * 1000) / 10}%</span>
                {ledger && (
                  <p className="text-xs text-muted">
                    Paid <Naira kobo={ledger.paidKobo} />
                    {ledger.sendingKobo > 0 && <> · sending <Naira kobo={ledger.sendingKobo} /></>}
                    {" "}· ready <Naira kobo={ledger.readyKobo} /> · on hire <Naira kobo={ledger.waitingKobo} />
                  </p>
                )}
                {m && ledger && ledger.readyKobo > 0 && (
                  <form action={payMarketersNow} className="mt-1">
                    <input type="hidden" name="back" value="/admin/marketers" />
                    <input type="hidden" name="code" value={m.code} />
                    <SmallButton>Pay <Naira kobo={ledger.readyKobo} /> now</SmallButton>
                  </form>
                )}
              </Td>
              <Td>
                {m ? <BankSummary p={m} /> : "—"}
                {m && (
                  <div className="mt-2 text-xs">
                    {m.portal_token ? (
                      <p className="break-all">Their page: <a className="underline" href={`${site}/m/${m.portal_token}`} target="_blank" rel="noreferrer">{site}/m/{m.portal_token}</a></p>
                    ) : (
                      <p className="text-muted">No page link yet.</p>
                    )}
                    <form action={makeMarketerLink} className="mt-1">
                      <input type="hidden" name="back" value="/admin/marketers" />
                      <input type="hidden" name="code" value={m.code} />
                      <SmallButton>{m.portal_token ? "Replace link" : "Make page link"}</SmallButton>
                    </form>
                  </div>
                )}
              </Td>
              <Td>
                <details className="text-xs">
                  <summary className="cursor-pointer text-muted">{m ? "Edit" : "Set up"}</summary>
                  <MarketerForm m={m ?? null} code={row.code} banks={banks} />
                </details>
              </Td>
            </tr>
          );
        })}
      </Table>

      <h2 className="mb-3 mt-10 text-xl">Payouts sent</h2>
      <PayoutTable payouts={marketerPayouts} names={byCode} />

      <h2 className="mb-3 mt-10 text-xl">Add a marketer</h2>
      <div className="glass-light max-w-3xl rounded-2xl p-5 text-sm">
        <MarketerForm m={null} banks={banks} />
      </div>
    </>
  );
}

function MarketerForm({ m, code, banks }: { m: Marketer | null; code?: string; banks: Bank[] | null }) {
  const input = "field !px-3 !py-1.5 !text-xs";
  return (
    <form action={saveMarketer} className="mt-2 space-y-2">
      <input type="hidden" name="back" value="/admin/marketers" />
      <div className="flex flex-wrap gap-2">
        <input name="code" defaultValue={m?.code ?? code ?? ""} readOnly={Boolean(m)} required placeholder="Code, e.g. LEKKI1" className={`${input} !w-32`} />
        <input name="name" defaultValue={m?.name ?? ""} required placeholder="Name" className={`${input} !w-44`} />
        <input name="phone" defaultValue={m?.phone ?? ""} placeholder="Phone" className={`${input} !w-36`} />
        <input name="area" defaultValue={m?.area ?? ""} placeholder="Area, e.g. Lekki" className={`${input} !w-32`} />
        <label className="flex items-center gap-1">
          <input name="ratePct" type="number" step="0.5" min="0" max="49" defaultValue={m ? Math.round(m.commission_rate * 1000) / 10 : 3} className={`${input} !w-20`} />% of rental
        </label>
      </div>
      <BankFields banks={banks} current={m ?? {}} />
      <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={m?.active ?? true} /> Active</label>
      <SmallButton tone="brand">{m ? "Save" : "Add marketer"}</SmallButton>
    </form>
  );
}

const PAYOUT_TONE: Record<MarketerPayout["status"], string> = {
  success: "paid",
  processing: "pending",
  otp: "pending",
  failed: "cancelled",
  reversed: "cancelled",
};

function PayoutTable({ payouts, names }: { payouts: MarketerPayout[]; names: Map<string, Marketer> }) {
  const when = (iso: string) => new Date(iso).toLocaleString("en-GB", { dateStyle: "medium", timeStyle: "short", timeZone: "Africa/Lagos" });
  return (
    <Table head={["Date", "Marketer", "Amount", "Bookings", "Status", "Reference"]} empty={!payouts.length}>
      {payouts.slice(0, 200).map((p) => (
        <tr key={p.reference}>
          <Td className="whitespace-nowrap text-xs">{when(p.created_at)}<p className="text-muted">{p.trigger === "auto" ? "weekly run" : "Pay now"}</p></Td>
          <Td><MarketerTag code={p.marketer_code} /> {names.get(p.marketer_code)?.name}</Td>
          <Td><Naira kobo={p.amount_kobo} /></Td>
          <Td className="text-xs">{p.booking_refs.join(", ")}</Td>
          <Td>
            <Pill status={PAYOUT_TONE[p.status]}>{p.status === "otp" ? "needs OTP" : p.status}</Pill>
            {p.failure_reason && <p className="mt-1 max-w-xs text-xs text-red-700">{p.failure_reason}</p>}
          </Td>
          <Td className="text-xs">{p.reference}{p.transfer_code && <p className="text-muted">{p.transfer_code}</p>}</Td>
        </tr>
      ))}
    </Table>
  );
}
