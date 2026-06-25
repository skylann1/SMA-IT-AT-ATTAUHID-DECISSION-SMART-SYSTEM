import { initializeApp } from "firebase/app";
import { getFirestore, collection, getDocs } from "firebase/firestore";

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

async function checkCriteria() {
  const snap = await getDocs(collection(db, "criteria"));
  snap.docs.forEach(d => console.log(d.id, d.data().name));
  process.exit(0);
}

checkCriteria().catch(console.error);
