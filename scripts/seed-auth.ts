import { initializeApp } from "firebase/app";
import { getAuth, createUserWithEmailAndPassword } from "firebase/auth";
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

const app = initializeApp(firebaseConfig, "seed-auth");
const auth = getAuth(app);

const dataPath = path.join(process.cwd(), "data-siswa.json");
const students = JSON.parse(fs.readFileSync(dataPath, "utf-8"));

async function seedAuth() {
  let count = 0;
  for (const s of students) {
    const email = `${s.nis}@siswa.com`;
    const password = s.nis; // Default password = NIS
    try {
      await createUserWithEmailAndPassword(auth, email, password);
      console.log(`Created auth account for: ${email}`);
      count++;
    } catch (e: any) {
      if (e.code === 'auth/email-already-in-use') {
        console.log(`Account ${email} already exists.`);
      } else if (e.code === 'auth/weak-password') {
        const paddedPassword = password.padEnd(6, '0');
        try {
          await createUserWithEmailAndPassword(auth, email, paddedPassword);
          console.log(`Created auth account for: ${email} with padded password (${paddedPassword})`);
          count++;
        } catch(err: any) {
          console.error(`Failed again for ${email}: ${err.message}`);
        }
      } else {
        console.error(`Failed to create account ${email}:`, e.message);
      }
    }
  }
  console.log(`\nSuccessfully created ${count} auth accounts!`);
  process.exit(0);
}

seedAuth().catch(console.error);
