"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import DashboardLayout from "@/components/DashboardLayout";

import { useAuth } from "@/hooks/useAuth";
import { usePathname } from "next/navigation";

export default function DashboardRootLayout({ children }: { children: React.ReactNode }) {
  const { user, role, loading, userData } = useAuth();
  const router = useRouter();
  const pathname = usePathname();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/auth/login");
        return;
      }

      // Strict role-based route protection
      if (pathname.startsWith("/dashboard/admin") && role !== "admin") {
        router.replace("/dashboard");
      } else if (pathname.startsWith("/dashboard/guru") && role !== "guru") {
        router.replace("/dashboard");
      } else if (pathname.startsWith("/dashboard/siswa") && role !== "siswa") {
        router.replace("/dashboard");
      }
    }
  }, [user, role, loading, router, pathname]);

  if (loading) {
    return (
      <div className="min-h-screen flex justify-center items-center">
        <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  if (!role) return null;

  return (
    <DashboardLayout role={role} userName={userData?.name || user?.email || "Pengguna"}>
      {children}
    </DashboardLayout>
  );
}
