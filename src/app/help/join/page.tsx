import Link from "next/link";
import type { Metadata } from "next";
import { ArrowLeft, Headphones, KeyRound, LogIn, MonitorSmartphone, Video, Wifi } from "lucide-react";
import { ParamisLogo } from "@/components/ParamisLogo";

export const metadata: Metadata = { title: "راهنمای ورود به کلاس | پارامیس" };

const STEPS = [
  { icon: KeyRound, title: "اطلاعات ورود را از آموزشگاه بگیرید", text: "مدیر آموزشگاه برایتان حساب می‌سازد و ایمیل یا موبایل و رمز اولیه را می‌دهد." },
  { icon: LogIn, title: "وارد پارامیس شوید", text: "در صفحه‌ی ورود، ایمیل یا موبایل و رمز را بزنید. بعد از اولین ورود، رمز را از «پروفایل» عوض کنید." },
  { icon: Video, title: "روی «ورود به کلاس» بزنید", text: "در داشبورد، کلاس امروز با دکمه‌ی ورود نمایش داده می‌شود. دکمه چند دقیقه قبل از شروع فعال می‌شود." },
  { icon: Headphones, title: "صدا را انتخاب کنید", text: "داخل کلاس «میکروفون» برای صحبت یا «فقط شنیدن» را انتخاب کنید. حضور شما خودکار ثبت می‌شود." },
];

const TIPS = [
  { icon: MonitorSmartphone, text: "روی گوشی، کروم یا سافاری به‌روز بهترین نتیجه را دارد. نیازی به نصب برنامه نیست." },
  { icon: Wifi, text: "اگر اینترنت ضعیف است، دوربین را خاموش نگه دارید تا صدا قطع نشود." },
];

export default function JoinHelpPage() {
  return (
    <div className="min-h-dvh bg-bg">
      <header className="max-w-3xl mx-auto px-4 py-5 flex items-center justify-between">
        <Link href="/"><ParamisLogo /></Link>
        <Link href="/login" className="inline-flex items-center gap-1.5 text-sm font-bold text-primary">
          ورود <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </Link>
      </header>
      <main className="max-w-3xl mx-auto px-4 pb-16">
        <h1 className="text-title mt-4">چطور وارد کلاس آنلاین شوم؟</h1>
        <p className="text-sm text-ink-2 mt-2 leading-7">در چهار قدم ساده، از ورود به سامانه تا حضور در کلاس زنده.</p>
        <ol className="mt-8 grid gap-3">
          {STEPS.map(({ icon: Icon, title, text }, i) => (
            <li key={title} className="surface-card p-5 flex gap-4">
              <span className="relative grid place-items-center w-12 h-12 rounded-2xl bg-primary-soft text-primary shrink-0">
                <Icon className="w-5 h-5" aria-hidden="true" />
                <span className="absolute -top-1.5 -start-1.5 w-6 h-6 rounded-full bg-primary text-white text-[11px] font-black grid place-items-center">{(i + 1).toLocaleString("fa-IR")}</span>
              </span>
              <span className="min-w-0">
                <span className="block font-extrabold text-ink">{title}</span>
                <span className="block text-sm text-ink-2 mt-1 leading-7">{text}</span>
              </span>
            </li>
          ))}
        </ol>
        <div className="mt-6 grid sm:grid-cols-2 gap-3">
          {TIPS.map(({ icon: Icon, text }) => (
            <div key={text} className="rounded-2xl border border-line bg-surface-2 p-4 flex gap-3 text-sm text-ink-2 leading-7">
              <Icon className="w-5 h-5 text-secondary shrink-0 mt-1" aria-hidden="true" />
              {text}
            </div>
          ))}
        </div>
        <Link href="/login" className="mt-8 inline-flex items-center justify-center gap-2 h-12 px-6 rounded-2xl bg-primary text-white font-bold hover:bg-primary-hover transition-colors">
          رفتن به صفحه‌ی ورود <ArrowLeft className="w-4 h-4" aria-hidden="true" />
        </Link>
      </main>
    </div>
  );
}
