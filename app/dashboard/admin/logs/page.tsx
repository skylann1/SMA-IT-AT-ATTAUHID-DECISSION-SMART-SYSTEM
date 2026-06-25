"use client";

import { useEffect, useState } from "react";
import { db } from "@/lib/firebase";
import { collection, onSnapshot, query, orderBy, limit } from "firebase/firestore";
import { SystemLog } from "@/utils/system";
import Pagination from "@/components/Pagination";

export default function AdminLogs() {
  const [logs, setLogs] = useState<SystemLog[]>([]);
  const [loading, setLoading] = useState(true);

  const [currentPage, setCurrentPage] = useState(1);
  const ITEMS_PER_PAGE = 10;

  useEffect(() => {
    const q = query(collection(db, "audit_logs"), orderBy("timestamp", "desc"), limit(100));
    const unsub = onSnapshot(q, (snap) => {
      setLogs(snap.docs.map(d => ({ id: d.id, ...d.data() } as SystemLog)));
      setLoading(false);
    });
    return () => unsub();
  }, []);

  const getActionColor = (action: string) => {
    if (action.includes("CREATE")) return "bg-emerald-50 text-emerald-600 border-emerald-100";
    if (action.includes("UPDATE")) return "bg-blue-50 text-blue-600 border-blue-100";
    if (action.includes("DELETE")) return "bg-rose-50 text-rose-600 border-rose-100";
    if (action.includes("BULK")) return "bg-purple-50 text-purple-600 border-purple-100";
    return "bg-slate-50 text-slate-600 border-slate-100";
  };

  const totalPages = Math.ceil(logs.length / ITEMS_PER_PAGE);
  const paginatedData = logs.slice((currentPage - 1) * ITEMS_PER_PAGE, currentPage * ITEMS_PER_PAGE);

  return (
    <div className="fade-in space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h1 className="text-2xl font-black text-slate-800 tracking-tight flex items-center gap-3">
             <span>🛡️</span> Log Aktivitas Sistem
          </h1>
          <p className="text-sm text-slate-500 font-medium">Transparansi perubahan data dan audit keamanan</p>
        </div>
      </div>

      {loading ? (
        <div className="animate-pulse glass-card h-64 rounded-3xl" />
      ) : (
        <div className="glass-card overflow-hidden bg-white border border-slate-100 shadow-xl shadow-slate-200/50">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-100 text-[10px] uppercase text-slate-400 font-black tracking-widest">
                  <th className="p-4">Waktu</th>
                  <th className="p-4">Oleh (User)</th>
                  <th className="p-4">Aksi</th>
                  <th className="p-4">Target Perubahan</th>
                  <th className="p-4">Detail</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {paginatedData.map((log) => (
                  <tr key={log.id} className="text-xs hover:bg-slate-50/50 transition-colors">
                    <td className="p-4 text-slate-400 font-medium font-mono">
                      {log.timestamp?.toDate ? log.timestamp.toDate().toLocaleString() : "..."}
                    </td>
                    <td className="p-4">
                       <span className="font-bold text-slate-700">{log.userName}</span>
                       <p className="text-[9px] text-slate-400 font-mono">{log.userId.slice(0, 8)}...</p>
                    </td>
                    <td className="p-4">
                       <span className={`px-2 py-1 rounded-md border font-black uppercase text-[9px] ${getActionColor(log.action)}`}>
                         {log.action}
                       </span>
                    </td>
                    <td className="p-4">
                       <span className="font-bold text-slate-600 truncate max-w-[150px] inline-block">{log.targetName}</span>
                       <p className="text-[9px] text-slate-400 uppercase tracking-tighter">ID: {log.targetId.slice(0, 8)}...</p>
                    </td>
                    <td className="p-4">
                       <div className="max-w-xs truncate text-[10px] text-slate-400 italic bg-slate-50 p-2 rounded-lg border border-slate-100" title={log.details}>
                         {log.details}
                       </div>
                    </td>
                  </tr>
                ))}
                {paginatedData.length === 0 && (
                  <tr>
                    <td colSpan={5} className="p-12 text-center text-slate-400 italic">Belum ada aktivitas yang tercatat.</td>
                  </tr>
                )}
              </tbody>
            </table>
            <Pagination 
              currentPage={currentPage} 
              totalPages={totalPages} 
              onPageChange={setCurrentPage} 
            />
          </div>
        </div>
      )}
    </div>
  );
}
