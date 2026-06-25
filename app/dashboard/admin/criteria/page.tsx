"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, addDoc, updateDoc, deleteDoc, doc } from "firebase/firestore";
import { Criterion, CriterionType, DEFAULT_CRITERIA } from "@/utils/smart";
import Pagination from "@/components/Pagination";

export default function AdminCriteria() {
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState({ id: "", name: "", weight: 10, type: "benefit" as CriterionType });
  const [seeding, setSeeding] = useState(false);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "criteria"), (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[];
      setCriteria(data);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const isBalanced = totalWeight === 100;

  const handleSeedDefaults = async () => {
    if (!confirm("Ini akan menambahkan 5 kriteria default sesuai sistem. Lanjutkan?")) return;
    setSeeding(true);
    for (const c of DEFAULT_CRITERIA) {
      await addDoc(collection(db, "criteria"), c);
    }
    setSeeding(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (formData.id) {
      await updateDoc(doc(db, "criteria", formData.id), {
        name: formData.name, weight: Number(formData.weight), type: formData.type,
      });
    } else {
      await addDoc(collection(db, "criteria"), {
        name: formData.name, weight: Number(formData.weight), type: formData.type,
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
    if (confirm("Hapus kriteria ini?")) await deleteDoc(doc(db, "criteria", id));
  };

  const totalPages = Math.ceil(criteria.length / ITEMS_PER_PAGE);
  const paginatedData = criteria.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="relative">
      <div className="fade-in space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">⚖️ Kriteria & Bobot SMART</h1>
            <p className="text-slate-500 text-sm">Tentukan kriteria dan bobot untuk perhitungan SMART</p>
          </div>
          <div className="flex gap-2 flex-wrap">
            {criteria.length === 0 && (
              <button onClick={handleSeedDefaults} disabled={seeding}
                className="btn-secondary text-sm py-2 px-4 disabled:opacity-50">
                {seeding ? "Memuat..." : "🌱 Muat Kriteria Default"}
              </button>
            )}
            <button onClick={() => { setFormData({ id: "", name: "", weight: 10, type: "benefit" }); setShowModal(true); }}
              className="btn-primary text-sm py-2 px-4">
              + Tambah Kriteria
            </button>
          </div>
        </div>

        {/* Weight indicator */}
        <div className={`p-4 rounded-xl border text-sm flex items-center gap-3 ${isBalanced ? "bg-emerald-500/10 border-emerald-500/30 text-emerald-700 font-medium" : "bg-amber-500/10 border-amber-500/30 text-amber-700 font-medium"}`}>
          <span className="text-lg">{isBalanced ? "✅" : "⚠️"}</span>
          <div>
            <span className="font-bold">Total Bobot: {totalWeight}</span>
            <span className="ml-2 opacity-70">{isBalanced ? "— Bobot sudah seimbang (= 100)" : `— Perlu ${100 - totalWeight > 0 ? "ditambah" : "dikurangi"} ${Math.abs(100 - totalWeight)} lagi`}</span>
          </div>
        </div>

        {loading ? (
          <div className="animate-pulse glass-card h-64 rounded-xl" />
        ) : (
          <div className="glass-card overflow-hidden">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 tracking-wider font-bold">
                  <th className="p-4">Nama Kriteria</th>
                  <th className="p-4">Bobot (Wj)</th>
                  <th className="p-4 w-40">Normalisasi</th>
                  <th className="p-4">Tipe</th>
                  <th className="p-4">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.map(c => (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                    <td className="p-4 font-semibold text-slate-700">{c.name}</td>
                    <td className="p-4 text-xl font-bold text-slate-800">{c.weight}</td>
                    <td className="p-4">
                      <div className="w-full bg-slate-100 rounded-full h-1.5 mb-1.5 shadow-inner">
                        <div className="bg-gradient-to-r from-blue-500 to-purple-500 h-1.5 rounded-full transition-all duration-1000"
                          style={{ width: `${totalWeight > 0 ? (c.weight / totalWeight) * 100 : 0}%` }} />
                      </div>
                      <span className="text-[10px] font-bold text-slate-400 uppercase tracking-tighter">
                        {totalWeight > 0 ? ((c.weight / totalWeight) * 100).toFixed(1) : 0}%
                        {" "}({totalWeight > 0 ? (c.weight / totalWeight).toFixed(4) : "0.0000"})
                      </span>
                    </td>
                    <td className="p-4">
                      <span className={`px-2 py-1 text-[10px] rounded-full font-bold uppercase border ${c.type === "benefit" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "bg-rose-50 text-rose-600 border-rose-200"}`}>
                        {c.type}
                      </span>
                    </td>
                    <td className="p-4 flex gap-2">
                      <button onClick={() => handleEdit(c)} className="text-sm bg-white border border-slate-200 hover:bg-slate-50 text-slate-600 px-3 py-1 rounded-lg transition-colors">Edit</button>
                      <button onClick={() => handleDelete(c.id)} className="text-sm bg-rose-50 text-rose-600 hover:bg-rose-100 px-3 py-1 rounded-lg transition-colors border border-rose-200">Hapus</button>
                    </td>
                  </tr>
                ))}
                {paginatedData.length === 0 && (
                  <tr><td colSpan={5} className="p-10 text-center text-slate-400">
                    Belum ada kriteria. Klik "Muat Kriteria Default" untuk menggunakan kriteria standar sistem.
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

      {showModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="glass-card p-8 w-full max-w-md bg-white border border-slate-200 shadow-2xl animate-in fade-in zoom-in duration-200">
            <h3 className="text-2xl font-bold mb-6 text-slate-800 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">
              {formData.id ? "Edit Kriteria" : "Tambah Kriteria"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">Nama Kriteria</label>
                <input required type="text" className="input-glass w-full" value={formData.name}
                  onChange={e => setFormData({ ...formData, name: e.target.value })} placeholder="mis. Nilai Akademik" />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">Bobot (integer, total = 100)</label>
                <input required type="number" min="1" max="100" className="input-glass w-full" value={formData.weight}
                  onChange={e => setFormData({ ...formData, weight: Number(e.target.value) })} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">Sifat Kriteria</label>
                <div className="relative">
                  <select className="input-glass w-full appearance-none bg-white" value={formData.type}
                    onChange={e => setFormData({ ...formData, type: e.target.value as CriterionType })}>
                    <option value="benefit">Benefit — Semakin besar semakin baik</option>
                    <option value="cost">Cost — Semakin kecil semakin baik</option>
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} 
                  className="px-5 py-2.5 text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors">
                  Batal
                </button>
                <button type="submit" className="btn-primary py-2.5 px-8 text-sm">
                  Simpan Kriteria
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
