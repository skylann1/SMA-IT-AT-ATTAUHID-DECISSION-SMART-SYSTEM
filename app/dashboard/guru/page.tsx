"use client";

import { useEffect, useState } from "react";
import { db, auth } from "@/lib/firebase";
import { collection, onSnapshot } from "firebase/firestore";
import { onAuthStateChanged } from "firebase/auth";
import { Criterion, StudentScore } from "@/utils/smart";
import Link from "next/link";
import StatCard from "@/components/StatCard";
import { uploadToSupabase } from "@/utils/storage";
import Image from "next/image";
import { doc, getDoc, updateDoc, query, where } from "firebase/firestore";
import { calculateSMART, SmartResult } from "@/utils/smart";
import { usePeriod } from "@/context/PeriodContext";

export default function GuruDashboard() {
  const { selectedPeriod } = usePeriod();
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scores, setScores] = useState<StudentScore[]>([]);
  const [guruName, setGuruName] = useState("");
  const [guruClass, setGuruClass] = useState("");
  const [guruSignature, setGuruSignature] = useState("");
  const [results, setResults] = useState<SmartResult[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingSig, setUploadingSig] = useState(false);

  useEffect(() => {
    const unsub = onAuthStateChanged(auth, async (user) => {
      if (user) {
        const d = await getDoc(doc(db, "users", user.uid));
        if (d.exists()) {
          setGuruName(d.data().name || "Guru");
          setGuruClass(d.data().kelas || "");
          setGuruSignature(d.data().signatureUrl || "");
        }
      }
    });
    return () => unsub();
  }, []);

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !auth.currentUser) return;

    setUploadingSig(true);
    try {
      const url = await uploadToSupabase(file, "images", `signatures/teacher-${auth.currentUser.uid}-${Date.now()}`);
      await updateDoc(doc(db, "users", auth.currentUser.uid), {
        signatureUrl: url
      });
      setGuruSignature(url);
      alert("Tanda tangan berhasil diperbarui!");
    } catch (err) {
      console.error(err);
      alert("Gagal mengunggah tanda tangan.");
    } finally {
      setUploadingSig(false);
    }
  };

  useEffect(() => {
    const unsubC = onSnapshot(collection(db, "criteria"), (snap) => {
      setCriteria(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[]);
    });

    if (!selectedPeriod.tahunPelajaran) return;

    const qScores = query(
      collection(db, "scores"),
      where("tahunPelajaran", "==", selectedPeriod.tahunPelajaran),
      where("semester", "==", selectedPeriod.semester)
    );

    const unsubS = onSnapshot(qScores, (snap) => {
      const allScores = snap.docs.map(d => d.data() as StudentScore);
      setScores(allScores);
      setLoading(false);
    });

    return () => { unsubC(); unsubS(); };
  }, [selectedPeriod]);

  const classScores = scores.filter(s => s.kelas === guruClass);

  useEffect(() => {
    if (criteria.length && classScores.length && guruClass) {
      const r = calculateSMART(criteria, classScores);
      setResults(r);
    }
  }, [criteria, classScores, guruClass]);

  const totalWeight = criteria.reduce((s, c) => s + c.weight, 0);

  // Count how many students have ALL criteria filled
  const completeCount = classScores.filter(s =>
    criteria.every(c => s.scores && s.scores[c.id] !== undefined)
  ).length;

  const completionPct = classScores.length > 0
    ? Math.round((completeCount / classScores.length) * 100)
    : 0;

  return (
    <div className="fade-in space-y-6">
      {/* Header Profile */}
      <div className="flex flex-col md:flex-row gap-6">
        <div className="glass-card p-6 md:p-10 flex-1 relative overflow-hidden group">
          <div className="absolute top-0 right-0 w-64 h-64 bg-blue-500/10 rounded-full blur-3xl -mr-20 -mt-20 pointer-events-none group-hover:bg-blue-500/20 transition-all duration-700" />
          <h1 className="text-3xl font-black text-slate-800 mb-2 tracking-tight">Selamat Datang, Guru!</h1>
          <p className="text-slate-500 max-w-md leading-relaxed">
            Kelola penilaian kelas <span className="font-bold text-blue-600 bg-blue-50 px-2 py-0.5 rounded">{guruClass || "..."}</span> Anda dan pastikan semua nilai sudah diinput untuk periode aktif.
          </p>
        </div>
        
        {/* Teacher Signature Profile */}
        <div className="glass-card p-6 flex flex-col items-center gap-4 border border-blue-500/20 w-full md:w-80">
            <h3 className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Tanda Tangan Saya</h3>
            <div className="relative w-full h-20 bg-white/50 rounded-2xl border border-dashed border-slate-200 flex items-center justify-center overflow-hidden">
                {guruSignature ? (
                  <Image src={guruSignature} alt="Teacher Signature" fill className="object-contain p-2" />
                ) : (
                  <span className="text-[8px] text-slate-300 font-bold uppercase tracking-tighter">Belum Ada Tanda Tangan</span>
                )}
                {uploadingSig && <div className="absolute inset-0 bg-white/80 flex items-center justify-center"><div className="w-5 h-5 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div></div>}
            </div>
            <label className="w-full">
                <input type="file" accept="image/*" className="hidden" onChange={handleSignatureUpload} disabled={uploadingSig} />
                <span className="block text-center text-[10px] font-black text-blue-600 uppercase tracking-widest bg-white border border-blue-100 hover:bg-blue-50 px-4 py-2.5 rounded-xl transition-all cursor-pointer">
                   {uploadingSig ? "Proses..." : guruSignature ? "Ganti Tanda Tangan" : "Unggah Tanda Tangan"}
                </span>
            </label>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <StatCard title="Total Siswa Dinilai" value={classScores.length} icon="🎓" color="blue" />
        <StatCard title="Nilai Lengkap" value={completeCount} subtitle={`${completionPct}% complete`} icon="✅" color="green" />
        <StatCard title="Kriteria Aktif" value={criteria.length} icon="⚖️" color="purple" />
      </div>

      {/* Completion bar */}
      {classScores.length > 0 && (
        <div className="glass-card p-5">
          <div className="flex justify-between text-sm mb-2">
            <span className="font-medium">Progress Pengisian Nilai</span>
            <span className="text-slate-500">{completeCount} / {classScores.length} siswa</span>
          </div>
          <div className="w-full bg-slate-50 border border-slate-200 rounded-full h-3">
            <div className="bg-gradient-to-r from-blue-500 to-cyan-500 h-3 rounded-full transition-all duration-500"
              style={{ width: `${completionPct}%` }} />
          </div>
        </div>
      )}

      {/* Row of Ranking & Criteria */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
        {/* Top Ranking Kelas Saya */}
        <div className="glass-card p-6 border-l-4 border-l-blue-500 overflow-hidden">
          <div className="flex justify-between items-center mb-6">
            <h3 className="font-bold text-slate-400 text-[10px] uppercase tracking-[0.2em]">Peringkat Teratas: Kelas {guruClass || "..."}</h3>
            <span className="text-[10px] font-black text-blue-600 bg-blue-50 px-2 py-1 rounded">{selectedPeriod.tahunPelajaran} {selectedPeriod.semester}</span>
          </div>

          <div className="space-y-3">
            {results.slice(0, 5).map((r, i) => (
              <div key={r.studentId} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-xl hover:border-blue-200 transition-all">
                <div className="flex items-center gap-4">
                  <span className={`w-6 h-6 rounded-full flex items-center justify-center font-black text-xs ${i === 0 ? "bg-amber-400 text-white" : i === 1 ? "bg-slate-300 text-slate-600" : i === 2 ? "bg-orange-300 text-white" : "bg-white text-slate-400"}`}>
                    {i + 1}
                  </span>
                  <p className="text-sm font-bold text-slate-800">{r.studentName}</p>
                </div>
                <span className="text-xs font-black text-blue-600">{r.finalScore.toFixed(4)}</span>
              </div>
            ))}
            {results.length === 0 && !loading && (
              <p className="text-center py-6 text-slate-300 text-xs italic">Belum ada hasil ranking untuk periode ini.</p>
            )}
          </div>
          <Link href="/dashboard/guru/ranking" className="mt-6 block text-center text-[10px] font-black text-blue-600 hover:text-blue-700 uppercase tracking-widest bg-blue-50 py-3 rounded-xl transition-all">
             Lihat Ranking Lengkap
          </Link>
        </div>

        {/* Criteria overview */}
        <div className="glass-card p-6 border-l-4 border-l-purple-500">
          <h3 className="font-bold mb-3 text-slate-600 text-sm uppercase tracking-wider">Kriteria Penilaian</h3>
          <div className="space-y-2">
            {criteria.map(c => (
              <div key={c.id} className="flex items-center justify-between p-3 bg-slate-50 border border-slate-100 rounded-xl">
                <span className="text-sm font-medium">{c.name}</span>
                <div className="flex items-center gap-2">
                  <span className="text-xs text-slate-400">Bobot {totalWeight > 0 ? ((c.weight / totalWeight) * 100).toFixed(0) : 0}%</span>
                  <span className={`text-[9px] font-black px-2 py-0.5 rounded uppercase ${c.type === "benefit" ? "bg-emerald-100 text-emerald-700" : "bg-rose-100 text-rose-700"}`}>
                    {c.type}
                  </span>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {criteria.length === 0 && !loading && (
        <div className="bg-amber-500/10 border border-amber-500/30 p-4 rounded-xl text-amber-300 text-sm">
          ⚠️ Admin belum mengatur kriteria penilaian. Hubungi Admin sebelum menginput nilai.
        </div>
      )}

      <Link href="/dashboard/guru/assessments" className="btn-primary inline-flex items-center gap-2 text-sm">
        📝 Input / Kelola Nilai Siswa
      </Link>
    </div>
  );
}
