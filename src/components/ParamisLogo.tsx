import React from "react";

interface ParamisLogoProps {
  size?: number;
  accent?: string;
  showText?: boolean;
  subtitle?: string;
  /** Force light text (for use on dark/colored backgrounds). */
  dark?: boolean;
}

/** The Paramis "P." mark — the same glyph as the PWA icon and favicon. */
export function ParamisMark({ size = 34, accent = "#2F5BEA" }: { size?: number; accent?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" className="shrink-0 drop-shadow-sm">
      <rect width="24" height="24" rx="5.6" fill={accent} />
      <path
        d="M8.6 17.4V7.1h3.9a3.35 3.35 0 0 1 0 6.7H8.6"
        fill="none"
        stroke="white"
        strokeWidth="2.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <circle cx="16.4" cy="16.9" r="1.45" fill="white" fillOpacity="0.88" />
    </svg>
  );
}

export function ParamisLogo({
  size = 34,
  accent = "#2F5BEA",
  showText = true,
  subtitle,
  dark = false,
}: ParamisLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none min-w-0" dir="ltr">
      <ParamisMark size={size} accent={accent} />
      {showText && (
        <div className="flex flex-col leading-tight min-w-0" dir="rtl">
          <span
            className={`font-extrabold tracking-tight text-sm sm:text-[15px] whitespace-nowrap ${
              dark ? "text-white" : "text-ink"
            }`}
            dir="ltr"
          >
            Paramis<span className={dark ? "text-white/70" : "text-ink-3"}>.</span>
            <span className={`ms-1 font-bold ${dark ? "text-white/75" : "text-primary"}`}>LMS</span>
          </span>
          {subtitle && (
            <span className={`text-[11px] font-medium truncate ${dark ? "text-white/65" : "text-ink-3"}`}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
