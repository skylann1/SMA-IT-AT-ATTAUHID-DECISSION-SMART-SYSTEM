"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState } from "react";
import { auth } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { useAuth } from "@/hooks/useAuth";
import { usePeriod } from "@/context/PeriodContext";

interface NavItem {
  href: string;
  label: string;
  icon: string;
  badge?: number;
}

const roleLabelMap: Record<string, string> = {
  admin: "Administrator",
  guru:  "Guru",
  siswa: "Siswa",
};

interface DashboardLayoutProps {
  children: React.ReactNode;
  role: string;
  userName?: string;
}

export default function DashboardLayout({ children, role, userName }: DashboardLayoutProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { userData } = useAuth();
  const { selectedPeriod, setSelectedPeriod, availablePeriods, addPeriod } = usePeriod();
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const adminNav: NavItem[] = [
    { href: "/dashboard/admin",              icon: "📊", label: "Overview" },
    { href: "/dashboard/admin/users",        icon: "👥", label: "Manajemen Users" },
    { href: "/dashboard/admin/classes",      icon: "🏫", label: "Manajemen Kelas" },
    { href: "/dashboard/admin/criteria",     icon: "⚖️",  label: "Kriteria & Bobot" },
    { href: "/dashboard/admin/assessments",  icon: "📋", label: "Monitor Nilai" },
    { href: "/dashboard/admin/ranking",      icon: "🏆", label: "Hasil Ranking" },
    { href: "/dashboard/admin/analytics",    icon: "📊", label: "Analytics Sekolah" },
    { href: "/dashboard/admin/logs",         icon: "🛡️",  label: "Log Aktivitas" },
    { href: "/dashboard/admin/settings",     icon: "⚙️",  label: "Pengaturan" },
  ];

  const guruNav: NavItem[] = [
    { href: "/dashboard/guru",              icon: "🏠", label: "Dashboard" },
    { href: "/dashboard/guru/assessments", label: "Penilaian Siswa", icon: "📝" },
    { href: "/dashboard/guru/ranking",      icon: "🏆", label: "Ranking Kelas" },
  ];

  const siswaNav: NavItem[] = [
    { href: "/dashboard/siswa", icon: "🎓", label: "Nilai & Ranking Saya" },
  ];

  const navItems = role === "admin" ? adminNav : role === "guru" ? guruNav : siswaNav;

  const handleLogout = async () => {
    await signOut(auth);
    router.push("/auth/login");
  };

  const roleBadgeColor: Record<string, string> = {
    admin: "bg-blue-100 text-blue-800",
    guru:  "bg-indigo-100 text-indigo-800",
    siswa: "bg-emerald-100 text-emerald-800",
  };

  const isActive = (path: string) => pathname === path;

  const Sidebar = () => (
    <aside className="h-full flex flex-col justify-between p-6">
      <div className="flex flex-col gap-6">
        <div className="flex items-center gap-3">
          <img src="/logo-sekolah.jpg" alt="Logo" className="w-10 h-10 rounded-2xl object-cover shadow-md shadow-blue-500/15" />
          <div>
            <h2 className="text-sm font-black bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600 uppercase tracking-wider leading-none">SPK SMART</h2>
            <span className="text-[9px] text-slate-400 font-bold uppercase tracking-widest mt-0.5 block">{roleLabelMap[role]}</span>
          </div>
        </div>

        <div className="border-b border-slate-100 pb-4">
          <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest mb-1 leading-none">Pengguna</p>
          <p className="text-xs font-black text-slate-700 truncate">{userData?.name || "..."}</p>
        </div>
      </div>

      <nav className="flex-1 flex flex-col gap-1.5 py-6">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200
              ${isActive(item.href)
                ? "bg-blue-50 text-blue-700 shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
          >
            <span className="text-base">{item.icon}</span>
            {item.label}
          </Link>
        ))}
      </nav>

      <button
        onClick={handleLogout}
        className="flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-rose-600 hover:bg-rose-50 hover:text-rose-700 transition-all duration-200 border border-rose-100"
      >
        <span>🚪</span>
        Keluar
      </button>
    </aside>
  );

  return (
    <div className="flex min-h-screen bg-slate-50">
      <div className="hidden md:flex w-60 flex-shrink-0 flex-col glass border-r border-slate-200 sticky top-0 h-screen print:hidden z-50">
        <Sidebar />
      </div>

      {sidebarOpen && (
        <div className="fixed inset-0 z-50 flex md:hidden">
          <div className="w-64 glass border-r border-slate-200 flex flex-col bg-white">
            <Sidebar />
          </div>
          <div className="flex-1 bg-slate-900/50" onClick={() => setSidebarOpen(false)} />
        </div>
      )}

      <div className="flex-1 flex flex-col min-h-screen overflow-x-hidden max-w-full">
        <header className="md:hidden glass border-b border-slate-200 px-4 py-3 flex items-center justify-between sticky top-0 z-40 bg-white/80 print:hidden">
          <button onClick={() => setSidebarOpen(true)} className="text-slate-600 hover:text-slate-900 p-1">
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <img src="/logo-sekolah.jpg" alt="Logo" className="w-7 h-7 rounded-lg object-cover" />
            <span className="text-sm font-bold bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">
              SPK SMART
            </span>
          </div>
          <span className={`text-[10px] px-2 py-0.5 rounded-full font-bold uppercase ${roleBadgeColor[role] || "bg-slate-100 text-slate-600"}`}>
            {role}
          </span>
        </header>

        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {children}
        </main>
      </div>
    </div>
  );
}
