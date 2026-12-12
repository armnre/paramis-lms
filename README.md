# Paramis LMS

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
