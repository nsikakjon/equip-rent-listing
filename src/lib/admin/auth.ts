import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";

/**
 * One shared admin password (ADMIN_PASSWORD) for now. The session cookie is
 * "<expiry>.<HMAC of expiry>", keyed by the password, so changing the password logs everyone out.
 */
const COOKIE = "pm_admin";
const SESSION_SECONDS = 60 * 60 * 12;

export function adminConfigured(): boolean {
  return Boolean(process.env.ADMIN_PASSWORD && process.env.ADMIN_PASSWORD.length >= 8);
}

function sign(value: string): string {
  return createHmac("sha256", `primemach-admin:${process.env.ADMIN_PASSWORD}`).update(value).digest("hex");
}

function safeEqual(a: string, b: string): boolean {
  const x = Buffer.from(a);
  const y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
}

export function checkPassword(attempt: string): boolean {
  if (!adminConfigured()) return false;
  // Compare HMACs so the comparison is constant-time whatever the lengths.
  return safeEqual(sign(`pw:${attempt}`), sign(`pw:${process.env.ADMIN_PASSWORD}`));
}

export function sessionToken(now = Date.now()): string {
  const expiry = String(Math.floor(now / 1000) + SESSION_SECONDS);
  return `${expiry}.${sign(expiry)}`;
}

export function isValidSession(token: string | undefined, now = Date.now()): boolean {
  if (!token || !adminConfigured()) return false;
  const [expiry, mac] = token.split(".");
  if (!expiry || !mac || !/^\d+$/.test(expiry)) return false;
  if (Number(expiry) * 1000 < now) return false;
  return safeEqual(mac, sign(expiry));
}

export async function startSession(): Promise<void> {
  (await cookies()).set(COOKIE, sessionToken(), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/admin",
    maxAge: SESSION_SECONDS,
  });
}

export async function endSession(): Promise<void> {
  (await cookies()).delete({ name: COOKIE, path: "/admin" });
}

export async function isAdmin(): Promise<boolean> {
  return isValidSession((await cookies()).get(COOKIE)?.value);
}

/** Call at the top of every admin page and every admin server action. */
export async function requireAdmin(): Promise<void> {
  if (!(await isAdmin())) redirect("/admin/login");
}
