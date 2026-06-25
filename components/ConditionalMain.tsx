"use client";

import { usePathname } from "next/navigation";

export default function ConditionalMain({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  // No wrapper for dashboard — DashboardLayout handles its own layout
  if (pathname.startsWith("/dashboard")) return <>{children}</>;
  return (
    <main className="flex-1 w-full max-w-7xl mx-auto px-6 py-8 z-10">
      {children}
    </main>
  );
}
