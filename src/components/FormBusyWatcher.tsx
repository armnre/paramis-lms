"use client";

import { useEffect } from "react";

/**
 * Gives every form in the app a clear "working…" state: when a form is
 * submitted, its submit button shows a spinner and is locked (no double
 * submits) until the requests that submission started have finished.
 * Buttons built with the UI kit's <Button loading> keep their own state.
 */
export function FormBusyWatcher() {
  useEffect(() => {
    let active: { button: HTMLButtonElement; pending: number; started: number; timer: number } | null = null;

    const release = () => {
      if (!active) return;
      const { button, timer } = active;
      window.clearTimeout(timer);
      button.removeAttribute("aria-busy");
      if (button.dataset.busyLocked === "1") {
        button.disabled = false;
        delete button.dataset.busyLocked;
      }
      active = null;
    };

    const onSubmit = (e: SubmitEvent) => {
      if (e.defaultPrevented === false && !(e.target instanceof HTMLFormElement)) return;
      const form = e.target as HTMLFormElement;
      const button =
        (e.submitter as HTMLButtonElement | null) ?? form.querySelector<HTMLButtonElement>('button[type="submit"]');
      if (!button || button.hasAttribute("data-ui-button") || button.getAttribute("aria-busy") === "true") return;
      release();
      button.setAttribute("aria-busy", "true");
      active = {
        button,
        pending: 0,
        started: Date.now(),
        // If the form started no request (pure client-side), release quickly.
        timer: window.setTimeout(release, 20_000),
      };
      window.setTimeout(() => {
        if (active && active.button === button && active.pending === 0) release();
      }, 400);
      // Lock after the browser has dispatched the submit.
      window.setTimeout(() => {
        if (active?.button === button && !button.disabled) {
          button.disabled = true;
          button.dataset.busyLocked = "1";
        }
      }, 0);
    };

    const originalFetch = window.fetch;
    window.fetch = function patchedFetch(this: typeof window, ...args: Parameters<typeof fetch>) {
      const tracked = active && Date.now() - active.started < 400 ? active : null;
      if (tracked) tracked.pending += 1;
      const p = originalFetch.apply(this, args);
      if (tracked) {
        p.finally(() => {
          tracked.pending -= 1;
          if (tracked.pending <= 0 && active === tracked) release();
        }).catch(() => {});
      }
      return p;
    } as typeof fetch;

    document.addEventListener("submit", onSubmit, true);
    return () => {
      document.removeEventListener("submit", onSubmit, true);
      window.fetch = originalFetch;
      release();
    };
  }, []);
  return null;
}
