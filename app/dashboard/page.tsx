"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";

export default function DashboardRouter() {
  const { user, role, loading } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (!loading) {
      if (!user) {
        router.push("/auth/login");
      } else if (role === "admin") {
        router.replace("/dashboard/admin");
      } else if (role === "guru") {
        router.replace("/dashboard/guru");
      } else if (role === "siswa") {
        router.replace("/dashboard/siswa");
      } else {
        router.push("/auth/login");
      }
    }
  }, [user, role, loading, router]);

  return (
    <div className="flex justify-center items-center h-[60vh]">
      <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
    </div>
  );
}
