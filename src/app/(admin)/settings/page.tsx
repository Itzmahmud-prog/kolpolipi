"use client";

import { useEffect, useState } from "react";
import { collection, doc, getDoc, getDocs, setDoc } from "firebase/firestore";
import { db, sendUserNotification, toUserRecipientId } from "@/lib/firebase";

function getAdminPeriodKey(periodType: string): string {
  const now = new Date();
  const year = now.getFullYear();
  if (periodType === "WEEKLY") {
    const firstJan = new Date(year, 0, 1);
    const days = Math.floor((now.getTime() - firstJan.getTime()) / 86400000);
    const week = Math.ceil((days + firstJan.getDay() + 1) / 7);
    return `${year}-W${String(week).padStart(2, "0")}`;
  }
  const month = now.getMonth() + 1;
  return `${year}-${String(month).padStart(2, "0")}`;
}

async function notifyWritersTargetStarted({
  period,
  metric,
  threshold,
  amount,
}: {
  period: string;
  metric: string;
  threshold: number;
  amount: number;
}) {
  const periodType = period === "WEEKLY" ? "WEEKLY" : "MONTHLY";
  const periodKey = getAdminPeriodKey(periodType);
  const cycleRef = doc(db, "writer_bonus_cycles", `${periodType}_${periodKey}`);
  const existingCycle = await getDoc(cycleRef);

  if (existingCycle.exists() && existingCycle.data()?.notified) {
    return false;
  }

  const periodLabel = periodType === "WEEKLY" ? "সাপ্তাহিক" : "মাসিক";
  const metricLabel = metric === "REACTIONS" ? "রিঅ্যাকশন" : "যোগ্য ভিউ";

  await setDoc(
    cycleRef,
    {
      periodType,
      periodKey,
      metric,
      threshold,
      amount,
      notified: true,
      startedAt: Date.now(),
    },
    { merge: true }
  );

  const writersSnap = await getDocs(collection(db, "writers"));
  const tasks: Promise<any>[] = [];

  writersSnap.forEach((wDoc) => {
    const data = wDoc.data() as any;
    const status = String(data.approvalStatus || "APPROVED").toUpperCase();
    if (status === "REJECTED") return;

    const recipientId = toUserRecipientId(wDoc.id, data.phone);
    if (!recipientId) return;

    tasks.push(
      sendUserNotification({
        recipientId,
        type: "TARGET_BONUS_STARTED",
        title: `🎯 নতুন ${periodLabel} টার্গেট বোনাস শুরু হয়েছে!`,
        message: `এই ${periodLabel} পিরিয়ডে ${threshold} টি ${metricLabel} পূর্ণ করলে পাবেন ৳${Number(amount).toFixed(2)} বোনাস। এখনই লেখা শুরু করুন!`,
        writerId: wDoc.id,
        dedupeKey: `target_start_${wDoc.id}_${periodType}_${periodKey}`,
      })
    );
  });

  await Promise.allSettled(tasks);
  return true;
}

