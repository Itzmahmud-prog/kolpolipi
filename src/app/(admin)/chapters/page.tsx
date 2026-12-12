"use client";

import { useEffect, useState } from "react";
import { collection, deleteDoc, doc, onSnapshot, updateDoc } from "firebase/firestore";
import { db, sendUserNotification, toUserRecipientId } from "@/lib/firebase";

interface ChapterRow {
  id: string;
  storyTitle?: string;
  chapterNumber?: number;
  writerId?: string;
  writerName?: string;
  category?: string;
  content?: string;
  body?: string;
  isLocked?: boolean;
  isStoryCompleted?: boolean;
  approvalStatus?: string;
  totalViews?: number;
  earnedAmount?: number;
  createdAt?: number;
}

export default function ChaptersModerationPage() {
  const [chapters, setChapters] = useState<ChapterRow[]>([]);
  const [tab, setTab] = useState("PENDING");
  const [selectedChapter, setSelectedChapter] = useState<ChapterRow | null>(null);
  const [rejectReason, setRejectReason] = useState("");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "chapters"), (snap) => {
      const list: ChapterRow[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setChapters(list);
    });
    return () => unsub();
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const handleModeration = async (ch: ChapterRow, nextStatus: "APPROVED" | "REJECTED") => {
    await updateDoc(doc(db, "chapters", ch.id), {
      approvalStatus: nextStatus,
      rejectionReason: nextStatus === "REJECTED" ? rejectReason.trim() : "",
    });

    const recipientId = toUserRecipientId(ch.writerId || "");
    if (recipientId) {
      const title = ch.storyTitle || "গল্প";
      const num = ch.chapterNumber || 1;
      await sendUserNotification({
        recipientId,
        type: "WRITER_MODERATION",
        title:
          nextStatus === "APPROVED"
            ? "✅ আপনার পর্ব অনুমোদিত হয়েছে"
            : "❌ পর্বটি অনুমোদন পায়নি",
        message:
          nextStatus === "APPROVED"
            ? `"${title}" — পর্ব ${num} এখন পাঠকদের জন্য প্রকাশিত।`
            : `"${title}" — পর্ব ${num} রিজেক্ট হয়েছে। ${rejectReason ? "কারণ: " + rejectReason : ""}`,
        storyTitle: title,
        chapterNumber: num,
        writerId: ch.writerId || "",
      });
    }
    setRejectReason("");
    setSelectedChapter(null);
    notify(`পর্বটি ${nextStatus} করা হয়েছে`);
  };

  const toggleLock = async (ch: ChapterRow) => {
    await updateDoc(doc(db, "chapters", ch.id), { isLocked: !ch.isLocked });
    notify("লক স্ট্যাটাস পরিবর্তন করা হয়েছে");
  };

  const handleDelete = async (ch: ChapterRow) => {
    await deleteDoc(doc(db, "chapters", ch.id));
    notify("পর্বটি ডিলিট করা হয়েছে");
  };

  const filtered = chapters.filter((c) => {
    const st = (c.approvalStatus || "PENDING").toUpperCase();
    return tab === "ALL" || st === tab;
  });

  return (
    <div className="space-y-5">
      <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">📖 গল্প ও পর্ব মডারেশন</h2>
          <p className="text-xs text-gray-500 mt-1">
            Pending, Approved ও Rejected আলাদা ট্যাবে পর্ব পর্যালোচনা করুন
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          {["PENDING", "APPROVED", "REJECTED", "ALL"].map((t) => (
            <button
              key={t}
              onClick={() => setTab(t)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                tab === t ? "bg-[#1877f2] text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              {t}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-xs uppercase text-gray-600 border-b">
            <tr>
              <th className="p-3.5">গল্প ও পর্ব</th>
              <th className="p-3.5">লেখক</th>
              <th className="p-3.5">ক্যাটাগরি ও লক</th>
              <th className="p-3.5">৭৫%+ রিড ও আয়</th>
              <th className="p-3.5">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((ch) => (
              <tr key={ch.id}>
                <td className="p-3.5 max-w-md">
                  <div className="font-bold">
                    {ch.storyTitle || "নামহীন গল্প"} — পর্ব {ch.chapterNumber || 1}
                  </div>
                  <p className="text-xs text-gray-500 mt-1 line-clamp-2">
                    {ch.body || ch.content || ""}
                  </p>
                </td>
                <td className="p-3.5 text-xs">
                  <div className="font-bold">{ch.writerName || "Mahmud"}</div>
                  <div className="text-gray-400">{ch.writerId}</div>
                </td>
                <td className="p-3.5 text-xs">
                  <div>{ch.category || "গল্প"}</div>
                  <button
                    onClick={() => toggleLock(ch)}
                    className="mt-1 underline text-[#1877f2] font-semibold"
                  >
                    {ch.isLocked ? "🔒 Ad Locked (পরিবর্তন)" : "🔓 Free (পরিবর্তন)"}
                  </button>
                </td>
                <td className="p-3.5 text-xs">
                  <div className="font-bold">👁️ {Number(ch.totalViews || 0)} রিড</div>
                  <div className="text-emerald-700">৳{Number(ch.earnedAmount || 0).toFixed(2)}</div>
                </td>
                <td className="p-3.5">
                  <div className="flex flex-wrap gap-1.5">
                    <button
                      onClick={() => setSelectedChapter(ch)}
                      className="px-2.5 py-1 rounded-lg bg-gray-800 text-white text-xs font-bold"
                    >
                      পড়ুন
                    </button>
                    <button
                      onClick={() => handleModeration(ch, "APPROVED")}
                      className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                    >
                      Approve
                    </button>
                    <button
                      onClick={() => handleModeration(ch, "REJECTED")}
                      className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold"
                    >
                      Reject
                    </button>
                    <button
                      onClick={() => handleDelete(ch)}
                      className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-bold"
                    >
                      Delete
                    </button>
                  </div>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-gray-500">
                  এই ট্যাবে কোনো পর্ব নেই।
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {selectedChapter && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex justify-between items-start">
              <div>
                <h3 className="text-lg font-bold">
                  {selectedChapter.storyTitle} — পর্ব {selectedChapter.chapterNumber}
                </h3>
                <p className="text-xs text-gray-500">লেখক: {selectedChapter.writerName}</p>
              </div>
              <button
                onClick={() => setSelectedChapter(null)}
                className="text-sm font-bold text-gray-500"
              >
                ✕
              </button>
            </div>

            <div className="overflow-y-auto p-4 bg-gray-50 rounded-xl text-sm whitespace-pre-wrap leading-relaxed flex-1">
              {selectedChapter.body || selectedChapter.content || ""}
            </div>

            <input
              type="text"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="রিজেক্ট করলে কারণ লিখুন (ঐচ্ছিক)..."
              className="w-full px-3 py-2 rounded-xl border border-gray-300 text-xs"
            />

            <div className="flex justify-end gap-2">
              <button
                onClick={() => handleModeration(selectedChapter, "APPROVED")}
                className="px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
              >
                Approve করুন
              </button>
              <button
                onClick={() => handleModeration(selectedChapter, "REJECTED")}
                className="px-4 py-2 rounded-xl bg-red-600 text-white text-xs font-bold"
              >
                Reject করুন
              </button>
            </div>
          </div>
        </div>
      )}

      {toast && (
        <div className="fixed bottom-5 right-5 bg-gray-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
