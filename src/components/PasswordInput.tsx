"use client";

import React, { useState } from "react";
import { Eye, EyeOff, KeyRound } from "lucide-react";
import { Input } from "@/components/ui";

/** Password input with show/hide toggle and a Caps Lock warning. */
export function PasswordInput(props: Omit<React.ComponentProps<typeof Input>, "type" | "icon">) {
  const [show, setShow] = useState(false);
  const [caps, setCaps] = useState(false);
  const check = (e: React.KeyboardEvent<HTMLInputElement>) => setCaps(e.getModifierState?.("CapsLock") ?? false);
  return (
    <div>
      <div className="relative">
        <Input {...props} type={show ? "text" : "password"} icon={KeyRound} dir="ltr" onKeyUp={check} onKeyDown={check} className={`text-left pe-11 ${props.className ?? ""}`} />
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-label={show ? "پنهان کردن رمز" : "نمایش رمز"}
          className="absolute top-1/2 -translate-y-1/2 end-1.5 w-9 h-9 inline-flex items-center justify-center rounded-lg text-ink-3 hover:text-ink hover:bg-fill transition-colors"
        >
          {show ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
        </button>
      </div>
      {caps && <p className="mt-1.5 text-[11px] font-bold text-warning-deep">کلید Caps Lock روشن است.</p>}
    </div>
  );
}
