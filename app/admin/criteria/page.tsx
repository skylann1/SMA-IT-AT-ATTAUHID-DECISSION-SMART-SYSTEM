"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from "firebase/firestore";
import { Criterion, CriterionType } from "@/utils/smart";

export default function CriteriaManagement() {
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ id: "", name: "", weight: 10, type: "benefit" as CriterionType });

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "criteria"), (snapshot) => {
      const data = snapshot.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[];
      setCriteria(data);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.id) {
      await updateDoc(doc(db, "criteria", formData.id), {
        name: formData.name,
        weight: Number(formData.weight),
        type: formData.type
      });
    } else {
      await addDoc(collection(db, "criteria"), {
        name: formData.name,
        weight: Number(formData.weight),
        type: formData.type
      });
    }
    setShowModal(false);
    setFormData({ id: "", name: "", weight: 10, type: "benefit" });
  };

  const handleEdit = (c: Criterion) => {
    setFormData(c);
    setShowModal(true);
  };

  const handleDelete = async (id: string) => {
    if (confirm("Hapus kriteria ini?")) {
      await deleteDoc(doc(db, "criteria", id));
    }
  };

  return (
    <div className="fade-in space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold">Manajemen Kriteria (SMART)</h2>
          <p className="text-slate-500 text-sm">Total Bobot Saat Ini: {totalWeight}</p>
        </div>
        <button 
          onClick={() => { setFormData({ id: "", name: "", weight: 10, type: "benefit" }); setShowModal(true); }}
          className="btn-primary py-2 px-4 text-sm"
        >
          + Tambah Kriteria
        </button>
      </div>

      {loading ? (
        <div className="animate-pulse bg-slate-50 border border-slate-200 h-64 rounded-xl w-full"></div>
      ) : (
        <div className="glass-card overflow-hidden">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-50 border border-slate-200 border-b border-white/10">
                <th className="p-4 font-semibold text-sm">Nama Kriteria</th>
                <th className="p-4 font-semibold text-sm">Bobot (Wj)</th>
                <th className="p-4 font-semibold text-sm">Bobot Normalisasi</th>
                <th className="p-4 font-semibold text-sm">Tipe</th>
                <th className="p-4 font-semibold text-sm">Aksi</th>
              </tr>
            </thead>
            <tbody>
              {criteria.map(c => (
                <tr key={c.id} className="border-b border-white/5 hover:bg-slate-50 border border-slate-100 transition-colors">
                  <td className="p-4">{c.name}</td>
                  <td className="p-4">{c.weight}</td>
                  <td className="p-4">
                    <div className="w-full bg-slate-50 border border-slate-200 rounded-full h-2 mb-1">
                      <div className="bg-primary h-2 rounded-full" style={{ width: `${(c.weight / totalWeight) * 100}%` }}></div>
                    </div>
                    <span className="text-xs text-slate-500">{(c.weight / totalWeight).toFixed(3)}</span>
                  </td>
                  <td className="p-4">
                    <span className={`px-2 py-1 text-xs rounded-full font-medium uppercase ${c.type === 'benefit' ? 'bg-emerald-500/20 text-emerald-300' : 'bg-rose-500/20 text-rose-300'}`}>
                      {c.type}
                    </span>
                  </td>
                  <td className="p-4 flex gap-2">
                    <button onClick={() => handleEdit(c)} className="text-sm bg-slate-50 border border-slate-200 hover:bg-slate-100 border border-slate-300 px-3 py-1 rounded transition-colors">Edit</button>
                    <button onClick={() => handleDelete(c.id)} className="text-sm bg-red-500/20 text-red-300 hover:bg-red-500/40 px-3 py-1 rounded transition-colors">Hapus</button>
                  </td>
                </tr>
              ))}
              {criteria.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-8 text-center text-slate-500">Belum ada data kriteria.</td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      )}

      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50 backdrop-blur-sm fade-in">
          <div className="glass-card p-6 w-full max-w-md bg-slate-900 border border-white/20 shadow-2xl">
            <h3 className="text-xl font-bold mb-4">{formData.id ? "Edit Kriteria" : "Tambah Kriteria"}</h3>
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block text-sm font-medium mb-1 text-slate-600">Nama Kriteria</label>
                <input required type="text" className="input-glass w-full" value={formData.name} onChange={e => setFormData({...formData, name: e.target.value})} placeholder="Misal: Nilai Akademik" />
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-slate-600">Bobot (Wj)</label>
                <input required type="number" min="1" max="100" className="input-glass w-full" value={formData.weight} onChange={e => setFormData({...formData, weight: Number(e.target.value)})} />
                <p className="text-xs text-slate-400 mt-1">Gunakan angka integer 1-100</p>
              </div>
              <div>
                <label className="block text-sm font-medium mb-1 text-slate-600">Sifat Kriteria</label>
                <select className="input-glass w-full bg-slate-800" value={formData.type} onChange={e => setFormData({...formData, type: e.target.value as CriterionType})}>
                  <option value="benefit">Benefit (Semakin besar semakin baik)</option>
                  <option value="cost">Cost (Semakin kecil semakin baik)</option>
                </select>
              </div>
              <div className="flex justify-end gap-3 mt-6">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 text-sm text-slate-500 hover:text-slate-800">Batal</button>
                <button type="submit" className="btn-primary py-2 px-4 text-sm">Simpan</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