export default function SettingsPage() {
  const [form, setForm] = useState({
    defaultTheme: "LIGHT",
    defaultFontSize: 17,
    excerptWordLimit: 50,
    ratePerThousandReads: 10,
    minReadPercentForView: 75,
    minReadSecondsForView: 15,
    minWithdrawAmount: 10,
    categories: "গল্প, রোমান্টিক, রহস্য, ভৌতিক",
    appNotice: "",
    allowWriterPublish: true,
    requireRewardAdForLocked: true,
    showCompletedBadge: true,
    withdrawEnabled: true,
    maintenanceMode: false,
    targetBonusEnabled: false,
    targetBonusPeriod: "MONTHLY",
    targetBonusMetric: "VIEWS",
    targetBonusThreshold: 1000,
    targetBonusAmount: 100,
  });
  const [toast, setToast] = useState("");

  useEffect(() => {
    getDoc(doc(db, "app_config", "global")).then((snap) => {
      if (!snap.exists()) return;
      const d = snap.data();
      setForm({
        defaultTheme: d.defaultTheme || "LIGHT",
        defaultFontSize: d.defaultFontSize ?? 17,
        excerptWordLimit: d.excerptWordLimit ?? 50,
        ratePerThousandReads: d.ratePerThousandReads ?? 10,
        minReadPercentForView: d.minReadPercentForView ?? 75,
        minReadSecondsForView: d.minReadSecondsForView ?? 15,
        minWithdrawAmount: d.minWithdrawAmount ?? 10,
        categories: Array.isArray(d.categories) ? d.categories.join(", ") : "গল্প, রোমান্টিক, রহস্য, ভৌতিক",
        appNotice: d.appNotice || "",
        allowWriterPublish: d.allowWriterPublish ?? true,
        requireRewardAdForLocked: d.requireRewardAdForLocked ?? true,
        showCompletedBadge: d.showCompletedBadge ?? true,
        withdrawEnabled: d.withdrawEnabled ?? true,
        maintenanceMode: d.maintenanceMode ?? false,
        targetBonusEnabled: d.targetBonusEnabled ?? false,
        targetBonusPeriod: d.targetBonusPeriod === "WEEKLY" ? "WEEKLY" : "MONTHLY",
        targetBonusMetric: d.targetBonusMetric === "REACTIONS" ? "REACTIONS" : "VIEWS",
        targetBonusThreshold: d.targetBonusThreshold ?? 1000,
        targetBonusAmount: d.targetBonusAmount ?? 100,
      });
    });
  }, []);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const categories = form.categories
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const safeMinPercent = Math.min(100, Math.max(1, Number(form.minReadPercentForView) || 75));
    const safeMinSeconds = Math.min(300, Math.max(3, Number(form.minReadSecondsForView) || 15));
    const safeTargetThreshold = Math.max(1, Number(form.targetBonusThreshold) || 1000);
    const safeTargetAmount = Math.max(0, Number(form.targetBonusAmount) || 0);

    await setDoc(
      doc(db, "app_config", "global"),
      {
        defaultTheme: form.defaultTheme,
        defaultFontSize: Number(form.defaultFontSize),
        excerptWordLimit: Number(form.excerptWordLimit),
        ratePerThousandReads: Number(form.ratePerThousandReads),
        minReadPercentForView: safeMinPercent,
        minReadSecondsForView: safeMinSeconds,
        rewardAdEarningEnabled: false,
        unlockRewardAmount: 0,
        minWithdrawAmount: Number(form.minWithdrawAmount),
        categories,
        appNotice: form.appNotice.trim(),
        allowWriterPublish: form.allowWriterPublish,
        requireRewardAdForLocked: form.requireRewardAdForLocked,
        showCompletedBadge: form.showCompletedBadge,
        withdrawEnabled: form.withdrawEnabled,
        maintenanceMode: form.maintenanceMode,
        targetBonusEnabled: Boolean(form.targetBonusEnabled),
        targetBonusPeriod: form.targetBonusPeriod === "WEEKLY" ? "WEEKLY" : "MONTHLY",
        targetBonusMetric: form.targetBonusMetric === "REACTIONS" ? "REACTIONS" : "VIEWS",
        targetBonusThreshold: safeTargetThreshold,
        targetBonusAmount: safeTargetAmount,
        updatedAt: Date.now(),
      },
      { merge: true }
    );

    let sentStartNotice = false;
    if (form.targetBonusEnabled && safeTargetAmount > 0) {
      sentStartNotice = await notifyWritersTargetStarted({
        period: form.targetBonusPeriod,
        metric: form.targetBonusMetric,
        threshold: safeTargetThreshold,
        amount: safeTargetAmount,
      });
    }

    setToast(
      sentStartNotice
        ? "সেটিংস সেভ হয়েছে ও লেখকদের টার্গেট শুরুর নোটিফিকেশন পাঠানো হয়েছে!"
        : "গ্লোবাল অ্যাপ সেটিংস সেভ হয়েছে!"
    );
    setTimeout(() => setToast(""), 3000);
  };

  const singleReadEarning = (Number(form.ratePerThousandReads || 0) / 1000).toFixed(4);

  return (
    <form onSubmit={handleSave} className="bg-white p-6 rounded-2xl shadow-sm space-y-6">
      <div>
        <h2 className="text-xl font-bold">⚙️ গ্লোবাল অ্যাপ সেটিংস (app_config/global)</h2>
        <p className="text-xs text-gray-500 mt-1">
          প্রতি ১,০০০ রিডে আয়ের হার, সাপ্তাহিক/মাসিক টার্গেট বোনাস ও অ্যাপ ফিচার নিয়ন্ত্রণ করুন
        </p>
      </div>

      {/* হাইলাইট করা ইনকাম রেট সেকশন */}
      <div className="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h3 className="text-sm font-bold text-[#1877f2]">
            💰 রাইটার আয় ও ভিউ গণনার নিয়ম
          </h3>
          <span className="text-xs font-bold text-gray-700">
            ১ রিড = ৳{singleReadEarning} | ১,০০০ রিড = ৳{Number(form.ratePerThousandReads || 0)}
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-700">প্রতি ১,০০০ রিডে আয় (৳)</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={form.ratePerThousandReads}
              onChange={(e) => setForm({ ...form, ratePerThousandReads: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">View গণনার ন্যূনতম পড়ার হার (%)</label>
            <input
              type="number"
              min="1"
              max="100"
              value={form.minReadPercentForView}
              onChange={(e) => setForm({ ...form, minReadPercentForView: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">ন্যূনতম পড়ার সময় (সেকেন্ড)</label>
            <input
              type="number"
              min="3"
              max="300"
              value={form.minReadSecondsForView}
              onChange={(e) => setForm({ ...form, minReadSecondsForView: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">সর্বনিম্ন উইথড্র পরিমাণ (৳)</label>
            <input
              type="number"
              min="1"
              value={form.minWithdrawAmount}
              onChange={(e) => setForm({ ...form, minWithdrawAmount: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-bold"
            />
          </div>
        </div>
      </div>

      {/* সাপ্তাহিক / মাসিক টার্গেট বোনাস সেকশন */}
      <div className="p-4 rounded-2xl bg-emerald-50/70 border border-emerald-200 space-y-3">
        <div className="flex flex-wrap justify-between items-center gap-2">
          <h3 className="text-sm font-bold text-emerald-800">
            🎯 রাইটার টার্গেট বোনাস (Weekly / Monthly)
          </h3>
          <label className="flex items-center gap-2 text-xs font-bold text-emerald-900">
            <input
              type="checkbox"
              checked={form.targetBonusEnabled}
              onChange={(e) => setForm({ ...form, targetBonusEnabled: e.target.checked })}
            />
            <span>টার্গেট বোনাস সিস্টেম চালু</span>
          </label>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-700">সময়কাল (Period)</label>
            <select
              value={form.targetBonusPeriod}
              onChange={(e) => setForm({ ...form, targetBonusPeriod: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-bold"
            >
              <option value="WEEKLY">সাপ্তাহিক (Weekly)</option>
              <option value="MONTHLY">মাসিক (Monthly)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">টার্গেটের ধরন (View / Reaction)</label>
            <select
              value={form.targetBonusMetric}
              onChange={(e) => setForm({ ...form, targetBonusMetric: e.target.value })}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-bold"
            >
              <option value="VIEWS">যোগ্য ভিউ (Views)</option>
              <option value="REACTIONS">লাভ / রিঅ্যাকশন (Reactions)</option>
            </select>
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">
              টার্গেট সংখ্যা ({form.targetBonusMetric === "REACTIONS" ? "রিঅ্যাকশন" : "ভিউ"})
            </label>
            <input
              type="number"
              min="1"
              value={form.targetBonusThreshold}
              onChange={(e) => setForm({ ...form, targetBonusThreshold: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-bold"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">বোনাস পরিমাণ (৳)</label>
            <input
              type="number"
              step="1"
              min="0"
              value={form.targetBonusAmount}
              onChange={(e) => setForm({ ...form, targetBonusAmount: Number(e.target.value) })}
              className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-white text-sm font-bold"
            />
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div>
          <label className="text-xs font-bold text-gray-700">ডিফল্ট থিম</label>
          <select
            value={form.defaultTheme}
            onChange={(e) => setForm({ ...form, defaultTheme: e.target.value })}
            className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm"
          >
            <option value="LIGHT">LIGHT</option>
            <option value="READING">READING</option>
            <option value="DARK">DARK</option>
          </select>
        </div>

        <div>
          <label className="text-xs font-bold text-gray-700">প্রিভিউ শব্দ সীমা</label>
          <input
            type="number"
            min="20"
            max="300"
            value={form.excerptWordLimit}
            onChange={(e) => setForm({ ...form, excerptWordLimit: Number(e.target.value) })}
            className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm"
          />
        </div>

        <div>
          <label className="text-xs font-bold text-gray-700">ডিফল্ট ফন্ট সাইজ (sp)</label>
          <input
            type="number"
            step="0.5"
            min="12"
            max="28"
            value={form.defaultFontSize}
            onChange={(e) => setForm({ ...form, defaultFontSize: Number(e.target.value) })}
            className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm"
          />
        </div>
      </div>

      <div>
        <label className="text-xs font-bold text-gray-700">ক্যাটাগরি সমূহ (কমা দিয়ে লিখুন)</label>
        <input
          type="text"
          value={form.categories}
          onChange={(e) => setForm({ ...form, categories: e.target.value })}
          className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm"
        />
      </div>

      <div>
        <label className="text-xs font-bold text-gray-700">অ্যাপ নোটিশ / ঘোষণা</label>
        <textarea
          rows={2}
          value={form.appNotice}
          onChange={(e) => setForm({ ...form, appNotice: e.target.value })}
          className="w-full mt-1 px-3 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm"
        />
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 text-xs font-semibold">
        {[
          ["allowWriterPublish", "রাইটারদের নতুন পর্ব সাবমিট চালু"],
          ["requireRewardAdForLocked", "লকড পর্বে Reward Ad আনলক (আয় নেই)"],
          ["showCompletedBadge", "সম্পন্ন গল্পের ব্যাজ দেখান"],
          ["withdrawEnabled", "উইথড্র রিকোয়েস্ট চালু"],
          ["maintenanceMode", "মেইনটেন্যান্স মোড"],
        ].map(([key, label]) => (
          <label key={key} className="flex items-center gap-2 p-3 rounded-xl bg-gray-50 border">
            <input
              type="checkbox"
              checked={(form as any)[key]}
              onChange={(e) => setForm({ ...form, [key]: e.target.checked })}
            />
            <span>{label}</span>
          </label>
        ))}
      </div>

      <button
        type="submit"
        className="px-5 py-2.5 rounded-xl bg-[#1877f2] text-white text-sm font-bold"
      >
        সেটিংস সেভ করুন
      </button>

      {toast && (
        <div className="fixed bottom-5 right-5 bg-gray-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}
    </form>
  );
}
