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
    <div className="flex min-h-dvh flex-col bg-frame text-foreground print:block print:bg-white">
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-[10px] focus:bg-primary focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-primary-foreground"
      >
        Loncat ke konten utama
      </a>

      <header className="topbar-gradient sticky top-0 z-40 h-13 shrink-0 text-topbar-ink print:hidden">
        <Suspense fallback={<HeaderStatusSkeleton />}>
          <HeaderStatus />
        </Suspense>
      </header>

      <div className="flex min-h-0 flex-1 sm:px-2 sm:pb-2 print:p-0">
        <div className="relative flex min-h-0 min-w-0 flex-1 overflow-x-clip bg-background sm:rounded-[16px] sm:ring-1 sm:ring-white/10 print:rounded-none print:bg-white print:ring-0">
          <Suspense
            fallback={
              <div className="hidden w-[62px] shrink-0 border-r border-rail-border bg-rail sm:rounded-l-[16px] lg:block" />
            }
          >
            <SidebarLoader />
          </Suspense>

          <main
            id="main-content"
            tabIndex={-1}
            className="min-w-0 flex-1 px-3.5 py-4 focus:outline-none sm:px-6 lg:px-8 lg:py-7 print:p-0"
          >
            {children}
          </main>
        </div>
      </div>
    </div>
  );
}
