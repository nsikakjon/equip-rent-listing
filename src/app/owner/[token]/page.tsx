import { notFound } from "next/navigation";
import { getStore } from "@/lib/store";
import { OwnerPortal } from "../OwnerPortal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Owner portal · PrimeMach", robots: { index: false, follow: false } };

/** Older secret-link access (/owner/<token>), still sent by Admin → Owners. Logging in at /owner is the new way in. */
export default async function OwnerByLink({ params, searchParams }: PageProps<"/owner/[token]">) {
  const { token } = await params;
  const owner = /^[A-Za-z0-9_-]{8,64}$/.test(token) ? await getStore().getOwnerByToken(token) : null;
  if (!owner) notFound();
  return <OwnerPortal owner={owner} token={token} sp={await searchParams} />;
}
