import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
import "@fontsource-variable/vazirmatn";
import { PwaRegister } from "@/components/PwaRegister";
import { FormBusyWatcher } from "@/components/FormBusyWatcher";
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
    { media: "(prefers-color-scheme: dark)", color: "#0B1221" },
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
        {/* Launch splash: shown while the app boots (mainly in the installed PWA). */}
        <div id="boot-splash" aria-hidden="true">
          <svg width="64" height="64" viewBox="0 0 24 24" className="boot-mark">
            <rect width="24" height="24" rx="6" fill="#2F5BEA" />
            <path d="M8.6 17.4V6.9h4.1a3.45 3.45 0 0 1 0 6.9H8.6" fill="none" stroke="#fff" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="16.4" cy="17.1" r="1.35" fill="#fff" opacity=".9" />
          </svg>
          <span className="boot-name">پارامیس</span>
          <span className="boot-bar"><span /></span>
        </div>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){var s=document.getElementById("boot-splash");var pwa=matchMedia("(display-mode: standalone)").matches||navigator.standalone;if(!pwa){s&&s.remove();return}var t0=Date.now();function hide(){var w=Math.max(0,650-(Date.now()-t0));setTimeout(function(){s&&s.classList.add("boot-hide");setTimeout(function(){s&&s.remove()},450)},w)}if(document.readyState==="complete")hide();else addEventListener("load",hide)})()`,
          }}
        />
        {children}
        <PwaRegister />
        <FormBusyWatcher />
      </body>
    </html>
  );
}
