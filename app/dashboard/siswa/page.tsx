"use client";

import { useEffect, useState } from "react";
import { db, auth } from "@/lib/firebase";
import { collection, onSnapshot, doc, getDoc, setDoc, query, where } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { Criterion, StudentScore, calculateSMART, SmartResult } from "@/utils/smart";
import StudentReportModal from "@/components/StudentReportModal";
import CertificateModal from "@/components/CertificateModal";
import { usePeriod } from "@/context/PeriodContext";

export default function SiswaDashboard() {
  const [siswaId, setSiswaId] = useState<string | null>(null);
  const [siswaName, setSiswaName] = useState("");
  const [siswaClass, setSiswaClass] = useState("");
  const [studentClassMap, setStudentClassMap] = useState<Record<string, string>>({});
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scores, setScores] = useState<StudentScore[]>([]);
  const [myScore, setMyScore] = useState<StudentScore | null>(null);
  const [results, setResults] = useState<SmartResult[]>([]);
  const [settings, setSettings] = useState({ schoolName: "", academicYear: "", semester: "", headmasterName: "", headmasterNip: "", headmasterSignature: "", schoolLogo: "" });
  const [homeroomTeacher, setHomeroomTeacher] = useState({ name: "", signatureUrl: "" });
  const { selectedPeriod } = usePeriod();
  const [loading, setLoading] = useState(true);
  const [reportOpen, setReportOpen] = useState(false);
  const [certOpen, setCertOpen] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (!user) return;
      const d = await getDoc(doc(db, "users", user.uid));
      if (d.exists()) {
        const data = d.data();
        setSiswaName(data.name || "Siswa");
        setSiswaId(data.uid || user.uid);
        setSiswaClass((data.kelas || "").trim());
      }
    });
    return () => unsub();
  }, []);

  // 1. Static/Global Listeners (Settings, Criteria, Class Map)
  useEffect(() => {
    const unsubSet = onSnapshot(doc(db, "settings", "general"), (snap) => {
      if (snap.exists()) setSettings(snap.data() as any);
    });

    const unsubC = onSnapshot(collection(db, "criteria"), (snap) => {
      setCriteria(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[]);
    });

    const unsubU = onSnapshot(collection(db, "users"), (snap) => {
      const map: Record<string, string> = {};
      snap.docs.forEach(d => {
        if (d.data().role === "siswa") map[d.id] = (d.data().kelas || "").trim();
      });
      setStudentClassMap(map);
    });

    return () => { unsubSet(); unsubC(); unsubU(); };
  }, []);

  // 2. Period/Class Dependent Listeners (Scores, Wali Kelas)
  useEffect(() => {
    let unsubT = () => {};
    if (siswaClass) {
      unsubT = onSnapshot(query(collection(db, "users"), where("role", "==", "guru"), where("kelas", "==", siswaClass)), (snap) => {
        if (!snap.empty) {
          const tData = snap.docs[0].data();
          setHomeroomTeacher({ name: tData.name || "", signatureUrl: tData.signatureUrl || "" });
        }
      });
    }

    const qS = query(
      collection(db, "scores"),
      where("tahunPelajaran", "==", selectedPeriod.tahunPelajaran),
      where("semester", "==", selectedPeriod.semester)
    );

    const unsubS = onSnapshot(qS, (sSnap) => {
      const data = sSnap.docs.map(d => d.data() as StudentScore);
      setScores(data);
      setLoading(false);
    });

    return () => { unsubT(); unsubS(); };
  }, [selectedPeriod, siswaClass]);

  // 3. Calculation Effect
  useEffect(() => {
    if (criteria.length && scores.length && siswaId) {
      // Map classes to scores for consistent filtering
      const mappedScores = scores.map(s => ({
        ...s,
        kelas: studentClassMap[s.studentId] || ""
      }));

      // Calculate Class
      const classScores = mappedScores.filter(s => s.kelas.trim() === siswaClass.trim());
      const rClass = calculateSMART(criteria, classScores);
      setResults(rClass);

      const mine = mappedScores.find(s => s.studentId === siswaId);
      setMyScore(mine || null);
    }
  }, [criteria, scores, studentClassMap, siswaId, siswaClass]);


  const myResult = results.find(r => r.studentId === siswaId);
  const myRank = myResult ? results.findIndex(r => r.studentId === siswaId) + 1 : null;
  
  // Ranks for certificate
  const myClassRank = results.findIndex(r => r.studentId === siswaId) + 1;

  const totalWeight = criteria.reduce((s, c) => s + c.weight, 0);

  // Calculate Class Average for Comparison
  const classAvgUtilities = criteria.reduce((acc, c) => {
    const studentUtilities = results.map(r => r.utilities[c.id] || 0);
    acc[c.id] = studentUtilities.length > 0 ? studentUtilities.reduce((a, b) => a + b, 0) / studentUtilities.length : 0;
    return acc;
  }, {} as Record<string, number>);

  // AI Insights Logic
  const insights = criteria.map(c => {
    const myU = myResult?.utilities[c.id] || 0;
    const avgU = classAvgUtilities[c.id] || 0;
    const diff = myU - avgU;
    return { name: c.name, diff, utility: myU };
  }).sort((a, b) => a.diff - b.diff); // Focus on most behind average

  const topGap = insights[0];
  const insightText = topGap && topGap.diff < 0 
    ? `Nilai ${topGap.name} kamu masih di bawah rata-rata kelas (${(topGap.diff * 10).toFixed(1)} poin). Tingkatkan kriteria ini untuk mengejar peringkat atas!`
    : "Performa kamu sudah sangat baik dan konsisten di rata-rata kelas. Pertahankan!";

  // Radar Chart calculation
  const radarSize = 200;
  const radarCenter = radarSize / 2;
  const radarRadius = (radarSize / 2) - 20;
  const criteriaCount = criteria.length;

  const getPoints = (utils: Record<string, number>) => {
    return criteria.map((c, i) => {
      const angle = (Math.PI * 2 * i) / criteriaCount - Math.PI / 2;
      const utility = utils[c.id] ?? 0;
      const x = radarCenter + radarRadius * utility * Math.cos(angle);
      const y = radarCenter + radarRadius * utility * Math.sin(angle);
      return `${x},${y}`;
    }).join(" ");
  };

  const radarPoints = getPoints(myResult?.utilities || {});
  const avgPoints = getPoints(classAvgUtilities);

  const radarLabels = criteria.map((c, i) => {
    const angle = (Math.PI * 2 * i) / criteriaCount - Math.PI / 2;
    const x = radarCenter + (radarRadius + 15) * Math.cos(angle);
    const y = radarCenter + (radarRadius + 15) * Math.sin(angle);
    return { name: c.name, x, y };
  });

  const getRankBadge = (r: number) => {
    if (r === 1) return { label: "CHAMPION", color: "bg-amber-400" };
    if (r === 2) return { label: "ELITE", color: "bg-slate-400" };
    if (r === 3) return { label: "PRO", color: "bg-orange-400" };
    return null;
  };

  return (
    <div className="fade-in space-y-8 pb-12">
      {/* Header */}
      <div className="glass-card p-6 bg-gradient-to-r from-blue-50 to-emerald-50 border-l-4 border-l-emerald-500 shadow-sm">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-extrabold text-slate-800">Hai, {siswaName}! 🎓</h1>
            <p className="text-slate-500 text-sm mt-1">
              {settings.schoolName} · TA {settings.academicYear} · Semester {settings.semester}
            </p>
          </div>
          {myRank && getRankBadge(myRank) && (
            <div className={`${getRankBadge(myRank)?.color} text-white px-4 py-1.5 rounded-full text-[10px] font-black tracking-widest animate-pulse shadow-lg`}>
              {getRankBadge(myRank)?.label}
            </div>
          )}
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse glass-card h-48 rounded-xl" />
      ) : !myScore ? (
        <div className="glass-card p-12 text-center text-slate-400">
          <p className="text-5xl mb-4 text-slate-200">📋</p>
          <p className="text-slate-600 font-bold text-lg">Nilai kamu belum diinput oleh Guru.</p>
          <p className="text-sm mt-1 text-slate-400">Hubungi guru wali kelas untuk informasi lebih lanjut.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
          {/* Main Info Columns */}
          <div className="lg:col-span-12 grid grid-cols-1 md:grid-cols-2 gap-8">
            {/* Rank Banner */}
            <div className={`glass-card p-8 flex flex-col items-center justify-center text-center border-2 transition-all ${myRank === 1 ? "border-yellow-400 bg-yellow-400/5 shadow-xl shadow-yellow-100" : (myRank && myRank <= 3) ? "border-blue-400 bg-blue-50/50" : "border-slate-100 bg-white"}`}>

              <div className="text-7xl mb-4 animate-bounce">
                {myRank === 1 ? "🥇" : myRank === 2 ? "🥈" : myRank === 3 ? "🥉" : "🎓"}
              </div>
              <p className="text-slate-400 text-xs font-black uppercase tracking-[0.3em] mb-2">
                Peringkat Kelas {siswaClass}
              </p>
              <div className="relative">
                <span className="text-8xl font-black text-slate-800 tracking-tighter">#{myRank}</span>
                <span className="absolute -top-1 -right-8 text-xs font-bold text-slate-400">/ {results.length}</span>
              </div>
              {myResult && (
                <div className="mt-8 bg-gradient-to-r from-blue-600 via-indigo-600 to-purple-600 px-10 py-4 rounded-3xl text-white font-black text-2xl shadow-xl shadow-blue-200 ring-4 ring-blue-50">
                  <span className="opacity-60 text-[10px] font-black mr-2 uppercase tracking-widest block mb-1">SKOR SMART SISTEM</span>
                  {myResult.finalScore.toFixed(4)}
                </div>
              )}
              <button 
                onClick={() => setReportOpen(true)}
                className="mt-6 flex items-center gap-2 text-xs font-black text-blue-600 hover:text-blue-700 bg-white px-6 py-3 rounded-2xl shadow-sm border border-slate-100 active:scale-95 transition-all w-full justify-center"
              >
                <span>📊</span> Lihat Analisis Raport SPK
              </button>
              
              {myRank && myRank <= 3 && (
                <button 
                  onClick={() => setCertOpen(true)}
                  className="mt-3 flex items-center gap-2 text-xs font-black text-white bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 px-6 py-3 rounded-2xl shadow-lg shadow-amber-100 active:scale-95 transition-all w-full justify-center"
                >
                  <span>📜</span> Unduh Piagam Penghargaan
                </button>
              )}
            </div>

            {/* Radar Chart (The "Wow" Component) */}
            <div className="glass-card p-8 flex flex-col items-center">
              <div className="w-full flex justify-between items-center mb-6">
                <h3 className="font-bold text-slate-400 text-[10px] uppercase tracking-[0.3em]">Performa vs Rata-rata Kelas</h3>
                <div className="flex gap-4">
                   <div className="flex items-center gap-1"><div className="w-2 h-2 bg-blue-600 rounded-full"></div><span className="text-[8px] font-bold text-slate-400">SAYA</span></div>
                   <div className="flex items-center gap-1"><div className="w-2 h-2 bg-slate-300 rounded-full"></div><span className="text-[8px] font-bold text-slate-400">KELAS</span></div>
                </div>
              </div>
              
              <div className="relative w-full aspect-square flex items-center justify-center">
                <svg width={radarSize} height={radarSize} className="overflow-visible">
                  {/* Background Polygons */}
                  {[0.2, 0.4, 0.6, 0.8, 1].map((scale) => {
                    const points = criteria.map((_, i) => {
                      const angle = (Math.PI * 2 * i) / criteriaCount - Math.PI / 2;
                      return `${radarCenter + radarRadius * scale * Math.cos(angle)},${radarCenter + radarRadius * scale * Math.sin(angle)}`;
                    }).join(" ");
                    return <polygon key={scale} points={points} className="fill-none stroke-slate-200 stroke-[0.5]" />;
                  })}
                  
                  {/* Class Average Polygon */}
                  <polygon points={avgPoints} fill="none" className="stroke-slate-300 stroke-1" strokeDasharray="3,3" />
                  
                  {/* Axes */}
                  {criteria.map((_, i) => {
                    const angle = (Math.PI * 2 * i) / criteriaCount - Math.PI / 2;
                    return (
                      <line key={i} x1={radarCenter} y1={radarCenter} 
                        x2={radarCenter + radarRadius * Math.cos(angle)} 
                        y2={radarCenter + radarRadius * Math.sin(angle)} 
                        className="stroke-slate-200 stroke-[0.5]" />
                    );
                  })}
                  {/* Data Polygon */}
                  <polygon points={radarPoints} fill="rgba(37, 99, 235, 0.2)" className="stroke-blue-600 stroke-2" />
                  {/* Labels */}
                  {radarLabels.map((l, i) => (
                    <text key={i} x={l.x} y={l.y} fontSize="8" fontWeight="bold" 
                      className="fill-slate-400" textAnchor="middle" dominantBaseline="middle">
                      {l.name.split(" ")[0]}
                    </text>
                  ))}
                </svg>
              </div>
              <div className="mt-6 p-4 bg-blue-50/50 rounded-2xl border border-blue-100">
                <p className="text-[10px] font-black text-blue-600 uppercase tracking-widest mb-1 flex items-center gap-2">
                  <span>💡 AI INSIGHT</span>
                </p>
                <p className="text-xs text-slate-600 leading-relaxed italic">
                   "{insightText}"
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-5 space-y-6">

            {/* Ranking Dashboard upgraded with badges */}
            <div className="glass-card p-6 overflow-hidden">
              <h3 className="font-bold mb-6 text-slate-400 text-[10px] uppercase tracking-[0.2em]">
                Dashboard Ranking {siswaClass}
              </h3>
              <div className="space-y-3">
                {results.slice(0, 10).map((r, i) => {
                  const badge = getRankBadge(i + 1);
                  const isCurrentSiswa = r.studentId === siswaId;
                  return (
                    <div key={r.studentId}
                      className={`flex items-center gap-4 p-4 rounded-3xl text-sm transition-all duration-300 ${isCurrentSiswa ? "bg-blue-600 text-white shadow-xl shadow-blue-200 scale-[1.03]" : "bg-slate-50 text-slate-600 border border-slate-100"}`}>
                      <span className={`w-8 text-center font-black text-xl ${isCurrentSiswa ? "text-white" : "text-slate-300"}`}>
                        {i + 1}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className={`font-bold truncate ${isCurrentSiswa ? "text-white" : "text-slate-800"}`}>
                            {r.studentName}
                          </span>
                          {badge && (
                            <span className={`${badge.color} text-[7px] font-black text-white px-2 py-0.5 rounded-full shadow-sm`}>
                              {badge.label}
                            </span>
                          )}
                        </div>
                        {isCurrentSiswa && <span className="text-[8px] opacity-60 font-black block mt-1 uppercase tracking-widest">(Profil Kamu)</span>}
                      </div>
                      <span className={`font-black ${isCurrentSiswa ? "text-blue-100" : "text-slate-400"}`}>
                        {r.finalScore.toFixed(4)}
                      </span>
                    </div>
                  );
                })}

                {/* Sticky "You" row if not in top 10 */}
                {myResult && myRank && myRank >= 10 && (
                  <>
                    <div className="flex justify-center py-1">
                      <div className="h-1 w-8 bg-slate-100 rounded-full" />
                    </div>
                    <div className="flex items-center gap-4 p-4 rounded-3xl text-sm bg-blue-600 text-white shadow-xl shadow-blue-200 border-2 border-white/20">
                      <span className="w-8 text-center font-black text-xl text-white">
                        {myRank}
                      </span>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <span className="font-bold truncate text-white">
                            {siswaName}
                          </span>
                          <span className="bg-white/20 text-[7px] font-black text-white px-2 py-0.5 rounded-full">
                            PERINGKAT KAMU
                          </span>
                        </div>
                        <span className="text-[8px] opacity-60 font-black block mt-1 uppercase tracking-widest">(Di Luar 10 Besar)</span>
                      </div>
                      <span className="font-black text-blue-100">
                        {myResult.finalScore.toFixed(4)}
                      </span>
                    </div>
                  </>
                )}
              </div>

            </div>
          </div>

          {/* Details Column */}
          <div className="lg:col-span-7 space-y-6">
            <div className="glass-card p-8">
              <h3 className="font-bold mb-8 text-slate-400 text-[10px] uppercase tracking-[0.3em]">Detail Analisis SMART</h3>
              <div className="space-y-6">
                {criteria.map(c => {
                  const rawScore = myScore.scores ? myScore.scores[c.id] : undefined;
                  const utility = myResult?.utilities[c.id];
                  return (
                    <div key={c.id} className="relative p-6 bg-slate-50/50 border border-slate-100 rounded-3xl hover:bg-white hover:shadow-xl transition-all duration-300 group">
                      <div className="flex justify-between items-start mb-4">
                        <div>
                          <p className="text-sm font-black text-slate-800 group-hover:text-blue-600 transition-colors uppercase tracking-tight">{c.name}</p>
                          <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest mt-1">
                            Bobot: {totalWeight > 0 ? ((c.weight / totalWeight) * 100).toFixed(0) : 0}% 
                          </p>
                        </div>
                        <div className="text-right">
                          {/* <span className={`text-[10px] font-black px-3 py-1 rounded-full border shadow-sm ${c.type === "benefit" ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-rose-50 text-rose-600 border-rose-100"}`}>
                            {c.type === "benefit" ? "MEMBANTU" : "MENGURANGI"}
                          </span> */}
                        </div>
                      </div>
                      
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 items-center">
                        <div>
                          <div className="flex justify-between items-center text-[10px] font-bold text-slate-500 mb-2 uppercase tracking-wide">
                            <span>Efisiensi Kriteria (u<sub>i</sub>)</span>
                            <span className="text-blue-600">{(utility ?? 0).toFixed(4)}</span>
                          </div>
                          <div className="w-full bg-slate-200 rounded-full h-2 overflow-hidden shadow-inner">
                            <div className="bg-gradient-to-r from-blue-500 via-indigo-500 to-emerald-500 h-full transition-all duration-1000 shadow-md"
                              style={{ width: `${utility !== undefined ? utility * 100 : 0}%` }} />
                          </div>
                        </div>
                        <div className="flex items-center justify-end gap-4 p-4 bg-white/50 rounded-2xl border border-slate-100">
                          <div className="text-right">
                            <p className="text-[9px] font-black text-slate-400 uppercase leading-none">Nilai Mentah</p>
                            <p className="text-2xl font-black text-slate-800 leading-tight">{rawScore ?? "—"}</p>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}

      {myScore && myResult && (
        <StudentReportModal 
          isOpen={reportOpen}
          onClose={() => setReportOpen(false)}
          studentId={siswaId || ""}
          studentName={siswaName}
          scores={myScore.scores || {}}
          criteria={criteria}
          settings={{ ...settings, tahunPelajaran: selectedPeriod.tahunPelajaran, semester: selectedPeriod.semester }}
          smartResult={myResult}
          rank={myRank || 0}
          totalStudents={results.length}
          homeroomTeacherName={homeroomTeacher.name}
          teacherSignatureUrl={homeroomTeacher.signatureUrl}
        />
      )}


      {myScore && myResult && (
        <CertificateModal 
          isOpen={certOpen}
          onClose={() => setCertOpen(false)}
          studentData={{
            name: siswaName,
            rank: myRank || 0,
            score: myResult.finalScore,
            className: siswaClass,
            classRank: myClassRank,
            homeroomTeacher: {
              name: homeroomTeacher.name,
              signatureUrl: homeroomTeacher.signatureUrl
            }
          }}
          settings={{
            schoolName: settings.schoolName,
            academicYear: settings.academicYear,
            tahunPelajaran: selectedPeriod.tahunPelajaran,
            semester: selectedPeriod.semester,
            headmasterName: settings.headmasterName,
            headmasterNip: settings.headmasterNip,
            headmasterSignature: settings.headmasterSignature,
            schoolLogo: settings.schoolLogo
          }}
        />
      )}
    </div>
  );
}
