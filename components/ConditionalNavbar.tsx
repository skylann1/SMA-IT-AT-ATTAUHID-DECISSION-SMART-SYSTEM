"use client";

import { usePathname } from "next/navigation";
import Navbar from "./Navbar";

export default function ConditionalNavbar() {
  const pathname = usePathname();
  // Hide Navbar inside all /dashboard/* routes
  if (pathname.startsWith("/dashboard")) return null;
  return (
    <div className="z-10">
      <Navbar />
    </div>
  );
}
