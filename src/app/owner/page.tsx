import Link from "next/link";
import { ownerFor, requireUser } from "@/lib/auth/user";
import { OwnerPortal } from "./OwnerPortal";

export const dynamic = "force-dynamic";
export const metadata = { title: "Owner portal · PrimeMach", robots: { index: false, follow: false } };

/** The owner portal for a logged-in owner (matched by WhatsApp number, or by Google email). */
export default async function OwnerHome({ searchParams }: PageProps<"/owner">) {
  const user = await requireUser("/owner");
  const owner = await ownerFor(user);
  if (owner) return <OwnerPortal owner={owner} token={null} sp={await searchParams} />;
  return (
    <div className="mx-auto max-w-md px-4 py-12">
      <h1 className="text-2xl">No machines under this login</h1>
      <p className="mt-3 text-muted">
        We couldn&apos;t find an owner account for {user.phone ? `+${user.phone}` : user.email}.
        {user.phone ? "" : " Try logging in with the WhatsApp number your machines are listed under."}
      </p>
      <div className="mt-6 flex flex-wrap gap-3">
        <Link href="/list" className="btn !py-2">List equipment</Link>
        <Link href="/account" className="btn-ghost !py-2">Your account</Link>
      </div>
    </div>
  );
}
