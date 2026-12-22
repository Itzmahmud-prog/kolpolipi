"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { signOut } from "firebase/auth";
import { auth } from "@/lib/firebase";
import {
  LayoutDashboard,
  Users,
  PenTool,
  BookOpen,
  BookmarkPlus,
  Wallet,
  Bell,
  Settings,
  LogOut,
} from "lucide-react";

const navItems = [
  { href: "/dashboard", label: "ড্যাশবোর্ড ও আয়", icon: LayoutDashboard },
  { href: "/users", label: "ইউজার (Reader)", icon: Users },
  { href: "/writers", label: "রাইটার (Writer)", icon: PenTool },
  { href: "/chapters", label: "গল্প ও পর্ব মডারেশন", icon: BookOpen },
  { href: "/collected-stories", label: "কালেক্টেড গল্প (Collected)", icon: BookmarkPlus },
  { href: "/payouts", label: "উইথড্র ও পেমেন্ট", icon: Wallet },
  { href: "/notifications", label: "নোটিফিকেশন ও ঘোষণা", icon: Bell },
  { href: "/settings", label: "গ্লোবাল সেটিংস", icon: Settings },
];

export default function Sidebar() {
  const pathname = usePathname();
  const router = useRouter();

  const handleLogout = async () => {
    await signOut(auth);
    router.replace("/login");
  };

  return (
    <aside className="w-full lg:w-64 bg-white border-b lg:border-b-0 lg:border-r border-gray-200 flex flex-col justify-between shrink-0">
      <div>
        <div className="p-5 border-b border-gray-100">
          <h1 className="text-xl font-bold text-[#1877f2]">📚 Kolpo Lipi</h1>
          <p className="text-xs text-gray-500 mt-1">Admin Control Center</p>
        </div>

        <nav className="p-3 flex lg:flex-col gap-1 overflow-x-auto">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = pathname === item.href || pathname.startsWith(`${item.href}/`);
            return (
              <Link
                key={item.href}
                href={item.href}
                className={`flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold whitespace-nowrap transition ${
                  active
                    ? "bg-[#e7f0ff] text-[#1877f2]"
                    : "text-gray-700 hover:bg-gray-100"
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>
      </div>

      <div className="p-3 border-t border-gray-100 hidden lg:block">
        <button
          onClick={handleLogout}
          className="w-full flex items-center gap-2.5 px-3.5 py-2.5 rounded-xl text-sm font-semibold text-red-600 hover:bg-red-50 transition"
        >
          <LogOut className="w-4 h-4" />
          <span>লগআউট</span>
        </button>
      </div>
    </aside>
  );
}
