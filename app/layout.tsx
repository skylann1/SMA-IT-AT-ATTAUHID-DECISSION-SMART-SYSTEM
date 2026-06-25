import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import ConditionalNavbar from "@/components/ConditionalNavbar";
import ConditionalMain from "@/components/ConditionalMain";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "SPK SMART | SMA IT Attauhid",
  description: "Sistem Pendukung Keputusan (SPK) Penentuan Ranking Siswa SMA Islam Terpadu Attauhid menggunakan metode SMART.",
  keywords: ["SPK", "Sistem Pendukung Keputusan", "SMART", "Ranking Siswa", "SMA IT Attauhid"],
  authors: [{ name: "SMA IT Attauhid" }],
};

import { AuthProvider } from "@/hooks/useAuth";
import { PeriodProvider } from "@/context/PeriodContext";

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="id"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col fade-in relative bg-slate-50 text-slate-900 overflow-x-hidden max-w-full">
        <AuthProvider>
          <PeriodProvider>
            {/* Navbar hanya tampil di luar /dashboard/* */}
            <ConditionalNavbar />

            <ConditionalMain>{children}</ConditionalMain>
          </PeriodProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
