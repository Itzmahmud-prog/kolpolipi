"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDoc, onSnapshot, setDoc } from "firebase/firestore";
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

  const [ratePerThousand, setRatePerThousand] = useState<number>(10);
  const [minReadPercent, setMinReadPercent] = useState<number>(75);
  const [minReadSeconds, setMinReadSeconds] = useState<number>(15);
  const [savingRate, setSavingRate] = useState(false);
  const [toast, setToast] = useState("");

  useEffect(() => {
    getDoc(doc(db, "app_config", "global")).then((snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      setRatePerThousand(Number(d.ratePerThousandReads ?? 10));
      setMinReadPercent(Number(d.minReadPercentForView ?? 75));
      setMinReadSeconds(Number(d.minReadSecondsForView ?? 15));
    });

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

  const handleSaveRate = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingRate(true);
    try {
      const safePercent = Math.min(100, Math.max(1, Number(minReadPercent) || 75));
      const safeSeconds = Math.min(300, Math.max(3, Number(minReadSeconds) || 15));
      const safeRate = Math.max(0, Number(ratePerThousand) || 0);

      await setDoc(
        doc(db, "app_config", "global"),
        {
          ratePerThousandReads: safeRate,
          minReadPercentForView: safePercent,
          minReadSecondsForView: safeSeconds,
          rewardAdEarningEnabled: false,
          unlockRewardAmount: 0,
          updatedAt: Date.now(),
        },
        { merge: true }
      );
      setMinReadPercent(safePercent);
      setMinReadSeconds(safeSeconds);
      setRatePerThousand(safeRate);
      setToast(`প্রতি ১,০০০ রিডে ৳${safeRate} (${safePercent}%+, ${safeSeconds}s) রেট সেভ হয়েছে!`);
      setTimeout(() => setToast(""), 2800);
    } finally {
      setSavingRate(false);
    }
  };

  const perSingleRead = (Number(ratePerThousand || 0) / 1000).toFixed(4);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl shadow-sm">
        <h2 className="text-xl font-bold">📊 ড্যাশবোর্ড ও সারসংক্ষেপ</h2>
        <p className="text-xs text-gray-500 mt-1">
          ন্যূনতম {minReadPercent}%+ গল্প পড়া ও অন্তত {minReadSeconds} সেকেন্ড থাকা (Read) থেকে আয় গণনা করা হয়; Rewarded Ad আনলকে কোনো আয় যোগ হয় না।
        </p>
      </div>

      {/* প্রতি ১,০০০ রিডে আয়ের রেট সরাসরি সেট করার কার্ড */}
      <form
        onSubmit={handleSaveRate}
        className="bg-white p-6 rounded-2xl shadow-sm border-2 border-[#1877f2]/20 space-y-4"
      >
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-2">
          <div>
            <h3 className="text-base font-bold text-[#1877f2]">
              💰 প্রতি ১,০০০ রিডে আয়ের হার নির্ধারণ (Read Rate Control)
            </h3>
            <p className="text-xs text-gray-500 mt-0.5">
              বর্তমান হিসাব: প্রতি ১টি বৈধ রিডে ({minReadPercent}%+ পঠিত, ≥{minReadSeconds}s) লেখক পাবেন{" "}
              <strong className="text-gray-900">৳{perSingleRead}</strong>
            </p>
          </div>
          <span className="inline-block px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-[#1877f2]">
            Reward Ad আয়: ৳0.00 (বন্ধ)
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 items-end">
          <div>
            <label className="text-xs font-bold text-gray-700">
              প্রতি ১,০০০ রিডে কত টাকা দেবেন (৳)
            </label>
            <input
              type="number"
              step="0.5"
              min="0"
              required
              value={ratePerThousand}
              onChange={(e) => setRatePerThousand(Number(e.target.value))}
              className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">
              View গণনার ন্যূনতম পড়ার হার (%)
            </label>
            <input
              type="number"
              min="1"
              max="100"
              required
              value={minReadPercent}
              onChange={(e) => setMinReadPercent(Number(e.target.value))}
              className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">
              ন্যূনতম পড়ার সময় (সেকেন্ড)
            </label>
            <input
              type="number"
              min="3"
              max="300"
              required
              value={minReadSeconds}
              onChange={(e) => setMinReadSeconds(Number(e.target.value))}
              className="w-full mt-1 px-3.5 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm font-bold"
            />
          </div>

          <div>
            <button
              type="submit"
              disabled={savingRate}
              className="w-full py-2.5 px-4 rounded-xl bg-[#1877f2] text-white text-sm font-bold hover:opacity-95 disabled:opacity-50"
            >
              {savingRate ? "সেভ হচ্ছে..." : "রেট আপডেট করুন"}
            </button>
          </div>
        </div>
      </form>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl shadow-sm">
          <div className="text-xs font-semibold text-gray-500">মোট রিড ({minReadPercent}%+ পঠিত)</div>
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

      {toast && (
        <div className="fixed bottom-5 right-5 bg-gray-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
