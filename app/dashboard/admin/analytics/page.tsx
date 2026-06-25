"use client";

import { useEffect, useState, useMemo } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot } from "firebase/firestore";
import { Criterion, StudentScore, calculateSMART, SmartResult } from "@/utils/smart";

export default function AdminAnalytics() {
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scores, setScores] = useState<(StudentScore & { kelas?: string })[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // 1. Fetch Criteria
    const unsubC = onSnapshot(collection(db, "criteria"), (snap) => {
      setCriteria(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[]);
    });

    // 2. Fetch Users (to get student classes)
    const unsubU = onSnapshot(collection(db, "users"), (uSnap) => {
      const studentMap: Record<string, string> = {};
      uSnap.docs.forEach(d => {
        if (d.data().role === "siswa") studentMap[d.id] = d.data().kelas || "N/A";
      });

      // 3. Fetch Scores
      const unsubS = onSnapshot(collection(db, "scores"), (sSnap) => {
        const data = sSnap.docs.map(d => {
          const s = d.data() as StudentScore;
          return { ...s, kelas: studentMap[s.studentId] || "N/A" };
        });
        setScores(data);
        setLoading(false);
      });
      return () => unsubS();
    });

    return () => { unsubC(); unsubU(); };
  }, []);

  // --- ANALYTICS CALCULATIONS ---
  
  const analytics = useMemo(() => {
    if (criteria.length === 0 || scores.length === 0) return null;

    // 1. Class Comparison (Averages)
    const classGroups: Record<string, number[]> = {};
    const results = calculateSMART(criteria, scores);
    
    results.forEach(r => {
      const cls = scores.find(s => s.studentId === r.studentId)?.kelas || "N/A";
      if (!classGroups[cls]) classGroups[cls] = [];
      classGroups[cls].push(r.finalScore);
    });

    const classAverages = Object.entries(classGroups).map(([name, scores]) => ({
      name,
      avg: scores.reduce((a, b) => a + b, 0) / scores.length,
      count: scores.length
    })).sort((a, b) => b.avg - a.avg);

    // 2. Criteria Global Strength
    const criteriaPerf = criteria.map(c => {
      const allUtilities = results.map(r => r.utilities[c.id] || 0);
      const avgUtility = allUtilities.length > 0 ? allUtilities.reduce((a, b) => a + b, 0) / allUtilities.length : 0;
      return { name: c.name, avgUtility };
    });

    // 3. Score Distribution
    const distribution = {
      excellent: results.filter(r => r.finalScore >= 0.8).length,
      good: results.filter(r => r.finalScore >= 0.6 && r.finalScore < 0.8).length,
      average: results.filter(r => r.finalScore >= 0.4 && r.finalScore < 0.6).length,
      needsImprovement: results.filter(r => r.finalScore < 0.4).length,
    };

    return { classAverages, criteriaPerf, distribution, totalStudents: results.length };
  }, [criteria, scores]);

  if (loading) return (
    <div className="flex flex-col items-center justify-center h-64 gap-3">
       <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin"></div>
       <p className="text-xs font-bold text-slate-400 uppercase tracking-widest">Menganalisis Data Perangkingan...</p>
    </div>
  );

  if (!analytics) return (
    <div className="glass-card p-20 text-center text-slate-400">
       <p className="text-sm font-medium">Belum ada data nilai yang cukup untuk memuat analytics.</p>
    </div>
  );

  return (
    <div className="fade-in space-y-8 pb-20">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
         <div>
           <h1 className="text-2xl font-black text-slate-800 tracking-tight">📊 Analytics Performa Sekolah</h1>
           <p className="text-sm text-slate-500">Visualisasi statistik kriteria dan perbandingan antar kelas</p>
         </div>
         <div className="bg-white px-6 py-3 rounded-2xl shadow-sm border border-slate-100 flex items-center gap-4">
            <div className="text-right">
               <p className="text-[10px] font-black text-slate-400 uppercase leading-none">Total Siswa Terdata</p>
               <p className="text-xl font-black text-blue-600">{analytics.totalStudents}</p>
            </div>
            <span className="text-3xl">👥</span>
         </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        
        {/* 1. Class Comparison Chart */}
        <div className="glass-card p-8 bg-white border border-slate-100 shadow-xl shadow-slate-200/50">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-8 flex items-center gap-2">
            <span>🏫</span> Perbandingan Rata-rata Skor per Kelas
          </h3>
          <div className="space-y-6">
            {analytics.classAverages.map((c, i) => (
              <div key={c.name} className="space-y-2">
                <div className="flex justify-between items-end">
                   <span className="text-xs font-black text-slate-700">Kelas {c.name} <span className="text-[10px] text-slate-400 font-normal">({c.count} Siswa)</span></span>
                   <span className="text-sm font-black text-blue-600">{(c.avg).toFixed(4)}</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-3 overflow-hidden shadow-inner">
                   <div 
                     className={`h-full rounded-full transition-all duration-1000 ${i === 0 ? "bg-gradient-to-r from-blue-600 to-indigo-600" : "bg-slate-300"}`}
                     style={{ width: `${c.avg * 100}%` }}
                   />
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 2. Criteria Performance Strength */}
        <div className="glass-card p-8 bg-white border border-slate-100 shadow-xl shadow-slate-200/50">
          <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest mb-8 flex items-center gap-2">
            <span>⚖️</span> Kekuatan Kriteria (Rata-rata Utilitas)
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-6">
            {analytics.criteriaPerf.map((c) => (
              <div key={c.name} className="flex flex-col items-center p-4 bg-slate-50 rounded-2xl border border-slate-100 group hover:border-blue-200 transition-all">
                <div className="relative w-16 h-16 mb-4">
                  {/* Circular Progress (Simple approach) */}
                  <svg className="w-full h-full transform -rotate-90">
                    <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" fill="transparent" className="text-slate-200" />
                    <circle cx="32" cy="32" r="28" stroke="currentColor" strokeWidth="4" fill="transparent" 
                      strokeDasharray={175} strokeDashoffset={175 - (175 * c.avgUtility)}
                      strokeLinecap="round" className="text-blue-500" />
                  </svg>
                  <div className="absolute inset-0 flex items-center justify-center">
                    <span className="text-[10px] font-black italic">{(c.avgUtility * 10).toFixed(1)}</span>
                  </div>
                </div>
                <p className="text-[10px] font-black text-slate-700 text-center uppercase tracking-tighter leading-tight">{c.name}</p>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Distribution Charts */}
        <div className="lg:col-span-2 p-8 bg-slate-900 text-white rounded-[2.5rem] overflow-hidden relative shadow-2xl shadow-slate-900/40">
          <div className="absolute top-0 right-0 p-8 text-6xl opacity-10 pointer-events-none">📈</div>
          <h3 className="text-[10px] font-black text-blue-400 uppercase tracking-widest mb-8">Sebaran Kualitas Akademik & Karakter</h3>
          <div className="flex flex-col md:flex-row items-center gap-12">
             {/* Simple Pie Chart Representation */}
             <div className="relative w-40 h-40 flex-shrink-0">
                <div className="absolute inset-0 border-[20px] border-emerald-500 rounded-full clip-path-75"></div>
                <div className="absolute inset-0 border-[20px] border-blue-500 rounded-full clip-path-50"></div>
                <div className="absolute inset-0 border-[20px] border-amber-500 rounded-full clip-path-25"></div>
                <div className="absolute inset-0 flex items-center justify-center flex-col">
                   <span className="text-3xl font-black">🔥</span>
                </div>
             </div>
             
             <div className="flex-1 grid grid-cols-2 gap-6 w-full">
                {[
                  { label: "Luar Biasa (>= 0.8)", val: analytics.distribution.excellent, color: "bg-emerald-400", bg: "bg-emerald-400/10" },
                  { label: "Baik (0.6 - 0.79)", val: analytics.distribution.good, color: "bg-blue-400", bg: "bg-blue-400/10" },
                  { label: "Cukup (0.4 - 0.59)", val: analytics.distribution.average, color: "bg-amber-400", bg: "bg-amber-400/10" },
                  { label: "Perlu Bimbingan (< 0.4)", val: analytics.distribution.needsImprovement, color: "bg-rose-400", bg: "bg-rose-400/10" },
                ].map(item => (
                  <div key={item.label} className={`${item.bg} p-4 rounded-2xl border border-white/10 flex items-center gap-4`}>
                    <div className={`w-3 h-3 rounded-full ${item.color}`} />
                    <div>
                       <p className="text-[8px] font-black opacity-60 uppercase">{item.label}</p>
                       <p className="text-lg font-black">{item.val} Siswa</p>
                    </div>
                  </div>
                ))}
             </div>
          </div>
        </div>

      </div>

      <style jsx>{`
        .clip-path-75 { clip-path: polygon(50% 50%, 50% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 50%); }
        .clip-path-50 { clip-path: polygon(50% 50%, 50% 0%, 100% 0%, 100% 100%, 50% 100%); }
        .clip-path-25 { clip-path: polygon(50% 50%, 50% 0%, 100% 0%, 100% 50%); }
      `}</style>
    </div>
  );
}
