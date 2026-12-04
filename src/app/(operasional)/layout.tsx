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
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:left-3 focus:top-3 focus:z-50 focus:rounded-lg focus:bg-slab focus:px-3.5 focus:py-2 focus:text-xs focus:font-semibold focus:text-slab-ink"
      >
        Loncat ke konten utama
      </a>

      <Suspense
        fallback={
          <div className="hidden w-[256px] shrink-0 border-r border-rail-border bg-rail lg:block" />
        }
      >
        <SidebarLoader />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 h-14 border-b border-topbar-border bg-topbar/95 text-foreground backdrop-blur-xs print:hidden">
          <Suspense fallback={<HeaderStatusSkeleton />}>
            <HeaderStatus />
          </Suspense>
        </header>
        <main
          id="main-content"
          tabIndex={-1}
          className="flex-1 px-4 py-5 focus:outline-none sm:px-6 lg:px-7 lg:py-6 print:p-0"
        >
          {children}
        </main>
      </div>
    </div>
  );
}
