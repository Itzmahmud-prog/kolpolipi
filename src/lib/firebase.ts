import { initializeApp, getApps, getApp } from "firebase/app";
import { getFirestore, collection, addDoc } from "firebase/firestore";
import { getAuth } from "firebase/auth";

const firebaseConfig = {
  apiKey: "AIzaSyCQYPWomeaukq2CigqhLCkzAJa0e7v6IFA",
  authDomain: "kolpo-lipi.firebaseapp.com",
  projectId: "kolpo-lipi",
  storageBucket: "kolpo-lipi.firebasestorage.app",
  messagingSenderId: "969727723551",
  appId: "1:969727723551:web:234f59488b79617bcaad2a",
  measurementId: "G-K8PMEMPC2S",
};

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const db = getFirestore(app);
export const auth = getAuth(app);

export function toUserRecipientId(writerId: string, phone = ""): string {
  const cleanPhone = phone.trim();
  if (/^01[3-9][0-9]{8}$/.test(cleanPhone)) {
    return `user_${cleanPhone}`;
  }
  const cleanWid = (writerId || "").trim();
  if (!cleanWid) return "";
  if (cleanWid.startsWith("writer_")) {
    return "user_" + cleanWid.slice("writer_".length);
  }
  return cleanWid;
}

export async function sendUserNotification(params: {
  recipientId: string;
  type?: string;
  title: string;
  message: string;
  storyTitle?: string;
  chapterNumber?: number;
  writerId?: string;
  dedupeKey?: string;
}) {
  if (!params.recipientId || !params.title) return;
  const now = Date.now();
  await addDoc(collection(db, "user_notifications"), {
    recipientId: params.recipientId,
    type: params.type || "ADMIN_CUSTOM",
    title: params.title,
    message: params.message || "",
    storyTitle: params.storyTitle || "",
    chapterNumber: Number(params.chapterNumber) || 0,
    writerId: params.writerId || "",
    dedupeKey: params.dedupeKey || `${params.recipientId}_${params.type || "ADMIN_CUSTOM"}_${now}`,
    read: false,
    createdAt: now,
  });
}
