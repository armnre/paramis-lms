"use client";

/**
 * PARAMIS LMS — Design System
 * A single, reusable component library enforcing one visual language.
 * Every component supports the full state matrix: default / hover / focus /
 * active / disabled / loading / error / success, RTL logical properties,
 * keyboard navigation and accessible labels.
 *
 * NOTE: All legacy exports (Modal, ConfirmDialog, Breadcrumb, ToastBanner,
 * KpiCard, QuotaBar, EmptyState, PageHeader, LoadingGrid) are preserved with
 * their original signatures so existing pages continue to work unchanged.
 */

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ChevronsUpDown,
  Info,
  Inbox,
  Loader2,
  Search,
  X,
} from "lucide-react";
import { cn, formatNumber } from "@/lib/format";
import { statusTokens, type StatusVariant } from "@/lib/design-tokens";

/* ==========================================================================
   1. BUTTONS
   ========================================================================== */

type ButtonVariant = "primary" | "secondary" | "ghost" | "outline" | "danger" | "soft";
type ButtonSize = "sm" | "md" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
  loading?: boolean;
  block?: boolean;
  icon?: React.ComponentType<{ className?: string }>;
  iconEnd?: React.ComponentType<{ className?: string }>;
}

const buttonVariants: Record<ButtonVariant, string> = {
  primary:
    "text-white shadow-[var(--shadow-xs)] hover:shadow-[var(--shadow-md)] hover:-translate-y-px active:translate-y-0",
  secondary: "bg-fill text-body hover:bg-fill-hover active:bg-fill-strong",
  outline: "bg-surface text-body border border-line-strong hover:bg-bg hover:border-ink-3",
  ghost: "text-body-2 hover:bg-fill hover:text-ink",
  danger: "bg-danger text-white shadow-[var(--shadow-xs)] hover:bg-danger-deep hover:shadow-[var(--shadow-md)]",
  soft: "bg-primary-soft text-primary hover:bg-primary-soft/70",
};

