"use client";

import { useState } from "react";
import { addDoc, collection, serverTimestamp } from "firebase/firestore";
import { db } from "@/lib/firebase"; // আপনার প্রজেক্টের Firestore export পাথ অনুযায়ী মিলিয়ে নিন

export default function CollectedStoriesPage() {
  const [storyTitle, setStoryTitle] = useState("");
  const [chapterTitle, setChapterTitle] = useState("");
  const [chapterNumber, setChapterNumber] = useState(1);
  const [content, setContent] = useState("");
  const [sourceCredit, setSourceCredit] = useState("");
  const [saving, setSaving] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!storyTitle.trim() || !content.trim()) {
      setStatusMessage("গল্পের নাম এবং কন্টেন্ট দিন।");
      return;
    }

    setSaving(true);
    setStatusMessage(null);

    try {
      await addDoc(collection(db, "chapters"), {
        storyTitle: storyTitle.trim(),
        title: chapterTitle.trim() || `পর্ব ${chapterNumber}`,
        chapterNumber: Number(chapterNumber) || 1,
        content: content.trim(),
        isCollected: true,
        collectedBy: "Collected by Kolpo Lipi",
        sourceCredit: sourceCredit.trim(),
        writerId: "admin_collected",
        writerName: "Kolpo Lipi",
        approvalStatus: "APPROVED",
        revenueEligible: false,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp(),
      });

      setStoryTitle("");
      setChapterTitle("");
      setChapterNumber((prev) => prev + 1);
      setContent("");
      setSourceCredit("");
      setStatusMessage("কালেক্টেড গল্প সফলভাবে সেভ হয়েছে (Collected by Kolpo Lipi)।");
    } catch (err) {
      setStatusMessage("সেভ করতে সমস্যা হয়েছে। কনসোল বা Firestore Rules চেক করুন।");
      console.error(err);
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-xl font-bold text-slate-900">কালেক্টেড গল্প (Collected)</h1>
        <p className="text-sm text-slate-600">
          গল্পের নামের নিচে <span className="italic font-medium">Collected by Kolpo Lipi</span> দেখাবে এবং রাইটার আর্নিংয়ে যুক্ত হবে না।
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">গল্পের নাম</label>
          <input
            type="text"
            value={storyTitle}
            onChange={(e) => setStoryTitle(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            placeholder="যেমন: রাতের ট্রেন"
            required
          />
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">পর্বের শিরোনাম (ঐচ্ছিক)</label>
            <input
              type="text"
              value={chapterTitle}
              onChange={(e) => setChapterTitle(e.target.value)}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
              placeholder="যেমন: প্রথম পর্ব"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">পর্ব নম্বর</label>
            <input
              type="number"
              min={1}
              value={chapterNumber}
              onChange={(e) => setChapterNumber(Number(e.target.value))}
              className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">সোর্স / ক্রেডিট নোট (ঐচ্ছিক)</label>
          <input
            type="text"
            value={sourceCredit}
            onChange={(e) => setSourceCredit(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            placeholder="যেমন: পুরোনো সংকলন / আর্কাইভ"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">গল্প / পর্বের লেখা</label>
          <textarea
            rows={10}
            value={content}
            onChange={(e) => setContent(e.target.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm"
            placeholder="এখানে গল্পের কন্টেন্ট লিখুন বা পেস্ট করুন..."
            required
          />
        </div>

        {statusMessage && (
          <div className="text-sm rounded-lg bg-slate-100 px-3 py-2 text-slate-800">{statusMessage}</div>
        )}

        <button
          type="submit"
          disabled={saving}
          className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
        >
          {saving ? "সেভ হচ্ছে..." : "কালেক্টেড গল্প প্রকাশ করুন"}
        </button>
      </form>
    </div>
  );
}
