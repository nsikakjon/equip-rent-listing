"use server";

import { redirect } from "next/navigation";
import { issueCode, verifyCode } from "@/lib/auth/otp";
import { safeNext } from "@/lib/auth/session";
import { signIn, signOut } from "@/lib/auth/user";
import { normalizePhone } from "@/lib/bookings";
import { getStore } from "@/lib/store";
import { sendLoginCode } from "@/lib/whatsapp/client";

export type LoginState = { step?: "phone" | "code"; phone?: string; error?: string; message?: string };

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();

/** Step 1: send a 6-digit code to the number on WhatsApp. */
export async function sendCode(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const phone = normalizePhone(str(fd, "phone"));
  if (!phone) return { step: "phone", error: "Enter your WhatsApp number, e.g. 0803 123 4567." };
  const issued = await issueCode(getStore(), phone);
  if (!issued.ok) return { step: "phone", phone, error: issued.error };
  const sent = await sendLoginCode(phone, issued.code);
  return {
    step: "code",
    phone,
    message: sent
      ? `We sent a code to +${phone} on WhatsApp.`
      : `We couldn't reach +${phone} on WhatsApp just now.`,
  };
}

/** Step 2: check the code and sign in. */
export async function checkCode(_prev: LoginState, fd: FormData): Promise<LoginState> {
  const phone = normalizePhone(str(fd, "phone"));
  if (!phone) return { step: "phone", error: "Enter your WhatsApp number again." };
  const result = await verifyCode(getStore(), phone, str(fd, "code"));
  if (!result.ok) return { step: "code", phone, error: result.error };
  await signIn({ phone });
  redirect(safeNext(str(fd, "next")));
}

export async function logout(): Promise<void> {
  await signOut();
  redirect("/login");
}
