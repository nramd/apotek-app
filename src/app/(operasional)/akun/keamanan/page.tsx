import { connection } from "next/server";
import { Suspense } from "react";
import { ChangePasswordForm } from "@/components/auth/change-password-form";
import { getPageApotekContext } from "@/lib/apotek-context";

async function KeamananLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  return (
    <ChangePasswordForm
      userEmail={ctx.user.email}
      userName={ctx.user.fullName}
      userRole={ctx.user.role}
    />
  );
}

export default function AkunKeamananPage() {
  return (
    <Suspense
      fallback={
        <div className="mx-auto h-80 max-w-xl animate-pulse rounded-xl border border-slate-200 bg-white" />
      }
    >
      <KeamananLoader />
    </Suspense>
  );
}
