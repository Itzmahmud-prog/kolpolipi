"use client";

import { useEffect, useState } from "react";
import { collection, doc, increment, onSnapshot, setDoc, updateDoc } from "firebase/firestore";
import { db, sendUserNotification, toUserRecipientId } from "@/lib/firebase";

interface PayoutRow {
  id: string;
  writerId?: string;
  writerName?: string;
  method?: string;
  account?: string;
  amount?: number;
  status?: string;
  createdAt?: number;
}

export default function PayoutsPage() {
  const [payouts, setPayouts] = useState<PayoutRow[]>([]);
  const [filter, setFilter] = useState("PENDING");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "payout_requests"), (snap) => {
      const list: PayoutRow[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
      list.sort((a, b) => (b.createdAt || 0) - (a.createdAt || 0));
      setPayouts(list);
    });
    return () => unsub();
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const markPaid = async (p: PayoutRow) => {
    await updateDoc(doc(db, "payout_requests", p.id), { status: "PAID", paidAt: Date.now() });
    const recipientId = toUserRecipientId(p.writerId || "");
    if (recipientId) {
      await sendUserNotification({
        recipientId,
        type: "PAYOUT_UPDATE",
        title: "💸 উইথড্র পেমেন্ট সম্পন্ন হয়েছে",
        message: `আপনার ৳${Number(p.amount || 0).toFixed(2)} টাকার উইথড্র (${p.method} - ${p.account}) PAID হয়েছে।`,
        writerId: p.writerId || "",
      });
    }
    notify("পেমেন্ট PAID হিসেবে মার্ক করা হয়েছে");
  };

  const rejectAndRefund = async (p: PayoutRow) => {
    const amount = Number(p.amount || 0);
    await updateDoc(doc(db, "payout_requests", p.id), { status: "REJECTED" });
    if (p.writerId && amount > 0) {
      await setDoc(doc(db, "writers", p.writerId), { balance: increment(amount) }, { merge: true });
    }
    const recipientId = toUserRecipientId(p.writerId || "");
    if (recipientId) {
      await sendUserNotification({
        recipientId,
        type: "PAYOUT_UPDATE",
        title: "⚠️ উইথড্র বাতিল ও ব্যালেন্স ফেরত",
        message: `আপনার ৳${amount.toFixed(2)} টাকার উইথড্র রিজেক্ট হয়েছে এবং ব্যালেন্স ফেরত দেওয়া হয়েছে।`,
        writerId: p.writerId || "",
      });
    }
    notify("উইথড্র রিজেক্ট ও ব্যালেন্স রিফান্ড করা হয়েছে");
  };

  const filtered = payouts.filter((p) => {
    const st = (p.status || "PENDING").toUpperCase();
    return filter === "ALL" || st === filter;
  });

  return (
    <div className="space-y-5">
      <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">💸 উইথড্র ও পেমেন্ট ব্যবস্থাপনা</h2>
          <p className="text-xs text-gray-500 mt-1">
            রাইটারদের উইথড্র রিকোয়েস্ট যাচাই, পেমেন্ট সম্পন্ন বা রিফান্ড করুন
          </p>
        </div>

        <div className="flex gap-2">
          {["PENDING", "PAID", "REJECTED", "ALL"].map((f) => (
            <button
              key={f}
              onClick={() => setFilter(f)}
              className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                filter === f ? "bg-[#1877f2] text-white" : "bg-gray-100 text-gray-700"
              }`}
            >
              {f}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-xs uppercase text-gray-600 border-b">
            <tr>
              <th className="p-3.5">রাইটার</th>
              <th className="p-3.5">পেমেন্ট মাধ্যম ও নম্বর</th>
              <th className="p-3.5">পরিমাণ</th>
              <th className="p-3.5">স্ট্যাটাস</th>
              <th className="p-3.5">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((p) => {
              const st = (p.status || "PENDING").toUpperCase();
              const badge =
                st === "PAID"
                  ? "bg-emerald-100 text-emerald-700"
                  : st === "REJECTED"
                  ? "bg-red-100 text-red-700"
                  : "bg-amber-100 text-amber-800";

              return (
                <tr key={p.id}>
                  <td className="p-3.5">
                    <div className="font-bold">{p.writerName || "Mahmud"}</div>
                    <div className="text-xs text-gray-400">{p.writerId}</div>
                  </td>
                  <td className="p-3.5">
                    <div className="font-semibold">{p.method || "-"}</div>
                    <div className="text-xs text-gray-500">{p.account || "-"}</div>
                  </td>
                  <td className="p-3.5 font-bold">৳{Number(p.amount || 0).toFixed(2)}</td>
                  <td className="p-3.5">
                    <span className={`px-2.5 py-0.5 rounded-full text-xs font-bold ${badge}`}>{st}</span>
                  </td>
                  <td className="p-3.5">
                    {st === "PENDING" ? (
                      <div className="flex gap-2">
                        <button
                          onClick={() => markPaid(p)}
                          className="px-3 py-1.5 rounded-lg bg-emerald-600 text-white text-xs font-bold"
                        >
                          Mark Paid
                        </button>
                        <button
                          onClick={() => rejectAndRefund(p)}
                          className="px-3 py-1.5 rounded-lg bg-red-600 text-white text-xs font-bold"
                        >
                          Reject & Refund
                        </button>
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">সম্পন্ন</span>
                    )}
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-gray-500">
                  কোনো উইথড্র রেকর্ড নেই।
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
