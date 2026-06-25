"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc } from "firebase/firestore";
import { Criterion, StudentScore, calculateSMART, SmartResult } from "@/utils/smart";
import Link from "next/link";

export default function RankingViewer() {
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scores, setScores] = useState<StudentScore[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const [settings, setSettings] = useState({ schoolName: "", academicYear: "", semester: "" });

  useEffect(() => {
    // 1. Fetch Settings
    const unsubSettings = onSnapshot(doc(db, "settings", "general"), (snap) => {
      if (snap.exists()) setSettings(snap.data() as any);
    });

    // 2. Fetch Criteria
    const unsubC = onSnapshot(collection(db, "criteria"), (snap) => {
      setCriteria(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[]);
    });

    // 3. Fetch Users (to get student classes)
    const unsubU = onSnapshot(collection(db, "users"), (uSnap) => {
      const studentClassMap: Record<string, string> = {};
      const classSet = new Set<string>();
      uSnap.docs.forEach(d => {
        const data = d.data();
        if (data.role === "siswa") {
          studentClassMap[d.id] = data.kelas || "Tanpa Kelas";
          if (data.kelas) classSet.add(data.kelas);
        }
      });
      const classArray = Array.from(classSet).sort();
      setClasses(classArray);
      if (classArray.length > 0 && !selectedClass) {
        setSelectedClass(classArray[0]);
      }

      // 4. Fetch Scores
      const unsubS = onSnapshot(collection(db, "scores"), (sSnap) => {
        const data = sSnap.docs.map(d => {
          const s = d.data() as StudentScore;
          return { ...s, kelas: studentClassMap[s.studentId] || "Tanpa Kelas" };
        });
        setScores(data);
        setLoading(false);
      });
      return () => unsubS();
    });

    return () => { unsubSettings(); unsubC(); unsubU(); };
  }, []);

  const filteredScores = scores.filter(s => s.kelas === selectedClass);

  const allResults: SmartResult[] = calculateSMART(criteria, filteredScores);
  
  // LIMIT TO TOP 10
  const results = allResults.slice(0, 10);

  return (
    <div className="min-h-screen bg-slate-50 py-12 px-4 sm:px-6 lg:px-8">
      <div className="max-w-5xl mx-auto space-y-8">
        
        {/* Header Branding */}
        <div className="flex flex-col items-center text-center space-y-4 mb-12">
          <img src="/logo-sekolah.jpg" alt="Logo" className="w-24 h-24 object-contain drop-shadow-xl animate-in zoom-in duration-500" />
          <div className="space-y-1">
            <h1 className="text-3xl font-black text-slate-800 tracking-tight uppercase">Leaderboard Prestasi Siswa</h1>
            <p className="text-slate-500 font-medium">{settings.schoolName || "SMA ISLAM TERPADU ATTAUHID"}</p>
            <p className="text-[10px] font-black text-blue-600 uppercase tracking-[0.3em] bg-blue-50 px-4 py-1 rounded-full inline-block mt-2">
              TA {settings.academicYear} • SEMESTER {settings.semester?.toUpperCase()}
            </p>
          </div>
        </div>

        {/* Filters */}
        <div className="flex flex-col md:flex-row justify-between items-end gap-6 bg-white p-6 rounded-3xl shadow-sm border border-slate-100">
          <div className="w-full md:max-w-xs">
            <label className="block text-[10px] font-black uppercase tracking-widest text-slate-400 mb-2 ml-1">Kategori Peringkat</label>
            <select 
              value={selectedClass}
              onChange={(e) => setSelectedClass(e.target.value)}
              className="w-full bg-slate-50 border-none rounded-2xl px-5 py-3 text-sm font-bold text-slate-700 focus:ring-2 focus:ring-blue-500 transition-all appearance-none cursor-pointer"
            >
              {classes.map(c => (
                <option key={c} value={c}>🏫 Kelas {c}</option>
              ))}
            </select>
          </div>
          <div className="flex gap-3">
             <Link href="/auth/login" className="px-6 py-3 bg-slate-800 text-white text-xs font-black rounded-2xl hover:bg-slate-900 transition-all shadow-lg active:scale-95 uppercase tracking-widest">
               Login Sistem
             </Link>
          </div>
        </div>

        {loading ? (
          <div className="flex flex-col justify-center items-center h-64 gap-4">
             <div className="w-12 h-12 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
             <p className="text-xs font-black text-slate-400 uppercase tracking-widest animate-pulse">Memuat Data Ranking</p>
          </div>
        ) : results.length === 0 ? (
          <div className="glass-card p-20 text-center space-y-4">
             <p className="text-5xl">📊</p>
             <h3 className="text-xl font-bold text-slate-800">Belum Ada Data Tersedia</h3>
             <p className="text-slate-500 text-sm max-w-sm mx-auto font-medium">Data perangkingan belum dipublikasikan atau kriteria penilaian belum diatur oleh admin.</p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="flex items-center justify-between px-4">
               <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest flex items-center gap-2">
                 <span>🏆</span> 
                 Top 10 Kelas {selectedClass || "..."}
               </h3>
               <span className="text-[10px] text-slate-300 font-bold italic">*Pembaruan Otomatis (Real-time)</span>
            </div>

            <div className="bg-white rounded-[2.5rem] shadow-xl shadow-slate-200/50 overflow-hidden border border-slate-100">
              <div className="overflow-x-auto">
                <table className="w-full text-left border-collapse border-none">
                  <thead>
                    <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase text-slate-400 font-black tracking-widest">
                      <th className="p-6">Peringkat</th>
                      <th className="p-6">Profil Siswa</th>
                      <th className="p-6 text-center">Kelas</th>
                      <th className="p-6 text-right">Skor Akhir</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {results.map((r, i) => (
                      <tr key={r.studentId} className={`group hover:bg-blue-50/30 transition-colors duration-300 ${i === 0 ? "bg-amber-50/20" : ""}`}>
                        <td className="p-6">
                           <div className="flex items-center gap-4">
                              <span className={`w-10 h-10 rounded-2xl flex items-center justify-center font-black text-lg shadow-sm
                                ${i === 0 ? "bg-amber-400 text-white shadow-amber-200" : 
                                  i === 1 ? "bg-slate-400 text-white shadow-slate-200" :
                                  i === 2 ? "bg-orange-400 text-white shadow-orange-200" :
                                  "bg-slate-100 text-slate-400"}`}>
                                {i + 1}
                              </span>
                              {i === 0 && <span className="animate-bounce text-xl">👑</span>}
                           </div>
                        </td>
                        <td className="p-6">
                           <div className="flex flex-col">
                              <span className="text-base font-black text-slate-800 group-hover:text-blue-600 transition-colors">{r.studentName}</span>
                              <span className="text-[10px] text-slate-400 font-bold uppercase tracking-tighter mt-0.5">ID: {r.studentId}</span>
                           </div>
                        </td>
                        <td className="p-6 text-center">
                           <span className="inline-block px-4 py-1.5 rounded-full bg-slate-100 text-slate-500 text-[10px] font-black uppercase tracking-widest border border-slate-200">
                             {r.kelas}
                           </span>
                        </td>
                        <td className="p-6 text-right">
                           <div className="flex flex-col items-end">
                              <span className={`text-2xl font-black tabular-nums transition-transform group-hover:scale-110 ${i === 0 ? "text-amber-600" : "text-slate-800"}`}>
                                {r.finalScore.toFixed(4)}
                              </span>
                              <div className="w-16 h-1 bg-slate-100 rounded-full mt-1 overflow-hidden">
                                 <div className="h-full bg-blue-500 rounded-full" style={{ width: `${r.finalScore * 100}%` }} />
                              </div>
                           </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}
        
        {/* Footer Disclaimer */}
        <div className="pt-12 text-center">
           <p className="text-[10px] text-slate-300 font-bold uppercase tracking-[0.2em]">Sistem Penunjang Keputusan © SMA IT ATTAUHID</p>
           <p className="text-[9px] text-slate-300 mt-2 uppercase tracking-widest font-medium">Metode Simple Multi Attribute Rating Technique (SMART)</p>
        </div>
      </div>
    </div>
  );
}
