import Link from "next/link";
import { WifiOff } from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";

export default function OfflinePage() {
  return (
    <div className="min-h-screen bg-bg flex items-center justify-center px-4">
      <div className="w-full max-w-md surface-card p-8 text-center space-y-4">
        <div className="w-14 h-14 rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center mx-auto">
          <WifiOff className="w-7 h-7" />
        </div>
        <div className="flex justify-center">
          <ParamisLogo subtitle="حالت آفلاین" />
        </div>
        <h1 className="text-lg font-extrabold text-slate-900">شما آفلاین هستید</h1>
        <p className="text-sm text-slate-600 leading-relaxed">
          اتصال اینترنت برقرار نیست. صفحات عمومی و منابع ثابت در دسترس هستند؛ برای ورود به کلاس‌های
          آنلاین و داده‌های سازمانی، اتصال را بررسی کنید.
        </p>
        <Link
          href="/"
          className="inline-block px-5 py-2.5 rounded-xl bg-indigo-600 text-white text-sm font-bold"
        >
          بازگشت به صفحه اصلی
        </Link>
      </div>
    </div>
  );
}
