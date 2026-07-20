"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc } from "firebase/firestore";
import StatCard from "@/components/StatCard";
import { calculateSMART, Criterion, StudentScore } from "@/utils/smart";
import Link from "next/link";
import { useAuth } from "@/hooks/useAuth";

export default function AdminOverview() {
  const { userData } = useAuth();
  const [usersCount, setUsersCount] = useState({ total: 0, guru: 0, siswa: 0 });
  const [criteriaCount, setCriteriaCount] = useState(0);
  const [assessmentsCount, setAssessmentsCount] = useState(0);
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scores, setScores] = useState<StudentScore[]>([]);
  const [settings, setSettings] = useState({ schoolName: "SMA Islam Terpadu Attauhid", academicYear: "2024/2025", semester: "Ganjil" });
  const [loading, setLoading] = useState(true);
  const [adminName, setAdminName] = useState("");
  const [users, setUsers] = useState<any[]>([]);

  useEffect(() => {
    if (userData) {
      setAdminName(userData.name || "Admin");
    }
  }, [userData]);

  useEffect(() => {
    const unsubSettings = onSnapshot(doc(db, "settings", "general"), (snap) => {
      if (snap.exists()) setSettings(snap.data() as typeof settings);
    });

    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => {
      const all = snap.docs.map(d => ({ uid: d.id, ...d.data() } as any));
      setUsers(all);
      setUsersCount({
        total: all.length,
        guru: all.filter((u: any) => u.role === "guru").length,
        siswa: all.filter((u: any) => u.role === "siswa").length,
      });
    });

    const unsubCriteria = onSnapshot(collection(db, "criteria"), (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[];
      setCriteria(data);
      setCriteriaCount(data.length);
    });

    const unsubScores = onSnapshot(collection(db, "scores"), (snap) => {
      const data = snap.docs.map(d => d.data()) as StudentScore[];
      setScores(data);
      setAssessmentsCount(data.length);
      setLoading(false);
    });

    return () => { unsubSettings(); unsubUsers(); unsubCriteria(); unsubScores(); };
  }, []);

  // Data processing for analytics
  const studentClassMap = users.reduce((acc, u) => {
    if (u.role === "siswa") acc[u.uid] = u.kelas || "Tanpa Kelas";
    return acc;
  }, {} as Record<string, string>);

  const scoresWithClass = scores.map(s => ({
    ...s,
    kelas: studentClassMap[s.studentId] || "Tanpa Kelas"
  }));

  const results = calculateSMART(criteria, scoresWithClass);
  const avgScore = results.length > 0
    ? (results.reduce((s, r) => s + r.finalScore, 0) / results.length).toFixed(4)
    : "—";

  // 1. Group by Class
  const classAverages = Object.entries(
    results.reduce((acc, r) => {
      const s = scoresWithClass.find(sc => sc.studentId === r.studentId);
      const k = s?.kelas || "Tanpa Kelas";
      if (!acc[k]) acc[k] = { sum: 0, count: 0 };
      acc[k].sum += r.finalScore;
      acc[k].count += 1;
      return acc;
    }, {} as Record<string, { sum: number; count: number }>)
  ).map(([name, data]) => ({ name, value: data.sum / data.count }));

  // 2. Group by Criteria
  const criteriaStats = criteria.map(c => {
    const totalRaw = scores.reduce((sum, s) => sum + (s.scores ? (s.scores[c.id] || 0) : 0), 0);
    const avg = scores.length > 0 ? (totalRaw / scores.length) : 0;
    return { name: c.name, value: avg };
  });

  return (
    <div className="fade-in space-y-8 pb-12">
      {/* Header */}
      <div className="glass-card p-6 bg-gradient-to-r from-blue-50 to-purple-50 border-l-4 border-l-blue-600 shadow-sm">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">
              Selamat datang, {adminName} 👋
            </h1>
            <p className="text-slate-500 text-sm mt-1">
              {settings.schoolName} · TA {settings.academicYear} · Semester {settings.semester}
            </p>
          </div>
          <Link href="/dashboard/admin/settings" className="btn-secondary text-sm py-2 px-4 shadow-sm border border-slate-200">
            ⚙️ Pengaturan
          </Link>
        </div>
      </div>

      {/* Stat Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <StatCard title="Total Pengguna" value={usersCount.total} subtitle={`${usersCount.guru} Guru · ${usersCount.siswa} Siswa`} icon="👥" color="blue" />
        <StatCard title="Kriteria Aktif" value={criteriaCount} subtitle="SMART Criteria" icon="⚖️" color="purple" />
        <StatCard title="Data Nilai" value={assessmentsCount} subtitle="Siswa dinilai" icon="📋" color="green" />
        <StatCard title="Rata-rata Skor" value={loading ? "..." : avgScore} subtitle="Skor SPK SMART" icon="📊" color="orange" />
      </div>

      {/* Analytics Visualization Section */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Class Performance Bar Chart */}
        <div className="lg:col-span-12 glass-card p-6 overflow-hidden">
          <div className="flex items-center justify-between mb-8">
            <div>
              <h2 className="text-lg font-bold text-slate-800">📊 Performa per Kelas</h2>
              <p className="text-xs text-slate-400 font-medium uppercase tracking-widest mt-1">Rata-rata Skor SMART</p>
            </div>
          </div>
          
          <div className="relative h-64 w-full flex items-end gap-4 px-4 border-b border-slate-100">
            {classAverages.length > 0 ? classAverages.map((ca, i) => (
              <div key={i} className="flex-1 flex flex-col items-center group relative h-full justify-end">
                {/* Tooltip */}
                <div className="absolute -top-10 opacity-0 group-hover:opacity-100 transition-opacity bg-slate-800 text-white text-[10px] font-bold py-1 px-2 rounded-lg pointer-events-none z-10">
                  {ca.value.toFixed(4)}
                </div>
                {/* Bar */}
                <div 
                  className="w-full max-w-[40px] bg-gradient-to-t from-blue-600 to-indigo-400 rounded-t-xl transition-all duration-700 hover:scale-x-110 cursor-pointer shadow-lg shadow-blue-100/50"
                  style={{ height: `${ca.value * 100}%` }}
                />
                <span className="absolute -bottom-8 text-[10px] font-bold text-slate-400 rotate-45 origin-left whitespace-nowrap">{ca.name}</span>
              </div>
            )) : (
              <div className="w-full flex items-center justify-center text-slate-300 italic text-sm">Belum ada data nilai</div>
            )}
          </div>
          <div className="h-10 invisible" /> {/* Spacer for labels */}
        </div>


        {/* Criteria Matrix Analytics */}
        <div className="lg:col-span-12 glass-card p-6">
          <h2 className="text-lg font-bold text-slate-800 mb-8">⚖️ Analisis Capaian Kriteria</h2>
          <div className="grid grid-cols-1 md:grid-cols-3 lg:grid-cols-5 gap-6">
            {criteriaStats.map((cs, i) => (
              <div key={i} className="space-y-3">
                <div className="flex justify-between items-center">
                  <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">{cs.name}</span>
                  <span className="text-xs font-black text-blue-600">{(cs.value).toFixed(1)}%</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-1.5 overflow-hidden shadow-inner">
                  <div 
                    className="bg-gradient-to-r from-blue-500 to-indigo-500 h-full rounded-full transition-all duration-1000 shadow-md"
                    style={{ width: `${cs.value}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Menu Quick Links */}
      <div className="pt-4">
        <h2 className="text-lg font-bold mb-5 text-slate-800 flex items-center gap-2">
          🚀 Akses Modul Utama
        </h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6 gap-4">
          {[
            { href: "/dashboard/admin/users",       icon: "👥", label: "Users",    color: "blue" },
            { href: "/dashboard/admin/classes",     icon: "🏫", label: "Kelas",    color: "purple" },
            { href: "/dashboard/admin/criteria",    icon: "⚖️",  label: "Kriteria", color: "indigo" },
            { href: "/dashboard/admin/assessments", icon: "📋", label: "Nilai",    color: "green" },
            { href: "/dashboard/admin/ranking",     icon: "🏆", label: "Ranking",  color: "amber" },
            { href: "/dashboard/admin/settings",    icon: "⚙️",  label: "Sistem",   color: "slate" },
          ].map(item => (
            <Link key={item.href} href={item.href}
              className="glass-card p-4 hover:shadow-xl hover:-translate-y-1 transition-all duration-300 text-center group">
              <div className="text-3xl mb-3 group-hover:scale-110 transition-transform">{item.icon}</div>
              <h3 className="font-black text-xs text-slate-700 uppercase tracking-widest">{item.label}</h3>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}
