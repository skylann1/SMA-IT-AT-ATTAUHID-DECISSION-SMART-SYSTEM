"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { auth, db } from "@/lib/firebase";
import { onAuthStateChanged, signOut, type User } from "firebase/auth";
import { doc, getDoc } from "firebase/firestore";

export default function Navbar() {
  const pathname = usePathname();
  const [userRole, setUserRole] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (user: User | null) => {
      if (user) {
        const userDoc = await getDoc(doc(db, "users", user.uid));
        if (userDoc.exists()) {
          setUserRole(userDoc.data().role);
        } else {
          setUserRole(null);
        }
      } else {
        setUserRole(null);
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  const handleLogout = async () => {
    await signOut(auth);
  };

  const isActive = (path: string) => pathname === path;

  return (
    <nav className="glass sticky top-0 z-50 w-full px-6 py-4 flex justify-between items-center transition-all duration-300">
      <div className="flex items-center gap-6">
        <Link href="/" className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent">
          SPK SMART
        </Link>
        {!loading && userRole && (
          <div className="hidden md:flex gap-4">
            <Link href="/dashboard" className={`text-sm font-medium transition-colors hover:text-slate-800 ${isActive('/dashboard') ? 'text-slate-800' : 'text-slate-500'}`}>
              Dashboard
            </Link>
            
            {userRole === 'admin' && (
              <>
                <Link href="/admin/users" className={`text-sm font-medium transition-colors hover:text-slate-800 ${isActive('/admin/users') ? 'text-slate-800' : 'text-slate-500'}`}>
                  Manage Users
                </Link>
                <Link href="/admin/criteria" className={`text-sm font-medium transition-colors hover:text-slate-800 ${isActive('/admin/criteria') ? 'text-slate-800' : 'text-slate-500'}`}>
                  Manage Criteria
                </Link>
              </>
            )}
            
            {userRole === 'guru' && (
              <Link href="/guru/assessments" className={`text-sm font-medium transition-colors hover:text-slate-800 ${isActive('/guru/assessments') ? 'text-slate-800' : 'text-slate-500'}`}>
                Input Nilai Siswa
              </Link>
            )}
            
            <Link href="/ranking" className={`text-sm font-medium transition-colors hover:text-slate-800 ${isActive('/ranking') ? 'text-slate-800' : 'text-slate-500'}`}>
              Ranking
            </Link>
          </div>
        )}
      </div>

      <div className="flex items-center gap-4">
        {!loading && (
          userRole ? (
            <div className="flex items-center gap-4">
              <span className="text-sm font-medium text-slate-700 bg-slate-50 border border-slate-200 px-3 py-1 rounded-full uppercase text-xs tracking-wider">
                Role: {userRole}
              </span>
              <button onClick={handleLogout} className="text-sm font-medium text-slate-500 hover:text-slate-800 transition-colors">
                Logout
              </button>
            </div>
          ) : (
            <Link href="/auth/login" className="btn-primary py-2 px-4 text-sm">
              Login
            </Link>
          )
        )}
      </div>
    </nav>
  );
}
