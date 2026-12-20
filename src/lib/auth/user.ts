import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getStore } from "@/lib/store";
import type { Owner } from "@/lib/types";
import { decodeSession, encodeSession, SESSION_DAYS, USER_COOKIE, type UserSession } from "./session";

export async function currentUser(): Promise<UserSession | null> {
  return decodeSession((await cookies()).get(USER_COOKIE)?.value);
}

/** The login cookie for someone Google has just verified. */
export function sessionCookie(who: { email: string; name?: string }) {
  return [
    USER_COOKIE,
    encodeSession(who),
    {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_DAYS * 86400,
    },
  ] as const;
}

export async function signOut(): Promise<void> {
  (await cookies()).delete({ name: USER_COOKIE, path: "/" });
}

/** The owner account whose email matches the Google login. */
export async function ownerFor(user: UserSession | null): Promise<Owner | null> {
  return user ? getStore().getOwnerByEmail(user.email) : null;
}

export async function requireUser(next: string): Promise<UserSession> {
  const user = await currentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(next)}`);
  return user;
}

/** The owner behind a portal request: the older secret link if one was sent, else the login. */
export async function ownerForPortal(token: string | null | undefined): Promise<Owner | null> {
  if (token) return /^[A-Za-z0-9_-]{8,64}$/.test(token) ? getStore().getOwnerByToken(token) : null;
  return ownerFor(await currentUser());
}
