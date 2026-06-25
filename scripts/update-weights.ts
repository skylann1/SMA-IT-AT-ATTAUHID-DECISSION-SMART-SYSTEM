import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs, updateDoc, doc } from "firebase/firestore";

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

async function updateWeights() {
  const snap = await getDocs(collection(db, "criteria"));
  for (const d of snap.docs) {
    const name = d.data().name as string;
    let newWeight = 0;
    if (name === "Nilai Akademik") newWeight = 40;
    else if (name === "Kehadiran (Absensi)") newWeight = 30;
    else if (name === "Keagamaan") newWeight = 30;

    if (newWeight > 0) {
      await updateDoc(doc(db, "criteria", d.id), { weight: newWeight });
      console.log(`Updated ${name} weight to ${newWeight}`);
    }
  }
  process.exit(0);
}

updateWeights().catch(console.error);
