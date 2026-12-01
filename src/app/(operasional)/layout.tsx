import { connection } from "next/server";
import { Suspense } from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import {
  HeaderStatus,
  HeaderStatusSkeleton,
} from "@/components/layout/header-status";
import { getPageApotekContext } from "@/lib/apotek-context";

async function SidebarLoader() {
  await connection();
  const ctx = await getPageApotekContext();
  return (
    <AppSidebar
      role={ctx.user.role}
      isPlatformAdmin={ctx.user.isPlatformAdmin}
      apotekCode={ctx.apotek.code}
      apotekName={ctx.apotek.name}
    />
  );
}

export default function OperasionalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <Suspense
        fallback={
          <div className="hidden w-[248px] shrink-0 border-r border-chrome-border bg-chrome lg:block" />
        }
      >
        <SidebarLoader />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 h-[52px] border-b border-chrome-border bg-chrome text-chrome-ink shadow-[0_1px_6px_rgba(16,73,48,0.06)] print:hidden">
          <Suspense fallback={<HeaderStatusSkeleton />}>
            <HeaderStatus />
          </Suspense>
        </header>
        <main className="flex-1 p-4 lg:p-6 print:p-0">{children}</main>
      </div>
    </div>
  );
}
