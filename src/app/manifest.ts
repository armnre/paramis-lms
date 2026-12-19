import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Paramis LMS — پلتفرم آموزش آنلاین",
    short_name: "Paramis",
    description: "کلاس آنلاین، دوره‌ها، تکالیف و آزمون‌ها در یک پلتفرم",
    start_url: "/app",
    display: "standalone",
    dir: "rtl",
    lang: "fa",
    background_color: "#F5F8FC",
    theme_color: "#2F5BEA",
    icons: [
      { src: "/icons/icon-192.png", sizes: "192x192", type: "image/png" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/icons/icon-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
