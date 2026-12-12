"use client";

import { useEffect, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import Link from "next/link";
import { db } from "@/lib/firebase";

export default function DashboardPage() {
  const [stats, setStats] = useState({
    users: 0,
    writers: 0,
    pendingWriters: 0,
    chapters: 0,
    pendingChapters: 0,
    totalReads75: 0,
    totalReadIncome: 0,
    pendingPayouts: 0,
    pendingPayoutAmount: 0,
  });

  useEffect(() => {
    const unsubUsers = onSnapshot(collection(db, "users"), (snap) => {
      setStats((s) => ({ ...s, users: snap.size }));
    });

    const unsubWriters = onSnapshot(collection(db, "writers"), (snap) => {
      let pendingW = 0;
      snap.forEach((d) => {
        if ((d.data().approvalStatus || "PENDING").toUpperCase() === "PENDING") pendingW++;
      });
      setStats((s) => ({ ...s, writers: snap.size, pendingWriters: pendingW }));
    });

    const unsubChapters = onSnapshot(collection(db, "chapters"), (snap) => {
      let pendingC = 0;
      let reads = 0;
      let income = 0;
      snap.forEach((d) => {
        const data = d.data();
        if ((data.approvalStatus || "PENDING").toUpperCase() === "PENDING") pendingC++;
        reads += Number(data.totalViews || 0);
        income += Number(data.earnedAmount || 0);
      });
      setStats((s) => ({
        ...s,
        chapters: snap.size,
        pendingChapters: pendingC,
        totalReads75: reads,
        totalReadIncome: income,
      }));
    });

    const unsubPayouts = onSnapshot(collection(db, "payout_requests"), (snap) => {
      let pCount = 0;
      let pAmt = 0;
      snap.forEach((d) => {
        const data = d.data();
        if ((data.status || "PENDING").toUpperCase() === "PENDING") {
          pCount++;
          pAmt += Number(data.amount || 0);
        }
      });
      setStats((s) => ({ ...s, pendingPayouts: pCount, pendingPayoutAmount: pAmt }));
    });

    return () => {
      unsubUsers();
      unsubWriters();
      unsubChapters();
      unsubPayouts();
    };
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm">
        <h2 className="text-xl font-bold">📊 ড্যাশবোর্ড ও সারসংক্ষেপ</h2>
        <p className="text-xs text-gray-500 mt-1">
          শুধুমাত্র ৭৫%+ গল্প পড়া (Read) থেকে আয় গণনা করা হয়; Rewarded Ad আনলকে কোনো আয় যোগ হয় না।
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm">
          <div className="text-xs font-semibold text-gray-500">মোট রিড (৭৫%+ পঠিত)</div>
          <div className="text-2xl font-bold mt-1">{stats.totalReads75}</div>
          <div className="text-xs text-emerald-600 mt-1">মোট আয়: ৳{stats.totalReadIncome.toFixed(2)}</div>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm">
          <div className="text-xs font-semibold text-gray-500">মোট পাঠক (Users)</div>
          <div className="text-2xl font-bold mt-1">{stats.users}</div>
          <Link href="/users" className="text-xs text-[#1877f2] font-semibold mt-1 inline-block">
            ইউজার ম্যানেজ করুন →
          </Link>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm">
          <div className="text-xs font-semibold text-gray-500">মোট রাইটার (Writers)</div>
          <div className="text-2xl font-bold mt-1">{stats.writers}</div>
          <Link href="/writers" className="text-xs text-amber-600 font-semibold mt-1 inline-block">
            Pending অ্যাপ্রুভাল: {stats.pendingWriters} →
          </Link>
        </div>

        <div className="bg-white p-5 rounded-2xl shadow-sm">
          <div className="text-xs font-semibold text-gray-500">Pending উইথড্র</div>
          <div className="text-2xl font-bold mt-1">{stats.pendingPayouts}টি</div>
          <Link href="/payouts" className="text-xs text-red-600 font-semibold mt-1 inline-block">
            মোট ৳{stats.pendingPayoutAmount.toFixed(2)} পেন্ডিং →
          </Link>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="bg-white p-6 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">📖 পেন্ডিং গল্পের পর্ব</h3>
            <p className="text-xs text-gray-500 mt-1">
              মোট {stats.chapters}টি পর্বের মধ্যে {stats.pendingChapters}টি রিভিউয়ের অপেক্ষায়
            </p>
          </div>
          <Link
            href="/chapters"
            className="px-4 py-2 rounded-xl bg-[#1877f2] text-white text-xs font-bold"
          >
            মডারেট করুন
          </Link>
        </div>

        <div className="bg-white p-6 rounded-2xl shadow-sm flex items-center justify-between">
          <div>
            <h3 className="font-bold text-base">🔔 কাস্টম নোটিফিকেশন</h3>
            <p className="text-xs text-gray-500 mt-1">
              পাঠক বা লেখকদের আলাদাভাবে ঘোষণা ও ডীপ-লিংক পাঠান
            </p>
          </div>
          <Link
            href="/notifications"
            className="px-4 py-2 rounded-xl bg-gray-900 text-white text-xs font-bold"
          >
            পাঠান
          </Link>
        </div>
      </div>
    </div>
  );
}
