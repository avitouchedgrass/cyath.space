"use client";

import React from "react";
import { Pin } from "@/types";

interface PinMarkerProps {
  pin: Pin;
  isActive: boolean;
  onClick: (pinId: string) => void;
}

export const PinMarker: React.FC<PinMarkerProps> = ({ pin, isActive, onClick }) => {
  const isResolved = pin.status === "resolved";
  const isBox = pin.annotationType === "box" && typeof pin.widthPercent === "number" && typeof pin.heightPercent === "number";

  const badge = `flex size-7 items-center justify-center rounded-full font-mono text-xs font-semibold tabular-nums text-white shadow-sm ${
    isActive ? "border-2 border-white bg-neutral-950 ring-1 ring-black/80"
      : isResolved ? "border border-zinc-400 bg-zinc-700" : "border border-zinc-200 bg-neutral-950"
  }`;

  return (
    <button
      type="button"
      aria-label={`${isBox ? "Area" : "Pin"} ${pin.number}${isResolved ? ", resolved" : ""}: ${pin.comments?.[0]?.content || "Open note"}`}
      aria-pressed={isActive}
      onClick={event => {
        event.stopPropagation();
        onClick(pin.id);
      }}
      style={{
        left: `${pin.xPercent}%`,
        top: `${pin.yPercent}%`,
        width: isBox ? `${pin.widthPercent}%` : undefined,
        height: isBox ? `${pin.heightPercent}%` : undefined,
      }}
      className={`absolute cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white ${
        isActive ? "z-30" : "z-20"
      } ${
        isBox
          ? `rounded ${
            isActive ? "border-2 border-white bg-black/10"
              : isResolved ? "border border-dashed border-zinc-400 bg-black/5"
              : "border border-white/75 bg-black/10 hover:border-white"
          }`
          : "-translate-x-1/2 -translate-y-1/2 rounded-full"
      }`}
    >
      <span aria-hidden="true" className={`${badge} ${isBox ? "absolute -top-3 -left-3" : ""}`}>
        {pin.number}
      </span>
    </button>
  );
};
