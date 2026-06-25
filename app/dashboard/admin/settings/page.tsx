"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { doc, onSnapshot, setDoc, collection, getDocs, writeBatch, serverTimestamp } from "firebase/firestore";
import { initializeApp, deleteApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword, signInWithEmailAndPassword, signOut } from "firebase/auth";
import { firebaseConfig } from "@/lib/firebase";
import { DEFAULT_SETTINGS, SystemSettings, DEFAULT_CRITERIA } from "@/utils/smart";
import { useAuth } from "@/hooks/useAuth";
import { uploadToSupabase } from "@/utils/storage";
import Image from "next/image";

export default function AdminSettings() {
  const { user } = useAuth();
  const [settings, setSettings] = useState<SystemSettings>(DEFAULT_SETTINGS);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [uploadingLogo, setUploadingLogo] = useState(false);
  const [uploadingSig, setUploadingSig] = useState(false);

  useEffect(() => {
    const unsub = onSnapshot(doc(db, "settings", "general"), (snap) => {
      if (snap.exists()) setSettings(snap.data() as SystemSettings);
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await setDoc(doc(db, "settings", "general"), settings);
    setSaving(false);
    setSaved(true);
    setTimeout(() => setSaved(false), 3000);
  };

  const handleLogoUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingLogo(true);
    try {
      const url = await uploadToSupabase(file, "images", `logos/school-logo-${Date.now()}`);
      setSettings(prev => ({ ...prev, schoolLogo: url }));
    } catch (err) {
      console.error(err);
      alert("Gagal mengunggah logo.");
    } finally {
      setUploadingLogo(false);
    }
  };

  const handleSignatureUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setUploadingSig(true);
    try {
      const url = await uploadToSupabase(file, "images", `signatures/headmaster-sig-${Date.now()}`);
      setSettings(prev => ({ ...prev, headmasterSignature: url }));
    } catch (err) {
      console.error(err);
      alert("Gagal mengunggah tanda tangan.");
    } finally {
      setUploadingSig(false);
    }
  };

  const handleExport = async () => {
    setLoading(true);
    try {
      const collections = ["users", "criteria", "scores", "settings", "notifications", "audit_logs", "classes"];
      const backupData: Record<string, any[]> = {};

      for (const colName of collections) {
        const snap = await getDocs(collection(db, colName));
        backupData[colName] = snap.docs.map(d => ({ id: d.id, ...d.data() }));
      }

      const json = JSON.stringify(backupData, null, 2);
      const blob = new Blob([json], { type: "application/json" });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      link.href = url;
      link.download = `Backup-SPK-${new Date().toISOString().split("T")[0]}.json`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
    } catch (err) {
      console.error(err);
      alert("Gagal melakukan backup.");
    } finally {
      setLoading(false);
    }
  };

  const handleRestore = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !confirm("PERINGATAN: Mengembalikan data akan menimpa data yang ada. Lanjutkan?")) return;

    setSaving(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const data = JSON.parse(event.target?.result as string);
        const batch = writeBatch(db);

        for (const [colName, docs] of Object.entries(data)) {
          if (!Array.isArray(docs)) continue;
          docs.forEach((docData: any) => {
            const { id, ...rest } = docData;
            batch.set(doc(db, colName, id), rest);
          });
        }

        await batch.commit();
        alert("Sistem berhasil dipulihkan!");
      } catch (err) {
        console.error(err);
        alert("Gagal memulihkan data. Format file mungkin tidak valid.");
      } finally {
        setSaving(false);
        if (e.target) e.target.value = "";
      }
    };
    reader.readAsText(file);
  };

  const handleMigrateData = async () => {
    if (!confirm("Fitur ini akan memperbaiki data nilai lama agar muncul di sistem baru (Periode Saat Ini). Lanjutkan?")) return;
    
    setSaving(true);
    try {
      const scoresSnap = await getDocs(collection(db, "scores"));
      const batch = writeBatch(db);
      let count = 0;

      for (const d of scoresSnap.docs) {
        const data = d.data();
        const isLegacyId = !d.id.includes("_");
        const missingFields = !data.tahunPelajaran || !data.semester;

        if (isLegacyId || missingFields) {
          const studentId = data.studentId || d.id;
          const yearId = settings.tahunPelajaran.replace("/", "-");
          const newDocId = `${studentId}_${yearId}_${settings.semester}`;
          
          batch.set(doc(db, "scores", newDocId), {
            ...data,
            studentId,
            tahunPelajaran: settings.tahunPelajaran,
            semester: settings.semester,
            updatedAt: new Date().toISOString()
          });

          if (isLegacyId) batch.delete(doc(db, "scores", d.id));
          count++;
        }
      }

      if (count > 0) {
        await batch.commit();
        alert(`Berhasil memulihkan ${count} data nilai! Silahkan cek dashboard.`);
      } else {
        alert("Tidak ada data lama yang perlu diperbaiki.");
      }
    } catch (err) {
      console.error(err);
      alert("Gagal melakukan migrasi data.");
    } finally {
      setSaving(false);
    }
  };

  const handleInitSystem = async () => {
    const confirmText = prompt("PERINGATAN KERAS: Tindakan ini akan menghapus SELURUH DATA (Siswa, Nilai, Kriteria, Kelas, Periode, dll) kecuali akun Anda saat ini.\n\nKetik 'HAPUS' untuk melanjutkan:");
    if (confirmText !== "HAPUS") return;

    setSaving(true);
    try {
      const collectionsToClear = ["criteria", "scores", "notifications", "audit_logs", "classes", "periods", "users"];
      
      for (const colName of collectionsToClear) {
        const snap = await getDocs(collection(db, colName));
        const batch = writeBatch(db);
        
        snap.docs.forEach(d => {
          // Protection: Don't delete the current admin user document
          if (colName === "users" && d.id === user?.uid) return;
          batch.delete(d.ref);
        });
        
        await batch.commit();
      }

      // 2. Reset Settings
      await setDoc(doc(db, "settings", "general"), DEFAULT_SETTINGS);

      // 3. Seed Default Criteria
      const criteriaBatch = writeBatch(db);
      DEFAULT_CRITERIA.forEach(c => {
        const newRef = doc(collection(db, "criteria"));
        criteriaBatch.set(newRef, c);
      });
      await criteriaBatch.commit();

      // 4. Seed Initial Period
      const periodRef = doc(collection(db, "periods"));
      await setDoc(periodRef, {
        tahunPelajaran: DEFAULT_SETTINGS.tahunPelajaran,
        semester: DEFAULT_SETTINGS.semester
      });

      alert("Sistem berhasil diinisialisasi ke kondisi awal (0)!");
      window.location.reload(); 
    } catch (err) {
      console.error(err);
      alert("Gagal melakukan inisialisasi sistem.");
    } finally {
      setSaving(false);
    }
  };

  const handleSeedDummyData = async () => {
    if (!confirm("Fitur ini akan membuat 9 Kelas, 9 Akun Guru, dan ~225 Siswa Dummy. Proses ini butuh waktu beberapa menit. Lanjutkan?")) return;

    setSaving(true);
    let currentApp;
    try {
      const classesDef = [
        { name: "X-A MIPA", type: "MIPA" }, { name: "X-B IPS", type: "IPS" }, { name: "X-C IPS", type: "IPS" },
        { name: "XI-A MIPA", type: "MIPA" }, { name: "XI-B IPS", type: "IPS" }, { name: "XI-C IPS", type: "IPS" },
        { name: "XII-A MIPA", type: "MIPA" }, { name: "XII-B IPS", type: "IPS" }, { name: "XII-C IPS", type: "IPS" }
      ];

      const password = "walimurid11";
      const userNames = ["Ahmad", "Siti", "Budi", "Dewi", "Fauzi", "Rini", "Hendra", "Maya", "Yudi", "Indah", "Rizky", "Lani", "Doni", "Eka", "Gita", "Taufiq", "Nisa", "Bagus", "Anisa", "Robby", "Siska", "Deri", "Fina", "Galih", "Hana"];

      for (const cls of classesDef) {
        // 1. Create Class Doc
        const classId = cls.name.toLowerCase().replace(/\s+/g, '-');
        await setDoc(doc(db, "classes", classId), {
          name: cls.name,
          createdAt: serverTimestamp()
        });

        // 2. Create Guru (Real Auth)
        const secondaryAppName = `Seed-${classId}`;
        currentApp = initializeApp(firebaseConfig, secondaryAppName);
        const secAuth = getAuth(currentApp);
        const guruEmail = `wali.${classId}@it-attauhid.sch.id`;
        
        try {
          let guruUid = "";
          try {
            const cred = await createUserWithEmailAndPassword(secAuth, guruEmail, password);
            guruUid = cred.user.uid;
          } catch (e) {
            const cred = await signInWithEmailAndPassword(secAuth, guruEmail, password);
            guruUid = cred.user.uid;
          }

          await setDoc(doc(db, "users", guruUid), {
            name: `Wali Kelas ${cls.name}`,
            email: guruEmail,
            role: "guru",
            kelas: cls.name,
            createdAt: serverTimestamp()
          });
          await signOut(secAuth);
        } catch (e) {
          console.error(`Failed to seed guru ${guruEmail}:`, e);
        }
        await deleteApp(currentApp);
        currentApp = null;

        // 3. Create 25 Students (Siswa) - Firestore Only
        const criteriaSnap = await getDocs(collection(db, "criteria"));
        const criteriaIds = criteriaSnap.docs.map(d => d.id);
        const yearId = settings.tahunPelajaran.replace("/", "-");
        
        const studentBatch = writeBatch(db);
        for (let i = 1; i <= 25; i++) {
          const nis = `${classId.replace(/[^0-9]/g, '')}${String(i).padStart(2, '0')}${Math.floor(Math.random() * 1000)}`;
          const firstName = userNames[Math.floor(Math.random() * userNames.length)];
          const lastName = userNames[Math.floor(Math.random() * userNames.length)];
          const studentDocId = `dummy-siswa-${nis}`;
          
          studentBatch.set(doc(db, "users", studentDocId), {
            name: `${firstName} ${lastName} (Dummy)`,
            email: `siswa.${nis}@it-attauhid.sch.id`,
            role: "siswa",
            nis: nis,
            kelas: cls.name,
            createdAt: serverTimestamp()
          });

          if (criteriaIds.length > 0) {
            const scoreData: Record<string, number> = {};
            criteriaIds.forEach(cid => {
              scoreData[cid] = Math.floor(Math.random() * (100 - 70 + 1)) + 70;
            });

            const scoreDocId = `${studentDocId}_${yearId}_${settings.semester}`;
            studentBatch.set(doc(db, "scores", scoreDocId), {
              studentId: studentDocId,
              studentName: `${firstName} ${lastName} (Dummy)`,
              kelas: cls.name,
              tahunPelajaran: settings.tahunPelajaran,
              semester: settings.semester,
              scores: scoreData,
              updatedAt: new Date().toISOString()
            });
          }
        }
        await studentBatch.commit();
      }

      // 4. Create ONE Special Test Student with Auth
      const testStudentEmail = "siswa.test@it-attauhid.sch.id";
      const testAppName = "Seed-TestStudent";
      currentApp = initializeApp(firebaseConfig, testAppName);
      const testAuth = getAuth(currentApp);
      
      try {
        let testUid = "";
        try {
          const cred = await createUserWithEmailAndPassword(testAuth, testStudentEmail, password);
          testUid = cred.user.uid;
        } catch (e) {
          const cred = await signInWithEmailAndPassword(testAuth, testStudentEmail, password);
          testUid = cred.user.uid;
        }

        await setDoc(doc(db, "users", testUid), {
          name: "Siswa Penguji (Test User)",
          email: testStudentEmail,
          role: "siswa",
          nis: "999999",
          kelas: "X-A MIPA",
          createdAt: serverTimestamp()
        });
        
        const criteriaSnap = await getDocs(collection(db, "criteria"));
        const criteriaIds = criteriaSnap.docs.map(d => d.id);
        if (criteriaIds.length > 0) {
          const scoreData: Record<string, number> = {};
          criteriaIds.forEach(cid => {
            scoreData[cid] = 85;
          });

          await setDoc(doc(db, "scores", `score-test-student`), {
            studentId: testUid,
            studentName: "Siswa Penguji (Test User)",
            tahunPelajaran: settings.tahunPelajaran,
            semester: settings.semester,
            scores: scoreData,
            updatedAt: serverTimestamp()
          });
        }
        await signOut(testAuth);
      } catch (e) {
        console.error("Test student seeding failed:", e);
      }
      await deleteApp(currentApp);
      currentApp = null;

      alert("Data dummy dan akun testing berhasil diperbarui!");
      window.location.reload();
    } catch (err) {
      console.error(err);
      alert("Gagal membuat data dummy.");
    } finally {
      if (currentApp) await deleteApp(currentApp);
      setSaving(false);
    }
  };

  if (loading) return <div className="animate-pulse glass-card h-64 rounded-xl" />;

  return (
    <div className="relative">
      <div className="fade-in space-y-6 max-w-lg">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">⚙️ Pengaturan Sistem</h1>
          <p className="text-slate-500 text-sm">Informasi umum yang ditampilkan di seluruh sistem</p>
        </div>

        <div className="glass-card p-6">
          <form onSubmit={handleSave} className="space-y-5">
            {/* Logo Upload */}
            <div className="flex flex-col items-center gap-4 p-4 bg-slate-50 rounded-2xl border border-slate-100">
              <div className="relative w-24 h-24 rounded-2xl overflow-hidden border-2 border-white shadow-md bg-white flex items-center justify-center">
                {settings.schoolLogo ? (
                  <Image src={settings.schoolLogo} alt="School Logo" fill className="object-contain p-2" />
                ) : (
                  <span className="text-3xl">🏫</span>
                )}
                {uploadingLogo && (
                  <div className="absolute inset-0 bg-white/80 backdrop-blur-sm flex items-center justify-center">
                    <div className="w-6 h-6 border-4 border-blue-600 border-t-transparent rounded-full animate-spin"></div>
                  </div>
                )}
              </div>
              <label className="cursor-pointer">
                <input type="file" className="hidden" accept="image/*" onChange={handleLogoUpload} disabled={uploadingLogo} />
                <span className="text-[10px] font-bold text-blue-600 uppercase tracking-widest hover:underline px-3 py-1 bg-white rounded-lg border border-blue-100 transition-all">
                  {uploadingLogo ? "Mengunggah..." : settings.schoolLogo ? "Ganti Logo" : "Unggah Logo"}
                </span>
              </label>
              <p className="text-[9px] text-slate-400">Rekomendasi: PNG Transparan (1:1)</p>
            </div>

            <div className="pt-2">
               <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">✍️ Tanda Tangan Kepala Sekolah</label>
               <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 flex items-center gap-4">
                  <div className="relative w-32 h-16 bg-white rounded-xl border border-dashed border-slate-200 flex items-center justify-center overflow-hidden">
                    {settings.headmasterSignature ? (
                      <Image src={settings.headmasterSignature} alt="Signature" fill className="object-contain" />
                    ) : (
                      <span className="text-[8px] text-slate-300 font-bold uppercase">BELUM ADA</span>
                    )}
                    {uploadingSig && <div className="absolute inset-0 bg-white/80 flex items-center justify-center"><div className="w-4 h-4 border-2 border-blue-600 border-t-transparent rounded-full animate-spin"></div></div>}
                  </div>
                  <label className="cursor-pointer">
                    <input type="file" className="hidden" accept="image/*" onChange={handleSignatureUpload} disabled={uploadingSig} />
                    <span className="text-[10px] font-black text-blue-600 uppercase tracking-widest bg-white px-3 py-1.5 rounded-lg border border-blue-100 hover:bg-blue-50 transition-all">
                      {uploadingSig ? "Mengunggah..." : settings.headmasterSignature ? "Ganti Tanda Tangan" : "Unggah"}
                    </span>
                  </label>
               </div>
               <p className="text-[9px] text-slate-400 mt-1 italic">Gunakan PNG transparan untuk hasil terbaik di piagam.</p>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">🏫 Nama Sekolah</label>
              <input type="text" required className="input-glass w-full" value={settings.schoolName}
                onChange={e => setSettings({ ...settings, schoolName: e.target.value })} />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">📅 Tahun Ajaran (Sistem)</label>
              <input type="text" required className="input-glass w-full" value={settings.academicYear}
                onChange={e => setSettings({ ...settings, academicYear: e.target.value })}
                placeholder="mis. 2024/2025" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">📜 Tahun Pelajaran (Hadir di Piagam)</label>
              <input type="text" required className="input-glass w-full" value={settings.tahunPelajaran}
                onChange={e => setSettings({ ...settings, tahunPelajaran: e.target.value })}
                placeholder="mis. 2024 / 2025" />
            </div>
            <div>
              <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">📚 Semester</label>
              <select className="input-glass w-full bg-white appearance-none" value={settings.semester}
                onChange={e => setSettings({ ...settings, semester: e.target.value })}>
                <option value="Ganjil">Ganjil</option>
                <option value="Genap">Genap</option>
              </select>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">👤 Nama Kepala Sekolah</label>
                <input type="text" required className="input-glass w-full" value={settings.headmasterName || ""}
                  onChange={e => setSettings({ ...settings, headmasterName: e.target.value })} />
              </div>
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">🆔 NIP Kepala Sekolah</label>
                <input type="text" required className="input-glass w-full" value={settings.headmasterNip || ""}
                  onChange={e => setSettings({ ...settings, headmasterNip: e.target.value })} />
              </div>
            </div>

            <div className="pt-4 flex items-center gap-4 border-t border-slate-100">
              <button type="submit" disabled={saving} className="btn-primary py-2.5 px-6 disabled:opacity-50">
                {saving ? "Menyimpan..." : "Simpan Perubahan"}
              </button>
              {saved && (
                <span className="text-emerald-600 text-sm font-bold animate-in fade-in slide-in-from-left-2">
                  ✓ Berhasil disimpan
                </span>
              )}
            </div>
          </form>
        </div>


        <div className="glass-card p-6 border-l-4 border-l-amber-500 bg-amber-50/10">
          <div className="flex justify-between items-start mb-4">
             <div>
                <h3 className="text-sm font-bold text-amber-600 uppercase tracking-tight">🛠️ Perbaikan Arsitektur Data</h3>
                <p className="text-slate-500 text-xs">Klik tombol ini jika nilai siswa "Hilang" setelah update sistem.</p>
             </div>
          </div>
          <button 
            onClick={handleMigrateData} 
            disabled={saving} 
            className="w-full bg-amber-500 text-white py-3 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-amber-100 hover:bg-amber-600 active:scale-[0.98] transition-all"
          >
            {saving ? "Memproses Arsitektur..." : "⚡ MULAI PEMULIHAN DATA"}
          </button>
          <p className="mt-3 text-[9px] text-slate-400 italic text-center">Data akan dipindahkan ke periode: {settings.tahunPelajaran} ({settings.semester})</p>
        </div>

        <div className="glass-card p-6 border-l-4 border-l-blue-500">
          <div className="flex justify-between items-start mb-4">
             <div>
                <h3 className="text-sm font-bold text-slate-800 uppercase tracking-tight">💾 Backup & Pemulihan</h3>
                <p className="text-slate-500 text-xs">Unduh semua data sistem untuk cadangan aman.</p>
             </div>
             <button onClick={handleExport} disabled={loading} className="bg-blue-600 text-white px-4 py-2 rounded-xl text-xs font-black shadow-lg shadow-blue-100 hover:bg-blue-700 transition-all">
                EKSPOR JSON
             </button>
          </div>
          <div className="pt-4 border-t border-slate-100">
             <label className="flex flex-col items-center justify-center p-4 border-2 border-dashed border-slate-200 rounded-2xl cursor-pointer hover:border-blue-400 hover:bg-blue-50/10 transition-all">
                <input type="file" className="hidden" accept=".json" onChange={handleRestore} />
                <span className="text-[10px] font-black text-slate-400">PILIH FILE BACKUP UNTUK RESTORE</span>
             </label>
          </div>
        </div>

        <div className="glass-card p-6 border-l-4 border-l-rose-500 bg-rose-50/30">
          <h3 className="text-sm font-bold text-rose-600 mb-2 uppercase tracking-tight">⚠️ Zona Bahaya</h3>
          <p className="text-slate-600 text-xs mb-3">Tindakan di bawah ini bersifat permanen dan tidak dapat dibatalkan.</p>
          <button 
            onClick={handleInitSystem}
            disabled={saving}
            className="w-full bg-rose-500 text-white py-3 rounded-xl text-[10px] font-black uppercase tracking-widest shadow-lg shadow-rose-100 hover:bg-rose-600 active:scale-[0.98] transition-all"
          >
            {saving ? "SEDANG INISIALISASI..." : "🗑️ INISIALISASI SISTEM DARI 0"}
          </button>
          <button 
            onClick={handleSeedDummyData}
            disabled={saving}
            className="w-full mt-3 bg-amber-100 text-amber-700 border border-amber-200 py-3 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-amber-200 transition-all font-mono"
          >
             {saving ? "MEMPROSES DATA DUMMY..." : "🎁 POPULASI 9 KELAS DUMMY (DEV ONLY)"}
          </button>
          <p className="mt-3 text-[9px] text-slate-400 italic text-center">Menghapus: Kriteria, Nilai, Kelas, Periode, & User.</p>
        </div>
      </div>
    </div>
  );
}
