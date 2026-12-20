import "server-only";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { getStore } from "@/lib/store";
import type { Owner } from "@/lib/types";
import { decodeSession, encodeSession, SESSION_DAYS, USER_COOKIE, type UserSession } from "./session";

export async function currentUser(): Promise<UserSession | null> {
  return decodeSession((await cookies()).get(USER_COOKIE)?.value);
}

/** The login cookie, keeping whatever the person already verified (so phone + Google can be combined). */
export async function sessionCookie(add: { phone?: string; email?: string; name?: string }) {
  const prev = await currentUser();
  const merged = { phone: add.phone ?? prev?.phone, email: add.email ?? prev?.email, name: add.name ?? prev?.name };
  return [
    USER_COOKIE,
    encodeSession(merged),
    {
      httpOnly: true,
      sameSite: "lax" as const,
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: SESSION_DAYS * 86400,
    },
  ] as const;
}

/** Signs in from a server action. */
export async function signIn(add: { phone?: string; email?: string; name?: string }): Promise<void> {
  (await cookies()).set(...(await sessionCookie(add)));
}

export async function signOut(): Promise<void> {
  (await cookies()).delete({ name: USER_COOKIE, path: "/" });
}

/** The owner account matching the signed-in phone (first) or Google email. */
export async function ownerFor(user: UserSession | null): Promise<Owner | null> {
  if (!user) return null;
  const store = getStore();
  return (user.phone ? await store.getOwnerByPhone(user.phone) : null) ?? (user.email ? await store.getOwnerByEmail(user.email) : null);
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
