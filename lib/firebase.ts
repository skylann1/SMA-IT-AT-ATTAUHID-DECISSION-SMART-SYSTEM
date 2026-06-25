import { initializeApp, getApps, getApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";
import { getStorage } from "firebase/storage";

export const firebaseConfig = {
  apiKey: "AIzaSyBrsfIbYXakabpT3t0uc0MiGS_vwkUBi1c",
  authDomain: "my-first-next-app-cf3f0.firebaseapp.com",
  projectId: "my-first-next-app-cf3f0",
  storageBucket: "my-first-next-app-cf3f0.firebasestorage.app",
  messagingSenderId: "770787666179",
  appId: "1:770787666179:web:1397be61d3f0f992e56136",
  measurementId: "G-1GCES3ERJW"
};

// Initialize Firebase only if there are no apps initialized yet.
const app = getApps().length > 0 ? getApp() : initializeApp(firebaseConfig);

const auth = getAuth(app);
const db = getFirestore(app);
const storage = getStorage(app);

export { app, auth, db, storage };
