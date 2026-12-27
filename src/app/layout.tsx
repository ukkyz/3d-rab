import type { Metadata } from "next";
import type { ReactNode } from "react";
import "./globals.css";

export const metadata: Metadata = {
  title: "Rancang3D — Desain Bangunan 3D & Hitung Biaya",
  description:
    "Aplikasi desain 3D untuk rumah, parkir, kantor, mal, dan pabrik. Hitung biaya bahan dan jelajahi bangunan dengan tampilan orang ke-1 dan ke-3.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="id">
      <body className="bg-canvas text-ink antialiased">{children}</body>
    </html>
  );
}
