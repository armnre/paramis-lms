import React from "react";

interface ParamisLogoProps {
  size?: number;
  accent?: string;
  showText?: boolean;
  subtitle?: string;
  dark?: boolean;
}

export function ParamisLogo({
  size = 34,
  accent = "#4F46E5",
  showText = true,
  subtitle,
  dark = false,
}: ParamisLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 select-none">
      <div
        className="flex items-center justify-center rounded-xl shadow-sm shrink-0"
        style={{
          width: size,
          height: size,
          background: `linear-gradient(135deg, ${accent} 0%, #0f172a 140%)`,
        }}
      >
        <svg
          width={Math.round(size * 0.62)}
          height={Math.round(size * 0.62)}
          viewBox="0 0 24 24"
          fill="none"
          aria-hidden="true"
        >
          <rect x="3" y="4" width="7.5" height="7.5" rx="2" fill="white" fillOpacity="0.95" />
          <rect x="13.5" y="4" width="7.5" height="7.5" rx="2" fill="white" fillOpacity="0.65" />
          <rect x="3" y="13.5" width="7.5" height="6.5" rx="2" fill="white" fillOpacity="0.45" />
          <circle cx="17.25" cy="16.75" r="3.25" fill="#34D399" />
        </svg>
      </div>
      {showText && (
        <div className="flex flex-col leading-tight">
          <span
            className={`font-extrabold tracking-tight text-sm sm:text-[15px] ${
              dark ? "text-white" : "text-slate-900"
            }`}
          >
            PARAMIS <span style={{ color: dark ? "#818CF8" : accent }}>LMS</span>
          </span>
          {subtitle && (
            <span className={`text-[11px] font-medium ${dark ? "text-slate-400" : "text-slate-500"}`}>
              {subtitle}
            </span>
          )}
        </div>
      )}
    </div>
  );
}
