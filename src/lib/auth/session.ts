import { createHmac, timingSafeEqual } from "node:crypto";
import { authSecret } from "./secret";

/**
 * A signed-in person. Owners and renters use the same login, Continue with Google; what they can
 * see is worked out from their Google-verified email on each request.
 */
export interface UserSession {
  /** Email verified by Google, lower case. */
  email: string;
  name?: string;
  /** Expiry, seconds since epoch. */
  exp: number;
}

export const USER_COOKIE = "pm_user";
export const SESSION_DAYS = 30;

const b64 = (s: string) => Buffer.from(s).toString("base64url");
const unb64 = (s: string) => Buffer.from(s, "base64url").toString();
const mac = (body: string, secret: string) => createHmac("sha256", `primemach-user:${secret}`).update(body).digest("base64url");

export function encodeSession(s: Omit<UserSession, "exp">, now = Date.now(), secret = authSecret()): string {
  const body = b64(JSON.stringify({ ...s, exp: Math.floor(now / 1000) + SESSION_DAYS * 86400 }));
  return `${body}.${mac(body, secret)}`;
}

export function decodeSession(token: string | undefined, now = Date.now(), secret = authSecret()): UserSession | null {
  if (!token) return null;
  const [body, sig] = token.split(".");
  if (!body || !sig) return null;
  const want = Buffer.from(mac(body, secret));
  const got = Buffer.from(sig);
  if (want.length !== got.length || !timingSafeEqual(want, got)) return null;
  try {
    const s = JSON.parse(unb64(body)) as UserSession;
    if (typeof s.exp !== "number" || s.exp * 1000 < now) return null;
    if (typeof s.email !== "string" || !s.email) return null;
    return s;
  } catch {
    return null;
  }
}

/** Only same-site paths, so a login link can't bounce someone to another website. */
export function safeNext(raw: string | null | undefined, fallback = "/account"): string {
  if (!raw || !raw.startsWith("/") || raw.startsWith("//") || raw.startsWith("/\\")) return fallback;
  return raw;
}
