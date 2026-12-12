"use client";

import { useEffect, useState } from "react";
import { collection, doc, onSnapshot, setDoc } from "firebase/firestore";
import { db, sendUserNotification } from "@/lib/firebase";

interface UserRow {
  id: string;
  name?: string;
  phone?: string;
  role?: string;
  blocked?: boolean;
  bookmarkedStories?: string[];
  readStories?: string[];
  displayMode?: string;
  updatedAt?: number;
}

export default function UsersManagementPage() {
  const [users, setUsers] = useState<UserRow[]>([]);
  const [search, setSearch] = useState("");
  const [filterRole, setFilterRole] = useState("ALL");
  const [toast, setToast] = useState("");

  useEffect(() => {
    const unsub = onSnapshot(collection(db, "users"), (snap) => {
      const list: UserRow[] = snap.docs.map((d) => ({ id: d.id, ...(d.data() as any) }));
      list.sort((a, b) => (b.updatedAt || 0) - (a.updatedAt || 0));
      setUsers(list);
    });
    return () => unsub();
  }, []);

  const notify = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(""), 2500);
  };

  const toggleBlockUser = async (u: UserRow) => {
    const nextBlocked = !u.blocked;
    await setDoc(doc(db, "users", u.id), { blocked: nextBlocked }, { merge: true });
    notify(nextBlocked ? "ইউজার ব্লক করা হয়েছে" : "ইউজার আনব্লক করা হয়েছে");
  };

  const promoteToWriter = async (u: UserRow) => {
    const phone = u.phone || u.id.replace("user_", "");
    const writerId = `writer_${phone}`;
    await setDoc(
      doc(db, "users", u.id),
      { role: "WRITER", writerApprovalStatus: "APPROVED", writerId },
      { merge: true }
    );
    await setDoc(
      doc(db, "writers", writerId),
      {
        writerName: u.name || "Writer",
        phone,
        approvalStatus: "APPROVED",
        role: "WRITER",
      },
      { merge: true }
    );
    await sendUserNotification({
      recipientId: u.id,
      type: "WRITER_MODERATION",
      title: "🎉 আপনি লেখক হিসেবে অনুমোদিত হয়েছেন!",
      message: "অ্যাডমিন আপনার অ্যাকাউন্টকে Writer হিসেবে যুক্ত করেছেন।",
      writerId,
    });
    notify("ইউজারকে Writer হিসেবে অনুমোদন দেওয়া হয়েছে");
  };

  const filtered = users.filter((u) => {
    const q = search.trim().toLowerCase();
    const matchQuery =
      !q ||
      u.id.toLowerCase().includes(q) ||
      (u.name || "").toLowerCase().includes(q) ||
      (u.phone || "").toLowerCase().includes(q);
    const role = (u.role || "READER").toUpperCase();
    const matchRole =
      filterRole === "ALL" ||
      (filterRole === "BLOCKED" ? Boolean(u.blocked) : role === filterRole);
    return matchQuery && matchRole;
  });

  return (
    <div className="space-y-5">
      <div className="bg-white p-6 rounded-2xl shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold">👤 ইউজার ম্যানেজমেন্ট (Readers)</h2>
          <p className="text-xs text-gray-500 mt-1">
            সাধারণ পাঠকদের প্রোফাইল, বুকমার্ক/পঠিত গল্প, ব্লক স্ট্যাটাস ও রাইটার রোল নিয়ন্ত্রণ
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="নাম, ফোন বা User ID..."
            className="px-3.5 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm"
          />
          <select
            value={filterRole}
            onChange={(e) => setFilterRole(e.target.value)}
            className="px-3 py-2 rounded-xl border border-gray-300 bg-gray-50 text-sm font-semibold"
          >
            <option value="ALL">সব ইউজার ({users.length})</option>
            <option value="READER">শুধু Reader</option>
            <option value="WRITER">Writer রোলপ্রাপ্ত</option>
            <option value="BLOCKED">Blocked</option>
          </select>
        </div>
      </div>

      <div className="bg-white rounded-2xl shadow-sm overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 text-xs uppercase text-gray-600 border-b">
            <tr>
              <th className="p-3.5">User ID & নাম</th>
              <th className="p-3.5">রোল ও থিম</th>
              <th className="p-3.5">অ্যাক্টিভিটি</th>
              <th className="p-3.5">স্ট্যাটাস</th>
              <th className="p-3.5">অ্যাকশন</th>
            </tr>
          </thead>
          <tbody className="divide-y">
            {filtered.map((u) => {
              const role = (u.role || "READER").toUpperCase();
              return (
                <tr key={u.id}>
                  <td className="p-3.5">
                    <div className="font-bold">{u.name || "পাঠক"}</div>
                    <div className="text-xs text-gray-500">{u.phone || u.id}</div>
                  </td>
                  <td className="p-3.5">
                    <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-blue-50 text-blue-700">
                      {role}
                    </span>
                    <div className="text-xs text-gray-500 mt-1">থিম: {u.displayMode || "LIGHT"}</div>
                  </td>
                  <td className="p-3.5 text-xs text-gray-600">
                    <div>🔖 বুকমার্ক: {u.bookmarkedStories?.length || 0}টি</div>
                    <div>📖 পঠিত: {u.readStories?.length || 0}টি</div>
                  </td>
                  <td className="p-3.5">
                    {u.blocked ? (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-red-100 text-red-700">
                        BLOCKED
                      </span>
                    ) : (
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-100 text-emerald-700">
                        ACTIVE
                      </span>
                    )}
                  </td>
                  <td className="p-3.5">
                    <div className="flex flex-wrap gap-2">
                      {role !== "WRITER" && (
                        <button
                          onClick={() => promoteToWriter(u)}
                          className="px-3 py-1.5 rounded-lg bg-[#1877f2] text-white text-xs font-bold"
                        >
                          Make Writer
                        </button>
                      )}
                      <button
                        onClick={() => toggleBlockUser(u)}
                        className={`px-3 py-1.5 rounded-lg text-xs font-bold text-white ${
                          u.blocked ? "bg-emerald-600" : "bg-red-600"
                        }`}
                      >
                        {u.blocked ? "Unblock" : "Block"}
                      </button>
                    </div>
                  </td>
                </tr>
              );
            })}
            {filtered.length === 0 && (
              <tr>
                <td colSpan={5} className="p-6 text-center text-gray-500">
                  কোনো ইউজার পাওয়া যায়নি।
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
