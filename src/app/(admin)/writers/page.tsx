"use client";

import { useEffect, useState } from "react";
import { collection, doc, increment, onSnapshot, setDoc } from "firebase/firestore";
import { db, sendUserNotification, toUserRecipientId } from "@/lib/firebase";

interface WriterRow {
  id: string;
  writerName?: string;
  phone?: string;
  bio?: string;
  approvalStatus?: string;
  balance?: number;
  readEarnedAmount?: number;
  totalReads?: number;
  totalUnlockedViews?: number;
}

export default function WritersManagementPage() {
  const [writers, setWriters] = useState<WriterRow[]>([]);
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [customAmount, setCustomAmount] = useState<Record<string, string>>({});
  const [toast, setToast] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "writers"), (snap) => {
      const list: WriterRow[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
      setWriters(list);
    });
    return () => unsub();
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const updateApproval = async (w: WriterRow, nextStatus: "APPROVED" | "PENDING" | "REJECTED") => {
    const nextRole = nextStatus === "APPROVED" ? "WRITER" : "READER";
    const phone = w.phone || w.id.replace("writer_", "");
    const recipientId = toUserRecipientId(w.id, phone);

    await setDoc(
      doc(db, "writers", w.id),
      { approvalStatus: nextStatus, role: nextRole },
      { merge: true }
    );

    if (recipientId) {
      await setDoc(
        doc(db, "users", recipientId),
        { writerApprovalStatus: nextStatus, role: nextRole, writerId: w.id },
        { merge: true }
      );
      if (nextStatus === "APPROVED") {
        await sendUserNotification({
          recipientId,
          type: "WRITER_MODERATION",
          title: "🎉 আপনি লেখক হিসেবে অনুমোদিত হয়েছেন!",
          message: "এখন আপনি নতুন গল্প ও পর্ব লিখে প্রকাশ করতে পারবেন।",
          writerId: w.id,
          dedupeKey: `writer_approved_${w.id}`,
        });
      }
    }
    notify(`Writer স্ট্যাটাস ${nextStatus} করা হয়েছে`);
  };

  const adjustBalance = async (w: WriterRow, delta: number) => {
    if (!delta || Number.isNaN(delta)) return;
    const phone = w.phone || w.id.replace("writer_", "");
    const recipientId = toUserRecipientId(w.id, phone);

    await setDoc(doc(db, "writers", w.id), { balance: increment(delta) }, { merge: true });
    if (delta > 0 && recipientId) {
      await sendUserNotification({
        recipientId,
        type: "MILESTONE_BONUS",
        title: `🎁 আপনার অ্যাকাউন্টে +৳${delta} যুক্ত হয়েছে!`,
        message: `অ্যাডমিন প্যানেল থেকে আপনার ব্যালেন্সে ৳${delta} অ্যাডজাস্ট করা হয়েছে।`,
        writerId: w.id,
      });
    }
    notify(`ব্যালেন্স ${delta > 0 ? "+" : ""}৳${delta} আপডেট হয়েছে`);
  };

  const filtered = writers.filter((w) => {
    const q = search.trim().toLowerCase();
    const matchQ =
      !q ||
      w.id.toLowerCase().includes(q) ||
      (w.writerName || "").toLowerCase().includes(q) ||
      (w.phone || "").toLowerCase().includes(q);
    const st = (w.approvalStatus || "PENDING").toUpperCase();
    const matchSt = statusFilter === "ALL" || st === statusFilter;
    return matchQ && matchSt;
  });

  return (
    <div className="space-y-5">
      <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">✍️ রাইটার ম্যানেজমেন্ট (Writers)</h2>
          <p className="text-xs text-gray-500 mt-1">
            লেখক অ্যাপ্রুভাল, ৭৫%+ রিড আয়, এবং ম্যানুয়াল ব্যালেন্স নিয়ন্ত্রণ
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="লেখকের নাম বা ID..."
            className="px-3.5 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm"
          />
          <select
            value={statusFilter}
            onChange={(e) => setStatusFilter(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm font-semibold"
          >
            <option value="ALL">সব রাইটার ({writers.length})</option>
            <option value="PENDING">Pending Approval</option>
            <option value="APPROVED">Approved</option>
            <option value="REJECTED">Rejected</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-xs uppercase text-gray-600 border-b">
            <tr>
              <th className="p-3.5">রাইটার তথ্য</th>
              <th className="p-3.5">Approval</th>
              <th className="p-3.5">রিড ও আয়</th>
              <th className="p-3.5">বর্তমান ব্যালেন্স</th>
              <th className="p-3.5">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((w) => {
              const st = (w.approvalStatus || "PENDING").toUpperCase();
              const badge =
                st === "APPROVED"
                  ? "bg-emerald-100 text-emerald-700"
                  : st === "REJECTED"
                  ? "bg-red-100 text-red-700"
                  : "bg-amber-100 text-amber-800";

              return (
                <tr key={w.id}>
                  <td className="p-3.5">
                    <div className="font-bold">{w.writerName || "Mahmud"}</div>
                    <div className="text-xs text-gray-500">{w.phone || w.id}</div>
                    {w.bio && <div className="text-xs text-gray-400 mt-1 line-clamp-1">{w.bio}</div>}
                  </td>
                  <td className="p-3.5">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${badge}`}>{st}</span>
                  </td>
                  <td className="p-3.5 text-xs">
                    <div className="font-bold">👁️ {Number(w.totalReads || 0)} রিড (৭৫%+)</div>
                    <div className="text-emerald-700">রিড আয়: ৳{Number(w.readEarnedAmount || 0).toFixed(2)}</div>
                    <div className="text-gray-400">🔓 {Number(w.totalUnlockedViews || 0)} আনলক (আয় নেই)</div>
                  </td>
                  <td className="p-3.5 font-bold text-base">৳{Number(w.balance || 0).toFixed(2)}</td>
                  <td className="p-3.5 space-y-2">
                    <div className="flex flex-wrap gap-1.5">
                      <button
                        onClick={() => updateApproval(w, "APPROVED")}
                        className="px-2.5 py-1 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                      >
                        Approve
                      </button>
                      <button
                        onClick={() => updateApproval(w, "PENDING")}
                        className="px-2.5 py-1 rounded-lg bg-amber-600 text-white text-xs font-bold"
                      >
                        Pending
                      </button>
                      <button
                        onClick={() => updateApproval(w, "REJECTED")}
                        className="px-2.5 py-1 rounded-lg bg-red-600 text-white text-xs font-bold"
                      >
                        Reject
                      </button>
                    </div>

                    <div className="flex items-center gap-1.5">
                      <input
                        type="number"
                        placeholder="৳ পরিমাণ"
                        value={customAmount[w.id] || ""}
                        onChange={(e) =>
                          setCustomAmount((prev) => ({ ...prev, [w.id]: e.target.value }))
                        }
                        className="w-24 px-2 py-1 rounded-lg border border-gray-300 text-xs"
                      />
                      <button
                        onClick={() => {
                          adjustBalance(w, Number(customAmount[w.id] || 0));
                          setCustomAmount((prev) => ({ ...prev, [w.id]: "" }));
                        }}
                        className="px-2.5 py-1 rounded-lg bg-[#1877f2] text-white text-xs font-bold"
                      >
                        যোগ/বিয়োগ
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-gray-500">
                  কোনো রাইটার পাওয়া যায়নি।
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {toast && (
        <div className="fixed bottom-5 right-5 bg-gray-900 text-white px-4 py-2.5 rounded-xl text-xs font-bold shadow-lg">
          {toast}
        </div>
      )}
    </div>
  );
}
