"use client";

import React, { useEffect, useState } from "react";
import { Download, RefreshCw, WifiOff, X } from "lucide-react";

interface BeforeInstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}

export function PwaRegister() {
  const [deferredPrompt, setDeferredPrompt] = useState<BeforeInstallPromptEvent | null>(null);
  const [isOffline, setIsOffline] = useState(false);
  const [updateAvailable, setUpdateAvailable] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    if (!("serviceWorker" in navigator)) return;

    let registration: ServiceWorkerRegistration | null = null;

    navigator.serviceWorker
      .register("/sw.js")
      .then((reg) => {
        registration = reg;
        reg.addEventListener("updatefound", () => {
          setUpdateAvailable(true);
        });
      })
      .catch(() => {
        // SW registration is progressive enhancement; never break the app.
      });

    const onBeforeInstall = (e: Event) => {
      e.preventDefault();
      setDeferredPrompt(e as BeforeInstallPromptEvent);
    };
    const onOnline = () => setIsOffline(false);
    const onOffline = () => setIsOffline(true);

    window.addEventListener("beforeinstallprompt", onBeforeInstall);
    window.addEventListener("online", onOnline);
    window.addEventListener("offline", onOffline);
    const offlineTimer = setTimeout(() => setIsOffline(!navigator.onLine), 0);

    return () => {
      clearTimeout(offlineTimer);
      window.removeEventListener("beforeinstallprompt", onBeforeInstall);
      window.removeEventListener("online", onOnline);
      window.removeEventListener("offline", onOffline);
      void registration;
    };
  }, []);

  const handleInstall = async () => {
    if (!deferredPrompt) return;
    await deferredPrompt.prompt();
    const choice = await deferredPrompt.userChoice;
    if (choice.outcome === "accepted") {
      setDeferredPrompt(null);
    }
  };

  const handleUpdate = () => {
    navigator.serviceWorker.getRegistration().then((reg) => {
      reg?.waiting?.postMessage("SKIP_WAITING");
      window.location.reload();
    });
  };

  return (
    <>
      {isOffline && (
        <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:start-4 z-50 flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 text-white text-xs font-bold shadow-xl">
          <WifiOff className="w-4 h-4 text-amber-400" />
          <span>شما آفلاین هستید — محتوای آموزشی آفلاین در دسترس است.</span>
        </div>
      )}

      {updateAvailable && (
        <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:start-4 z-50 flex items-center gap-3 px-4 py-2.5 rounded-xl bg-indigo-600 text-white text-xs font-bold shadow-xl">
          <RefreshCw className="w-4 h-4" />
          <span>نسخه جدید پارامیس آماده است.</span>
          <button onClick={handleUpdate} className="px-2.5 py-1 rounded-lg bg-white/20 hover:bg-white/30 cursor-pointer">
            به‌روزرسانی
          </button>
        </div>
      )}

      {deferredPrompt && !dismissed && (
        <div className="fixed bottom-4 inset-x-4 sm:inset-x-auto sm:end-4 z-50 flex items-center gap-3 px-4 py-3 rounded-xl bg-white border border-slate-200 shadow-2xl text-xs">
          <div className="w-9 h-9 rounded-xl bg-indigo-600 text-white flex items-center justify-center shrink-0">
            <Download className="w-4 h-4" />
          </div>
          <div className="flex-1">
            <p className="font-bold text-slate-900">نصب اپلیکیشن Paramis</p>
            <p className="text-slate-500">دسترسی سریع‌تر به کلاس‌های آنلاین</p>
          </div>
          <button
            onClick={handleInstall}
            className="px-3 py-1.5 rounded-lg bg-indigo-600 text-white font-bold cursor-pointer"
          >
            نصب
          </button>
          <button
            onClick={() => setDismissed(true)}
            className="p-1 text-slate-400 hover:text-slate-700 cursor-pointer"
            aria-label="بستن پیشنهاد نصب"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}
    </>
  );
}
