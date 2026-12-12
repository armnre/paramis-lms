import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import { Vazirmatn, JetBrains_Mono } from "next/font/google";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const vazirmatn = Vazirmatn({
  subsets: ["arabic", "latin"],
  weight: ["400", "500", "600", "700", "800"],
  variable: "--font-vazirmatn",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "500", "600"],
  variable: "--font-mono",
  display: "swap",
});

export const metadata: Metadata = {
  title: "PARAMIS LMS | پلتفرم ابری چندسازمانی مدیریت آموزش",
  description:
    "نسل جدید سامانه مدیریت یادگیری چندسازمانی (Multi-Tenant SaaS) با کلاس آنلاین اختصاصی BigBlueButton، کنترل ظرفیت مرکزی و زیرساخت آماده هوش مصنوعی.",
  applicationName: "Paramis LMS",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: "/icons/icon-192.png",
    apple: "/icons/icon-192.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "Paramis",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#111B35",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={`${vazirmatn.variable} ${jetbrainsMono.variable}`}>
      <body className="font-sans bg-bg text-[#172033] antialiased selection:bg-indigo-100 selection:text-indigo-900">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
