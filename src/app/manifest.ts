import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/app",
    name: "پارامیس LMS — آموزش آنلاین",
    short_name: "پارامیس LMS",
    description: "کلاس آنلاین، دوره‌ها، تکالیف، آزمون و حضور و غیاب خودکار در یک پلتفرم",
    start_url: "/app?source=pwa",
    scope: "/",
    display: "standalone",
    display_override: ["window-controls-overlay", "standalone"],
    orientation: "any",
    dir: "rtl",
    lang: "fa",
    background_color: "#FAFAF9",
    theme_color: "#FAFAF9",
    categories: ["education", "productivity"],
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/maskable-192.png", sizes: "192x192", type: "image/png", purpose: "maskable" },
      { src: "/icons/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "کلاس‌های امروز", short_name: "کلاس‌ها", url: "/app/sessions", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "تکالیف", short_name: "تکالیف", url: "/app/assignments", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "آزمون‌ها", short_name: "آزمون", url: "/app/exams", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
      { name: "اعلان‌ها", short_name: "اعلان", url: "/app/notifications", icons: [{ src: "/icons/icon-192.png", sizes: "192x192" }] },
    ],
  };
}
