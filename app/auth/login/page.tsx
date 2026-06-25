"use client";

import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/lib/firebase";
import { useRouter } from "next/navigation";

import { doc, getDoc } from "firebase/firestore";
import { db } from "@/lib/firebase";

export default function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const router = useRouter();

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError("");
    try {
      const userCredential = await signInWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Fetch role immediately for faster redirection
      const userSnap = await getDoc(doc(db, "users", user.uid));
      if (userSnap.exists()) {
        const role = userSnap.data().role;
        if (role === "admin") router.push("/dashboard/admin");
        else if (role === "guru") router.push("/dashboard/guru");
        else if (role === "siswa") router.push("/dashboard/siswa");
        else router.push("/dashboard");
      } else {
        router.push("/dashboard");
      }
    } catch (err: any) {
      console.error(err);
      setError("Email atau password salah.");
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col justify-center items-center h-[80vh]">
      <div className="glass-card p-10 w-full max-w-md fade-in flex flex-col items-center">
        <img src="/logo-sekolah.jpg" alt="Logo" className="w-24 h-24 mb-6 object-contain drop-shadow-lg" />
        <h2 className="text-3xl font-extrabold mb-2 text-center text-slate-800 bg-clip-text text-transparent bg-gradient-to-r from-primary to-accent">Login Sistem</h2>
        <p className="text-center text-slate-500 mb-8 text-sm">Masuk sebagai Admin, Guru, atau Siswa</p>

        {error && (
          <div className="bg-red-500/20 border border-red-500/50 text-red-100 p-3 rounded-lg mb-6 text-center text-sm font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleLogin} className="space-y-5 flex flex-col">
          <div className="space-y-1">
            <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Email</label>
            <input
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="Masukkan email"
              className="input-glass w-full"
              required
            />
          </div>
          
          <div className="space-y-1">
             <label className="text-xs font-semibold text-slate-500 uppercase tracking-wider ml-1">Password</label>
            <input
              type="password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Masukkan password"
              className="input-glass w-full"
              required
            />
          </div>
          
          <button type="submit" className="btn-primary mt-4 w-full" disabled={loading}>
            {loading ? "Memverifikasi..." : "Login"}
          </button>
        </form>
      </div>
    </div>
  );
}
