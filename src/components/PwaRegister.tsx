"use client";

import React, { useEffect, useState } from "react";
import { Download, RefreshCw, Share, WifiOff, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

const DISMISS_KEY = "paramis-install-dismissed-at";
const DISMISS_DAYS = 14;

function recentlyDismissed() {
  try {
    const t = Number(localStorage.getItem(DISMISS_KEY) || 0);
    return Date.now() - t < DISMISS_DAYS * 864e5;
  } catch { return false; }
}

export function PwaRegister() {
  const [deferred, setDeferred] = useState<BeforeInstallPromptEvent | null>(null);
  const [iosHint, setIosHint] = useState(false);
  const [offline, setOffline] = useState(false);
  const [waiting, setWaiting] = useState<ServiceWorker | null>(null);
  const [hidden, setHidden] = useState(true);

  useEffect(() => {
    const standalone = matchMedia("(display-mode: standalone)").matches || (navigator as Navigator & { standalone?: boolean }).standalone;
    const isIos = /iphone|ipad|ipod/i.test(navigator.userAgent) && !/crios|fxios/i.test(navigator.userAgent);
    const init = setTimeout(() => {
      setHidden(recentlyDismissed());
      setIosHint(Boolean(isIos && !standalone));
      setOffline(!navigator.onLine);
    }, 0);

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").then((reg) => {
        if (reg.waiting && navigator.serviceWorker.controller) setWaiting(reg.waiting);
        reg.addEventListener("updatefound", () => {
          const sw = reg.installing;
          sw?.addEventListener("statechange", () => {
            // Only an UPDATE (an old worker already controls the page), never the first install.
            if (sw.state === "installed" && navigator.serviceWorker.controller) setWaiting(sw);
          });
        });
      }).catch(() => {});
      let reloaded = false;
      navigator.serviceWorker.addEventListener("controllerchange", () => {
        if (!reloaded) { reloaded = true; window.location.reload(); }
      });
    }

    const onPrompt = (e: Event) => { e.preventDefault(); setDeferred(e as BeforeInstallPromptEvent); };
    const onInstalled = () => setDeferred(null);
    const on = () => setOffline(false);
    const off = () => setOffline(true);
    window.addEventListener("beforeinstallprompt", onPrompt);
    window.addEventListener("appinstalled", onInstalled);
    window.addEventListener("online", on);
    window.addEventListener("offline", off);
    return () => {
      clearTimeout(init);
      window.removeEventListener("beforeinstallprompt", onPrompt);
      window.removeEventListener("appinstalled", onInstalled);
      window.removeEventListener("online", on);
      window.removeEventListener("offline", off);
    };
  }, []);

  const dismiss = () => {
    setHidden(true);
    try { localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch {}
  };

  const install = async () => {
    if (!deferred) return;
    await deferred.prompt();
    await deferred.userChoice;
    setDeferred(null);
  };

  const showInstall = !hidden && (deferred || iosHint);

  return (
    <div className="fixed z-[60] bottom-[calc(env(safe-area-inset-bottom)+5.1rem)] lg:bottom-5 inset-x-3 sm:inset-x-auto sm:end-5 sm:w-[360px] grid gap-2 pointer-events-none">
      {offline && (
        <div className="pointer-events-auto flex items-center gap-2.5 px-4 py-3 rounded-2xl bg-ink text-white text-sm shadow-[var(--shadow-xl)]">
          <WifiOff className="w-4 h-4 text-warning shrink-0" />
          اتصال اینترنت قطع است؛ با برگشتن اتصال، همه‌چیز به‌روز می‌شود.
        </div>
      )}
      {waiting && (
        <div className="pointer-events-auto flex items-center gap-3 px-4 py-3 rounded-2xl bg-ink text-white text-sm shadow-[var(--shadow-xl)]">
          <RefreshCw className="w-4 h-4 shrink-0" />
          <span className="flex-1">نسخه جدید پارامیس آماده است.</span>
          <button onClick={() => waiting.postMessage("SKIP_WAITING")} className="px-3 h-8 rounded-lg bg-surface text-ink font-semibold">به‌روزرسانی</button>
        </div>
      )}
      {showInstall && (
        <div className="pointer-events-auto relative flex items-center gap-2.5 p-2.5 pe-8 rounded-2xl bg-surface border border-line shadow-[var(--shadow-xl)] anim-slide-up">
          <img src="/icons/icon-192.png" alt="" className="w-9 h-9 rounded-xl shrink-0 shadow-[var(--shadow-sm)]" />
          <div className="flex-1 min-w-0">
            <p className="text-[12.5px] font-extrabold text-ink leading-5 truncate">پارامیس را روی گوشی نصب کنید</p>
            {deferred ? (
              <p className="text-[11px] text-ink-2 leading-5 truncate">دسترسی یک‌لمسی به کلاس‌ها، مثل یک اپلیکیشن واقعی</p>
            ) : (
              <p className="text-[11px] text-ink-2 leading-5 truncate">
                منوی <Share className="inline w-3.5 h-3.5 -mt-0.5" aria-hidden="true" /> ← «افزودن به صفحه اصلی»
              </p>
            )}
          </div>
          {deferred && (
            <button onClick={install} className="shrink-0 inline-flex items-center gap-1 h-8 px-3 rounded-lg bg-primary text-white text-[11.5px] font-bold hover:bg-primary-hover transition-colors">
              <Download className="w-3.5 h-3.5" aria-hidden="true" /> نصب
            </button>
          )}
          <button
            onClick={dismiss}
            aria-label="بستن پیشنهاد نصب"
            className="absolute top-1.5 end-1.5 grid place-items-center w-6 h-6 rounded-lg text-ink-3 hover:bg-fill hover:text-ink transition-colors"
          >
            <X className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      )}
    </div>
  );
}
