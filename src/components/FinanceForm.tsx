"use client";

import { useActionState } from "react";
import { submitFinanceLead, type FormState } from "@/app/actions";

export function FinanceForm() {
  const [state, action, pending] = useActionState<FormState, FormData>(submitFinanceLead, {});
  if (state.ok) return <p className="rounded-2xl bg-green-50 p-5 text-ok">{state.message}</p>;
  return (
    <form action={action} className="grid gap-4 sm:grid-cols-2">
      <div>
        <label className="label" htmlFor="name">Your name</label>
        <input id="name" name="name" required autoComplete="name" className="field" />
      </div>
      <div>
        <label className="label" htmlFor="phone">Phone (WhatsApp)</label>
        <input id="phone" name="phone" required inputMode="tel" placeholder="0803 123 4567" className="field" />
      </div>
      <div>
        <label className="label" htmlFor="business">Business name (optional)</label>
        <input id="business" name="business" className="field" />
      </div>
      <div>
        <label className="label" htmlFor="email">Email (optional)</label>
        <input id="email" name="email" type="email" className="field" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="kind">What do you need?</label>
        <select id="kind" name="kind" className="field" defaultValue="lease_to_own">
          <option value="lease_to_own">Lease-to-own: pay monthly, own the machine at the end</option>
          <option value="loan">Equipment loan to buy a machine</option>
          <option value="refinance">Raise cash against machines I already own</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="equipment">Which machine?</label>
        <input id="equipment" name="equipment" required placeholder="e.g. CAT 320 excavator" className="field" />
      </div>
      <div>
        <label className="label" htmlFor="amount">Rough amount in naira (optional)</label>
        <input id="amount" name="amount" placeholder="e.g. 45m" className="field" />
      </div>
      <div className="sm:col-span-2">
        <label className="label" htmlFor="timeline">When do you need it? (optional)</label>
        <input id="timeline" name="timeline" placeholder="e.g. before March" className="field" />
      </div>
      {state.error && <p className="rounded-xl bg-red-50 px-3 py-2 text-sm text-red-700 sm:col-span-2">{state.error}</p>}
      <button className="btn sm:col-span-2" disabled={pending}>{pending ? "Sending…" : "Ask about financing"}</button>
    </form>
  );
}
