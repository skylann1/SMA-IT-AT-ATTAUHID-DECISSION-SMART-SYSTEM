"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc, setDoc, deleteDoc, serverTimestamp, writeBatch, query, where, getDocs } from "firebase/firestore";
import Pagination from "@/components/Pagination";

interface ClassRecord {
  id: string;
  name: string;
  createdAt?: any;
}

export default function AdminClasses() {
  const [classes, setClasses] = useState<ClassRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [name, setName] = useState("");
  const [isEditing, setIsEditing] = useState(false);
  const [editId, setEditId] = useState("");
  const [oldName, setOldName] = useState("");

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "classes"), (snap) => {
      const data = snap.docs.map(d => ({ id: d.id, ...d.data() } as ClassRecord));
      // sort alphabetically
      data.sort((a, b) => a.name.localeCompare(b.name));
      setClasses(data);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const openAdd = () => {
    setName("");
    setIsEditing(false);
    setEditId("");
    setOldName("");
    setError("");
    setShowModal(true);
  };

  const openEdit = (c: ClassRecord) => {
    setName(c.name);
    setOldName(c.name);
    setEditId(c.id);
    setIsEditing(true);
    setError("");
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) return;
    setSaving(true);
    setError("");
    try {
      const newName = name.trim();
      const newClassId = newName.toLowerCase().replace(/\s+/g, '-').replace(/[^a-z0-9-]/g, '');
      
      if (isEditing) {
        const batch = writeBatch(db);
        
        if (newClassId !== editId) {
          batch.delete(doc(db, "classes", editId));
          batch.set(doc(db, "classes", newClassId), {
            name: newName,
            createdAt: serverTimestamp(),
          });
        } else {
          batch.update(doc(db, "classes", editId), { name: newName });
        }

        if (oldName !== newName) {
          const uSnap = await getDocs(query(collection(db, "users"), where("kelas", "==", oldName)));
          uSnap.docs.forEach(d => {
            batch.update(d.ref, { kelas: newName });
          });

          const sSnap = await getDocs(query(collection(db, "scores"), where("kelas", "==", oldName)));
          sSnap.docs.forEach(d => {
            batch.update(d.ref, { kelas: newName });
          });
        }

        await batch.commit();
      } else {
        await setDoc(doc(db, "classes", newClassId), {
          name: newName,
          createdAt: serverTimestamp(),
        });
      }
      
      setShowModal(false);
      setName("");
      setIsEditing(false);
      setEditId("");
      setOldName("");
    } catch (err: any) {
      setError(err.message || "Gagal menyimpan kelas");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: string, className: string) => {
    if (confirm(`Hapus kelas "${className}"? Catatan: Siswa di kelas ini harus diatur ulang kelasnya secara manual.`)) {
      await deleteDoc(doc(db, "classes", id));
    }
  };

  const totalPages = Math.ceil(classes.length / ITEMS_PER_PAGE);
  const paginatedData = classes.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="relative">
      <div className="fade-in space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">🏫 Manajemen Kelas</h1>
            <p className="text-slate-500 text-sm">Kelola daftar kelas untuk menetapkan siswa</p>
          </div>
          <button onClick={openAdd} className="btn-primary self-start sm:self-auto">+ Tambah Kelas</button>
        </div>

        {/* Table */}
        {loading ? (
          <div className="animate-pulse glass-card h-48 rounded-xl bg-slate-200" />
        ) : (
          <div className="glass-card overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 tracking-wider">
                  <th className="p-4">Nama Kelas</th>
                  <th className="p-4 w-32">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.map(c => (
                  <tr key={c.id} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                    <td className="p-4 font-semibold text-slate-700">{c.name}</td>
                    <td className="p-4 flex gap-2">
                      <button onClick={() => openEdit(c)} className="text-sm bg-slate-100 text-slate-600 hover:bg-slate-200 px-3 py-1 rounded-lg transition-colors border border-slate-200">Edit</button>
                      <button onClick={() => handleDelete(c.id, c.name)} className="text-sm bg-rose-100 text-rose-600 hover:bg-rose-200 px-3 py-1 rounded-lg transition-colors">Hapus</button>
                    </td>
                  </tr>
                ))}
                {paginatedData.length === 0 && (
                  <tr><td colSpan={2} className="p-10 text-center text-slate-400">Belum ada kelas terdaftar.</td></tr>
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

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm">
          <div className="glass-card p-8 w-full max-w-sm bg-white border border-slate-200 shadow-2xl animate-in fade-in zoom-in duration-200">
            <h3 className="text-2xl font-bold mb-6 text-slate-800 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">
              {isEditing ? "Edit Kelas" : "Tambah Kelas"}
            </h3>
            {error && (
              <div className="bg-rose-50 border border-rose-100 text-rose-600 text-sm p-3 rounded-xl mb-6">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">Nama Kelas</label>
                <input required type="text" className="input-glass w-full" value={name} placeholder="Misal: XII-IPA 1"
                  onChange={e => setName(e.target.value)} />
              </div>
              <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} 
                  className="px-5 py-2.5 text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2.5 px-8 text-sm disabled:opacity-50">
                  {saving ? "Menyimpan..." : "Simpan Kelas"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
