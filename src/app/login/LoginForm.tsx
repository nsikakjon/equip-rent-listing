"use client";

import { useActionState, useState } from "react";
import { checkCode, sendCode, type LoginState } from "./actions";

export function LoginForm({ next, whatsapp }: { next: string; whatsapp: string | null }) {
  const [sent, sendAction, sending] = useActionState<LoginState, FormData>(sendCode, {});
  const [checked, checkAction, checking] = useActionState<LoginState, FormData>(checkCode, {});
  const [changing, setChanging] = useState(false);
  const onCode = !changing && (checked.step === "code" || sent.step === "code");
  const phone = checked.phone ?? sent.phone ?? "";
  const loginByMessage = whatsapp ? `https://wa.me/${whatsapp}?text=login` : null;

  if (!onCode) {
    return (
      <form action={(fd) => { setChanging(false); sendAction(fd); }} className="space-y-4">
        <div>
          <label className="label" htmlFor="phone">WhatsApp number</label>
          <input id="phone" name="phone" required inputMode="tel" autoComplete="tel" placeholder="0803 123 4567" defaultValue={phone ? `+${phone}` : ""} className="field" autoFocus />
        </div>
        {sent.error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{sent.error}</p>}
        <button className="btn w-full" disabled={sending}>{sending ? "Sending…" : "Send me a code"}</button>
      </form>
    );
  }

  const error = checked.step === "code" ? checked.error : undefined;
  return (
    <form action={checkAction} className="space-y-4">
      <input type="hidden" name="phone" value={phone} />
      <input type="hidden" name="next" value={next} />
      <p className="text-sm">{sent.message ?? `Enter the code we sent to +${phone}.`}</p>
      <div>
        <label className="label" htmlFor="code">6-digit code</label>
        <input id="code" name="code" required inputMode="numeric" autoComplete="one-time-code" pattern="[0-9 ]{6,7}" maxLength={7} className="field text-center text-2xl tracking-[0.4em]" autoFocus />
      </div>
      {error && <p className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700" role="alert">{error}</p>}
      <button className="btn w-full" disabled={checking}>{checking ? "Checking…" : "Log in"}</button>
      <div className="flex flex-wrap justify-between gap-2 text-sm text-muted">
        <button type="button" className="underline" onClick={() => setChanging(true)}>Change number or resend</button>
        {loginByMessage && (
          <a href={loginByMessage} target="_blank" rel="noreferrer" className="underline">No code? Send us &quot;login&quot;</a>
        )}
      </div>
    </form>
  );
}
