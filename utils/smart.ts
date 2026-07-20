export type CriterionType = "benefit" | "cost";

export interface Criterion {
  id: string;
  name: string;
  weight: number; // 1-100
  type: CriterionType;
}

export interface StudentScore {
  studentId: string;
  studentName: string;
  kelas?: string;
  tahunPelajaran: string; // e.g. "2024/2025"
  semester: string; // e.g. "Ganjil"
  scores: Record<string, number>; // key: criterionId, value: raw score
  updatedBy?: string;
  updatedAt?: string;
}

// Legacy alias (backward-compat)
export type StudentAssessment = StudentScore;

export interface SmartResult {
  studentId: string;
  studentName: string;
  kelas?: string;
  utilities: Record<string, number>;
  finalScore: number;
  rank?: number;
}

export interface SystemSettings {
  schoolName: string;
  academicYear: string;
  tahunPelajaran: string;
  semester: string;
  headmasterName: string;
  headmasterNip: string;
  schoolLogo?: string;
  headmasterSignature?: string;
}

// -------------------------------------------------------
// Default seed criteria for this system
// -------------------------------------------------------
export const DEFAULT_CRITERIA: Omit<Criterion, "id">[] = [
  { name: "Nilai Akademik",         weight: 40, type: "benefit" },
  { name: "Kehadiran (Absensi)",    weight: 30, type: "benefit" },
  { name: "Keagamaan",              weight: 30, type: "benefit" }
];

export const DEFAULT_SETTINGS: SystemSettings = {
  schoolName: "SMA Islam Terpadu Attauhid",
  academicYear: "2024/2025",
  tahunPelajaran: "2024/2025",
  semester: "Ganjil",
  headmasterName: "Dr. H. Ahmad Fauzi, M.Pd",
  headmasterNip: "19750812 200003 1 002",
  schoolLogo: "",
  headmasterSignature: ""
};

// -------------------------------------------------------
// SMART Calculation
// -------------------------------------------------------
/**
 * Perhitungan SMART menggunakan Skala Absolut (0-100)
 * Sesuai dengan permintaan user untuk crosscheck akurasi fatal.
 * u_i = rawScore / 100
 */
export function calculateSMART(
  criteria: Criterion[],
  assessments: StudentScore[]
): SmartResult[] {
  if (criteria.length === 0 || assessments.length === 0) return [];

  const totalWeight = criteria.reduce((sum, c) => sum + c.weight, 0);
  const normalizedCriteria = criteria.map((c) => ({
    ...c,
    normalizedWeight: c.weight / totalWeight,
  }));

  // Find min and max for each criterion
  const minMax: Record<string, { min: number; max: number }> = {};
  normalizedCriteria.forEach(c => {
    const scores = assessments.map(a => (a.scores && a.scores[c.id]) ?? 0);
    minMax[c.id] = {
      min: Math.min(...scores),
      max: Math.max(...scores)
    };
  });

  const results: SmartResult[] = assessments.map((assessment) => {
    let finalScore = 0;
    const utilities: Record<string, number> = {};

    normalizedCriteria.forEach((c) => {
      const rawScore = (assessment.scores && assessment.scores[c.id]) ?? 0;
      const { min, max } = minMax[c.id];
      let u = 0;

      if (max === min) {
        // If all scores are the same, utility is 1
        u = 1;
      } else if (c.type === "benefit") {
        u = (rawScore - min) / (max - min);
      } else {
        // cost
        u = (max - rawScore) / (max - min);
      }

      // Clamp values between 0 and 1 just in case
      u = Math.max(0, Math.min(1, u));

      utilities[c.id] = u;
      finalScore += u * c.normalizedWeight;
    });

    return {
      studentId: assessment.studentId,
      studentName: assessment.studentName,
      utilities,
      finalScore: Number(finalScore.toFixed(4)),
    };
  });

  const sorted = results.sort((a, b) => b.finalScore - a.finalScore);
  return sorted.map((r, i) => ({ ...r, rank: i + 1 }));
}
