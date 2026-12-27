import type { NextConfig } from "next";

const bbbOrigin = (() => {
  try { return process.env.BBB_SERVER_URL ? new URL(process.env.BBB_SERVER_URL).origin : ""; } catch { return ""; }
})();

const securityHeaders = [
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains; preload" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "SAMEORIGIN" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: `camera=(self ${bbbOrigin ? `"${bbbOrigin}"` : ""}), microphone=(self ${bbbOrigin ? `"${bbbOrigin}"` : ""}), display-capture=(self ${bbbOrigin ? `"${bbbOrigin}"` : ""}), clipboard-write=(self ${bbbOrigin ? `"${bbbOrigin}"` : ""}), geolocation=()` },
  {
    key: "Content-Security-Policy",
    value: [
      "default-src 'self'",
      "script-src 'self' 'unsafe-inline'" + (process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"),
      "style-src 'self' 'unsafe-inline'",
      "img-src 'self' data: blob: https:",
      "font-src 'self' data:",
      "connect-src 'self'",
      `frame-src 'self' ${bbbOrigin || "https:"}`,
      "frame-ancestors 'self'",
      "base-uri 'self'",
      "form-action 'self'",
      "object-src 'none'",
    ].join("; "),
  },
];

const nextConfig: NextConfig = {
  images: { unoptimized: true },
  poweredByHeader: false,
  async headers() {
    // /embed/* is meant to be placed inside other websites (iframe widget),
    // so it is the only path allowed to be framed by any origin.
    const embedHeaders = securityHeaders
      .filter((h) => h.key !== "X-Frame-Options")
      .map((h) => (h.key === "Content-Security-Policy" ? { ...h, value: h.value.replace("frame-ancestors 'self'", "frame-ancestors *") } : h));
    return [
      { source: "/((?!embed/).*)", headers: securityHeaders },
      { source: "/embed/:path*", headers: embedHeaders },
    ];
  },
};

export default nextConfig;
