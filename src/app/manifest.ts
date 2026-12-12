import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "PARAMIS LMS — پلتفرم ابری چندسازمانی مدیریت آموزش",
    short_name: "Paramis",
    description:
      "نسل جدید سامانه مدیریت یادگیری چندسازمانی (Multi-Tenant SaaS) با کلاس آنلاین BigBlueButton و زیرساخت آماده هوش مصنوعی.",
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#F7F8FC",
    theme_color: "#111B35",
    lang: "fa",
    dir: "rtl",
    categories: ["education", "productivity"],
    icons: [
      {
        src: "/icons/icon-192.png",
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: "/icons/icon-512.png",
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
