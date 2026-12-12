"use client";

import { useEffect, useState } from "react";
import { addDoc, collection, deleteDoc, doc, onSnapshot } from "firebase/firestore";
import { db, sendUserNotification, toUserRecipientId } from "@/lib/firebase";

export default function NotificationsPage() {
  const [scope, setScope] = useState("ALL_USERS");
  const [recipientId, setRecipientId] = useState("");
  const [title, setTitle] = useState("");
  const [message, setMessage] = useState("");
  const [storyTitle, setStoryTitle] = useState("");
  const [chapterNumber, setChapterNumber] = useState("");
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [toast, setToast] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "app_announcements"), (snap) => {
      const list = snap.docs
        .map((d) => ({ id: d.id, ...d.data() }))
        .sort((a: any, b: any) => (b.createdAt || 0) - (a.createdAt || 0));
      setAnnouncements(list);
    });
    return () => unsub();
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) return;
    const now = Date.now();
    const chNum = parseInt(chapterNumber || "0", 10) || 0;

    if (scope === "ALL_USERS") {
      await addDoc(collection(db, "app_announcements"), {
        title: title.trim(),
        message: message.trim(),
        storyTitle: storyTitle.trim(),
        chapterNumber: chNum,
        active: true,
        createdAt: now,
      });
      await sendUserNotification({
        recipientId: "ALL_USERS",
        type: "ADMIN_CUSTOM",
        title: `📢 ${title.trim()}`,
        message: message.trim(),
        storyTitle: storyTitle.trim(),
        chapterNumber: chNum,
      });
    } else {
      const target = recipientId.startsWith("writer_")
        ? toUserRecipientId(recipientId)
        : recipientId.trim();
      if (!target) return;
      await sendUserNotification({
        recipientId: target,
        type: "ADMIN_CUSTOM",
        title: `🔔 ${title.trim()}`,
        message: message.trim(),
        storyTitle: storyTitle.trim(),
        chapterNumber: chNum,
        writerId: recipientId.startsWith("writer_") ? recipientId.trim() : "",
      });
    }

    setTitle("");
    setMessage("");
    setStoryTitle("");
    setChapterNumber("");
    setRecipientId("");
    notify("নোটিফিকেশন সফলভাবে পাঠানো হয়েছে!");
  };

  return (
    <div className="space-y-6">
      <form onSubmit={handleSend} className="bg-white p-6 rounded-2xl shadow-sm space-y-4">
        <h2 className="text-xl font-bold">🔔 নোটিফিকেশন ও ঘোষণা পাঠান</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div>
            <label className="text-xs font-bold text-gray-700">প্রাপক নির্বাচন</label>
            <select
              value={scope}
              onChange={(e) => setScope(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm"
            >
              <option value="ALL_USERS">সব ইউজার (Global Announcement)</option>
              <option value="SPECIFIC_USER">নির্দিষ্ট User ID বা Writer ID</option>
            </select>
          </div>

          {scope === "SPECIFIC_USER" && (
            <div>
              <label className="text-xs font-bold text-gray-700">User ID / Writer ID</label>
              <input
                type="text"
                required
                value={recipientId}
                onChange={(e) => setRecipientId(e.target.value)}
                placeholder="user_017XXXXXXXX বা writer_017XXXXXXXX"
                className="w-full mt-1 px-3 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm"
              />
            </div>
          )}

          <div>
            <label className="text-xs font-bold text-gray-700">শিরোনাম</label>
            <input
              type="text"
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">ডীপ লিংক: গল্পের নাম (ঐচ্ছিক)</label>
            <input
              type="text"
              value={storyTitle}
              onChange={(e) => setStoryTitle(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm"
            />
          </div>

          <div>
            <label className="text-xs font-bold text-gray-700">ডীপ লিংক: পর্ব নম্বর (ঐচ্ছিক)</label>
            <input
              type="number"
              min="0"
              value={chapterNumber}
              onChange={(e) => setChapterNumber(e.target.value)}
              className="w-full mt-1 px-3 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-xs font-bold text-gray-700">বার্তা</label>
          <textarea
            required
            rows={3}
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            className="w-full mt-1 px-3 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm"
          />
        </div>

        <button
          type="submit"
          className="px-5 py-2.5 rounded-xl bg-[#1877f2] text-white text-sm font-bold"
        >
          নোটিফিকেশন পাঠান
        </button>
      </form>

      <div className="bg-white p-6 rounded-2xl shadow-sm space-y-3">
        <h3 className="font-bold text-base">সাম্প্রতিক গ্লোবাল ঘোষণা</h3>
        {announcements.map((a) => (
          <div
            key={a.id}
            className="p-3.5 rounded-xl border border-gray-200 bg-gray-50 flex justify-between items-start gap-3"
          >
            <div>
              <div className="font-bold text-sm">📢 {a.title}</div>
              <div className="text-xs text-gray-600 mt-1">{a.message}</div>
            </div>
            <button
              onClick={() => deleteDoc(doc(db, "app_announcements", a.id))}
              className="text-xs font-bold text-red-600"
            >
              মুছুন
            </button>
          </div>
        ))}
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 bg-gray-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
