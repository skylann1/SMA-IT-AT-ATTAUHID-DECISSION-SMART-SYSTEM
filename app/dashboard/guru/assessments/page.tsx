"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, doc, setDoc, deleteDoc, query, where } from "firebase/firestore";
import { Criterion, StudentScore } from "@/utils/smart";
import { useAuth } from "@/hooks/useAuth";
import { createAuditLog, createNotification } from "@/utils/system";
import { useRef } from "react";
import Image from "next/image";
import Pagination from "@/components/Pagination";

interface StudentRecord {
  uid: string;
  name: string;
  kelas: string;
}

export default function GuruAssessments() {
  const { userData } = useAuth();
  const [criteria, setCriteria] = useState<Criterion[]>([]);
  const [scores, setScores] = useState<StudentScore[]>([]);
  const [students, setStudents] = useState<StudentRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [showModal, setShowModal] = useState(false);
  const [formData, setFormData] = useState<StudentScore>({ studentId: "", studentName: "", scores: {}, tahunPelajaran: "", semester: "" });
  const [isEditing, setIsEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [settings, setSettings] = useState({ tahunPelajaran: "", semester: "" });
  const [selectedPeriod, setSelectedPeriod] = useState({ tahunPelajaran: "", semester: "" });
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [currentPageScores, setCurrentPageScores] = useState(1);
  const [currentPageVerif, setCurrentPageVerif] = useState(1);
  const ITEMS_PER_PAGE = 10;

  const teacherClass = userData?.kelas || "";
  useEffect(() => {
    // 0. Fetch Settings
    const unsubSet = onSnapshot(doc(db, "settings", "general"), (snap) => {
      if (snap.exists()) {
        const data = snap.data() as any;
        setSettings(data);
        setSelectedPeriod({ tahunPelajaran: data.tahunPelajaran, semester: data.semester });
      }
    });

    // 1. Fetch Criteria ... (keep existing)
    const unsubC = onSnapshot(collection(db, "criteria"), (snap) => {
      setCriteria(snap.docs.map(d => ({ id: d.id, ...d.data() })) as Criterion[]);
    });

    // 2. Fetch Students ... (keep existing)
    if (teacherClass) {
      const qStudents = query(
        collection(db, "users"),
        where("role", "==", "siswa"),
        where("kelas", "==", teacherClass)
      );
      const unsubStd = onSnapshot(qStudents, (snap) => {
        setStudents(snap.docs.map(d => ({ uid: d.id, ...d.data() } as StudentRecord)));
      });

      return () => { unsubSet(); unsubC(); unsubStd(); };
    }
    return () => { unsubSet(); unsubC(); };
  }, [teacherClass]);

  // 3. Fetch Scores filtered by SELECTED period
  useEffect(() => {
    if (!teacherClass || !selectedPeriod.tahunPelajaran) return;

    const unsubS = onSnapshot(collection(db, "scores"), (snap) => {
      const allScores = snap.docs.map(d => ({ ...d.data() } as StudentScore));
      
      const currentScores = allScores.filter(s => 
        (!s.tahunPelajaran) || 
        (s.tahunPelajaran === selectedPeriod.tahunPelajaran && s.semester === selectedPeriod.semester)
      );

      setScores(currentScores);
      setLoading(false);
    });

    return () => unsubS();
  }, [teacherClass, selectedPeriod]);


  // Only show scores for students that belong to this teacher's class
  const classStudentIds = new Set(students.map(s => s.uid));
  // Deduplicate scores to handle cases where old and new format documents exist for the same student
  const deduplicatedScores = scores
    .filter(s => classStudentIds.has(s.studentId))
    .reduce((acc, curr) => {
      const existing = acc.find(s => s.studentId === curr.studentId);
      if (!existing) {
        acc.push(curr);
      } else {
        const isCurrCurrent = curr.tahunPelajaran === selectedPeriod.tahunPelajaran && curr.semester === selectedPeriod.semester;
        const isExistingCurrent = existing.tahunPelajaran === selectedPeriod.tahunPelajaran && existing.semester === selectedPeriod.semester;
        
        if (isCurrCurrent && !isExistingCurrent) {
          acc[acc.indexOf(existing)] = curr;
        } else if (!isCurrCurrent && isExistingCurrent) {
          // Keep existing
        } else {
          // Both or neither are current period, pick the one with data or latest date
          const currHasScores = Object.keys(curr.scores || {}).length > 0;
          const existingHasScores = Object.keys(existing.scores || {}).length > 0;
          
          if (currHasScores && !existingHasScores) {
            acc[acc.indexOf(existing)] = curr;
          } else if (!currHasScores && existingHasScores) {
            // Keep existing
          } else {
            const existingTime = existing.updatedAt ? new Date(existing.updatedAt).getTime() : 0;
            const currTime = curr.updatedAt ? new Date(curr.updatedAt).getTime() : 0;
            if (currTime > existingTime) {
              acc[acc.indexOf(existing)] = curr;
            }
          }
        }
      }
      return acc;
    }, [] as StudentScore[]);

  // Create an array combining all students with their scores
  const allClassStudentsWithScores = students.map(student => {
    const existingScore = deduplicatedScores.find(s => s.studentId === student.uid);
    if (existingScore) return existingScore;
    return {
      studentId: student.uid,
      studentName: student.name,
      scores: {}
    } as StudentScore;
  });

  const totalPagesScores = Math.ceil(allClassStudentsWithScores.length / ITEMS_PER_PAGE);
  const paginatedScores = allClassStudentsWithScores.slice((currentPageScores - 1) * ITEMS_PER_PAGE, currentPageScores * ITEMS_PER_PAGE);


  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.studentId) return alert("Pilih siswa terlebih dahulu");
    
    setSaving(true);
    try {
      const student = students.find(s => s.uid === formData.studentId);
      const yearId = settings.tahunPelajaran.replace("/", "-");
      const docId = `${formData.studentId}_${yearId}_${settings.semester}`;
      
      await setDoc(doc(db, "scores", docId), { 
        ...formData,
        tahunPelajaran: settings.tahunPelajaran,
        semester: settings.semester,
        updatedAt: new Date().toISOString() 
      });

      // AUDIT LOG
      await createAuditLog(
        userData?.uid || "unknown",
        userData?.name || "Guru",
        isEditing ? "UPDATE_SCORE" : "CREATE_SCORE",
        formData.studentId,
        formData.studentName,
        `Scores: ${JSON.stringify(formData.scores)}`
      );

      // NOTIFICATION
      await createNotification(
        formData.studentId,
        "Nilai Diperbarui",
        `Guru ${userData?.name || ""} telah memperbarui nilai kriteria Anda. Cek dashboard untuk melihat detailnya!`,
        "success"
      );

      setShowModal(false);
    } catch (err) {
      console.error(err);
      alert("Gagal menyimpan nilai");
    } finally {
      setSaving(false);
    }
  };

  const handleCSVImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !teacherClass) return;

    setLoading(true);
    const reader = new FileReader();
    reader.onload = async (event) => {
      const text = event.target?.result as string;
      const lines = text.split("\n").map(l => l.trim()).filter(l => l.length > 0);
      
      // Expected header: StudentID,StudentName,Criteria1,Criteria2...
      // e.g. UID,NAMA,c1,c2,c3,c4,c5
      const header = lines[0].split(",").map(h => h.trim());
      const dataRows = lines.slice(1);

      let successCount = 0;
      let errorCount = 0;

      for (const row of dataRows) {
        const values = row.split(",").map(v => v.trim());
        const sid = values[0];
        const sname = values[1];

        // Check if student belongs to this class
        const studentObj = students.find(s => s.uid === sid);
        if (!studentObj) {
          console.warn(`Student ${sid} not found in class ${teacherClass}`);
          errorCount++;
          continue;
        }

        const newScores: Record<string, number> = {};
        criteria.forEach((c, idx) => {
          // values[2] is first criteria score
          const scoreVal = parseFloat(values[idx + 2]);
          if (!isNaN(scoreVal)) {
            newScores[c.id] = Math.min(100, Math.max(0, scoreVal));
          }
        });

        try {
          const yearId = settings.tahunPelajaran.replace("/", "-");
          const docId = `${sid}_${yearId}_${settings.semester}`;
          const docRef = doc(db, "scores", docId);
          await setDoc(docRef, {
            studentId: sid,
            studentName: sname,
            tahunPelajaran: settings.tahunPelajaran,
            semester: settings.semester,
            scores: newScores,
            updatedAt: new Date().toISOString()
          }, { merge: true });

          await createNotification(sid, "Impor Nilai Massal", `Nilai Anda telah diperbarui melalui impor data sekolah.`, "info");
          successCount++;
        } catch (err) {
          console.error(`Error importing ${sid}:`, err);
          errorCount++;
        }
      }

      await createAuditLog(userData?.uid || "unknown", userData?.name || "Guru", "BULK_IMPORT", teacherClass, `Kelas ${teacherClass}`, `Success: ${successCount}, Failed: ${errorCount}`);
      
      alert(`Impor selesai!\nBerhasil: ${successCount}\nGagal/Lewati: ${errorCount}`);
      setLoading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    };
    reader.readAsText(file);
  };

  const downloadCSVSample = () => {
    const headers = ["StudentID", "StudentName", ...criteria.map(c => c.name)];
    const sampleRows = students.slice(0, 3).map(s => [s.uid, s.name, ...criteria.map(() => "0")].join(","));
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...sampleRows].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `Format_Impor_Nilai_${teacherClass}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const openAdd = () => {
    const initialScores: Record<string, number> = {};
    criteria.forEach(c => initialScores[c.id] = 0);
    setFormData({ studentId: "", studentName: "", scores: initialScores, tahunPelajaran: "", semester: "" });
    setIsEditing(false);
    setShowModal(true);
  };

  const openAddForStudent = (studentId: string, studentName: string) => {
    const initialScores: Record<string, number> = {};
    criteria.forEach(c => initialScores[c.id] = 0);
    setFormData({ studentId, studentName, scores: initialScores, tahunPelajaran: "", semester: "" });
    setIsEditing(false);
    setShowModal(true);
  };

  const openEdit = (s: StudentScore) => {
    const sc = { ...s.scores };
    criteria.forEach(c => { if (sc[c.id] === undefined) sc[c.id] = 0; });
    setFormData({ ...s, scores: sc });
    setIsEditing(true);
    setShowModal(true);
  };

  const handleDelete = async (id: string, name: string) => {
    if (confirm(`Hapus nilai siswa "${name}"?`)) await deleteDoc(doc(db, "scores", id));
  };

  return (
    <div className="relative">
      <div className="fade-in space-y-6 pb-20">
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-800">📝 Penilaian Kelas {teacherClass || "..."}</h1>
            <p className="text-slate-500 text-sm">Input dan pantau nilai kriteria siswa Anda</p>
          </div>
        </div>

        {!teacherClass && !loading && (
          <div className="bg-rose-50 border border-rose-200 p-4 rounded-xl text-rose-700 text-sm font-medium">
            ⚠️ Anda belum ditetapkan ke kelas manapun. Hubungi Admin untuk mengatur Kelas Anda.
          </div>
        )}

        {criteria.length === 0 && !loading && teacherClass && (
          <div className="bg-amber-50 border border-amber-200 p-4 rounded-xl text-amber-700 text-sm font-medium">
            ⚠️ Admin belum mengatur kriteria. Hubungi Admin untuk mengatur kriteria sebelum menginput nilai!
          </div>
        )}

        {loading ? (
          <div className="animate-pulse glass-card h-64 rounded-xl" />
        ) : (
          <div className="space-y-4">
            <div className="flex flex-wrap justify-end gap-3">
              <input 
                type="file" 
                ref={fileInputRef} 
                className="hidden" 
                accept=".csv" 
                onChange={handleCSVImport} 
              />
              <button onClick={downloadCSVSample} className="text-[10px] font-bold text-blue-600 hover:text-blue-700 underline px-2 transition-all">
                📥 Unduh Format CSV
              </button>
              <button 
                onClick={() => fileInputRef.current?.click()}
                disabled={criteria.length === 0 || !teacherClass}
                className="bg-white border-2 border-slate-200 text-slate-500 hover:border-blue-500 hover:text-blue-600 px-4 py-2 rounded-xl text-xs font-bold transition-all disabled:opacity-50"
              >
                📁 Impor CSV
              </button>
              <button onClick={openAdd} disabled={criteria.length === 0 || !teacherClass}
                className="btn-primary self-start sm:self-auto disabled:opacity-50 disabled:cursor-not-allowed text-xs py-2">
                + Input Nilai Baru
              </button>
            </div>
            <div className="glass-card overflow-x-auto">
              <table className="w-full text-left border-collapse whitespace-nowrap">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-xs uppercase text-slate-500 tracking-wider font-bold">
                    <th className="p-4">Nama Siswa</th>
                    {criteria.map(c => (
                      <th key={c.id} className="p-4">
                        {c.name}
                        <span className={`ml-1 text-[10px] px-1.5 py-0.5 rounded-full border ${c.type === "benefit" ? "bg-emerald-50 text-emerald-600 border-emerald-200" : "bg-rose-50 text-rose-600 border-rose-200"}`}>
                          {c.type}
                        </span>
                      </th>
                    ))}
                    <th className="p-4">Aksi</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedScores.map(s => {
                    const hasScores = Object.keys(s.scores).length > 0;
                    return (
                    <tr key={s.studentId} className="border-b border-slate-100 hover:bg-slate-50/50 transition-colors">
                      <td className="p-4 font-semibold text-slate-700">{s.studentName}</td>
                      {criteria.map(c => (
                        <td key={c.id} className="p-4 text-slate-600 font-bold">
                          {s.scores[c.id] !== undefined ? s.scores[c.id] : <span className="opacity-30">—</span>}
                        </td>
                      ))}
                      <td className="p-4 flex gap-2">
                        {hasScores ? (
                          <>
                            <button onClick={() => openEdit(s)} className="text-[10px] font-bold bg-white border border-slate-200 hover:bg-slate-50 text-slate-400 hover:text-blue-600 px-3 py-1.5 rounded-xl transition-all uppercase tracking-wider">Edit</button>
                            <button onClick={() => handleDelete(`${s.studentId}_${settings.tahunPelajaran.replace("/", "-")}_${settings.semester}`, s.studentName)} className="text-[10px] font-bold bg-white border border-slate-200 hover:bg-rose-50 text-slate-400 hover:text-rose-600 px-3 py-1.5 rounded-xl transition-all uppercase tracking-wider">Hapus</button>
                          </>
                        ) : (
                          <button onClick={() => openAddForStudent(s.studentId, s.studentName)} className="text-[10px] font-bold bg-blue-50 border border-blue-200 hover:bg-blue-100 text-blue-600 hover:text-blue-700 px-3 py-1.5 rounded-xl transition-all uppercase tracking-wider shadow-sm">+ Input Nilai</button>
                        )}
                      </td>
                    </tr>
                  )})}
                  {paginatedScores.length === 0 && (
                    <tr><td colSpan={criteria.length + 2} className="p-10 text-center text-slate-400">
                      Belum ada data nilai di kelas ini. Klik "+ Input Nilai Baru" untuk memulai.
                    </td></tr>
                  )}
                </tbody>
              </table>
              <Pagination 
                currentPage={currentPageScores} 
                totalPages={totalPagesScores} 
                onPageChange={setCurrentPageScores} 
              />
            </div>
          </div>
        )}
      </div>

      {/* Modal */}
      {showModal && (
        <div className="fixed inset-0 z-[999] flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-sm overflow-y-auto">
          <div className="glass-card p-8 w-full max-w-lg bg-white border border-slate-200 shadow-2xl my-8 animate-in fade-in zoom-in duration-200">
            <h3 className="text-2xl font-bold mb-6 text-slate-800 bg-clip-text text-transparent bg-gradient-to-r from-blue-600 to-purple-600">
              {isEditing ? "Edit Nilai Siswa" : "Input Nilai Siswa Baru"}
            </h3>
            <form onSubmit={handleSubmit} className="space-y-6">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider mb-2 text-slate-400">Pilih Siswa (Kelas {teacherClass})</label>
                <select 
                  required 
                  className="input-glass w-full appearance-none" 
                  value={formData.studentId}
                  disabled={isEditing}
                  onChange={e => {
                    const student = students.find(s => s.uid === e.target.value);
                    if (student) {
                      setFormData({ ...formData, studentId: student.uid, studentName: student.name });
                    } else {
                      setFormData({ ...formData, studentId: "", studentName: "" });
                    }
                  }}
                >
                  <option value="">-- Pilih Siswa --</option>
                  {students.map(s => (
                    <option key={s.uid} value={s.uid}>{s.name}</option>
                  ))}
                </select>
                {!isEditing && <p className="text-[10px] text-slate-400 mt-1 italic">*Hanya siswa yang sudah terdaftar di kelas Anda yang muncul.</p>}
              </div>

              <div className="pt-4 border-t border-slate-100 space-y-4">
                <h4 className="text-xs font-bold text-blue-500 uppercase tracking-widest">Penilaian Kriteria</h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {criteria.map(c => {
                    const isNonAcademic = c.name.toLowerCase().includes("prestasi non-akademik");
                    return (
                      <div key={c.id} className={isNonAcademic ? "opacity-80" : ""}>
                        <label className="block text-[10px] font-bold uppercase tracking-wider mb-1.5 text-slate-400 flex items-center justify-between">
                          <span className="flex items-center gap-1">
                            {c.name}
                            {isNonAcademic && <span className="text-[8px] bg-blue-50 text-blue-500 px-1 rounded border border-blue-100">Dikelola Siswa</span>}
                          </span>
                          <span className={`px-1.5 py-0.5 rounded-full border ${c.type === "benefit" ? "bg-emerald-50 text-emerald-600 border-emerald-100" : "bg-rose-50 text-rose-600 border-rose-100"}`}>
                            {c.type}
                          </span>
                        </label>
                        <input 
                          required 
                          type="number" 
                          step="0.01" 
                          min="0" 
                          max="100" 
                          className={`input-glass w-full ${isNonAcademic ? "bg-slate-50 cursor-not-allowed" : ""}`}
                          value={formData.scores[c.id] ?? 0}
                          readOnly={isNonAcademic}
                          onChange={e => !isNonAcademic && setFormData({
                            ...formData,
                            scores: { ...formData.scores, [c.id]: Number(e.target.value) }
                          })} 
                          placeholder={isNonAcademic ? "Diisi oleh siswa" : "0 - 100"} 
                        />
                      </div>
                    );
                  })}
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-6 border-t border-slate-100">
                <button type="button" onClick={() => setShowModal(false)} 
                  className="px-5 py-2.5 text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors">
                  Batal
                </button>
                <button type="submit" disabled={saving} className="btn-primary py-2.5 px-8 text-sm">
                  {saving ? "Memproses..." : "Simpan Penilaian"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
