"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { signOut } from "firebase/auth";
import { collection, onSnapshot, doc, query, where, orderBy, updateDoc, writeBatch, getDocs } from "firebase/firestore";
import { useAuth } from "@/hooks/useAuth";
import { usePeriod } from "@/context/PeriodContext";
import { Notification } from "@/utils/system";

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
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [showNotifs, setShowNotifs] = useState(false);

  useEffect(() => {
    if (userData?.uid) {
      const q = query(
        collection(db, "notifications"),
        where("userId", "==", userData.uid),
        orderBy("timestamp", "desc")
      );
      const unsub = onSnapshot(q, (snap) => {
        setNotifications(snap.docs.map(d => ({ id: d.id, ...d.data() } as Notification)));
      });
      return () => unsub();
    }
  }, [userData]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllAsRead = async () => {
    if (!userData?.uid) return;
    const batch = writeBatch(db);
    notifications.filter(n => !n.read).forEach(n => {
      batch.update(doc(db, "notifications", n.id!), { read: true });
    });
    await batch.commit();
  };

  const clearNotifications = async () => {
    if (!userData?.uid) return;
    const batch = writeBatch(db);
    notifications.forEach(n => {
      batch.delete(doc(db, "notifications", n.id!));
    });
    await batch.commit();
  };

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

  const isActive = (href: string) => pathname === href;

  const roleBadgeColor: Record<string, string> = {
    admin: "bg-purple-100 text-purple-700 border border-purple-200",
    guru:  "bg-blue-100 text-blue-700 border border-blue-200",
    siswa: "bg-emerald-100 text-emerald-700 border border-emerald-200",
  };

  const Sidebar = () => (
    <aside className="flex flex-col h-full p-4 gap-2">
      <div className="pb-4 mb-4 border-b border-slate-100 flex items-center gap-3">
        <Link href="/" className="flex items-center gap-3 group">
          <div className="w-10 h-10 rounded-xl overflow-hidden shadow-md group-hover:shadow-lg transition-all border border-slate-100">
            <img src="/logo-sekolah.jpg" alt="Logo" className="w-full h-full object-cover scale-110" />
          </div>
          <div>
            <p className="text-sm font-black text-slate-800 leading-none">SPK SMART</p>
            <p className="text-[9px] text-slate-400 font-bold uppercase tracking-tighter mt-1">SMA IT ATTAUHID</p>
          </div>
        </Link>
      </div>

      <div className="glass rounded-xl p-3 mb-2 flex flex-col gap-1">
        <p className="text-xs font-semibold text-slate-800 truncate">{userName || "Pengguna"}</p>
        <span className={`text-[10px] px-2 py-0.5 rounded-full self-start font-bold uppercase tracking-wider ${roleBadgeColor[role] || "bg-slate-100 text-slate-600"}`}>
          {roleLabelMap[role] || role}
        </span>
        {role === "guru" && userData?.kelas && (
          <span className="text-[8px] font-black text-slate-400 mt-1">WALI KELAS: {userData.kelas}</span>
        )}
      </div>

      <div className="glass rounded-xl p-3 mb-4 flex flex-col gap-2 border border-blue-100 bg-blue-50/20">
        <label className="text-[8px] font-black text-blue-500 uppercase tracking-widest pl-1">Periode Aktif</label>
        <select
          value={`${selectedPeriod.tahunPelajaran}|${selectedPeriod.semester}`}
          onChange={(e) => {
            const [tahunPelajaran, semester] = e.target.value.split('|');
            setSelectedPeriod({ tahunPelajaran, semester });
          }}
          className="bg-white border-none rounded-lg p-1.5 text-[10px] font-bold text-slate-700 shadow-sm cursor-pointer outline-none focus:ring-1 focus:ring-blue-400"
        >
          {availablePeriods.map((p, idx) => (
            <option key={idx} value={`${p.tahunPelajaran}|${p.semester}`}>
              {p.tahunPelajaran} {p.semester}
            </option>
          ))}
        </select>
{role === "admin" && (
  <button
    className="ml-2 bg-blue-500 text-white text-xs px-2 py-1 rounded"
    onClick={async () => {
      const tahun = prompt("Tahun Pelajaran (e.g., 2024/2025)");
      const semester = prompt("Semester (Ganjil/Genap)");
      if (tahun && semester) {
        await addPeriod({ tahunPelajaran: tahun, semester });
      }
    }}
  >
    Tambah Periode
  </button>
)}
        {selectedPeriod.tahunPelajaran !== "2024/2025" && (
           <span className="text-[8px] font-black text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full self-start animate-pulse">ARCHIVE MODE</span>
        )}
      </div>

      <nav className="flex flex-col gap-1 flex-1">
        {navItems.map((item) => (
          <Link
            key={item.href}
            href={item.href}
            onClick={() => setSidebarOpen(false)}
            className={`flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200
              ${isActive(item.href)
                ? "bg-slate-100 text-primary shadow-sm"
                : "text-slate-600 hover:bg-slate-50 hover:text-slate-900"
              }`}
          >
            <div className="flex items-center gap-3">
              <span className="text-base">{item.icon}</span>
              {item.label}
            </div>
            {item.badge && item.badge > 0 && (
              <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full min-w-[20px] text-center">
                {item.badge}
              </span>
            )}
          </Link>
        ))}
      </nav>

      <div className="relative mb-2">
        <button 
          onClick={() => {
            setShowNotifs(!showNotifs);
            if (!showNotifs) markAllAsRead();
          }}
          className={`w-full flex items-center justify-between gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-all duration-200 ${showNotifs ? "bg-blue-50 text-blue-600" : "text-slate-600 hover:bg-slate-50"}`}
        >
          <div className="flex items-center gap-3 text-lg">
            <span>🔔</span>
            <span className="text-sm">Notifikasi</span>
          </div>
          {unreadCount > 0 && <span className="bg-rose-500 text-white text-[10px] font-black px-1.5 py-0.5 rounded-full">{unreadCount}</span>}
        </button>

        {showNotifs && (
          <div className="absolute left-full top-0 ml-2 w-72 bg-white rounded-2xl shadow-2xl border border-slate-100 z-[9999] p-4 flex flex-col gap-3 animate-in fade-in slide-in-from-left-2 duration-200">
             <div className="flex justify-between items-center pb-2 border-b border-slate-50">
                <span className="text-xs font-black text-slate-800 uppercase tracking-widest">Pesan</span>
                <button onClick={clearNotifications} className="text-[10px] text-slate-400 hover:text-rose-500 font-bold">Hapus Semua</button>
             </div>
             <div className="max-h-64 overflow-y-auto space-y-2 flex-1">
                {notifications.map(n => (
                  <div key={n.id} className={`p-3 rounded-xl border ${n.read ? "bg-white border-slate-50" : "bg-blue-50/30 border-blue-100"} transition-all`}>
                    <p className="text-xs font-black text-slate-800 leading-tight mb-1">{n.title}</p>
                    <p className="text-[10px] text-slate-500 leading-relaxed font-medium">{n.message}</p>
                  </div>
                ))}
                {notifications.length === 0 && <p className="text-center py-6 text-slate-300 text-xs italic">Tidak ada notifikasi.</p>}
             </div>
          </div>
        )}
      </div>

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
