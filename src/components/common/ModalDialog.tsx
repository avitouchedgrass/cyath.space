"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { X } from "lucide-react";

export function ModalDialog({ title, onClose, children, className = "", theme = "night" }: {
  title: string;
  onClose: () => void;
  children: ReactNode;
  className?: string;
  theme?: "day" | "night";
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const isDay = theme === "day";

  useEffect(() => {
    const element = dialog.current;
    const trigger = document.activeElement;
    element?.showModal();
    return () => {
      element?.close();
      if (trigger instanceof HTMLElement && trigger.isConnected) trigger.focus();
    };
  }, []);

  return (
    <dialog ref={dialog} aria-label={title} onCancel={event => { event.preventDefault(); onClose(); }}
      className={`app-dialog m-auto max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-lg overflow-y-auto overscroll-contain rounded-xl border p-0 backdrop:bg-black/70 ${isDay ? "border-stone-300 bg-[#FBF9F4] text-stone-950" : "border-stone-500 bg-[#0a0a0c] text-white"} ${className}`}>
      <div className="flex h-full min-h-0 flex-col">
        <header className={`flex items-center justify-between gap-3 border-b px-4 py-3 ${isDay ? "border-stone-200" : "border-white/20"}`}>
          <h2 className="text-base font-semibold">{title}</h2>
          <button type="button" aria-label={`Close ${title.toLowerCase()}`} className={`press-feedback rounded-md p-2 ${isDay ? "hover:bg-stone-200" : "hover:bg-white/10"}`} onClick={onClose}>
            <X aria-hidden="true" className="h-5 w-5" />
          </button>
        </header>
        {children}
      </div>
    </dialog>
  );
}
