import { createHmac, randomInt, timingSafeEqual } from "node:crypto";
import type { Store } from "../store/types";
import { authSecret } from "./secret";

export const CODE_MINUTES = 10;
export const MAX_CODES_PER_WINDOW = 3;
export const WINDOW_MINUTES = 15;
export const MAX_ATTEMPTS = 5;

export function hashCode(phone: string, code: string, secret = authSecret()): string {
  return createHmac("sha256", `primemach-otp:${secret}`).update(`${phone}:${code}`).digest("hex");
}

export type IssueResult = { ok: true; code: string } | { ok: false; error: string };

/** Makes a new 6-digit code for this phone, unless too many were sent recently. */
export async function issueCode(store: Store, phone: string, now = Date.now()): Promise<IssueResult> {
  const recent = await store.recentLoginCodes(phone, new Date(now - WINDOW_MINUTES * 60_000).toISOString());
  if (recent.length >= MAX_CODES_PER_WINDOW) {
    return { ok: false, error: `We've sent ${recent.length} codes to this number in the last ${WINDOW_MINUTES} minutes. Please use the latest one, or try again a little later.` };
  }
  const code = String(randomInt(0, 1_000_000)).padStart(6, "0");
  try {
    await store.createLoginCode({ phone, code_hash: hashCode(phone, code), expires_at: new Date(now + CODE_MINUTES * 60_000).toISOString() });
  } catch (err) {
    if (err instanceof Error && err.message === "LOGINS_NOT_SET_UP") return { ok: false, error: "Logins aren't switched on yet. Please message us on WhatsApp." };
    throw err;
  }
  return { ok: true, code };
}

export type VerifyResult = { ok: true } | { ok: false; error: string };

/** Checks a code against the newest unused one for this phone. Each code allows a few tries. */
export async function verifyCode(store: Store, phone: string, code: string, now = Date.now()): Promise<VerifyResult> {
  const clean = code.replace(/\D/g, "");
  if (clean.length !== 6) return { ok: false, error: "Enter the 6-digit code we sent you." };
  const recent = await store.recentLoginCodes(phone, new Date(now - CODE_MINUTES * 60_000).toISOString());
  const current = recent.find((c) => !c.used_at && Date.parse(c.expires_at) > now);
  if (!current) return { ok: false, error: "That code has expired. Ask for a new one." };
  if (current.attempts >= MAX_ATTEMPTS) return { ok: false, error: "Too many wrong tries. Ask for a new code." };
  const want = Buffer.from(current.code_hash);
  const got = Buffer.from(hashCode(phone, clean));
  if (want.length !== got.length || !timingSafeEqual(want, got)) {
    const left = MAX_ATTEMPTS - current.attempts - 1;
    await store.updateLoginCode(current.id, { attempts: current.attempts + 1 });
    return { ok: false, error: left > 0 ? `That code isn't right. ${left} ${left === 1 ? "try" : "tries"} left.` : "Too many wrong tries. Ask for a new code." };
  }
  await store.updateLoginCode(current.id, { used_at: new Date(now).toISOString() });
  return { ok: true };
}
