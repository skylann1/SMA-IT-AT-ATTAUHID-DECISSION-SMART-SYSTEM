"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc, setDoc, deleteDoc } from "firebase/firestore";
import { Criterion, StudentAssessment } from "@/utils/smart";

export default function AssessmentsManagement() {
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [assessments, setAssessments] = useState<StudentAssessment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState<StudentAssessment>({ studentId: "", studentName: "", scores: {}, tahunPelajaran: "", semester: "" } as any);
  const [isEditing, setIsEditing] = useState(false);

  useEffect(() => {
    const unsubCriteria = onSnapshot(collection(db, "criteria"), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[];
      setCriteria(data);
    });

    const unsubAssessments = onSnapshot(collection(db, "assessments"), (snapshot) => {
      const data = snapshot.docs.map(d => ({ ...d.data() })) as StudentAssessment[];
      setAssessments(data);
      setLoading(false);
    });

    return () => { unsubCriteria(); unsubAssessments(); };
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const studentId = isEditing ? formData.studentId : `std_${Date.now()}`;
    const assessmentData: StudentAssessment = { ...formData, studentId };
    
    await setDoc(doc(db, "assessments", studentId), assessmentData);
    setShowModal(false);
  };

  const openAddModal = () => {
    const initialScores: Record<string, number> = {};
    criteria.forEach(c => initialScores[c.id] = 0);
    setFormData({ studentId: "", studentName: "", scores: initialScores, tahunPelajaran: "", semester: "" } as any);
    setIsEditing(false);
    setShowModal(true);
  };

  const openEditModal = (a: StudentAssessment) => {
    // Ensure all current criteria exist in score dict
    const scores = { ...a.scores };
    criteria.forEach(c => { if (scores[c.id] === undefined) scores[c.id] = 0; });
    setFormData({ ...a, scores });
    setIsEditing(true);
    setShowModal(true);
  };

  const handleDelete = async (studentId: string) => {
    if (confirm("Hapus data nilai siswa ini?")) {
      await deleteDoc(doc(db, "assessments", studentId));
    }
  };

  return (
    <div className="fade-in space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Input Nilai Siswa</h2>
          <p className="text-slate-500 text-sm">Kelola penilaian berdasarkan kriteria SMART.</p>
        </div>
        <button onClick={openAddModal} className="btn-primary py-2 px-4 text-sm" disabled={criteria.length === 0}>
          + Input Nilai Baru
        </button>
      </div>

      {criteria.length === 0 && !loading && (
        <div className="bg-yellow-500/20 border border-yellow-500/50 p-4 rounded-xl text-yellow-200 text-sm">
          Perhatian: Admin belum mengatur Kriteria Penilaian. Harap hubungi Admin untuk mengatur kriteria sebelum menginput nilai!
        </div>
      )}

      {loading ? (
        <div className="animate-pulse bg-slate-50 border border-slate-200 h-64 rounded-xl w-full"></div>
      ) : (
        <div className="glass-card overflow-x-auto">
          <table className="w-full text-left border-collapse whitespace-nowrap">
            <thead>
              <tr className="bg-slate-50 border border-slate-200 border-b border-white/10">
                <th className="p-4 font-semibold text-sm">Nama Siswa</th>
                {criteria.map(c => (
                  <th key={c.id} className="p-4 font-semibold text-sm">{c.name}</th>
                ))}
                <th className="p-4 font-semibold text-sm">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {assessments.map(a => (
                <tr key={a.studentId} className="border-b border-white/5 hover:bg-slate-50 border border-slate-100 transition-colors">
                  <td className="p-4 font-medium">{a.studentName}</td>
                  {criteria.map(c => (
                    <td key={c.id} className="p-4 text-slate-700">{a.scores[c.id] !== undefined ? a.scores[c.id] : "-"}</td>
                  ))}
                  <td className="p-4 flex gap-2">
                    <button onClick={() => openEditModal(a)} className="text-sm bg-slate-50 border border-slate-200 hover:bg-slate-100 border border-slate-300 px-3 py-1 rounded transition-colors">Edit</button>
                    <button onClick={() => handleDelete(a.studentId)} className="text-sm bg-red-500/20 text-red-300 hover:bg-red-500/40 px-3 py-1 rounded transition-colors">Hapus</button>
                  </td>
                </tr>
              ))}
              {assessments.length === 0 && criteria.length > 0 && (
                <tr>
                  <td colSpan={criteria.length + 2} className="p-8 text-center text-slate-500">Belum ada data nilai siswa.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm fade-in overflow-y-auto">
          <div className="glass-card p-6 w-full max-w-lg bg-slate-900 border border-white/20 shadow-2xl my-8">
            <h3 className="text-xl font-bold mb-4">{isEditing ? "Edit Nilai Siswa" : "Input Nilai Siswa"}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-slate-600">Nama Siswa</label>
                <input required type="text" className="input-glass w-full" value={formData.studentName} onChange={e => setFormData({...formData, studentName: e.target.value})} placeholder="Masukkan nama lengkap siswa" />
              </div>
              
              <div className="pt-4 border-t border-white/10 space-y-4">
                <h4 className="font-semibold text-sm text-primary">Nilai Kriteria</h4>
                {criteria.map(c => (
                  <div key={c.id}>
                    <label className="block text-sm font-medium mb-1 text-slate-600">{c.name} {c.type === 'cost' && '(Cost)'}</label>
                    <input 
                      required type="number" step="0.01" className="input-glass w-full" 
                      value={formData.scores[c.id]} 
                      onChange={e => setFormData({...formData, scores: {...formData.scores, [c.id]: Number(e.target.value)}})} 
                    />
                  </div>
                ))}
              </div>

              <div className="flex justify-end gap-3 mt-6 pt-4">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-slate-500 hover:text-slate-800">Batal</button>
                <button type="submit" className="btn-primary py-2 px-4 text-sm">Simpan Nilai</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
