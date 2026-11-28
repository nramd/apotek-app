import { Suspense } from "react";
import { AppSidebar } from "@/components/layout/app-sidebar";
import {
  HeaderStatus,
  HeaderStatusSkeleton,
} from "@/components/layout/header-status";

export default function OperasionalLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <div className="flex min-h-dvh bg-background text-foreground">
      <Suspense
        fallback={
          <div className="hidden w-[248px] shrink-0 bg-chrome lg:block" />
        }
      >
        <AppSidebar />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-20 h-[52px] bg-chrome text-white shadow-[0_2px_8px_rgba(16,45,112,0.18)]">
          <Suspense fallback={<HeaderStatusSkeleton />}>
            <HeaderStatus />
          </Suspense>
        </header>
        <main className="flex-1 p-4 lg:p-6">{children}</main>
      </div>
    </div>
  );
}
