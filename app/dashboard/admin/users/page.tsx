"use client";

import { useEffect, useState } from "react";
import { initializeApp, deleteApp } from "firebase/app";
import { firebaseConfig, db } from "@/lib/firebase";
import { collection, onSnapshot, doc, setDoc, updateDoc, deleteDoc, serverTimestamp } from "firebase/firestore";
import { createUserWithEmailAndPassword, getAuth, signOut, sendPasswordResetEmail, signInWithEmailAndPassword, updatePassword } from "firebase/auth";
import { useRef } from "react";
import Pagination from "@/components/Pagination";

interface UserRecord {
  uid: string;
  name: string;
  email: string;
  role: "admin" | "guru" | "siswa";
  nis?: string;
  kelas?: string;
  password?: string;
  createdAt?: string;
}

const emptyForm: Omit<UserRecord, "uid" | "createdAt"> & { password: string } = {
  name: "", email: "", role: "siswa", nis: "", kelas: "", password: "",
};

export default function AdminUsers() {
  const [users, setUsers] = useState<UserRecord[]>([]);
  const [classes, setClasses] = useState<{id: string, name: string}[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [isEditing, setIsEditing] = useState(false);
  const [form, setForm] = useState({ ...emptyForm });
  const [editUid, setEditUid] = useState("");
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState<"all" | "guru" | "siswa">("all");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [importProgress, setImportProgress] = useState({ current: 0, total: 0 });

  // Pagination state
  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => {
      const data = snap.docs
        .map(d => ({ uid: d.id, ...d.data() } as UserRecord))
        .filter(u => u.role !== "admin");
      setUsers(data);
      setLoading(false);
    });

    const unsubClasses = onSnapshot(collection(db, "classes"), (snap) => {
      const cls = snap.docs.map(d => ({ id: d.id, name: d.data().name }));
      cls.sort((a, b) => a.name.localeCompare(b.name));
      setClasses(cls);
    });

    return () => { unsubUsers(); unsubClasses(); };
  }, []);

  const filtered = users.filter(u => {
    const matchRole = filterRole === "all" || u.role === filterRole;
    const matchSearch = u.name.toLowerCase().includes(search.toLowerCase()) ||
      u.email.toLowerCase().includes(search.toLowerCase());
    return matchRole && matchSearch;
  });

  const totalPages = Math.ceil(filtered.length / ITEMS_PER_PAGE);
  const paginatedData = filtered.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  // Reset page when filter/search changes
  useEffect(() => {
    setCurrentPage(1);
  }, [search, filterRole]);

  const openAdd = () => {
    setForm({ ...emptyForm });
    setIsEditing(false);
    setError("");
    setShowModal(true);
  };

  const openEdit = (u: UserRecord) => {
    setForm({ name: u.name, email: u.email, role: u.role, nis: u.nis || "", kelas: u.kelas || "", password: "" });
    setEditUid(u.uid);
    setIsEditing(true);
    setError("");
    setShowModal(true);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setError("");
    let secondaryApp;
    try {
      if (isEditing) {
        const currentRecord = users.find(u => u.uid === editUid);
        let oldPassword = currentRecord?.password;

        if (form.password) {
          if (!oldPassword) {
            const typedOldPassword = window.prompt(
              `Password saat ini untuk "${form.email}" tidak tercatat di database (pengguna lama).\n\nSilakan masukkan password saat ini agar sistem dapat mengubahnya:`
            );
            if (!typedOldPassword) {
              throw new Error("Password saat ini diperlukan untuk mengubah password pengguna lama.");
            }
            oldPassword = typedOldPassword;
          }

          // Initialize secondary app to login as the user
          const secondaryAppName = `UpdatePassword-${Date.now()}`;
          secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
          const secondaryAuth = getAuth(secondaryApp);
          
          // Sign in as the user
          const userCred = await signInWithEmailAndPassword(secondaryAuth, form.email, oldPassword);
          // Update password
          await updatePassword(userCred.user, form.password);
          
          // Sign out
          await signOut(secondaryAuth);
        }

        const updateData: any = {
          name: form.name,
          role: form.role,
          nis: form.nis,
          kelas: form.kelas,
        };
        if (form.password) {
          updateData.password = form.password;
        }

        await updateDoc(doc(db, "users", editUid), updateData);
      } else {
        // Create secondary app to avoid logging out the admin
        const secondaryAppName = `SecondaryApp-${Date.now()}`;
        secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
        const secondaryAuth = getAuth(secondaryApp);
        
        const cred = await createUserWithEmailAndPassword(secondaryAuth, form.email, form.password);
        
        await setDoc(doc(db, "users", cred.user.uid), {
          name: form.name,
          email: form.email,
          role: form.role,
          nis: form.nis,
          kelas: form.kelas,
          password: form.password,
          createdAt: serverTimestamp(),
        });

        // Sign out from secondary app and delete it
        await signOut(secondaryAuth);
      }
      setShowModal(false);
    } catch (err: unknown) {
      console.error(err);
      setError(err instanceof Error ? err.message : "Terjadi kesalahan");
    } finally {
      if (secondaryApp) {
        await deleteApp(secondaryApp);
      }
      setSaving(false);
    }
  };

  const handleDelete = async (uid: string, name: string) => {
    if (confirm(`Hapus pengguna "${name}"? Akun Firebase Auth tidak akan dihapus otomatis.`)) {
      await deleteDoc(doc(db, "users", uid));
    }
  };

  const handleResetPassword = async (email: string) => {
    try {
      await sendPasswordResetEmail(getAuth(), email);
      alert(`Email reset password telah dikirim ke ${email}`);
    } catch (err: any) {
      alert("Gagal mengirim email reset password: " + err.message);
    }
  };

  const handleBulkImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.name.endsWith('.xls') || file.name.endsWith('.xlsx')) {
      alert("Format tidak didukung! Harap simpan file Excel Anda sebagai CSV (.csv) terlebih dahulu (File > Save As > CSV).");
      if (fileInputRef.current) fileInputRef.current.value = "";
      return;
    }

    setSaving(true);
    setError("");
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      // Gunakan regex \r?\n untuk mendukung format newline windows dan mac/linux
      const lines = text.split(/\r?\n/).map(l => l.trim()).filter(l => l.length > 0);
      const dataRows = lines.slice(1);
      
      setImportProgress({ current: 0, total: dataRows.length });

      let successCount = 0;
      let failCount = 0;

      for (let i = 0; i < dataRows.length; i++) {
        const row = dataRows[i];
        // Dukung pemisah koma (Standar) atau titik koma (Excel Indonesia)
        let cols = row.split(",");
        if (cols.length < 4 && row.includes(";")) {
          cols = row.split(";");
        }

        const name = cols[0]?.trim();
        const nis = cols[1]?.trim();
        const kelas = cols[2]?.trim();
        const birthday = cols[3]?.trim();
        
        if (!name || !nis || !birthday) {
          console.error("Baris tidak valid, pastikan ada Nama, NIS, dan Tanggal Lahir:", row);
          failCount++;
          continue;
        }

        const email = `${nis}@it-attauhid.sch.id`;
        const password = birthday; // User requested birthday as password

        let secondaryApp;
        try {
          const secondaryAppName = `Bulk-${Date.now()}-${i}`;
          secondaryApp = initializeApp(firebaseConfig, secondaryAppName);
          const secondaryAuth = getAuth(secondaryApp);
          
          const cred = await createUserWithEmailAndPassword(secondaryAuth, email, password);
          
          await setDoc(doc(db, "users", cred.user.uid), {
            name,
            email,
            role: "siswa",
            nis,
            kelas: kelas || "",
            password,
            createdAt: serverTimestamp(),
          });

          await signOut(secondaryAuth);
          successCount++;
        } catch (err) {
          console.error(`Error creating ${name}:`, err);
          failCount++;
        } finally {
          if (secondaryApp) await deleteApp(secondaryApp);
          setImportProgress({ current: i + 1, total: dataRows.length });
        }
      }

      alert(`Impor Massal Selesai!\nBerhasil: ${successCount}\nGagal: ${failCount}`);
      setSaving(false);
      setImportProgress({ current: 0, total: 0 });
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsText(file);
  };

  const downloadSampleCSV = () => {
    const headers = ["Nama", "NIS", "Kelas", "TanggalLahir_DDMMYYYY"];
    const sample = ["Budi Santoso,12345,XII-IPA-1,12052005", "Siti Aminah,12346,XII-IPS-2,30012006"];
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...sample].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "Sample_Impor_Siswa.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="relative">
      <div className="fade-in space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">👥 Manajemen Pengguna</h1>
            <p className="text-slate-500 text-sm">Kelola akun Guru dan Siswa dalam sistem</p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
             <input type="file" ref={fileInputRef} onChange={handleBulkImport} className="hidden" accept=".csv" />
             <button onClick={downloadSampleCSV} className="text-[10px] font-bold text-blue-600 underline">Sample CSV</button>
             <button onClick={() => fileInputRef.current?.click()} className="bg-white border border-slate-200 text-slate-500 hover:text-blue-600 px-4 py-2 rounded-xl text-xs font-bold transition-all">
                📁 Impor Massal (CSV)
             </button>
             <button onClick={openAdd} className="btn-primary self-start sm:self-auto">+ Tambah Pengguna</button>
          </div>
        </div>

        {/* Filter + Search */}
        <div className="flex flex-col sm:flex-row gap-3">
          <input
            type="text" placeholder="Cari nama atau email..."
            className="input-glass flex-1"
            value={search} onChange={e => setSearch(e.target.value)}
          />
          <div className="flex gap-2">
            {(["all", "guru", "siswa"] as const).map(r => (
              <button key={r} onClick={() => setFilterRole(r)}
                className={`px-4 py-2 rounded-xl text-sm font-medium transition-all ${filterRole === r ? "bg-primary text-slate-800 shadow-md shadow-primary/20" : "bg-white text-slate-600 border border-slate-200 hover:bg-slate-50"}`}>
                {r === "all" ? "Semua" : r.charAt(0).toUpperCase() + r.slice(1)}
              </button>
            ))}
          </div>
        </div>

        {/* Table */}
        {loading ? (
          <div className="animate-pulse glass-card h-48 rounded-xl" />
        ) : (
          <div className="glass-card overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 tracking-wider">
                  <th className="p-4">Nama</th>
                  <th className="p-4">Email</th>
                  <th className="p-4">Role</th>
                  <th className="p-4">NIS/Kelas</th>
                  <th className="p-4">Aksi</th>
                </tr>
              </thead>
              <tbody>
                {paginatedData.map(u => (
                  <tr key={u.uid} className="border-b border-slate-100 hover:bg-slate-50 transition-colors">
                    <td className="p-4 font-semibold text-slate-700">{u.name}</td>
                    <td className="p-4 text-slate-500 text-sm">{u.email}</td>
                    <td className="p-4">
                      <span className={`px-2 py-1 text-xs uppercase rounded-full font-bold border ${u.role === "guru" ? "bg-blue-50 text-blue-600 border-blue-200" : "bg-emerald-50 text-emerald-600 border-emerald-200"}`}>
                        {u.role}
                      </span>
                    </td>
                    <td className="p-4 text-sm text-slate-500">{u.nis || "—"} {u.kelas ? `/ ${u.kelas}` : ""}</td>
                    <td className="p-4 flex gap-2">
                      <button onClick={() => openEdit(u)} className="text-sm bg-slate-100 text-slate-600 hover:bg-slate-200 px-3 py-1 rounded-lg transition-colors border border-slate-200">Edit</button>
                      <button onClick={() => handleDelete(u.uid, u.name)} className="text-sm bg-rose-50 text-rose-600 hover:bg-rose-100 px-3 py-1 rounded-lg transition-colors border border-rose-200">Hapus</button>
                    </td>
                  </tr>
                ))}
                {paginatedData.length === 0 && (
                  <tr><td colSpan={5} className="p-10 text-center text-slate-400">Tidak ada pengguna ditemukan.</td></tr>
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
          <div className="glass-card p-8 w-full max-w-md bg-white border border-slate-200 shadow-2xl animate-in fade-in zoom-in duration-200">
            <h3 className="text-2xl font-bold mb-6 text-slate-800 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">
              {isEditing ? "Edit Pengguna" : "Tambah Pengguna Baru"}
            </h3>
            {error && (
              <div className="bg-rose-50 border border-rose-100 text-rose-600 text-sm p-3 rounded-xl mb-6">
                {error}
              </div>
            )}
            <form onSubmit={handleSubmit} className="space-y-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-slate-400">Nama Lengkap</label>
                <input required type="text" className="input-glass w-full" value={form.name}
                  onChange={e => setForm({ ...form, name: e.target.value })} placeholder="mis. Ahmad Fauzi" />
              </div>
              {!isEditing ? (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-slate-400">Email</label>
                    <input required type="email" className="input-glass w-full" value={form.email}
                      onChange={e => setForm({ ...form, email: e.target.value })} placeholder="fauzi@mail.com" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-slate-400">Password</label>
                    <input required type="password" minLength={6} className="input-glass w-full" value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })} placeholder="••••••" />
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-slate-400">Email</label>
                    <input required type="email" disabled className="input-glass w-full opacity-50 cursor-not-allowed" value={form.email} title="Email tidak bisa diubah" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-slate-400">Password Baru (Opsional)</label>
                    <input type="password" minLength={6} className="input-glass w-full" value={form.password}
                      onChange={e => setForm({ ...form, password: e.target.value })} placeholder="Ketik untuk ubah" />
                  </div>
                </div>
              )}
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-slate-400">Role Pengguna</label>
                <select className="input-glass w-full appearance-none" value={form.role}
                  onChange={e => setForm({ ...form, role: e.target.value as "guru" | "siswa" })}>
                  <option value="siswa">Siswa</option>
                  <option value="guru">Guru (Wali Kelas)</option>
                </select>
              </div>

              <div className="grid grid-cols-2 gap-4 pt-2 border-t border-slate-100">
                <div className={form.role === "guru" ? "opacity-30 pointer-events-none" : ""}>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-slate-400">NIS</label>
                  <input type="text" className="input-glass w-full" value={form.role === "siswa" ? form.nis : ""}
                    onChange={e => setForm({ ...form, nis: e.target.value })} 
                    placeholder={form.role === "siswa" ? "Nomor Induk" : "—"} 
                    disabled={form.role === "guru"} />
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase tracking-wider mb-1.5 text-slate-400">Kelas</label>
                  <select required className="input-glass w-full appearance-none" value={form.kelas}
                    onChange={e => setForm({ ...form, kelas: e.target.value })}>
                    <option value="">Pilih Kelas</option>
                    {classes.map(c => (
                      <option key={c.id} value={c.name}>{c.name}</option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} 
                  className="px-5 py-2.5 text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2.5 px-8 text-sm">
                  {saving ? "Memproses..." : isEditing ? "Simpan Perubahan" : "Buat Akun"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