const buttonSizes: Record<ButtonSize, string> = {
  sm: "h-8 px-3 text-xs gap-1.5 rounded-lg",
  md: "h-10 px-4 text-sm gap-2 rounded-xl",
  lg: "h-12 px-6 text-[15px] gap-2.5 rounded-xl",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      loading = false,
      block = false,
      icon: Icon,
      iconEnd: IconEnd,
      className,
      children,
      disabled,
      type = "button",
      ...rest
    },
    ref
  ) => {
    const primaryColors =
      variant === "primary"
        ? "bg-primary hover:bg-primary-hover"
        : "";
    return (
      <button
        ref={ref}
        type={type}
        disabled={disabled || loading}
        aria-busy={loading || undefined}
        data-ui-button=""
        className={cn(
          "inline-flex items-center justify-center font-bold whitespace-nowrap cursor-pointer select-none",
          "transition-[transform,box-shadow,background-color,border-color,color] duration-[180ms] ease-[cubic-bezier(0.4,0,0.2,1)]",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]",
          "disabled:opacity-50 disabled:pointer-events-none disabled:shadow-none disabled:translate-y-0",
          block && "w-full",
          loading && "!opacity-85 cursor-progress",
          buttonVariants[variant],
          primaryColors,
          buttonSizes[size],
          className
        )}
        {...rest}
      >
        {loading ? (
          <Loader2 className={cn("animate-spin", size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4")} aria-hidden="true" />
        ) : (
          Icon && <Icon className={cn(size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4")} aria-hidden="true" />
        )}
        {children}
        {IconEnd && !loading && (
          <IconEnd className={cn(size === "sm" ? "w-3.5 h-3.5" : "w-4 h-4")} aria-hidden="true" />
        )}
      </button>
    );
  }
);
Button.displayName = "Button";

export function IconButton({
  icon: Icon,
  label,
  variant = "ghost",
  size = "md",
  className,
  ...rest
}: {
  icon: React.ComponentType<{ className?: string }>;
  label: string;
  variant?: "ghost" | "outline" | "danger" | "soft";
  size?: "sm" | "md";
} & React.ButtonHTMLAttributes<HTMLButtonElement>) {
  const styles =
    variant === "danger"
      ? "text-danger hover:bg-danger-soft"
      : variant === "outline"
      ? "border border-line-strong bg-surface text-body-2 hover:bg-bg"
      : variant === "soft"
      ? "bg-primary-soft text-primary hover:bg-primary-soft/70"
      : "text-ink-2 hover:bg-fill hover:text-ink";

  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      className={cn(
        "inline-flex items-center justify-center rounded-lg cursor-pointer select-none",
        "transition-colors duration-[150ms] focus-visible:outline-2 focus-visible:outline-offset-2",
        size === "sm" ? "w-8 h-8" : "w-10 h-10",
        styles,
        className
      )}
      {...rest}
    >
      <Icon className={size === "sm" ? "w-4 h-4" : "w-[18px] h-[18px]"} aria-hidden="true" />
    </button>
  );
}

/* ==========================================================================
   2. FORM CONTROLS
   ========================================================================== */

export function Field({
  label,
  hint,
  error,
  required,
  htmlFor,
  children,
}: {
  label: string;
  hint?: string;
  error?: string;
  required?: boolean;
  htmlFor?: string;
  children: React.ReactNode;
}) {
  return (
    <div className="space-y-1.5">
      <label
        htmlFor={htmlFor}
        className="flex items-center gap-1 text-xs font-bold text-body"
      >
        <span>{label}</span>
        {required && (
          <span className="text-danger" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
      {error ? (
        <p role="alert" className="flex items-start gap-1 text-[11px] font-medium text-danger">
          <AlertCircle className="w-3.5 h-3.5 shrink-0 mt-px" aria-hidden="true" />
          <span>{error}</span>
        </p>
      ) : hint ? (
        <p className="text-[11px] text-ink-3">{hint}</p>
      ) : null}
    </div>
  );
}

const controlBase =
  "w-full rounded-xl border bg-surface text-sm text-ink placeholder:text-ink-3 " +
  "transition-[border-color,box-shadow,background-color] duration-[150ms] " +
  "focus:outline-none focus:border-[var(--color-primary)] focus:shadow-[0_0_0_3px_rgba(35,71,232,0.16)] " +
  "disabled:bg-bg disabled:text-ink-3 disabled:cursor-not-allowed";

function controlState(error?: boolean) {
  return error
    ? "border-danger focus:border-danger focus:shadow-[0_0_0_3px_rgba(228,85,101,0.16)]"
    : "border-line hover:border-line-strong";
}

export const Input = React.forwardRef<
  HTMLInputElement,
  React.InputHTMLAttributes<HTMLInputElement> & {
    error?: boolean;
    icon?: React.ComponentType<{ className?: string }>;
    trailing?: React.ReactNode;
  }
>(({ className, error, icon: Icon, trailing, ...rest }, ref) => (
  <div className="relative">
    {Icon && (
      <Icon
        className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
        aria-hidden="true"
      />
    )}
    <input
      ref={ref}
      className={cn(
        controlBase,
        controlState(error),
        "h-11 px-3.5",
        Icon ? "ps-10" : undefined,
        trailing ? "pe-11" : undefined,
        className
      )}
      {...rest}
    />
    {trailing && (
      <div className="absolute top-1/2 -translate-y-1/2 end-2.5 flex items-center">{trailing}</div>
    )}
  </div>
));
Input.displayName = "Input";

export const Textarea = React.forwardRef<
  HTMLTextAreaElement,
  React.TextareaHTMLAttributes<HTMLTextAreaElement> & { error?: boolean }
>(({ className, error, ...rest }, ref) => (
  <textarea
    ref={ref}
    className={cn(controlBase, controlState(error), "px-3.5 py-2.5 leading-7 resize-y min-h-[88px]", className)}
    {...rest}
  />
));
Textarea.displayName = "Textarea";

export const Select = React.forwardRef<
  HTMLSelectElement,
  React.SelectHTMLAttributes<HTMLSelectElement> & { error?: boolean }
>(({ className, error, children, ...rest }, ref) => (
  <div className="relative">
    <select
      ref={ref}
      className={cn(controlBase, controlState(error), "h-11 px-3.5 pe-10 appearance-none cursor-pointer", className)}
      {...rest}
    >
      {children}
    </select>
    <ChevronsUpDown
      className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 end-3.5 pointer-events-none"
      aria-hidden="true"
    />
  </div>
));
Select.displayName = "Select";

export function Checkbox({
  label,
  className,
  ...rest
}: { label?: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn("inline-flex items-start gap-2.5 cursor-pointer select-none text-sm", className)}>
      <input
        type="checkbox"
        className="w-[18px] h-[18px] mt-0.5 rounded-[5px] border-2 border-line-strong text-[var(--color-primary)] accent-[var(--color-primary)] cursor-pointer transition-colors"
        {...rest}
      />
      {label && <span className="text-body leading-6">{label}</span>}
    </label>
  );
}

export function Radio({
  label,
  className,
  ...rest
}: { label?: React.ReactNode } & React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <label className={cn("inline-flex items-center gap-2.5 cursor-pointer select-none text-sm", className)}>
      <input
        type="radio"
        className="w-[18px] h-[18px] border-2 border-line-strong accent-[var(--color-primary)] cursor-pointer transition-colors"
        {...rest}
      />
      {label && <span className="text-body">{label}</span>}
    </label>
  );
}

export function Switch({
  checked,
  onChange,
  label,
  disabled,
  id,
}: {
  checked: boolean;
  onChange: (next: boolean) => void;
  label?: string;
  disabled?: boolean;
  id?: string;
}) {
  const autoId = useId();
  const inputId = id ?? autoId;
  return (
    <label
      htmlFor={inputId}
      className={cn(
        "inline-flex items-center gap-3 cursor-pointer select-none text-sm",
        disabled && "opacity-50 cursor-not-allowed"
      )}
    >
      <button
        id={inputId}
        type="button"
        role="switch"
        aria-checked={checked}
        aria-label={label ?? "تغییر وضعیت"}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={cn(
          "relative w-11 h-6 rounded-full transition-colors duration-[180ms] cursor-pointer shrink-0",
          "focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-primary)]",
          checked ? "bg-primary" : "bg-line-strong"
        )}
      >
        <span
          className={cn(
            "absolute top-[3px] w-[18px] h-[18px] rounded-full bg-surface shadow-sm transition-transform duration-[180ms] ease-[cubic-bezier(0.16,1,0.3,1)]",
            checked ? "translate-x-[3px] start-auto end-[3px]" : "start-[3px]"
          )}
          style={{ transform: checked ? "translateX(-21px)" : "none" }}
          aria-hidden="true"
        />
      </button>
      {label && <span className="text-body">{label}</span>}
    </label>
  );
}

export function SearchField({
  value,
  onChange,
  placeholder = "جست‌وجو...",
  className,
  label = "جست‌وجو",
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  className?: string;
  label?: string;
}) {
  return (
    <div className={cn("relative", className)}>
      <Search
        className="w-4 h-4 text-ink-3 absolute top-1/2 -translate-y-1/2 start-3.5 pointer-events-none"
        aria-hidden="true"
      />
      <input
        type="search"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-label={label}
        className={cn(controlBase, controlState(), "h-11 ps-10 pe-10")}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange("")}
          aria-label="پاک کردن جست‌وجو"
          className="absolute top-1/2 -translate-y-1/2 end-2.5 w-7 h-7 rounded-md flex items-center justify-center text-ink-3 hover:bg-fill hover:text-body cursor-pointer"
        >
          <X className="w-3.5 h-3.5" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

/* ==========================================================================
   3. BADGES, AVATARS, TAGS
   ========================================================================== */

export function Badge({
  children,
  variant = "neutral",
  size = "md",
  dot,
  className,
}: {
  children: React.ReactNode;
  variant?: StatusVariant;
  size?: "sm" | "md";
  dot?: boolean;
  className?: string;
}) {
  const t = statusTokens[variant];
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1.5 font-bold border whitespace-nowrap",
        size === "sm" ? "px-2 py-0.5 rounded-md text-[10px]" : "px-2.5 py-1 rounded-lg text-[11px]",
        className
      )}
      style={{
        color: t.text,
        backgroundColor: t.bg,
        borderColor: t.border,
      }}
    >
      {dot && <span className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: t.text }} aria-hidden="true" />}
      {children}
    </span>
  );
}

