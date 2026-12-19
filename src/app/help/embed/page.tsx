import Link from "next/link";
import { ParamisLogo } from "@/components/ParamisLogo";

export const metadata = { title: "راهنمای اتصال پارامیس به سایت شما" };

const SECTIONS = [
  {
    id: "links",
    title: "۱. لینک‌هایی که در اختیار دارید",
    body: [
      "صفحه عمومی آموزشگاه: lms.paramistech.ir/o/شناسه-شما — معرفی، کلاس‌های عمومی پیش‌رو و دکمه ورود دانشجویان.",
      "لینک ورود دانشجویان: lms.paramistech.ir/login — دانشجویانی که از قبل تعریف کرده‌اید با ایمیل و رمز وارد می‌شوند.",
      "لینک هر کلاس مهمان: lms.paramistech.ir/join/کد — از «کلاس‌های آنلاین ← دسترسی و لینک» کپی کنید.",
    ],
  },
  {
    id: "modes",
    title: "۲. کلاس خصوصی یا کلاس با ورود مهمان؟",
    body: [
      "خصوصی: فقط کاربرانی که در «کاربران و نقش‌ها» ساخته‌اید و در کلاس ثبت‌نام شده‌اند وارد می‌شوند. مناسب دوره‌های پولی و کلاس‌های ثابت.",
      "مهمان با لینک: هر کسی با لینک وارد می‌شود، اما اول فرمی که شما ساخته‌اید (مثلاً موبایل، کد ملی، شهر) را پر می‌کند. اطلاعات در «دسترسی و لینک ← مهمان‌ها» قابل مشاهده و دریافت به‌صورت فایل اکسل است.",
      "ترکیبی: هر دو گروه وارد می‌شوند. می‌توانید برای مهمان‌ها رمز ورود هم بگذارید.",
      "اگر مهمان قبل از شروع کلاس وارد شود، صفحه منتظر می‌ماند و به محض شروع، خودکار او را وارد کلاس می‌کند.",
    ],
  },
  {
    id: "button",
    title: "۳. قرار دادن دکمه ورود در سایت",
    body: [
      "در «تنظیمات و برندینگ ← لینک و جاسازی» متن و ظاهر دکمه را انتخاب و کد HTML را کپی کنید.",
      "وردپرس: در ویرایشگر بلوک، یک بلوک «HTML سفارشی» اضافه و کد را جای‌گذاری کنید. در المنتور از ابزارک «HTML» استفاده کنید.",
      "سایت‌سازها (پرس‌لی، پرتال، ویکس و…): بخش «کد دلخواه/HTML» را پیدا کنید و کد را قرار دهید. اگر چنین بخشی ندارید، یک دکمه معمولی بسازید و لینک صفحه عمومی را به آن بدهید.",
    ],
  },
  {
    id: "widget",
    title: "۴. ویجت فهرست کلاس‌ها",
    body: [
      "کد iframe را مثل دکمه در سایت قرار دهید. فهرست کلاس‌های عمومی پیش‌رو با برند شما و به‌روز نمایش داده می‌شود.",
      "عرض ویجت خودکار با صفحه تنظیم می‌شود؛ ارتفاع را در کد (height) به دلخواه تغییر دهید.",
      "کلاس‌های خصوصی هرگز در ویجت یا صفحه عمومی نمایش داده نمی‌شوند.",
    ],
  },
  {
    id: "domain",
    title: "۵. دامنه اختصاصی (پلن سازمانی)",
    body: [
      "در پنل دامنه خود یک رکورد CNAME مثلاً learn.yoursite.ir بسازید که به lms.paramistech.ir اشاره کند.",
      "سپس همان آدرس را در «تنظیمات ← اطلاعات سازمان ← دامنه اختصاصی» وارد و ذخیره کنید. فعال شدن ممکن است تا چند ساعت طول بکشد.",
    ],
  },
  {
    id: "faq",
    title: "۶. سؤالات رایج",
    body: [
      "دانشجو نیاز به نصب برنامه دارد؟ خیر؛ کلاس در مرورگر موبایل یا کامپیوتر باز می‌شود.",
      "لینک مهمان لو رفته؛ چه کنم؟ در «دسترسی و لینک» روی «ساخت لینک جدید» بزنید؛ لینک قبلی فوراً از کار می‌افتد.",
      "رنگ و لوگو کجا تغییر می‌کند؟ در «تنظیمات و برندینگ ← برندینگ». پیش‌نمایش زنده همان‌جا نمایش داده می‌شود.",
    ],
  },
];

export default function EmbedHelpPage() {
  return (
    <main className="min-h-dvh bg-bg">
      <header className="border-b border-line bg-surface/80 backdrop-blur sticky top-0 z-10">
        <div className="max-w-3xl mx-auto px-4 h-16 flex items-center justify-between gap-3">
          <Link href="/"><ParamisLogo size={30} /></Link>
          <Link href="/app/settings" className="text-xs font-bold text-primary">بازگشت به تنظیمات</Link>
        </div>
      </header>
      <div className="max-w-3xl mx-auto px-4 py-10">
        <p className="text-xs font-bold text-primary">راهنما</p>
        <h1 className="mt-2 text-2xl sm:text-3xl font-black text-ink leading-[1.5]">اتصال کلاس‌های پارامیس به سایت خودتان</h1>
        <p className="mt-3 text-sm text-ink-2 leading-8">با چند کپی و جای‌گذاری ساده، دانشجویان از سایت شما مستقیم وارد کلاس می‌شوند.</p>

        <nav className="mt-6 flex flex-wrap gap-2">
          {SECTIONS.map((s) => (
            <a key={s.id} href={`#${s.id}`} className="h-8 px-3 rounded-full bg-fill text-xs font-bold text-ink-2 hover:text-primary inline-flex items-center">{s.title.replace(/^[۰-۹]+\.\s*/, "")}</a>
          ))}
        </nav>

        <div className="mt-8 space-y-5">
          {SECTIONS.map((s) => (
            <section key={s.id} id={s.id} className="surface-card p-5 sm:p-6 scroll-mt-24">
              <h2 className="text-base font-extrabold text-ink">{s.title}</h2>
              <ul className="mt-3 space-y-2.5">
                {s.body.map((line) => (
                  <li key={line} className="flex gap-2.5 text-sm text-ink-2 leading-7">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary mt-3 shrink-0" />
                    <span>{line}</span>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </div>
    </main>
  );
}
