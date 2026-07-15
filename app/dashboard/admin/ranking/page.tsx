"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc, query, where } from "firebase/firestore";
import { Criterion, StudentScore, calculateSMART, SmartResult } from "@/utils/smart";
import CertificateModal from "@/components/CertificateModal";
import StudentReportModal from "@/components/StudentReportModal";
import { usePeriod } from "@/context/PeriodContext";
import Pagination from "@/components/Pagination";

export default function AdminRanking() {
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scores, setScores] = useState<(StudentScore & { kelas?: string })[]>([]);
  const [classes, setClasses] = useState<string[]>([]);
  const [waliKelasMap, setWaliKelasMap] = useState<Record<string, { name: string, signatureUrl: string }>>({});
  const [selectedClass, setSelectedClass] = useState<string>("");
  const [loading, setLoading] = useState(true);
  const { selectedPeriod } = usePeriod();
  const [settings, setSettings] = useState({ schoolName: "", academicYear: "", tahunPelajaran: "", semester: "" });
  const [studentMap, setStudentMap] = useState<Record<string, string>>({});

  const [certModal, setCertModal] = useState<{ open: boolean, student: any }>({ open: false, student: null });
  const [reportModal, setReportModal] = useState<{ open: boolean, student: any }>({ open: false, student: null });

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  // 1. Static Listeners (Settings, Criteria, Users Mapping)
  useEffect(() => {
    const unsubSettings = onSnapshot(doc(db, "settings", "general"), (snap) => {
      if (snap.exists()) setSettings(snap.data() as any);
    });

    const unsubC = onSnapshot(collection(db, "criteria"), (snap) => {
      setCriteria(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[]);
    });

    const unsubU = onSnapshot(collection(db, "users"), (uSnap) => {
      const sMap: Record<string, string> = {};
      const tMap: Record<string, { name: string, signatureUrl: string }> = {};
      const classSet = new Set<string>();
      
      uSnap.docs.forEach(d => {
        const data = d.data();
        if (data.role === "siswa") {
          sMap[d.id] = data.kelas || "Tanpa Kelas";
          if (data.kelas) classSet.add(data.kelas);
        }
        if (data.role === "guru" && data.kelas) {
          tMap[data.kelas] = {
            name: data.name || "None",
            signatureUrl: data.signatureUrl || ""
          };
        }
      });
      const classArray = Array.from(classSet).sort();
      setClasses(classArray);
      if (classArray.length > 0 && !selectedClass) {
        setSelectedClass(classArray[0]);
      }
      setWaliKelasMap(tMap);
      setStudentMap(sMap);
    });

    return () => { unsubSettings(); unsubC(); unsubU(); };
  }, [selectedClass]);

  // 2. Period Dependent Listeners (Scores)
  useEffect(() => {
    if (!selectedPeriod.tahunPelajaran) return;
    
    const unsubS = onSnapshot(collection(db, "scores"), (sSnap) => {
      const allScores = sSnap.docs.map(d => d.data() as StudentScore);
      const currentScores = allScores.filter(s => 
        (!s.tahunPelajaran) || 
        (s.tahunPelajaran === selectedPeriod.tahunPelajaran && s.semester === selectedPeriod.semester)
      );
      setScores(currentScores);
      setLoading(false);
    });

    return () => unsubS();
  }, [selectedPeriod]);

  // 3. Calculation & Deduplication Logic
  const processedScores = scores.reduce((acc, curr) => {
    // Deduplicate: If student already exists, keep the most recently updated one
    const existing = acc.find(s => s.studentId === curr.studentId);
    if (!existing) {
      acc.push({ ...curr, kelas: studentMap[curr.studentId] || "Tanpa Kelas" });
    } else {
      const existingTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
      const currTime = curr.updatedAt ? new Date(curr.updatedAt).getTime() : 0;
      if (currTime > existingTime) {
        const idx = acc.indexOf(existing);
        acc[idx] = { ...curr, kelas: studentMap[curr.studentId] || "Tanpa Kelas" };
      }
    }
    return acc;
  }, [] as (StudentScore & { kelas: string })[]);

  const filteredScores = processedScores.filter(s => s.kelas === selectedClass);

  const results: SmartResult[] = calculateSMART(criteria, filteredScores);

  const totalWeight = criteria.reduce((s, c) => s + c.weight, 0);

  useEffect(() => {
    setCurrentPage(1);
  }, [selectedClass]);

  const totalPages = Math.ceil(results.length / ITEMS_PER_PAGE);
  const paginatedResults = results.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  const medalIcon = (i: number) => i === 0 ? "🥇" : i === 1 ? "🥈" : i === 2 ? "🥉" : `${i + 1}`;

  return (
    <div className="relative">
      <div className="fade-in space-y-6">
        <div className="flex justify-between items-start sm:items-center flex-col sm:flex-row gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">🏆 Hasil Ranking SMART</h1>
          </div>
        </div>
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4 no-print">
          <div className="flex-1 max-w-sm">
            <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">Filter Berdasarkan Kelas</label>
            <select 
              className="input-glass w-full bg-white appearance-none" 
              value={selectedClass} 
              onChange={e => setSelectedClass(e.target.value)}
            >
              {classes.map(c => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-3">
            <div className="text-right hidden sm:block">
              <p className="text-[10px] font-bold text-slate-400 uppercase tracking-widest leading-none">Menampilkan data</p>
              <p className="text-sm font-black text-blue-600">Kelas {selectedClass || "..."}</p>
            </div>
            <button onClick={() => window.print()} className="btn-secondary flex items-center gap-2 shadow-sm py-2.5 px-6 border border-slate-200">
              <span>🖨️</span> Cetak Laporan
            </button>
          </div>
        </div>

        {/* List */}
        {loading ? (
          <div className="flex justify-center items-center h-64">
            <div className="w-10 h-10 border-4 border-blue-500 border-t-transparent rounded-full animate-spin" />
          </div>
        ) : (
          <div className="glass-card overflow-x-auto print:shadow-none print:border-none">
            <table className="w-full text-left border-collapse whitespace-nowrap">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 tracking-wider">
                  <th className="p-4">Rank</th>
                  <th className="p-4">Nama Siswa</th>
                  <th className="p-4 text-center">Kelas</th>
                  <th className="p-4 text-right text-slate-700 font-bold">Skor Akhir</th>
                  <th className="p-4 text-center no-print">Sertifikat</th>
                </tr>
              </thead>
              <tbody className="print:hidden">
                {paginatedResults.map((r, localIdx) => {
                  const idx = (currentPage - 1) * ITEMS_PER_PAGE + localIdx;
                  return (
                    <tr key={r.studentId}
                      className={`border-b border-slate-100 transition-colors hover:bg-slate-50/50 ${idx === 0 ? "bg-amber-50/30" : ""}`}>
                      <td className="p-4 text-xl font-black">{medalIcon(idx)}</td>
                      <td className="p-4">
                      <p className="font-bold text-slate-800">{r.studentName}</p>
                    </td>
                    <td className="p-4 text-center">
                      <span className="text-xs font-bold text-slate-500 bg-slate-100 px-3 py-1 rounded-full">
                        {processedScores.find(s => s.studentId === r.studentId)?.kelas}
                      </span>
                    </td>
                    <td className="p-4 text-right">
                      <span className={`inline-block px-4 py-1.5 rounded-xl text-white font-black text-sm shadow-md
                        ${idx === 0 ? "bg-gradient-to-br from-yellow-400 to-amber-600" :
                          idx === 1 ? "bg-gradient-to-br from-slate-400 to-slate-600" :
                          idx === 2 ? "bg-gradient-to-br from-orange-400 to-amber-700" :
                          "bg-gradient-to-br from-blue-500 to-indigo-600"}`}>
                        {r.finalScore.toFixed(4)}
                      </span>
                    </td>
                    <td className="p-4 text-center no-print">
                        <div className="flex flex-col gap-2 scale-90">
                          {idx < 3 && (
                            <button 
                              onClick={() => setCertModal({ open: true, student: r })}
                              className="text-[9px] font-black uppercase tracking-widest bg-white border-2 border-amber-200 text-amber-600 px-3 py-1.5 rounded-xl hover:bg-amber-400 hover:text-white transition-all shadow-sm"
                            >
                              📜 Piagam
                            </button>
                          )}
                          <button 
                            onClick={() => setReportModal({ open: true, student: r })}
                            className="text-[9px] font-black uppercase tracking-widest bg-white border-2 border-blue-100 text-blue-600 px-3 py-1.5 rounded-xl hover:bg-blue-500 hover:text-white transition-all shadow-sm"
                          >
                            📊 Raport SPK
                          </button>
                        </div>
                    </td>
                  </tr>
                )})}
                {paginatedResults.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-10 text-center text-slate-400 text-sm">
                      Belum ada data ranking untuk periode ini.
                    </td>
                  </tr>
                )}
              </tbody>
              <tbody className="hidden print:!table-row-group">
                {results.map((r, idx) => (
                    <tr key={r.studentId} className="border-b border-slate-100">
                      <td className="p-4 font-black">{idx + 1}</td>
                      <td className="p-4 font-bold text-slate-800">{r.studentName}</td>
                      <td className="p-4 text-center">{processedScores.find(s => s.studentId === r.studentId)?.kelas || ""}</td>
                      <td className="p-4 text-right font-black">{r.finalScore.toFixed(4)}</td>
                    </tr>
                ))}
              </tbody>
            </table>
            <Pagination 
              currentPage={currentPage} 
              totalPages={totalPages} 
              onPageChange={setCurrentPage} 
            />
          </div>
        )}
      </div>

      {certModal.student && (
        <CertificateModal
          isOpen={certModal.open}
          onClose={() => setCertModal({ open: false, student: null })}
          studentData={{
            name: certModal.student.studentName,
            rank: results.findIndex(r => r.studentId === certModal.student.studentId) + 1,
            score: certModal.student.finalScore,
            className: processedScores.find(s => s.studentId === certModal.student.studentId)?.kelas || "",
            homeroomTeacher: {
              name: waliKelasMap[processedScores.find(s => s.studentId === certModal.student.studentId)?.kelas || ""]?.name || ".........................",
              signatureUrl: waliKelasMap[processedScores.find(s => s.studentId === certModal.student.studentId)?.kelas || ""]?.signatureUrl || ""
            }
          }}
          settings={settings as any}
        />
      )}

      {reportModal.student && (
        <StudentReportModal
          isOpen={reportModal.open}
          onClose={() => setReportModal({ open: false, student: null })}
          studentId={reportModal.student.studentId}
          studentName={reportModal.student.studentName}
          scores={processedScores.find(s => s.studentId === reportModal.student.studentId)?.scores || {}}
          criteria={criteria}
          settings={{ ...settings, tahunPelajaran: selectedPeriod.tahunPelajaran, semester: selectedPeriod.semester }}
          smartResult={reportModal.student}
          rank={results.findIndex(r => r.studentId === reportModal.student!.studentId) + 1}
          totalStudents={results.length}
          homeroomTeacherName={waliKelasMap[processedScores.find(s => s.studentId === reportModal.student.studentId)?.kelas || ""]?.name || ""}
          teacherSignatureUrl={waliKelasMap[processedScores.find(s => s.studentId === reportModal.student.studentId)?.kelas || ""]?.signatureUrl || ""}
        />
      )}

    </div>
  );
}
