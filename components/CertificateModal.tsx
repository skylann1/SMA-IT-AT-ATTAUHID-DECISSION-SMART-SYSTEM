"use client";

import React, { useRef, useEffect, useState } from "react";
import { createPortal } from "react-dom";

// Note: html2canvas and jspdf are dynamicly imported or checked to prevent build fails
// if the user hasn't installed them yet.

interface CertificateModalProps {
  isOpen: boolean;
  onClose: () => void;
  studentData: {
    name: string;
    rank: number;
    score: number;
    className: string;
    classRank?: number;
    homeroomTeacher?: {
      name: string;
      signatureUrl?: string;
    };
  };
  settings: any;
}

export default function CertificateModal({ isOpen, onClose, studentData, settings }: CertificateModalProps) {
  const certificateRef = useRef<HTMLDivElement>(null);
  const [mounted, setMounted] = useState(false);
  const [loadingPDF, setLoadingPDF] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  if (!isOpen || !mounted || !studentData) return null;

  const handlePrint = () => {
    window.print();
  };

  const handleDownloadPDF = async () => {
    try {
      setLoadingPDF(true);
      const html2canvas = (await import("html2canvas")).default;
      const { jsPDF } = await import("jspdf");

      if (!certificateRef.current) return;

      // Small delay to ensure all CSS and images are rendered
      await new Promise(resolve => setTimeout(resolve, 500));

      const canvas = await html2canvas(certificateRef.current, {
        scale: 1.5, // Slightly lower scale for better memory management
        useCORS: true,
        allowTaint: true,
        backgroundColor: "#ffffff",
        logging: false,
        onclone: (clonedDoc) => {
          // Force elements to be visible in the clone
          const el = clonedDoc.querySelector('.certificate-paper') as HTMLElement;
          if (el) el.style.boxShadow = 'none';
        }
      });

      const imgData = canvas.toDataURL("image/jpeg", 0.95); // Use JPEG for better stability
      
      if (imgData === "data:,") {
        throw new Error("Canvas generation failed: Empty image data");
      }

      const pdf = new jsPDF({ 
        orientation: "landscape", 
        unit: "mm", 
        format: "a4",
        compress: true 
      });

      pdf.addImage(imgData, "PNG", 0, 0, 297, 210, undefined, 'FAST');
      pdf.save(`Sertifikat_${studentData?.name.replace(/\s+/g, '_') || "Siswa"}.pdf`);
    } catch (err) {
      console.error("PDF generation failed:", err);
      alert("Gagal mengunduh PDF. Silakan gunakan fitur 'Cetak' dan pilih 'Save as PDF' sebagai alternatif.");
    } finally {
      setLoadingPDF(false);
    }
  };

  const getCertificateTheme = () => {
    const rank = studentData.rank;
    const romanRank = rank === 1 ? "I" : rank === 2 ? "II" : rank === 3 ? "III" : rank;

    if (rank <= 3) {
      const configs: any = {
        1: { color: "text-blue-600", primaryBg: "#004085", accentColor: "#d4af37", icon: "🥇" },
        2: { color: "text-blue-500", primaryBg: "#0056b3", accentColor: "#c0c0c0", icon: "🥈" },
        3: { color: "text-blue-400", primaryBg: "#0069d9", accentColor: "#cd7f32", icon: "🥉" }
      };
      const conf = configs[rank];
      return {
        label: `JUARA KELAS ${romanRank}`,
        icon: conf.icon,
        color: conf.color,
        primaryBg: conf.primaryBg,
        accentColor: conf.accentColor,
        title: `PIAGAM JUARA KELAS ${romanRank}`,
        scopeLabel: `Peringkat #${rank} Kelas ${studentData.className}`,
        scopeText: `di Kelas ${studentData.className}`
      };
    }

    return {
      label: "PRESTASI AKADEMIK",
      icon: "⭐",
      color: "text-blue-500",
      primaryBg: "#1a2a3a",
      accentColor: "#d4af37",
      title: "PIAGAM PENGHARGAAN",
      scopeLabel: `Ranking #${rank}`,
      scopeText: `di Kelas ${studentData.className}`
    };
  };

  const theme = getCertificateTheme();

  return createPortal(
    <div className="fixed inset-0 z-[9999] flex flex-col bg-slate-900/60 backdrop-blur-sm overflow-hidden">
      {/* HEADER / TOOLBAR */}
      <div className="h-20 bg-white border-b flex items-center justify-between px-6 shrink-0 z-50">
        <div className="flex flex-col">
          <h3 className="text-xl font-bold text-slate-800 flex items-center gap-2">
            <span>🎓</span> Pratinjau Piagam Penghargaan
          </h3>
          <p className="text-xs text-slate-500 font-medium">Sertifikat diproses melalui Sistem SMART</p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={handlePrint}
            className="hidden sm:flex items-center gap-2 px-4 py-2 border-2 border-slate-200 rounded-xl font-bold text-sm hover:bg-slate-50 transition-all"
          >
            <span>🖨️</span> Cetak
          </button>
          <button
            onClick={handleDownloadPDF}
            disabled={loadingPDF}
            className={`flex items-center gap-2 px-6 py-2 rounded-xl font-bold text-sm transition-all shadow-lg shadow-slate-200 ${loadingPDF ? "bg-slate-400 cursor-not-allowed" : "bg-slate-900 text-white hover:bg-blue-600"}`}
          >
            {loadingPDF ? (
               <>
                 <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin"></div>
                 Memproses...
               </>
            ) : (
               <>
                 <span>📥</span> Unduh PDF
               </>
            )}
          </button>
          <button
            onClick={onClose}
            className="w-10 h-10 flex items-center justify-center rounded-full hover:bg-slate-100 transition-all text-slate-400"
          >
            <span className="text-2xl">×</span>
          </button>
        </div>
      </div>

      {/* PREVIEW AREA */}
      <div className="flex-1 overflow-auto p-8 flex items-start justify-center relative pt-10">
        <div className="certificate-scale-wrapper origin-top transition-transform duration-500">
          <div ref={certificateRef}>
            <CertificateContent
              studentName={studentData.name}
              rank={studentData.rank}
              score={studentData.score}
              className={studentData.className}
              settings={settings}
              theme={theme}
              homeroomTeacherName={studentData.homeroomTeacher?.name}
              teacherSignatureUrl={studentData.homeroomTeacher?.signatureUrl}
            />
          </div>
        </div>
      </div>

      {/* STYLES */}
      <style dangerouslySetInnerHTML={{
        __html: `
        @import url('https://fonts.googleapis.com/css2?family=Great+Vibes&display=swap');
        @media print {
          body { 
            margin: 0 !important; 
            padding: 0 !important; 
            background: white !important;
            -webkit-print-color-adjust: exact !important;
            print-color-adjust: exact !important;
          }
          body * { visibility: hidden !important; }
          .certificate-paper, .certificate-paper * { 
            visibility: visible !important; 
          }
          .certificate-paper { 
            position: absolute !important; 
            left: 0 !important; 
            top: 0 !important; 
            width: 297mm !important; 
            height: 210mm !important; 
            transform: none !important;
            box-shadow: none !important;
            margin: 0 !important;
            border: none !important;
          }
          .fixed, .no-print { display: none !important; }
        }
        .certificate-scale-wrapper {
           width: 297mm;
           height: 210mm;
        }
        @media (max-width: 1300px) { .certificate-scale-wrapper { transform: scale(0.8); } }
        @media (max-width: 1000px) { .certificate-scale-wrapper { transform: scale(0.65); } }
        @media (max-width: 800px) { .certificate-scale-wrapper { transform: scale(0.5); } }
        @media (max-width: 600px) { .certificate-scale-wrapper { transform: scale(0.35); } }
        @media (max-width: 450px) { .certificate-scale-wrapper { transform: scale(0.28); } }
      `}} />
    </div>,
    document.body
  );
}

