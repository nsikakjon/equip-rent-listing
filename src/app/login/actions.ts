"use server";

import { redirect } from "next/navigation";
import { signOut } from "@/lib/auth/user";

export async function logout(): Promise<void> {
  await signOut();
  redirect("/login");
}
