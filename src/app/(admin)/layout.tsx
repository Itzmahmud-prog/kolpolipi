import AdminGuard from "@/components/AdminGuard";
import Sidebar from "@/components/Sidebar";

export default function AdminLayout({ children }: { children: React.ReactNode }) {
  return (
    <AdminGuard>
      <div className="min-h-screen flex flex-col lg:flex-row bg-[#f0f2f5]">
        <Sidebar />
        <main className="flex-1 p-4 md:p-7 max-w-7xl mx-auto w-full">{children}</main>
      </div>
    </AdminGuard>
  );
}
