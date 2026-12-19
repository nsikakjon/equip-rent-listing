import { FinanceForm } from "@/components/FinanceForm";

export const metadata = {
  title: "Equipment financing and lease-to-own · PrimeMach",
  description: "Grow your fleet with equipment loans and lease-to-own through PrimeMach's banking partners.",
};

export default function Finance() {
  return (
    <div className="relative mx-auto grid max-w-6xl gap-10 px-4 py-10 md:grid-cols-[1fr_1.1fr]">
      <div className="pointer-events-none absolute left-0 top-10 -z-10 h-80 w-80 rounded-full bg-brand opacity-25 blur-[110px]" />
      <div>
        <p className="text-xs uppercase tracking-[0.22em] text-muted">Equipment financing</p>
        <h1 className="mt-2 text-3xl md:text-4xl">Add a machine to your fleet</h1>
        <p className="mt-4 text-muted">
          Tell us what you need. We pass your request to banks and equipment lessors we work with, and help you prepare. Your
          PrimeMach rental history can help show lenders the machine will pay for itself.
        </p>
        <ul className="mt-6 space-y-3 text-sm">
          <li className="glass-light rounded-2xl p-4"><strong>Lease-to-own.</strong> Pay monthly from rental income and own the machine at the end.</li>
          <li className="glass-light rounded-2xl p-4"><strong>Equipment loans.</strong> Buy outright with the machine as security.</li>
          <li className="glass-light rounded-2xl p-4"><strong>Refinance.</strong> Raise working capital against machines you already own.</li>
        </ul>
        <p className="mt-6 text-xs text-muted">PrimeMach is not a lender. Partners make their own credit decisions and may pay PrimeMach a referral fee. Asking is free.</p>
      </div>
      <div className="glass-light h-fit rounded-3xl p-6">
        <FinanceForm />
      </div>
    </div>
  );
}
