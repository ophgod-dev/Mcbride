import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "전공의 동료평가 시스템",
  description: "안과 전공의 동료평가 (360-degree) — 익명성이 보장되는 평가 시스템",
  robots: { index: false, follow: false },
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="ko">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
