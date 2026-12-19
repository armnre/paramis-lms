import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/vazirmatn";
import { PwaRegister } from "@/components/PwaRegister";
import "./globals.css";

const vazirmatn = { variable: "" };
const jetbrainsMono = { variable: "" };

export const metadata: Metadata = {
  title: "PARAMIS LMS | پلتفرم ابری چندسازمانی مدیریت آموزش",
  description:
    "نسل جدید سامانه مدیریت یادگیری چندسازمانی (Multi-Tenant SaaS) با کلاس آنلاین اختصاصی BigBlueButton، کنترل ظرفیت مرکزی و زیرساخت آماده هوش مصنوعی.",
  applicationName: "Paramis LMS",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/favicon.ico", sizes: "any" }, { url: "/icons/icon-192.png", type: "image/png" }],
    apple: "/icons/apple-touch-icon.png",
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: "default",
    title: "پارامیس",
  },
  formatDetection: {
    telephone: false,
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#FAFAF9" },
    { media: "(prefers-color-scheme: dark)", color: "#141416" },
  ],
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="fa" dir="rtl" className={`${vazirmatn.variable} ${jetbrainsMono.variable}`} suppressHydrationWarning>
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var t=localStorage.getItem("paramis-theme");if(t==="dark"||(!t&&matchMedia("(prefers-color-scheme: dark)").matches))document.documentElement.classList.add("dark")}catch(e){}`,
          }}
        />
      </head>
      <body className="font-sans bg-bg text-ink antialiased ">
        {children}
        <PwaRegister />
      </body>
    </html>
  );
}
