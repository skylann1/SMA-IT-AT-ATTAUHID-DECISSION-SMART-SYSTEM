"use client";

import { useState } from "react";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "@/lib/firebase";
import { useRouter } from "next/navigation";
import Link from "next/link";

export default function InitAdmin() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [message, setMessage] = useState("");
  const router = useRouter();

  const handleInit = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      // Create user in Firebase Auth
      const userCredential = await createUserWithEmailAndPassword(auth, email, password);
      const user = userCredential.user;

      // Save role to Firestore
      await setDoc(doc(db, "users", user.uid), {
        email: user.email,
        role: "admin",
        createdAt: new Date(),
      });

      setMessage("Admin berhasil dibuat!");
      setTimeout(() => {
        router.push("/dashboard");
      }, 1500);
    } catch (error: any) {
      setMessage(`Gagal: ${error.message}`);
    }
  };

  return (
    <div className="flex flex-col justify-center items-center h-[80vh]">
      <div className="glass-card p-8 w-full max-w-md">
        <h2 className="text-2xl font-bold mb-6 text-center text-slate-800">Inisialisasi Admin</h2>
        
        {message && (
          <div className="bg-primary/20 border border-primary text-primary p-3 rounded mb-4 text-center text-sm">
            {message}
          </div>
        )}

        <form onSubmit={handleInit} className="space-y-4 flex flex-col">
          <input
            type="email"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="Admin Email"
            className="input-glass"
            required
          />
          <input
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="Password Administrator"
            className="input-glass"
            required
          />
          <button type="submit" className="btn-primary">
            Buat Admin Sekarang
          </button>
        </form>
        
        <p className="mt-6 text-center text-sm text-slate-500">
          *Peringatan: Skrip ini hanya untuk inisialisasi pertama. Hapus halaman ini di masa depan untuk keamanan.
        </p>
      </div>
    </div>
  );
}
