"use client";

import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Criterion, StudentScore, calculateSMART, SmartResult } from "@/utils/smart";
import { useRef } from "react";

interface StudentReportModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentId: string;
  studentName: string;
  scores: Record<string, number>;
  criteria: Criterion[];
  settings: {
    schoolName: string;
    academicYear: string;
    tahunPelajaran?: string;
    semester: string;
  };
  rank?: number;
  totalStudents?: number;
  homeroomTeacherName?: string;
  teacherSignatureUrl?: string;
}

export default function StudentReportModal({
  isOpen,
  onClose,
  studentId,
  studentName,
  scores: rawScores,
  criteria,
  settings,
  rank,
  totalStudents,
  homeroomTeacherName,
  teacherSignatureUrl
}: StudentReportModalProps) {
  const reportRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [loadingPDF, setLoadingPDF] = useState(false);

  useEffect(() => setMounted(true), []);

  if (!isOpen || !mounted) return null;

  const handleDownloadPDF = async () => {
    try {
      setLoadingPDF(true);
      const { jsPDF } = await import("jspdf");
      const autoTable = (await import("jspdf-autotable")).default;

      const doc = new jsPDF({
        orientation: "portrait",
        unit: "mm",
        format: "a4"
      });

      // 1. Header Sekolah
      doc.setFontSize(18);
      doc.setFont("helvetica", "bold");
      doc.text(settings.schoolName.toUpperCase(), 105, 20, { align: "center" });
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("RAPORT PENILAIAN PRESTASI SISWA (SMART SYSTEM)", 105, 27, { align: "center" });
      
      doc.setFontSize(9);
      doc.setFont("helvetica", "normal");
      doc.setTextColor(100);
      doc.text(`${settings.academicYear} • Semester ${settings.semester}`, 105, 32, { align: "center" });
      
      // Line separator
      doc.setLineWidth(0.5);
      doc.line(15, 36, 195, 36);
      doc.setLineWidth(1.5);
      doc.line(15, 37.5, 195, 37.5);

      // 2. Identitas Siswa
      doc.setTextColor(0);
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("IDENTITAS SISWA", 15, 48);
      
      doc.setFont("helvetica", "normal");
      doc.text(`Nama Lengkap : ${studentName}`, 15, 55);
      doc.text(`ID Siswa    : ${studentId}`, 15, 60);
      doc.text(`Peringkat   : #${rank || "N/A"} (dari ${totalStudents || "-"} siswa)`, 15, 65);

      // 3. Tabel Penilaian
      const tableData = criteria.map(c => {
        const raw = rawScores[c.id] || 0;
        const utility = result.utilities?.[c.id] || 0;
        const weightPct = ((c.weight / totalWeight) * 100).toFixed(0) + "%";
        const subTotal = (utility * (c.weight / totalWeight) * 100).toFixed(2);
        return [c.name, weightPct, raw, utility.toFixed(4), subTotal];
      });

      autoTable(doc, {
        startY: 75,
        head: [['Nama Kriteria', 'Bobot', 'Nilai Mentah', 'Utilitas', 'Sub-Total']],
        body: tableData,
        theme: 'striped',
        headStyles: { fillColor: [0, 42, 92], textColor: [255, 255, 255], fontStyle: 'bold' },
        styles: { fontSize: 9, cellPadding: 3 },
        columnStyles: {
          1: { halign: 'center' },
          2: { halign: 'center' },
          3: { halign: 'center' },
          4: { halign: 'right' },
        },
        foot: [[
          { content: 'SKOR AKHIR SPK SMART', colSpan: 4, styles: { halign: 'right', fontStyle: 'bold' } },
          { content: (result.finalScore * 100).toFixed(2), styles: { halign: 'right', fontStyle: 'bold', fillColor: [240, 248, 255] } }
        ]]
      });

      // 4. Rekomendasi & Footer
      const finalY = (doc as any).lastAutoTable.finalY + 15;
      
      doc.setFontSize(10);
      doc.setFont("helvetica", "bold");
      doc.text("REKOMENDASI STRATEGIS (AI)", 15, finalY);
      
      doc.setFont("helvetica", "italic");
      doc.setFontSize(9);
      const splitText = doc.splitTextToSize(
        `"Berdasarkan analisis sistem, kelemahan terbesar Anda ada pada kriteria ${topNeeded.name}. ` +
        `Meningkatkan nilai ini sebesar 20 poin dapat menaikkan skor akhir Anda secara signifikan (+${(topNeeded.potentialGain * 20).toFixed(2)} poin). ` +
        `Tetap semangat!"`, 180
      );
      doc.text(splitText, 15, finalY + 7);

      // Tanda Tangan
      const signY = finalY + 35;
      doc.setFont("helvetica", "normal");
      doc.text("Wali Kelas,", 150, signY, { align: "center" });
      
      if (teacherSignatureUrl) {
         try {
           doc.addImage(teacherSignatureUrl, "PNG", 135, signY + 2, 30, 15);
         } catch (e) {
           console.warn("Could not add teacher signature to PDF", e);
         }
      }

      doc.line(130, signY + 20, 170, signY + 20);
      doc.setFontSize(8);
      doc.text(homeroomTeacherName || "Wali Kelas", 150, signY + 23, { align: "center" });
      doc.text("SMA ISLAM TERPADU ATTAUHID", 150, signY + 27, { align: "center" });

      doc.save(`Raport_${studentName.replace(/\s+/g, '_')}_${settings.semester}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
      alert("Gagal mengunduh PDF. Silakan gunakan 'Cetak' sebagai alternatif.");
    } finally {
      setLoadingPDF(false);
    }
  };

  const totalWeight = criteria.reduce((s, c) => s + c.weight, 0);
  const resultsCalc = calculateSMART(criteria, [{ studentId, studentName, scores: rawScores, tahunPelajaran: settings.tahunPelajaran || "", semester: settings.semester }]);
  const result = resultsCalc[0];

  // AI-Driven Recommendations 
  // Focus on identifying the biggest gap between raw score and potential utility
  const recommendations = criteria.map(c => {
    const raw = rawScores[c.id] || 0;
    const utility = result.utilities?.[c.id] || 0;
    const potentialGain = (1 - utility) * (totalWeight > 0 ? (c.weight / totalWeight) : 0);
    return { name: c.name, raw, utility, potentialGain };
  }).sort((a, b) => b.potentialGain - a.potentialGain);

  const topNeeded = recommendations[0] || { name: "Kriteria", potentialGain: 0 };

  return createPortal(
    <div className="fixed inset-0 z-[99999] flex items-start justify-center p-4 bg-slate-900/80 backdrop-blur-md overflow-hidden">
      <div className="bg-white w-full max-w-4xl rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col h-[90vh] mt-4 shadow-blue-900/40">
        {/* Close Button Mobile - Extra Safety */}
        <button onClick={onClose} className="absolute top-4 right-4 z-[100] bg-white rounded-full p-2 shadow-md md:hidden">
           <svg className="w-5 h-5 text-slate-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
             <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
           </svg>
        </button>
        
        {/* Header - No Print Control */}
        <div className="p-6 border-b border-slate-100 flex justify-between items-center no-print bg-slate-50">
           <h3 className="text-xs font-black text-slate-400 uppercase tracking-widest">Detail Laporan Analisis SMART</h3>
           <div className="flex gap-4">
              <button 
                onClick={handleDownloadPDF}
                disabled={loadingPDF}
                className={`px-6 py-2 rounded-xl text-xs font-black shadow-lg shadow-blue-200 active:scale-95 transition-all flex items-center gap-2 ${loadingPDF ? "bg-slate-300 text-slate-500 cursor-not-allowed" : "bg-blue-600 text-white hover:bg-blue-700"}`}
              >
                {loadingPDF ? (
                   <>
                     <div className="w-3 h-3 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                     Memproses...
                   </>
                ) : (
                   <>📥 Unduh PDF</>
                )}
              </button>
              <button 
                onClick={() => window.print()}
                className="bg-white text-slate-600 border border-slate-200 px-6 py-2 rounded-xl text-xs font-black hover:bg-slate-50 transition-all"
              >
                🖨️ Cetak
              </button>
              <button onClick={onClose} className="text-slate-400 hover:text-slate-600 hidden md:block">
                <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
           </div>
        </div>

        {/* PRINTABLE AREA */}
        <div className="flex-1 overflow-y-auto p-4 md:p-12 print:p-0 bg-white print-container" ref={reportRef}>
          <div className="max-w-3xl mx-auto space-y-10">
            
            {/* School Header */}
            <div className="text-center space-y-2 border-b-2 border-slate-800 pb-8">
               <img src="/logo-sekolah.jpg" alt="Logo" className="w-20 h-20 object-contain mx-auto mb-4" />
               <h1 className="text-4xl font-black text-slate-900 uppercase tracking-tighter leading-none">{settings.schoolName}</h1>
               <p className="text-sm font-bold text-slate-600 uppercase tracking-[0.2em]">Raport Penilaian Prestasi Siswa (SMART System)</p>
               <p className="text-xs text-slate-400">{settings.academicYear} • Semester {settings.semester}</p>
            </div>

            {/* Student Info Info */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-8 py-6 px-10 bg-slate-50 rounded-3xl border border-slate-100">
               <div className="space-y-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase">Nama Lengkap</p>
                  <p className="text-xl font-black text-slate-800 uppercase">{studentName}</p>
                  <p className="text-[10px] font-bold text-slate-400">ID: {studentId}</p>
               </div>
               <div className="md:text-right space-y-1">
                  <p className="text-[10px] font-black text-slate-400 uppercase tracking-widest leading-none">Peringkat Saat Ini</p>
                  <p className="text-5xl font-black text-blue-600 italic">#{rank || "N/A"}</p>
                  <p className="text-[10px] font-bold text-slate-400">Dihitung dari {totalStudents || "..."} siswa</p>
               </div>
            </div>

            {/* Score Table */}
            <div className="space-y-4 overflow-x-auto">
              <h3 className="text-sm font-black text-slate-800 uppercase tracking-widest flex items-center gap-2">
                 <span>📊</span> Rincian Penilaian Kriteria
              </h3>
              <table className="w-full border-collapse min-w-[600px]">
                 <thead>
                    <tr className="bg-slate-900 text-white text-[10px] uppercase font-black tracking-widest">
                       <th className="p-4 text-left rounded-tl-2xl">Nama Kriteria</th>
                       <th className="p-4 text-center">Bobot</th>
                       <th className="p-4 text-center">Nilai Mentah</th>
                       <th className="p-4 text-center">Utilitas (u<sub>i</sub>)</th>
                       <th className="p-4 text-right rounded-tr-2xl">Sub-Total</th>
                    </tr>
                 </thead>
                 <tbody className="divide-y divide-slate-100 border-x border-b border-slate-100 rounded-b-2xl">
                    {criteria.map(c => {
                       const raw = rawScores[c.id] || 0;
                       const utility = result.utilities?.[c.id] || 0;
                       const weightPct = ((c.weight / totalWeight) * 100);
                       const subTotal = utility * (c.weight / totalWeight);
                       return (
                          <tr key={c.id} className="text-sm hover:bg-slate-50 transition-all">
                             <td className="p-4 font-bold text-slate-700">{c.name}</td>
                             <td className="p-4 text-center text-slate-400 font-medium">{weightPct.toFixed(0)}%</td>
                             <td className="p-4 text-center font-black text-slate-700">{raw}</td>
                             <td className="p-4 text-center text-blue-600 font-bold">{utility.toFixed(4)}</td>
                             <td className="p-4 text-right font-black text-slate-900">{(subTotal * 100).toFixed(2)}</td>
                          </tr>
                       );
                    })}
                    <tr className="bg-blue-50/50">
                       <td colSpan={4} className="p-5 text-right font-black uppercase text-xs text-slate-500 tracking-widest">Skor Akhir SPK SMART</td>
                       <td className="p-5 text-right font-black text-2xl text-blue-700">{(result.finalScore * 100).toFixed(2)}</td>
                    </tr>
                 </tbody>
              </table>
            </div>

            {/* Recommendations / Teacher Feedback */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pb-8">
               <div className="p-8 bg-blue-600 text-white rounded-[2rem] shadow-xl shadow-blue-100 relative overflow-hidden">
                  <div className="absolute top-0 right-0 p-4 text-4xl opacity-20 transform translate-x-2 -translate-y-2">💡</div>
                  <h4 className="text-[10px] font-black uppercase tracking-widest mb-4">Rekomendasi Strategis (AI)</h4>
                  <p className="text-sm font-medium leading-relaxed italic">
                     "Berdasarkan analisis sistem, kelemahan terbesar Anda ada pada kriteria <b>{topNeeded.name}</b>. 
                     Meningkatkan nilai ini sebesar 20 poin dapat menaikkan skor akhir Anda secara signifikan (+{(topNeeded.potentialGain * 20).toFixed(2)} poin). 
                     Tetap semangat!"
                  </p>
               </div>
                <div className="p-8 bg-slate-50 border-2 border-dashed border-slate-200 rounded-[2rem] flex flex-col justify-center text-center">
                   <h4 className="text-[10px] font-black text-slate-400 uppercase tracking-widest mb-2">Tanda Tangan Wali Kelas</h4>
                   <div className="h-20 w-1/2 border-b border-slate-300 mx-auto mt-4 relative flex items-center justify-center">
                      {teacherSignatureUrl ? (
                         <img src={teacherSignatureUrl} alt="Signature" className="max-h-full object-contain" />
                      ) : (
                         <span className="text-[8px] text-slate-300 font-bold uppercase">(Belum Ada Tanda Tangan)</span>
                      )}
                   </div>
                   <p className="text-[10px] font-black text-slate-800 mt-2 uppercase tracking-tight">{homeroomTeacherName || "Wali Kelas"}</p>
                   <p className="text-[8px] font-bold text-slate-400 uppercase tracking-tighter">SMA ISLAM TERPADU ATTAUHID</p>
                </div>
            </div>

          </div>
        </div>

      </div>
      <style jsx>{`
        @media print {
          body { 
            background: white !important; 
            margin: 0 !important;
            padding: 0 !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          .no-print { display: none !important; }
          .print-container {
            position: static !important;
            width: 100% !important;
            height: auto !important;
            overflow: visible !important;
            margin: 0 !important;
            padding: 20mm !important;
            box-shadow: none !important;
            border: none !important;
          }
          /* Hide everything else */
          div[role="dialog"] { 
            position: absolute !important;
            top: 0 !important;
            left: 0 !important;
            width: 100% !important;
            background: white !important;
          }
        }
      `}</style>
    </div>,
    document.body
  );
}
