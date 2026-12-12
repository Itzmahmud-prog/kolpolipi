import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Kolpo Lipi — Admin Panel",
  description: "Kolpo Lipi Story Platform Admin Dashboard",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="bn">
      <body className="antialiased">{children}</body>
    </html>
  );
}
