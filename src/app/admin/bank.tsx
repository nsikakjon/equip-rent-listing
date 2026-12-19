import "server-only";
import { listBanks, paystackConfigured, type Bank } from "@/lib/paystack";
import type { PayoutDetails } from "@/lib/types";

/** Paystack's bank list, or null when Paystack isn't set up (then the bank is typed by hand). */
export async function banksOrNull(): Promise<Bank[] | null> {
  if (!paystackConfigured()) return null;
  try {
    return await listBanks();
  } catch (err) {
    console.error("Couldn't load Paystack banks", err);
    return null;
  }
}

/** Bank + account number. With Paystack, saving looks up the account name and creates a transfer recipient. */
export function BankFields({ banks, current }: { banks: Bank[] | null; current: PayoutDetails }) {
  return (
    <div className="flex flex-wrap items-end gap-2">
      {banks ? (
        <select name="bank" defaultValue={current.bank_code ? `${current.bank_code}|${current.bank_name ?? ""}` : ""} className="field !w-52 !px-3 !py-1.5 !text-xs">
          <option value="">Choose bank…</option>
          {banks.map((b) => <option key={`${b.code}-${b.name}`} value={`${b.code}|${b.name}`}>{b.name}</option>)}
        </select>
      ) : (
        <input name="bankName" defaultValue={current.bank_name ?? ""} placeholder="Bank" className="field !w-40 !px-3 !py-1.5 !text-xs" />
      )}
      <input name="accountNumber" defaultValue={current.account_number ?? ""} placeholder="10-digit account no." inputMode="numeric" className="field !w-40 !px-3 !py-1.5 !text-xs" />
      {!banks && <input name="accountName" defaultValue={current.account_name ?? ""} placeholder="Account name" className="field !w-44 !px-3 !py-1.5 !text-xs" />}
    </div>
  );
}

export function BankSummary({ p }: { p: PayoutDetails }) {
  if (!p.account_number) return <span className="text-xs text-muted">No bank details</span>;
  return (
    <span className="text-xs">
      {p.account_name ?? "—"} · {p.bank_name ?? "bank?"} · {p.account_number}
      {p.paystack_recipient_code ? <span className="ml-1 text-ok">verified</span> : <span className="ml-1 text-muted">not verified</span>}
    </span>
  );
}