function CertificateContent({ studentName, rank, score, className, settings, theme, homeroomTeacherName, teacherSignatureUrl }: any) {
  return (
    <div className="certificate-paper relative bg-white mx-auto overflow-hidden shadow-2xl select-none" 
         style={{ width: "297mm", height: "210mm", padding: "0" }}>
      
      {/* --- LAYER 1: GEOMETRIC ORNAMENTS --- */}
      <div className="absolute top-[-50mm] left-[-50mm] w-[100mm] h-[100mm] rotate-45 z-10 shadow-sm" style={{ backgroundColor: theme.primaryBg }}></div>
      <div className="absolute top-[18mm] left-[-30mm] w-[100mm] h-[3mm] rotate-45 z-10" style={{ backgroundColor: theme.accentColor }}></div>
      <div className="absolute top-[28mm] left-[-35mm] w-[100mm] h-[12mm] rotate-45 z-10" style={{ backgroundColor: theme.primaryBg }}></div>
      
      <div className="absolute top-[15mm] right-[15mm] w-[40mm] h-[40mm] border-t-[3px] border-r-[3px] z-10" style={{ borderColor: theme.accentColor }}></div>
      <div className="absolute bottom-[15mm] left-[15mm] w-[40mm] h-[40mm] border-b-[3px] border-l-[3px] z-10" style={{ borderColor: theme.accentColor }}></div>
      
      <div className="absolute bottom-[-60mm] right-[-60mm] w-[120mm] h-[120mm] rotate-45 z-10 shadow-sm" style={{ backgroundColor: theme.primaryBg }}></div>
      <div className="absolute bottom-[20mm] right-[-35mm] w-[100mm] h-[3mm] -rotate-45 z-10" style={{ backgroundColor: theme.accentColor }}></div>
      <div className="absolute bottom-[-15mm] right-[-15mm] w-[40mm] h-[40mm] rotate-45 z-10" style={{ backgroundColor: '#081836' }}></div>

      {/* --- LAYER 2: WATERMARK --- */}
      <div className="absolute inset-0 flex items-center justify-center opacity-[0.03] pointer-events-none z-0">
         <img src={settings?.schoolLogo || "/logo-sekolah.jpg"} alt="Watermark" className="w-[450px] aspect-square object-contain grayscale" />
      </div>

      {/* --- LAYER 3: MAIN CONTENT --- */}
      <div className="relative h-full w-full px-24 py-16 flex flex-col items-center justify-between text-center z-20">
        
        {/* HEADER SECTION */}
        <div className="w-full mt-0 flex flex-col items-center">
           {/* School Logo Branding */}
           <div className="flex items-center gap-4 mb-8">
              <div className="w-20 h-20 rounded-2xl overflow-hidden shadow-2xl border-4 border-white bg-white flex items-center justify-center">
                 <img src={settings?.schoolLogo || "/logo-sekolah.jpg"} alt="Logo Sekolah" className="w-full h-full object-cover scale-110" />
              </div>
              <div className="text-left">
                 <p className="text-sm font-black text-slate-500 uppercase tracking-widest leading-none">YAYASAN PENDIDIKAN</p>
                 <p className="text-2xl font-black text-[#002a5c] leading-none mt-1">SMA IT ATTAUHID</p>
                 <div className="w-full h-1 bg-[#d4af37] mt-2"></div>
              </div>
           </div>

           <h1 className="text-[55px] font-bold uppercase tracking-wider font-sans leading-none" style={{ color: theme.primaryBg }}>
              {theme.title.split(' ')[1]}
           </h1>
           <h2 className="text-[20px] font-bold text-gray-800 uppercase tracking-[0.4em] leading-none mb-4">
              {theme.title.split(' ').slice(2).join(' ') || "PENGHARGAAN"}
           </h2>
           <p className="text-gray-700 font-sans text-[14px] uppercase tracking-[0.1em] mt-8">
              PIAGAM INI DIPERSEMBAHKAN KEPADA
           </p>
        </div>

         {/* NAME SECTION */}
         <div className="flex flex-col items-center justify-center w-full py-4">
           <h2 className="text-[85px] leading-tight mb-2 pr-4" 
               style={{ fontFamily: "'Great Vibes', 'Brush Script MT', cursive", fontWeight: 400, color: theme.primaryBg }}>
             {studentName}
           </h2>
           <div className="w-3/4 max-w-[500px] h-[2px] mx-auto" style={{ backgroundColor: theme.accentColor }}></div>
           
           <div className="max-w-2xl mx-auto mt-6">
              <p className="text-[16px] text-gray-800 font-sans leading-relaxed">
                 Atas keberhasilannya meraih prestasi akademik sebagai <strong className="text-gray-900">{theme.label}</strong> <span className="text-gray-900 font-bold">{theme.scopeText}</span> dengan Nilai Akhir <strong className="text-gray-900">{score?.toFixed(4) || "0.0000"}</strong> pada Tahun Pelajaran {settings?.tahunPelajaran || "2024/2025"}.
              </p>
           </div>
        </div>

        {/* FOOTER: SIGNATURES, MEDAL (WITH RANK), AND SYSTEM NOTES */}
        <div className="w-full mt-auto pb-6">
           <div className="flex items-end justify-between relative w-full px-8">
              
              {/* SIGNATURE KIRI */}
              <div className="flex flex-col items-center w-64 z-20">
                 <div className="h-20 flex items-end justify-center relative w-full mb-1">
                    {teacherSignatureUrl ? (
                       <img src={teacherSignatureUrl} alt="Signature" className="h-full max-h-[80px] object-contain pb-2" />
                    ) : (
                       <p className="text-3xl text-gray-300 mb-2" style={{ fontFamily: "'Great Vibes', 'Brush Script MT', cursive" }}>Signature</p>
                    )}
                 </div>
                 <div className="w-full border-b-[2px] border-[#d4af37] mb-2"></div>
                 <div className="text-center">
                    <p className="font-bold text-gray-900 text-[16px] tracking-wide font-sans leading-tight">
                       {homeroomTeacherName || "........................."}
                    </p>
                    <p className="text-gray-600 text-[13px] mt-1 leading-none">Wali Kelas</p>
                 </div>
              </div>

              {/* CENTER MEDAL DENGAN ANGKA RANKING */}
              <div className="flex flex-col items-center z-20 mx-4 -mb-2">
                 <div className="w-24 h-24 rounded-full bg-gradient-to-br from-[#f9f2d9] via-[#d4af37] to-[#aa8800] p-1 shadow-lg relative z-20 flex items-center justify-center">
                    <div className="w-full h-full rounded-full bg-gradient-to-br from-[#d4af37] via-[#e2c765] to-[#997a00] flex flex-col items-center justify-center border-[2px] border-white/40 shadow-inner">
                       {/* Angka Ranking Ditampilkan Di Sini */}
                       <span className="text-3xl font-bold font-serif text-white drop-shadow-md mb-1 leading-none">
                          #{rank || "1"}
                       </span>
                       <span className="text-[8px] font-black text-white uppercase tracking-widest drop-shadow-sm">{theme.label.split(' ')[1] || "RANKING"}</span>
                    </div>
                 </div>
                 <div className="flex gap-2 -mt-5 z-10">
                    <div className="w-5 h-10 shadow-sm" style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 75%, 0 100%)", background: `linear-gradient(to bottom, ${theme.accentColor}, #806615)` }}></div>
                    <div className="w-5 h-10 shadow-sm" style={{ clipPath: "polygon(0 0, 100% 0, 100% 100%, 50% 75%, 0 100%)", background: `linear-gradient(to bottom, ${theme.accentColor}, #806615)` }}></div>
                 </div>
              </div>

              {/* SIGNATURE KANAN */}
              <div className="flex flex-col items-center w-64 z-20">
                 <div className="h-20 flex items-end justify-center relative w-full mb-1">
                    {settings?.headmasterSignature ? (
                       <img src={settings.headmasterSignature} alt="Signature" className="h-full max-h-[80px] object-contain pb-2" />
                    ) : (
                       <p className="text-3xl text-gray-300 mb-2" style={{ fontFamily: "'Great Vibes', 'Brush Script MT', cursive" }}>Signature</p>
                    )}
                 </div>
                 <div className="w-full border-b-[2px] border-[#d4af37] mb-2"></div>
                 <div className="text-center">
                    <p className="font-bold text-gray-900 text-[16px] tracking-wide font-sans leading-tight">
                       {settings?.headmasterName || "........................."}
                    </p>
                    <p className="text-gray-600 text-[13px] mt-1 leading-none">Kepala Sekolah</p>
                 </div>
              </div>

           </div>
        </div>
        
        {/* NOTES VALIDASI SPK SMART */}
        <div className="absolute bottom-5 left-0 right-0 px-24 z-20">
           <p className="text-[9px] text-gray-400 font-sans font-bold uppercase tracking-[0.2em] text-center w-full">
              * Penilaian sistem divalidasi berdasarkan metode Decision Support System (SMART)
           </p>
        </div>

      </div>
    </div>
  );
}