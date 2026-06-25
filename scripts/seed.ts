import { initializeApp } from "firebase/app";
import { getFirestore, doc, setDoc, collection, getDocs } from "firebase/firestore";
import fs from "fs";
import path from "path";

const firebaseConfig = {
  apiKey: "AIzaSyBrsfIbYXakabpT3t0uc0MiGS_vwkUBi1c",
  authDomain: "my-first-next-app-cf3f0.firebaseapp.com",
  projectId: "my-first-next-app-cf3f0",
  storageBucket: "my-first-next-app-cf3f0.firebasestorage.app",
  messagingSenderId: "770787666179",
  appId: "1:770787666179:web:1397be61d3f0f992e56136",
  measurementId: "G-1GCES3ERJW"
};

const app = initializeApp(firebaseConfig);
const db = getFirestore(app);

const dataPath = path.join(process.cwd(), "data-siswa.json");
const students = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

async function seed() {
  const KELAS = "X-A"; // Default class, you can change this
  const TAHUN_PELAJARAN = "2024/2025";
  const SEMESTER = "Ganjil";

  console.log("Fetching criteria...");
  const criteriaSnap = await getDocs(collection(db, "criteria"));
  const criteria = criteriaSnap.docs.map(d => ({ id: d.id, ...d.data() }));

  const cAkademik = criteria.find(c => (c as any).name === "Nilai Akademik")?.id;
  const cAbsensi = criteria.find(c => (c as any).name === "Kehadiran (Absensi)")?.id;
  const cKeagamaan = criteria.find(c => (c as any).name === "Keagamaan")?.id;

  if (!cAkademik || !cAbsensi || !cKeagamaan) {
    console.error("Criteria not found in database! Please ensure criteria are set in admin dashboard.");
    return;
  }

  let count = 0;
  for (const s of students) {
    const uid = `std_${s.nis}`;

    // 1. Create User
    await setDoc(doc(db, "users", uid), {
      name: s.nama,
      email: `${s.nis}@siswa.com`,
      role: "siswa",
      nis: s.nis,
      nisn: s.nisn,
      kelas: KELAS,
      createdAt: new Date().toISOString()
    }, { merge: true });

    // 2. Create Score
    const yearId = TAHUN_PELAJARAN.replace("/", "-");
    const docId = `${uid}_${yearId}_${SEMESTER}`;
    
    const scores: Record<string, number> = {};
    if (cAkademik) scores[cAkademik] = s.akademik;
    if (cAbsensi) scores[cAbsensi] = s.absensi;
    if (cKeagamaan) scores[cKeagamaan] = s.keagamaan;

    await setDoc(doc(db, "scores", docId), {
      studentId: uid,
      studentName: s.nama,
      kelas: KELAS,
      tahunPelajaran: TAHUN_PELAJARAN,
      semester: SEMESTER,
      scores: scores,
      updatedAt: new Date().toISOString()
    }, { merge: true });

    console.log(`Inserted: ${s.nama} (${s.nis})`);
    count++;
  }

  console.log(`\nSuccessfully seeded ${count} students!`);
  process.exit(0);
}

seed().catch(console.error);
