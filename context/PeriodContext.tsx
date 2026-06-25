"use client";

import React, { createContext, useContext, useState, useEffect } from "react";
import { db } from "@/lib/firebase";
import { doc, onSnapshot, collection, addDoc } from "firebase/firestore";

interface Period {
  tahunPelajaran: string;
  semester: string;
}

interface PeriodContextType {
  selectedPeriod: Period;
  setSelectedPeriod: (period: Period) => void;
  availablePeriods: Period[];
  isLoading: boolean;
  addPeriod: (period: Period) => Promise<void>;
}

const PeriodContext = createContext<PeriodContextType | undefined>(undefined);

export function PeriodProvider({ children }: { children: React.ReactNode }) {
  const [selectedPeriod, setSelectedPeriod] = useState<Period>({ tahunPelajaran: "", semester: "" });
  const [availablePeriods, setAvailablePeriods] = useState<Period[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Function to add a new period to Firestore
  const addPeriod = async (period: Period) => {
    try {
      await addDoc(collection(db, "periods"), period);
      console.log("Period added:", period);
    } catch (error) {
      console.error("Failed to add period:", error);
    }
  };

  useEffect(() => {
    // Fetch periods from Firestore collection "periods"
    const unsub = onSnapshot(collection(db, "periods"), (snap) => {
      const periods = snap.docs.map((doc) => doc.data() as Period);
      setAvailablePeriods(periods);
      // Set default selected period if not already set
      if (periods.length > 0 && !selectedPeriod.tahunPelajaran) {
        setSelectedPeriod(periods[0]);
      }
      setIsLoading(false);
    });
    return () => unsub();
  }, []);

  return (
    <PeriodContext.Provider value={{ selectedPeriod, setSelectedPeriod, availablePeriods, isLoading, addPeriod }}>
      {children}
    </PeriodContext.Provider>
  );
}

export function usePeriod() {
  const context = useContext(PeriodContext);
  if (context === undefined) {
    throw new Error("usePeriod must be used within a PeriodProvider");
  }
  return context;
}