export function Avatar({
  name,
  color = "#1E6FF1",
  size = 36,
  className,
}: {
  name: string;
  color?: string;
  size?: number;
  className?: string;
}) {
  const initials = useMemo(() => {
    const parts = name.trim().split(/\s+/);
    return (parts.length >= 2
      ? `${parts[0][0] ?? ""}${parts[1][0] ?? ""}`
      : (parts[0] ?? "پ").slice(0, 2)
    ).toUpperCase();
  }, [name]);

  return (
    <div
      className={cn(
        "rounded-full text-white font-bold inline-flex items-center justify-center shrink-0 select-none",
        className
      )}
      style={{
        backgroundColor: color,
        width: size,
        height: size,
        fontSize: Math.max(10, size * 0.36),
      }}
      aria-hidden="true"
    >
      {initials}
    </div>
  );
}

/* ==========================================================================
   4. TABS
   ========================================================================== */

export function Tabs({
  tabs,
  active,
  onChange,
  className,
}: {
  tabs: Array<{ id: string; label: string; count?: number; icon?: React.ComponentType<{ className?: string }> }>;
  active: string;
  onChange: (id: string) => void;
  className?: string;
}) {
  return (
    <div
      role="tablist"
      className={cn(
        "inline-flex items-center gap-1 p-1 rounded-xl bg-fill border border-line overflow-x-auto max-w-full",
        className
      )}
    >
      {tabs.map((tab) => {
        const isActive = tab.id === active;
        const Icon = tab.icon;
        return (
          <button
            key={tab.id}
            role="tab"
            aria-selected={isActive}
            onClick={() => onChange(tab.id)}
            className={cn(
              "inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer",
              "transition-[background-color,color,box-shadow] duration-[160ms] focus-visible:outline-2 focus-visible:outline-offset-2",
              isActive
                ? "bg-surface text-ink shadow-[var(--shadow-xs)]"
                : "text-ink-2 hover:text-body hover:bg-white/60"
            )}
          >
            {Icon && <Icon className="w-3.5 h-3.5" aria-hidden="true" />}
            <span>{tab.label}</span>
            {typeof tab.count === "number" && (
              <span
                className={cn(
                  "px-1.5 py-0.5 rounded-md text-[10px] font-bold",
                  isActive ? "bg-primary-soft text-primary" : "bg-fill-strong text-ink-2"
                )}
              >
                {formatNumber(tab.count)}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

/* ==========================================================================
   5. FEEDBACK: ALERTS, TOASTS, SKELETONS, PROGRESS
   ========================================================================== */

const alertConfig = {
  success: { icon: CheckCircle2, cls: "bg-success-soft border-[rgba(25,168,120,0.22)] text-success-deep" },
  warning: { icon: AlertTriangle, cls: "bg-warning-soft border-[rgba(243,166,64,0.28)] text-warning-deep" },
  danger: { icon: AlertCircle, cls: "bg-danger-soft border-[rgba(228,85,101,0.22)] text-danger-deep" },
  info: { icon: Info, cls: "bg-accent-soft border-[rgba(71,153,245,0.22)] text-primary" },
};

export function Alert({
  type = "info",
  title,
  children,
  action,
  onClose,
}: {
  type?: keyof typeof alertConfig;
  title?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  onClose?: () => void;
}) {
  const config = alertConfig[type];
  const Icon = config.icon;
  return (
    <div
      role={type === "danger" ? "alert" : "status"}
      className={cn("flex items-start gap-3 p-4 rounded-xl border", config.cls)}
    >
      <Icon className="w-5 h-5 shrink-0 mt-0.5" aria-hidden="true" />
      <div className="flex-1 min-w-0">
        {title && <p className="text-sm font-bold">{title}</p>}
        <div className={cn("text-xs leading-6", title && "mt-1")}>{children}</div>
        {action && <div className="mt-3">{action}</div>}
      </div>
      {onClose && (
        <button
          type="button"
          onClick={onClose}
          aria-label="بستن پیام"
          className="p-1 rounded-md hover:bg-black/5 cursor-pointer shrink-0"
        >
          <X className="w-4 h-4" aria-hidden="true" />
        </button>
      )}
    </div>
  );
}

export function Skeleton({
  className,
  lines,
}: {
  className?: string;
  lines?: number;
}) {
  if (lines && lines > 1) {
    return (
      <div className="space-y-2">
        {Array.from({ length: lines }).map((_, i) => (
          <div
            key={i}
            className={cn("skeleton h-3", i === lines - 1 && "w-2/3", className)}
            style={{ width: i === lines - 1 ? undefined : "100%" }}
            aria-hidden="true"
          />
        ))}
      </div>
    );
  }
  return <div className={cn("skeleton", className)} aria-hidden="true" />;
}

export function SkeletonCard({ media = false }: { media?: boolean }) {
  return (
    <div className="surface-card p-5 space-y-4" aria-hidden="true">
      {media && <div className="skeleton h-32 rounded-xl -mt-1" />}
      <div className="flex items-center gap-3">
        <div className="skeleton w-10 h-10 rounded-xl" />
        <div className="flex-1 space-y-2">
          <div className="skeleton h-3 w-3/5" />
          <div className="skeleton h-2.5 w-2/5" />
        </div>
      </div>
      <div className="space-y-2">
        <div className="skeleton h-2.5 w-full" />
        <div className="skeleton h-2.5 w-4/5" />
      </div>
      <div className="skeleton h-9 rounded-xl w-full" />
    </div>
  );
}

export function ProgressBar({
  value,
  max = 100,
  label,
  valueLabel,
  tone = "brand",
  size = "md",
  className,
}: {
  value: number;
  max?: number;
  label?: string;
  valueLabel?: string;
  tone?: "brand" | "success" | "warning" | "danger" | "accent";
  size?: "sm" | "md" | "lg";
  className?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.max(0, (value / max) * 100)) : 0;
  const toneColors = {
    brand: "var(--tenant-accent,#1E6FF1)",
    success: "#19A878",
    warning: "#F3A640",
    danger: "#E45565",
    accent: "#0EA5E9",
  };
  return (
    <div className={cn("space-y-1.5", className)}>
      {(label || valueLabel) && (
        <div className="flex items-center justify-between gap-2 text-xs">
          {label && <span className="font-medium text-ink-2">{label}</span>}
          {valueLabel && (
            <span className="font-bold text-ink tabular-nums">{valueLabel}</span>
          )}
        </div>
      )}
      <div
        role="progressbar"
        aria-valuenow={Math.round(value)}
        aria-valuemin={0}
        aria-valuemax={max}
        aria-label={label ?? "میزان پیشرفت"}
        className={cn(
          "w-full rounded-full bg-track overflow-hidden",
          size === "sm" ? "h-1.5" : size === "lg" ? "h-3" : "h-2"
        )}
      >
        <div
          className="h-full rounded-full transition-[width] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)]"
          style={{ width: `${pct}%`, backgroundColor: toneColors[tone] }}
        />
      </div>
    </div>
  );
}

export function IndeterminateBar({ label }: { label?: string }) {
  return (
    <div className="w-full" role="status" aria-live="polite">
      {label && <p className="text-xs text-ink-2 mb-2">{label}</p>}
      <div className="h-1.5 w-full rounded-full bg-track overflow-hidden">
        <div
          className="h-full rounded-full bg-primary"
          style={{ animation: "px-indeterminate 1.2s ease-in-out infinite" }}
        />
      </div>
    </div>
  );
}

/* ==========================================================================
   6. STATES: EMPTY, ERROR
   ========================================================================== */

export function EmptyState({
  title,
  description,
  icon: Icon = Inbox,
  action,
  size = "md",
}: {
  title: string;
  description: string;
  icon?: React.ComponentType<{ className?: string }>;
  action?: React.ReactNode;
  size?: "sm" | "md";
}) {
  return (
    <div
      className={cn(
        "surface-card flex flex-col items-center justify-center text-center",
        size === "sm" ? "px-6 py-10" : "px-8 py-16"
      )}
    >
      <div className="relative mb-5">
        <div className="absolute inset-0 -m-3 rounded-[1.75rem] bg-primary-soft/60 rotate-6" aria-hidden="true" />
        <div className="relative w-16 h-16 rounded-2xl bg-surface border border-line shadow-[var(--shadow-md)] text-primary flex items-center justify-center">
          <Icon className="w-7 h-7" aria-hidden="true" />
        </div>
      </div>
      <h3 className="text-base font-extrabold text-ink">{title}</h3>
      <p className="text-sm text-ink-2 mt-2 max-w-md leading-7">{description}</p>
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function ErrorState({
  title = "خطا در دریافت اطلاعات",
  description = "مشکلی در ارتباط با سرور رخ داد. لطفاً اتصال اینترنت خود را بررسی کنید و دوباره تلاش نمایید.",
  onRetry,
  action,
}: {
  title?: string;
  description?: string;
  onRetry?: () => void;
  action?: React.ReactNode;
}) {
  return (
    <div className="surface-card px-8 py-14 flex flex-col items-center justify-center text-center border-[rgba(228,85,101,0.18)]">
      <div className="w-14 h-14 rounded-2xl bg-danger-soft text-danger flex items-center justify-center mb-4">
        <AlertCircle className="w-7 h-7" aria-hidden="true" />
      </div>
      <h3 className="text-base font-extrabold text-ink">{title}</h3>
      <p className="text-sm text-ink-2 mt-2 max-w-md leading-7">{description}</p>
      <div className="mt-5 flex items-center gap-2.5">
        {onRetry && (
          <Button variant="primary" size="md" onClick={onRetry}>
            تلاش مجدد
          </Button>
        )}
        {action}
      </div>
    </div>
  );
}

/* ==========================================================================
   7. OVERLAYS: DIALOG, DRAWER, POPOVER, TOOLTIP
   ========================================================================== */

/**
 * Overlays are always rendered through a portal into <body>. Rendering them
 * inline inside animated/transformed page sections made `position: fixed`
 * relative to that section, which clipped dialogs (half hidden) on every device.
 */
function OverlayPortal({ children }: { children: React.ReactNode }) {
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  if (!mounted) return null;
  return createPortal(children, document.body);
}

function useOverlayLifecycle(open: boolean, onClose: () => void) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onCloseRef.current();
    };
    window.addEventListener("keydown", onKey);
    const html = document.documentElement;
    const prevOverflow = html.style.overflow;
    html.style.overflow = "hidden";
    html.classList.add("overlay-open");
    return () => {
      window.removeEventListener("keydown", onKey);
      html.style.overflow = prevOverflow;
      html.classList.remove("overlay-open");
    };
  }, [open]);
}

export function Modal({
  open,
  onClose,
  title,
  subtitle,
  children,
  maxWidth = "max-w-xl",
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  subtitle?: string;
  children: React.ReactNode;
  maxWidth?: string;
}) {
  const panelRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  useOverlayLifecycle(open, onClose);

  useEffect(() => {
    if (!open) return;
    // Focus once on open: prefer the first form field, never the close button.
    const t = setTimeout(() => {
      const panel = panelRef.current;
      if (!panel || panel.contains(document.activeElement)) return;
      const isTouch = matchMedia("(pointer: coarse)").matches;
      const field = isTouch
        ? null
        : panel.querySelector<HTMLElement>(
            "[data-modal-body] input:not([type=hidden]):not([disabled]), [data-modal-body] textarea, [data-modal-body] select"
          );
      (field ?? panel).focus({ preventScroll: true });
    }, 80);
    return () => clearTimeout(t);
  }, [open]);

  if (!open) return null;

  return (
    <OverlayPortal>
      <div className="px-overlay" data-overlay>
        <div className="px-overlay-backdrop" onClick={onClose} aria-hidden="true" />
        <div className="px-overlay-frame">
          <div
            ref={panelRef}
            className={cn("px-dialog", maxWidth)}
            role="dialog"
            aria-modal="true"
            aria-labelledby={titleId}
            tabIndex={-1}
          >
            <span className="px-dialog-grip" aria-hidden="true" />
            <div className="px-dialog-head">
              <span className="px-dialog-accent" aria-hidden="true" />
              <div className="min-w-0 flex-1">
                <h2 id={titleId} className="text-[15px] sm:text-base font-extrabold text-ink tracking-tight leading-7">
                  {title}
                </h2>
                {subtitle && <p className="text-xs text-ink-2 mt-0.5 leading-6">{subtitle}</p>}
              </div>
              <IconButton icon={X} label="بستن" onClick={onClose} size="sm" />
            </div>
            <div data-modal-body className="px-dialog-body">
              {children}
            </div>
          </div>
        </div>
      </div>
    </OverlayPortal>
  );
}

export function Drawer({
  open,
  onClose,
  title,
  children,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  useOverlayLifecycle(open, onClose);
  if (!open) return null;

  return (
    <OverlayPortal>
      <div className="px-overlay" data-overlay>
        <div className="px-overlay-backdrop" onClick={onClose} aria-hidden="true" />
        <div className="px-drawer" role="dialog" aria-modal="true" aria-label={title}>
          <div className="px-dialog-head">
            <span className="px-dialog-accent" aria-hidden="true" />
            <h2 className="flex-1 min-w-0 text-base font-extrabold text-ink truncate">{title}</h2>
            <IconButton icon={X} label="بستن" onClick={onClose} size="sm" />
          </div>
          <div data-modal-body className="px-dialog-body">{children}</div>
        </div>
      </div>
    </OverlayPortal>
  );
}

export function Tooltip({
  content,
  children,
  side = "top",
}: {
  content: string;
  children: React.ReactNode;
  side?: "top" | "bottom";
}) {
  return (
    <span className="relative group inline-flex">
      {children}
      <span
        role="tooltip"
        className={cn(
          "pointer-events-none absolute z-[60] whitespace-nowrap px-2.5 py-1.5 rounded-lg",
          "bg-dark text-white text-[11px] font-medium shadow-[var(--shadow-md)]",
          "opacity-0 scale-95 group-hover:opacity-100 group-hover:scale-100 transition-all duration-150",
          side === "top" ? "bottom-full mb-2" : "top-full mt-2"
        )}
      >
        {content}
      </span>
    </span>
  );
}

/* ==========================================================================
   8. TOAST SYSTEM
   ========================================================================== */

type ToastType = "success" | "error" | "info" | "warning";

const toastConfig: Record<ToastType, { icon: React.ComponentType<{ className?: string }>; cls: string }> = {
  success: { icon: CheckCircle2, cls: "bg-success-soft border-[rgba(25,168,120,0.22)] text-success-deep" },
  error: { icon: AlertCircle, cls: "bg-danger-soft border-[rgba(228,85,101,0.22)] text-danger-deep" },
  info: { icon: Info, cls: "bg-accent-soft border-[rgba(71,153,245,0.22)] text-primary" },
  warning: { icon: AlertTriangle, cls: "bg-warning-soft border-[rgba(243,166,64,0.28)] text-warning-deep" },
};

export function ToastBanner({
  message,
  type = "info",
  onClose,
}: {
  message: string | null;
  type?: "success" | "error" | "info" | "warning";
  onClose: () => void;
}) {
  const onCloseRef = useRef(onClose);
  useEffect(() => {
    onCloseRef.current = onClose;
  });
  useEffect(() => {
    if (!message) return;
    const t = setTimeout(() => onCloseRef.current(), 6500);
    return () => clearTimeout(t);
  }, [message]);

  if (!message) return null;
  const config = toastConfig[type];
  const Icon = config.icon;

  return (
    <div
      role="status"
      aria-live="polite"
      className={cn(
        "flex items-center justify-between gap-3 px-4 py-3.5 rounded-xl border text-sm font-medium mb-4 anim-slide-up",
        config.cls
      )}
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Icon className="w-[18px] h-[18px] shrink-0" aria-hidden="true" />
        <span className="leading-6">{message}</span>
      </div>
      <button
        onClick={onClose}
        className="p-1 rounded-md hover:bg-black/5 cursor-pointer shrink-0"
        aria-label="بستن پیام"
      >
        <X className="w-4 h-4" aria-hidden="true" />
      </button>
    </div>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  description,
  confirmLabel = "تأیید",
  danger = true,
  loading = false,
}: {
  open: boolean;
  onClose: () => void;
  onConfirm: () => void;
  title: string;
  description: string;
  confirmLabel?: string;
  danger?: boolean;
  loading?: boolean;
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <div className="space-y-6">
        <div className="flex items-start gap-3">
          <div
            className={cn(
              "w-11 h-11 rounded-2xl flex items-center justify-center shrink-0",
              danger ? "bg-danger-soft text-danger" : "bg-warning-soft text-warning"
            )}
          >
            <AlertTriangle className="w-5 h-5" aria-hidden="true" />
          </div>
          <p className="text-sm text-ink-2 leading-7 pt-1.5">{description}</p>
        </div>
        <div className="flex justify-end gap-2.5">
          <Button variant="outline" onClick={onClose} disabled={loading}>
            انصراف
          </Button>
          <Button variant={danger ? "danger" : "primary"} onClick={onConfirm} loading={loading}>
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Modal>
  );
}

/* ==========================================================================
   9. NAVIGATION: BREADCRUMB, PAGINATION
   ========================================================================== */

export function Breadcrumb({ items }: { items: Array<{ label: string; href?: string }> }) {
  return (
    <nav aria-label="مسیر صفحه" className="flex items-center gap-1.5 text-xs text-ink-2 flex-wrap">
      {items.map((item, idx) => (
        <span key={idx} className="inline-flex items-center gap-1.5">
          {idx > 0 && <ChevronLeft className="w-3.5 h-3.5 text-body-4" aria-hidden="true" />}
          {item.href ? (
            <a href={item.href} className="font-medium hover:text-primary transition-colors rounded">
              {item.label}
            </a>
          ) : (
            <span className="font-bold text-ink" aria-current="page">
              {item.label}
            </span>
          )}
        </span>
      ))}
    </nav>
  );
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
  totalItems,
  perPage,
}: {
  page: number;
  totalPages: number;
  onPageChange: (p: number) => void;
  totalItems?: number;
  perPage?: number;
}) {
  if (totalPages <= 1) return null;
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (p) => p === 1 || p === totalPages || Math.abs(p - page) <= 1
  );

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-3 pt-4">
      {typeof totalItems === "number" && typeof perPage === "number" ? (
        <p className="text-xs text-ink-2">
          نمایش {formatNumber((page - 1) * perPage + 1)} تا{" "}
          {formatNumber(Math.min(page * perPage, totalItems))} از {formatNumber(totalItems)} مورد
        </p>
      ) : (
        <span />
      )}
      <div className="flex items-center gap-1.5">
        <IconButton
          icon={ChevronRight}
          label="صفحه قبل"
          size="sm"
          variant="outline"
          disabled={page === 1}
          onClick={() => onPageChange(page - 1)}
        />
        {pages.map((p, i) => (
          <React.Fragment key={p}>
            {i > 0 && p - pages[i - 1] > 1 && (
              <span className="px-1 text-ink-3" aria-hidden="true">
                …
              </span>
            )}
            <button
              onClick={() => onPageChange(p)}
              aria-current={p === page ? "page" : undefined}
              className={cn(
                "min-w-[36px] h-9 px-2 rounded-lg text-xs font-bold cursor-pointer transition-colors",
                p === page
                  ? "bg-primary text-white shadow-[var(--shadow-xs)]"
                  : "bg-surface border border-line text-body-2 hover:bg-bg"
              )}
            >
              {formatNumber(p)}
            </button>
          </React.Fragment>
        ))}
        <IconButton
          icon={ChevronLeft}
          label="صفحه بعد"
          size="sm"
          variant="outline"
          disabled={page === totalPages}
          onClick={() => onPageChange(page + 1)}
        />
      </div>
    </div>
  );
}

/* ==========================================================================
   10. DATA TABLE (responsive — degrades to cards on mobile)
   ========================================================================== */

export interface Column<T> {
  key: string;
  header: string;
  render: (row: T) => React.ReactNode;
  hideOnMobile?: boolean;
  align?: "start" | "end" | "center";
  width?: string;
}

export function DataTable<T>({
  columns,
  rows,
  rowKey,
  emptyTitle = "داده‌ای برای نمایش وجود ندارد",
  emptyDescription = "پس از افزودن اطلاعات، این جدول به‌روزرسانی می‌شود.",
  loading = false,
  compact = false,
}: {
  columns: Array<Column<T>>;
  rows: T[];
  rowKey: (row: T) => string;
  emptyTitle?: string;
  emptyDescription?: string;
  loading?: boolean;
  compact?: boolean;
}) {
  if (loading) {
    return (
      <div className="surface-card overflow-hidden">
        <div className="p-4 space-y-3">
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-4">
              <div className="skeleton h-4 flex-1" />
              <div className="skeleton h-4 w-24" />
              <div className="skeleton h-4 w-20" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  if (rows.length === 0) {
    return (
      <EmptyState
        title={emptyTitle}
        description={emptyDescription}
        size="sm"
      />
    );
  }

  return (
    <div className="surface-card overflow-hidden">
      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-start text-xs">
          <thead>
            <tr className="bg-surface-2 border-b border-line">
              {columns.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={cn(
                    "px-4 py-3.5 font-bold text-ink-2 whitespace-nowrap",
                    col.align === "end" ? "text-end" : col.align === "center" ? "text-center" : "text-start"
                  )}
                  style={{ width: col.width }}
                >
                  {col.header}
                </th>
              ))}
            </tr>
          </thead>
          <tbody className="divide-y divide-divider">
            {rows.map((row) => (
              <tr
                key={rowKey(row)}
                className="transition-colors hover:bg-surface-2 last:border-b-0"
              >
                {columns.map((col) => (
                  <td
                    key={col.key}
                    className={cn(
                      "px-4 py-3.5 text-body align-middle",
                      col.align === "end" ? "text-end" : col.align === "center" ? "text-center" : "text-start"
                    )}
                    style={{ width: col.width }}
                  >
                    {col.render(row)}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Mobile card list — tables must remain usable, not just shrunk */}
      <div className="md:hidden divide-y divide-divider">
        {rows.map((row) => (
          <div key={rowKey(row)} className={cn("p-4", compact && "p-3")}>
            <div className="space-y-2.5">
              {columns
                .filter((col) => !col.hideOnMobile)
                .map((col) => (
                  <div key={col.key} className="flex items-start justify-between gap-3">
                    <span className="text-[11px] font-bold text-ink-3 shrink-0 pt-0.5">
                      {col.header}
                    </span>
                    <div className="text-xs text-body text-end min-w-0">{col.render(row)}</div>
                  </div>
                ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==========================================================================
   11. LAYOUT HELPERS
   ========================================================================== */

export function PageHeader({
  title,
  subtitle,
  actions,
  eyebrow,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
  eyebrow?: string;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3 sm:gap-4 mb-5 sm:mb-7 pb-4 sm:pb-5 border-b border-divider">
      <div className="min-w-0">
        {eyebrow && (
          <p className="inline-flex items-center gap-1.5 text-[11px] font-bold text-primary bg-primary-soft rounded-full px-2.5 py-1 mb-2.5">
            <span className="w-1.5 h-1.5 rounded-full bg-primary" aria-hidden="true" />
            {eyebrow}
          </p>
        )}
        <h1 className="text-title">{title}</h1>
        {subtitle && <p className="text-sm text-ink-2 mt-2 leading-7 max-w-2xl">{subtitle}</p>}
      </div>
      {actions && <div className="flex items-center gap-2.5 flex-wrap shrink-0">{actions}</div>}
    </div>
  );
}

export function SectionHeader({
  title,
  description,
  action,
  icon: Icon,
}: {
  title: string;
  description?: string;
  action?: React.ReactNode;
  icon?: React.ComponentType<{ className?: string }>;
}) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
      <div className="flex items-start gap-2.5 min-w-0">
        {Icon && (
          <div className="w-9 h-9 rounded-xl bg-primary-soft text-primary flex items-center justify-center shrink-0">
            <Icon className="w-4 h-4" aria-hidden="true" />
          </div>
        )}
        <div className="min-w-0">
          <h2 className="text-section">{title}</h2>
          {description && <p className="text-xs text-ink-2 mt-0.5 leading-6">{description}</p>}
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}

export function KpiCard({
  label,
  value,
  hint,
  icon: Icon,
  accentClass = "bg-primary-soft text-primary",
  trend,
}: {
  label: string;
  value: string | number;
  hint?: string;
  icon: React.ComponentType<{ className?: string }>;
  accentClass?: string;
  trend?: { direction: "up" | "down" | "flat"; label: string };
}) {
  return (
    <div className="surface-card relative overflow-hidden p-5 flex items-start justify-between gap-4 group">
      <div className="absolute -top-12 -end-12 w-32 h-32 rounded-full bg-primary/5 blur-2xl transition-transform duration-500 group-hover:scale-125" aria-hidden="true" />
      <div className="min-w-0 relative">
        <p className="text-xs font-bold text-ink-2">{label}</p>
        <p className="text-[28px] leading-tight font-black text-ink mt-2.5 tabular-nums tracking-tight">
          {typeof value === "number" ? formatNumber(value) : value}
        </p>
        {hint && <p className="text-[11px] text-ink-3 mt-1.5 leading-5">{hint}</p>}
        {trend && (
          <p
            className={cn(
              "text-[11px] font-bold mt-1.5",
              trend.direction === "up"
                ? "text-success"
                : trend.direction === "down"
                ? "text-danger"
                : "text-ink-2"
            )}
          >
            {trend.label}
          </p>
        )}
      </div>
      <div
        className={cn(
          "relative w-11 h-11 rounded-2xl flex items-center justify-center shrink-0 ring-hairline",
          accentClass
        )}
      >
        <Icon className="w-[22px] h-[22px]" aria-hidden="true" />
      </div>
    </div>
  );
}

export function QuotaBar({
  label,
  used,
  max,
  usedLabel,
  maxLabel,
  accentColor,
}: {
  label: string;
  used: number;
  max: number;
  usedLabel?: string;
  maxLabel?: string;
  accentColor?: string;
}) {
  const pct = max > 0 ? Math.min(100, Math.round((used / max) * 100)) : 0;
  const tone: "brand" | "warning" | "danger" = pct >= 90 ? "danger" : pct >= 75 ? "warning" : "brand";

  return (
    <ProgressBar
      label={label}
      value={used}
      max={max}
      tone={tone}
      size="md"
      valueLabel={`${usedLabel ?? formatNumber(used)} از ${maxLabel ?? formatNumber(max)} (${formatNumber(pct)}٪)`}
      className={accentColor ? "[&>div>div]:!bg-[var(--tone)]" : undefined}
    />
  );
}

export function LoadingGrid({ count = 4, media = false }: { count?: number; media?: boolean }) {
  return (
    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4" aria-hidden="true">
      {Array.from({ length: count }).map((_, i) => (
        <SkeletonCard key={i} media={media && i === 0} />
      ))}
    </div>
  );
}

export function DataTableSkeleton({ rows = 6 }: { rows?: number }) {
  return (
    <div className="surface-card overflow-hidden" aria-hidden="true">
      <div className="p-4 space-y-3.5">
        {Array.from({ length: rows }).map((_, i) => (
          <div key={i} className="flex items-center gap-4">
            <div className="skeleton h-4 w-1/4" />
            <div className="skeleton h-4 flex-1" />
            <div className="skeleton h-4 w-20" />
            <div className="skeleton h-4 w-16" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ==========================================================================
   12. DERIVED CONSTANTS
   ========================================================================== */

/** Shared status label / tone mapping used across sessions, recordings, attendance. */
export const STATUS_META: Record<string, { label: string; variant: StatusVariant }> = {
  // Sessions
  live: { label: "در حال برگزاری", variant: "success" },
  scheduled: { label: "زمان‌بندی‌شده", variant: "warning" },
  ended: { label: "پایان‌یافته", variant: "neutral" },
  cancelled: { label: "لغوشده", variant: "danger" },
  waiting: { label: "در انتظار شروع", variant: "info" },
  // Recordings
  ready: { label: "آماده پخش", variant: "success" },
  processing: { label: "در حال پردازش", variant: "brand" },
  pending: { label: "در صف همگام‌سازی", variant: "warning" },
  failed: { label: "خطا در پردازش", variant: "danger" },
  // Attendance
  present: { label: "حاضر", variant: "success" },
  late: { label: "تأخیر", variant: "warning" },
  absent: { label: "غایب", variant: "danger" },
  excused: { label: "غیبت موجه", variant: "info" },
  // Submissions
  submitted: { label: "ارسال‌شده", variant: "info" },
  graded: { label: "تصحیح‌شده", variant: "success" },
  resubmitted: { label: "ارسال مجدد", variant: "warning" },
  in_progress: { label: "در حال انجام", variant: "brand" },
};

export function StatusBadge({ status, size = "md" }: { status: string; size?: "sm" | "md" }) {
  const meta = STATUS_META[status] ?? { label: status, variant: "neutral" as StatusVariant };
  return (
    <Badge variant={meta.variant} size={size} dot>
      {meta.label}
    </Badge>
  );
}
