"use client";

import { useState } from "react";
import { signInWithEmailAndPassword } from "firebase/auth";
import { useRouter } from "next/navigation";
import { auth } from "@/lib/firebase";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace("/dashboard");
    } catch (err: any) {
      setError("লগইন ব্যর্থ হয়েছে: ইমেইল বা পাসওয়ার্ড সঠিক নয়।");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center p-4 bg-[#f0f2f5]">
      <form
        onSubmit={handleLogin}
        className="w-full max-w-md bg-white rounded-2xl shadow-sm p-7 space-y-5"
      >
        <div>
          <h1 className="text-2xl font-bold text-[#1877f2]">📚 Kolpo Lipi Admin</h1>
          <p className="text-sm text-gray-500 mt-1">অ্যাডমিন অ্যাকাউন্ট দিয়ে লগইন করুন</p>
        </div>

        {error && (
          <div className="bg-red-50 text-red-700 text-xs font-semibold p-3 rounded-xl">
            {error}
          </div>
        )}

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-700">অ্যাডমিন ইমেইল</label>
          <input
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="admin@kolpolipi.com"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm"
          />
        </div>

        <div className="space-y-1.5">
          <label className="text-xs font-bold text-gray-700">পাসওয়ার্ড</label>
          <input
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            placeholder="••••••••"
            className="w-full px-3.5 py-2.5 rounded-xl border border-gray-300 bg-gray-50 text-sm"
          />
        </div>

        <button
          type="submit"
          disabled={loading}
          className="w-full py-2.5 rounded-xl bg-[#1877f2] text-white font-bold text-sm hover:opacity-95 disabled:opacity-50"
        >
          {loading ? "লগইন হচ্ছে..." : "প্রবেশ করুন"}
        </button>
      </form>
    </div>
  );
}
