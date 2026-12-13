"use client";

import { useEffect, useRef, useState } from "react";
import { Globe } from "lucide-react";
import { configuredPreviewOrigin, previewFrameSource } from "@/lib/preview-origin";

const previewWidth = 1280;
const previewHeight = 800;

export function WebsiteCardPreview({ targetUrl, title, isDay }: {
  targetUrl: string;
  title: string;
  isDay: boolean;
}) {
  const container = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const previewOrigin = configuredPreviewOrigin();
  let target: URL | undefined;
  try { target = new URL(targetUrl); } catch {}
  const domain = target?.hostname.replace(/^www\./, "");
  const canPreview = domain && target?.protocol === "https:" && !target.username && !target.password && !target.port;

  useEffect(() => {
    const element = container.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => setWidth(entry.contentRect.width));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div ref={container} aria-hidden="true" className="absolute inset-0 overflow-hidden">
      <div className={`flex size-full flex-col items-center justify-center gap-2 px-10 ${isDay ? "text-stone-600" : "text-zinc-400"}`}>
        <Globe className="size-8 shrink-0 stroke-[1.25]" />
        {domain && <span className="max-w-full truncate text-sm">{domain}</span>}
      </div>
      {width > 0 && canPreview && (
        <iframe title={`Preview of ${title}`}
          src={previewFrameSource(targetUrl, "card")}
          loading="lazy"
          tabIndex={-1}
          inert
          referrerPolicy="no-referrer"
          sandbox={previewOrigin ? "allow-scripts allow-same-origin" : "allow-scripts"}
          allow="autoplay 'none'; camera 'none'; microphone 'none'; geolocation 'none'"
          className="pointer-events-none absolute top-0 left-0 origin-top-left border-0 bg-transparent"
          style={{ width: previewWidth, height: previewHeight, transform: `scale(${width / previewWidth})` }}
        />
      )}
    </div>
  );
}
