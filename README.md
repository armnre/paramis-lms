# پارامیس LMS (Paramis LMS)

پلتفرم ابری چندسازمانی مدیریت آموزش با کلاس آنلاین اختصاصی BigBlueButton.

## راه‌اندازی
```bash
npm install
cp .env.example .env   # مقادیر را تنظیم کنید
npm run dev
```

## BigBlueButton
- `BBB_SERVER_URL` و `BBB_SHARED_SECRET` را تنظیم کنید؛ کلاس داخل اتاق اختصاصی پارامیس (فارسی، RTL، برند، بهینه موبایل) نمایش داده می‌شود.
- تست زنده: `BBB_SERVER_URL=… BBB_SHARED_SECRET=… npx tsx scripts/bbb-smoke.mts`

## تست‌ها
```bash
npx tsc --noEmit
npx tsx --test tests/unit/*.test.ts tests/unit/*.test.mts
```

## تغییرات نسخه ۲
- **طراحی جدید:** پالت آبی/فیروزه‌ای الهام‌گرفته از الوکام، کارت‌های گرد و سایه‌دار، آیکون و فایل نصب PWA.
- **امنیت:** محدودیت ورود برای هر حساب (۸ تلاش در ۱۵ دقیقه)، هدرهای امنیتی کامل (CSP، HSTS، X-Frame-Options، …)، غیرفعال شدن ابزار شبیه‌سازی بار در محیط واقعی.
- **کلاس آنلاین:** کیت نصب BigBlueButton 3.0 (`deploy/bbb`)، راهنمای فارسی (`docs/BBB_SETUP.md`)، مانیتور سلامت سرور در پنل مدیریت، همگام‌سازی واقعی ضبط‌ها با لینک بازپخش.

### به‌روزرسانی دیتابیس
ستون جدید `playback_url` در جدول ضبط‌ها: `npx drizzle-kit push`
