import { db } from "@/lib/firebase";
import { collection, addDoc, serverTimestamp, query, where, orderBy, onSnapshot } from "firebase/firestore";

export interface SystemLog {
  id?: string;
  userId: string;
  userName: string;
  action: string;
  targetId: string;
  targetName: string;
  details: string;
  timestamp: any;
}

export interface Notification {
  id?: string;
  userId: string;
  title: string;
  message: string;
  read: boolean;
  type: "info" | "success" | "warning" | "alert";
  timestamp: any;
}

/**
 * Creates an audit log entry for system transparency.
 */
export async function createAuditLog(
  userId: string,
  userName: string,
  action: string,
  targetId: string,
  targetName: string,
  details: string
) {
  try {
    await addDoc(collection(db, "audit_logs"), {
      userId,
      userName,
      action,
      targetId,
      targetName,
      details,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    console.error("Failed to create audit log:", error);
  }
}

/**
 * Sends a real-time notification to a specific user.
 */
export async function createNotification(
  userId: string,
  title: string,
  message: string,
  type: "info" | "success" | "warning" | "alert" = "info"
) {
  try {
    await addDoc(collection(db, "notifications"), {
      userId,
      title,
      message,
      type,
      read: false,
      timestamp: serverTimestamp(),
    });
  } catch (error) {
    console.error("Failed to create notification:", error);
  }
}
