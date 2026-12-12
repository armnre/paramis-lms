/**
 * PARAMIS LMS — Canonical Design Tokens
 * Single source of truth for the PARAMIS design language.
 * Never hardcode hex values in components; reference these tokens instead.
 *
 * Brand personality: premium, modern, minimal, elegant, trustworthy,
 * intelligent, structured — a purpose-built education SaaS identity,
 * not a generic admin dashboard template.
 */

export const palette = {
  // Surfaces & backgrounds
  background: "#F7F8FC",
  surface: "#FFFFFF",
  surfaceMuted: "#FBFBFE",
  darkBackground: "#0A1A30",
  darkSurface: "#0F2442",

  // Brand
  primary: "#1E6FF1",
  primaryHover: "#1558C7",
  primarySoft: "#EAF2FF",
  secondary: "#12B3A8",
  accentBlue: "#0EA5E9",
  accentBlueSoft: "#E6F7FD",

  // Semantic
  success: "#19A878",
  successSoft: "#E6F6F0",
  warning: "#F3A640",
  warningSoft: "#FEF4E7",
  danger: "#E45565",
  dangerSoft: "#FDECEF",
  info: "#0EA5E9",
  infoSoft: "#E6F7FD",

  // Text
  text: "#171A2B",
  textSecondary: "#697087",
  textMuted: "#9AA1B4",
  textInverse: "#FFFFFF",

  // Lines
  border: "#E8EAF2",
  borderStrong: "#D6DAE6",
  divider: "#F0F2F8",
} as const;

export const typography = {
  fontFamily: 'var(--font-vazirmatn), "Vazirmatn", "Tahoma", system-ui, sans-serif',
  fontFamilyMono: 'var(--font-mono), "JetBrains Mono", ui-monospace, monospace',

  // Type scale (rem) — ratio ≈ 1.2
  sizeXs: "0.75rem", // 12px
  sizeSm: "0.8125rem", // 13px
  sizeBase: "0.875rem", // 14px
  sizeMd: "0.9375rem", // 15px
  sizeLg: "1.0625rem", // 17px
  sizeXl: "1.25rem", // 20px
  size2xl: "1.5rem", // 24px
  size3xl: "1.875rem", // 30px
  size4xl: "2.25rem", // 36px

  // Line heights
  leadingTight: "1.35",
  leadingSnug: "1.55",
  leadingNormal: "1.7",
  leadingRelaxed: "1.85",

  // Weights
  weightNormal: "400",
  weightMedium: "500",
  weightSemibold: "600",
  weightBold: "700",
  weightExtrabold: "800",
} as const;

export const spacing = {
  xxs: "0.25rem",
  xs: "0.5rem",
  sm: "0.75rem",
  md: "1rem",
  lg: "1.5rem",
  xl: "2rem",
  "2xl": "2.5rem",
  "3xl": "3rem",
  "4xl": "4rem",
} as const;

export const radius = {
  xs: "0.375rem",
  sm: "0.5rem",
  md: "0.75rem",
  lg: "1rem",
  xl: "1.25rem",
  "2xl": "1.5rem",
  pill: "9999px",
} as const;

export const shadows = {
  xs: "0 1px 2px rgba(23, 26, 43, 0.05)",
  sm: "0 1px 3px rgba(23, 26, 43, 0.06), 0 4px 12px -6px rgba(23, 26, 43, 0.06)",
  md: "0 2px 6px rgba(23, 26, 43, 0.06), 0 12px 28px -12px rgba(23, 26, 43, 0.12)",
  lg: "0 8px 32px -8px rgba(23, 26, 43, 0.16)",
  xl: "0 20px 48px -16px rgba(23, 26, 43, 0.22)",
  focus: "0 0 0 3px rgba(30, 111, 241, 0.32)",
} as const;

export const motion = {
  instant: "0ms",
  fast: "120ms",
  base: "180ms",
  slow: "260ms",
  slower: "340ms",
  easing: "cubic-bezier(0.4, 0, 0.2, 1)",
  easingOut: "cubic-bezier(0.16, 1, 0.3, 1)",
} as const;

export const zIndex = {
  base: 0,
  sticky: 10,
  drawer: 40,
  dropdown: 50,
  overlay: 60,
  modal: 70,
  toast: 80,
} as const;

export const breakpoints = {
  xs: 360,
  sm: 430,
  md: 640,
  lg: 1024,
  xl: 1280,
  "2xl": 1440,
} as const;

/**
 * Semantic status tokens used consistently across badges, alerts,
 * progress bars and table states.
 */
export const statusTokens = {
  success: {
    text: palette.success,
    bg: palette.successSoft,
    border: "rgba(25, 168, 120, 0.22)",
  },
  warning: {
    text: "#B7791F",
    bg: palette.warningSoft,
    border: "rgba(243, 166, 64, 0.28)",
  },
  danger: {
    text: palette.danger,
    bg: palette.dangerSoft,
    border: "rgba(228, 85, 101, 0.22)",
  },
  info: {
    text: palette.accentBlue,
    bg: palette.accentBlueSoft,
    border: "rgba(71, 153, 245, 0.22)",
  },
  neutral: {
    text: palette.textSecondary,
    bg: "#F2F4F9",
    border: palette.border,
  },
  brand: {
    text: palette.primary,
    bg: palette.primarySoft,
    border: "rgba(30, 111, 241, 0.22)",
  },
} as const;

export type StatusVariant = keyof typeof statusTokens;
