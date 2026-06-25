"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc, getDoc, query, where } from "firebase/firestore";
import { Criterion, StudentScore, calculateSMART, SmartResult } from "@/utils/smart";

export default function Home() {
  const [topStudent, setTopStudent] = useState<SmartResult | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      try {
        const settingsSnap = await getDoc(doc(db, "settings", "general"));
        if (!settingsSnap.exists()) {
          setLoading(false);
          return;
        }
        const settings = settingsSnap.data() as any;

        const unsubC = onSnapshot(collection(db, "criteria"), (cSnap) => {
          const criteria = cSnap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[];
          
          const qScores = query(
            collection(db, "scores"),
            where("tahunPelajaran", "==", settings.tahunPelajaran),
            where("semester", "==", settings.semester)
          );

          const unsubS = onSnapshot(qScores, (sSnap) => {
            const scores = sSnap.docs.map(d => d.data() as StudentScore);
            const results = calculateSMART(criteria, scores);
            if (results.length > 0) {
              setTopStudent(results[0]);
            }
            setLoading(false);
          });
          return unsubS;
        });
        return unsubC;
      } catch (err) {
        console.error(err);
        setLoading(false);
      }
    };
    fetchData();
  }, []);

  return (
    <div className="min-h-screen flex flex-col items-center pt-20">
      <div className="glass-card p-12 max-w-4xl w-full flex flex-col items-center gap-12 fade-in shadow-2xl shadow-blue-100 bg-white/70">
        <div className="w-24 h-24 rounded-3xl overflow-hidden shadow-lg transform rotate-3 hover:rotate-6 transition-all duration-300 border-4 border-white">
          <img src="/logo-sekolah.jpg" alt="Logo" className="w-full h-full object-cover scale-110" />
        </div>
        
        <div className="space-y-4 text-center">
          <h1 className="text-5xl md:text-6xl font-black tracking-tighter text-slate-800">
            Smart Ranking IT Attauhid
          </h1>
          <p className="text-lg text-slate-500 max-w-2xl mx-auto font-medium">
            Membangun objektivitas dan integritas dalam penentuan prestasi siswa menggunakan metodologi SMART yang akurat.
          </p>
        </div>

        {/* Hall of Fame Section */}
        {!loading && topStudent && (
          <div className="w-full relative py-12 px-8 bg-gradient-to-br from-blue-600 via-indigo-600 to-purple-600 rounded-[3rem] overflow-hidden shadow-2xl shadow-indigo-200 group">
             <div className="absolute top-0 right-0 p-12 text-8xl opacity-10 animate-pulse pointer-events-none group-hover:scale-125 transition-transform duration-700">🏆</div>
             <div className="absolute bottom-0 left-0 p-12 text-8xl opacity-10 animate-bounce pointer-events-none group-hover:scale-125 transition-transform duration-700">✨</div>
             
             <div className="relative flex flex-col items-center text-center">
                <span className="text-[10px] font-black text-white/60 uppercase tracking-[0.4em] mb-4">Membangun Tradisi Juara</span>
                <h2 className="text-white text-3xl font-black mb-1 leading-none">HALL OF FAME</h2>
                <div className="w-20 h-1 bg-white/20 rounded-full mb-8"></div>
                
                <div className="flex flex-col items-center">
                   <div className="w-24 h-24 bg-white/10 backdrop-blur-xl rounded-full flex items-center justify-center text-5xl mb-6 ring-4 ring-white/20 shadow-inner group-hover:rotate-12 transition-all duration-300">
                      🥇
                   </div>
                   <p className="text-white text-4xl font-black tracking-tight mb-2 drop-shadow-md">
                     {topStudent.studentName}
                   </p>
                   <div className="flex items-center gap-3">
                      <span className="bg-white/20 text-white text-[10px] font-black px-4 py-1.5 rounded-full backdrop-blur-md uppercase tracking-widest border border-white/10">
                         JUARA 1 UMUM
                      </span>
                      <span className="text-white/60 text-xs font-bold font-mono">RANK: #1</span>
                   </div>
                </div>

                <div className="mt-8 flex gap-4">
                   <div className="bg-white/5 p-4 rounded-2xl border border-white/10 backdrop-blur-md group-hover:border-white/30 transition-all">
                      <p className="text-[8px] font-bold text-white/40 uppercase mb-1">Status</p>
                      <p className="text-white font-black text-xl leading-none tracking-tighter uppercase">Terverifikasi</p>
                   </div>
                   <div className="bg-white/5 p-4 rounded-2xl border border-white/10 backdrop-blur-md group-hover:border-white/30 transition-all">
                      <p className="text-[8px] font-bold text-white/40 uppercase mb-1">Metode</p>
                      <p className="text-white font-black text-xl leading-none tracking-tighter uppercase">SMART</p>
                   </div>
                </div>
             </div>
          </div>
        )}

        <div className="flex flex-col sm:flex-row gap-6">
          <Link href="/auth/login" className="px-10 py-5 bg-blue-600 hover:bg-blue-700 text-white font-black rounded-3xl shadow-xl shadow-blue-200 transition-all active:scale-95 flex items-center gap-3">
            <span>🚀</span> MASUK SISTEM
          </Link>
          <Link href="/ranking" className="px-10 py-5 bg-white border-2 border-slate-100 hover:border-blue-200 text-slate-800 font-black rounded-3xl shadow-sm transition-all active:scale-95 flex items-center gap-3">
            <span>🏆</span> LIHAT RANKING
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-8 mt-16 w-full max-w-6xl px-4 fade-in pb-20">
        {[
          { title: 'Objektif', desc: 'Sistem perhitungan matematis yang menghilangkan prasangka subjektif dalam penilaian.', icon: '⚖️' },
          { title: 'Akurat', desc: 'Perhitungan skor menggunakan normalisasi kriteria yang tervalidasi secara akademis.', icon: '🎯' },
          { title: 'Inspiratif', desc: 'Memberikan umpan balik langsung kepada siswa untuk terus meningkatkan performa.', icon: '💡' },
        ].map((feature, i) => (
          <div key={i} className="glass-card p-8 bg-white/40 backdrop-blur-sm border border-white/60 rounded-[2.5rem] hover:-translate-y-2 transition-all duration-500 shadow-xl shadow-slate-200/50">
            <div className="text-4xl mb-6">{feature.icon}</div>
            <h3 className="text-xl font-black mb-3 text-slate-800">{feature.title}</h3>
            <p className="text-slate-500 text-sm leading-relaxed font-medium">{feature.desc}</p>
          </div>
        ))}
      </div>
    </div>
  );
}
