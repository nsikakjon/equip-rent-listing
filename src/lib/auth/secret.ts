import { createHash, randomBytes } from "node:crypto";

// On globalThis, not a module variable: Next bundles server code more than once, and every copy must agree.
const g = globalThis as unknown as { __primemachAuthKey?: string };

/**
 * Key for signing login cookies and hashing login codes. AUTH_SECRET if set; otherwise derived
 * from the Supabase service key (already secret and stable), so logins work with no new setting.
 * With neither (demo mode) a random key per process is used, so demo logins end on restart.
 */
export function authSecret(): string {
  const e = process.env;
  if (e.AUTH_SECRET && e.AUTH_SECRET.length >= 16) return e.AUTH_SECRET;
  const service = e.SUPABASE_SERVICE_ROLE_KEY || e.SUPABASE_SERVICE_KEY || e.SUPABASE_SECRET_KEY;
  if (service) return createHash("sha256").update(`primemach-login:${service}`).digest("hex");
  g.__primemachAuthKey ??= randomBytes(32).toString("hex");
  return g.__primemachAuthKey;
}
