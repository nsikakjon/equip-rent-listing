import { redirect } from "next/navigation";
import { adminConfigured, isAdmin } from "@/lib/admin/auth";
import { LoginForm } from "./LoginForm";

export const dynamic = "force-dynamic";

export default async function LoginPage() {
  if (await isAdmin()) redirect("/admin");
  return (
    <div className="mx-auto max-w-sm py-10">
      <h1 className="mb-6 text-2xl">PrimeMach admin</h1>
      {adminConfigured() ? (
        <LoginForm />
      ) : (
        <p className="glass-light rounded-2xl p-5 text-sm text-muted">
          The admin is switched off. Set <code>ADMIN_PASSWORD</code> (8 characters or more) in the app&apos;s environment
          variables and redeploy.
        </p>
      )}
    </div>
  );
}
