"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot } from "firebase/firestore";
import { Criterion, StudentScore } from "@/utils/smart";
import Pagination from "@/components/Pagination";

export default function AdminAssessments() {
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scores, setScores] = useState<StudentScore[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    const unsubC = onSnapshot(collection(db, "criteria"), (snap) => {
      setCriteria(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[]);
    });
    const unsubS = onSnapshot(collection(db, "scores"), (snap) => {
      setScores(snap.docs.map(d => d.data()) as StudentScore[]);
      setLoading(false);
    });
    return () => { unsubC(); unsubS(); };
  }, []);

  const filtered = scores.filter(s =>
    s.studentName.toLowerCase().includes(search.toLowerCase())
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [search]);

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginatedData = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="fade-in space-y-6">
      <div>
        <h1 className="text-2xl font-bold">📋 Monitor Nilai Siswa</h1>
        <p className="text-slate-500 text-sm">Semua data nilai yang diinput oleh Guru</p>
      </div>

      <div className="flex gap-3 items-center">
        <input type="text" placeholder="Cari nama siswa..."
          className="input-glass flex-1 max-w-sm" value={search}
          onChange={e => setSearch(e.target.value)} />
        <span className="text-sm text-slate-500">{filtered.length} siswa</span>
      </div>

      {criteria.length === 0 && !loading && (
        <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl text-amber-300 text-sm">
          ⚠️ Belum ada kriteria. Harap atur kriteria terlebih dahulu di menu Kriteria & Bobot.
        </div>
      )}

      {loading ? (
        <div className="animate-pulse glass-card h-64 rounded-xl" />
      ) : (
        <div className="glass-card overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 border border-slate-200 border-b border-white/10 text-xs uppercase text-slate-500 tracking-wider">
                <th className="p-4">Nama Siswa</th>
                {criteria.map(c => (
                  <th key={c.id} className="p-4">{c.name}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginatedData.map(s => (
                <tr key={s.studentId} className="border-b border-white/5 hover:bg-slate-50 border border-slate-100 transition-colors">
                  <td className="p-4 font-medium">{s.studentName}</td>
                  {criteria.map(c => (
                    <td key={c.id} className="p-4 text-slate-600">
                      {s.scores && s.scores[c.id] !== undefined ? s.scores[c.id] : <span className="text-slate-800/30">—</span>}
                    </td>
                  ))}
                </tr>
              ))}
              {paginatedData.length === 0 && (
                <tr><td colSpan={criteria.length + 1} className="p-10 text-center text-slate-400">
                  Belum ada data nilai siswa.
                </td></tr>
              )}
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
  );
}
