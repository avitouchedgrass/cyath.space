"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { MouseEvent } from "react";
import type { DomAnchor, Pin } from "@/types";
import { PinMarker } from "./PinMarker";

interface Position {
  xPercent: number;
  yPercent: number;
}

export interface LiveTabPin extends Position {
  viewportWidth: number;
  viewportHeight: number;
  scrollDepth: number;
  domAnchor: DomAnchor;
  display: Position;
}

interface LiveTabPreviewProps {
  target: string;
  canPin: boolean;
  pins: Pin[];
  activePinId: string | null;
  onDrop: (pin: LiveTabPin) => void;
  onSelect: (pinId: string, position: Position) => void;
}

const appChannel = "cyath-live-tab-app";
const extensionChannel = "cyath-live-tab-extension";

export function LiveTabPreview({ target, canPin, pins, activePinId, onDrop, onSelect }: LiveTabPreviewProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const sessionRef = useRef<string | null>(null);
  const dropRef = useRef(onDrop);
  const [state, setState] = useState<"idle" | "waiting" | "live">("idle");
  const [message, setMessage] = useState("");
  const [positions, setPositions] = useState<Record<string, Position>>({});
  const sourceLabel = new URL(target).hostname;
  const anchors = useMemo(() => pins.flatMap(({ domAnchor, id }) => domAnchor ? [{
    id,
    selector: domAnchor.selector,
    x: domAnchor.elementOffsetXPercent,
    y: domAnchor.elementOffsetYPercent,
  }] : []), [pins]);

  useEffect(() => { dropRef.current = onDrop; }, [onDrop]);

  useEffect(() => {
    const video = videoRef.current;
    const sendStop = (session: string) => window.postMessage({
      channel: appChannel, type: "stop", session,
    }, window.location.origin);
    const stop = (reason: string) => {
      const session = sessionRef.current;
      sessionRef.current = null;
      if (session) sendStop(session);
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (video) video.srcObject = null;
      setPositions({});
      setState("idle");
      setMessage(reason);
    };
    const receive = async (event: MessageEvent) => {
      const data = event.data;
      const session = sessionRef.current;
      if (event.source !== window || event.origin !== window.location.origin || !session ||
          data?.channel !== extensionChannel || data.session !== session) return;

      if (data.type === "armed") {
        setMessage(`Open ${sourceLabel} in another tab, then click Cyath Live Tab in the Chrome toolbar on that tab.`);
      } else if (data.type === "wrong-source") {
        setMessage(`Select the ${sourceLabel} review target and click the extension on that tab.`);
      } else if (data.type === "error" || data.type === "ended") {
        stop(data.type === "error" ? String(data.message) : "Tab sharing ended. Connect again to resume.");
      } else if (data.type === "stream" && typeof data.streamId === "string") {
        try {
          const stream = await navigator.mediaDevices.getUserMedia({
            audio: false,
            video: { mandatory: { chromeMediaSource: "tab", chromeMediaSourceId: data.streamId } } as MediaTrackConstraints,
          });
          if (sessionRef.current !== session || !video) {
            stream.getTracks().forEach((track) => track.stop());
            return;
          }
          streamRef.current = stream;
          stream.getVideoTracks()[0]?.addEventListener("ended", () => {
            if (sessionRef.current === session) stop("Tab sharing ended. Connect again to resume.");
          }, { once: true });
          video.srcObject = stream;
          await video.play();
          if (sessionRef.current === session) {
            setState("live");
            setMessage("");
          }
        } catch {
          if (sessionRef.current === session) stop("Chrome could not open the shared tab. Connect again to retry.");
        }
      } else if (data.type === "inspect") {
        if (data.point && data.result?.domAnchor?.selector) {
          setMessage("");
          dropRef.current({
            ...data.result,
            display: { xPercent: data.point.x * 100, yPercent: data.point.y * 100 },
          });
        } else {
          setMessage("Choose a visible page element to anchor your pin.");
        }
      } else if (data.type === "positions" && Array.isArray(data.result)) {
        const next = Object.fromEntries(data.result.map(
          ({ id, xPercent, yPercent }: Position & { id: string }) => [id, { xPercent, yPercent }],
        ));
        setPositions(next);
      }
    };
    window.addEventListener("message", receive);
    return () => {
      window.removeEventListener("message", receive);
      if (sessionRef.current) sendStop(sessionRef.current);
      sessionRef.current = null;
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      if (video) video.srcObject = null;
    };
  }, [sourceLabel]);

  useEffect(() => {
    if (state === "idle") return;
    const timer = window.setInterval(() => {
      const session = sessionRef.current;
      if (!session) return;
      window.postMessage({
        channel: appChannel, session, type: state === "live" ? "positions" : "ping", anchors,
      }, window.location.origin);
    }, state === "live" ? 650 : 12_000);
    return () => window.clearInterval(timer);
  }, [anchors, state]);

  function connect() {
    const session = crypto.randomUUID();
    sessionRef.current = session;
    setState("waiting");
    setMessage("Waiting for the Cyath Live Tab extension. Install it and reload this review if Chrome doesn’t connect.");
    window.postMessage({ channel: appChannel, type: "arm", session, target }, window.location.origin);
  }

  function inspect(event: MouseEvent<HTMLVideoElement>) {
    if (!canPin || !sessionRef.current || state !== "live") return;
    const bounds = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - bounds.left) / bounds.width;
    const y = (event.clientY - bounds.top) / bounds.height;
    window.postMessage({
      channel: appChannel, type: "inspect", session: sessionRef.current, point: { x, y },
    }, window.location.origin);
  }

  return (
    <div className="relative w-full">
      <video ref={videoRef} aria-label="Live view of the shared browser tab" autoPlay muted playsInline
        onClick={inspect}
        className={`block h-auto w-full ${state === "live" ? canPin ? "cursor-crosshair" : "" : "absolute h-px w-px opacity-0 pointer-events-none"}`} />
      {state !== "live" && (
        <div className="grid min-h-64 place-content-center justify-items-center gap-3 bg-neutral-950 p-6 text-center text-white">
          <h2 className="text-base font-semibold">Share a browser tab</h2>
          <p className="max-w-sm text-sm text-neutral-300">The live view stays in this browser. Use the source tab to browse, then click an element here to pin feedback.</p>
          <button type="button" onClick={connect} className="rounded-md bg-white px-3 py-2 text-sm font-medium text-black">
            {state === "waiting" ? "Reconnect extension" : "Connect extension"}
          </button>
          <a className="text-sm underline" href="https://github.com/avitouchedgrass/cyath.space/tree/main/extensions/cyath-tab-capture"
            target="_blank" rel="noreferrer">Get the Chrome extension</a>
          <p role="status" className="max-w-sm text-sm text-neutral-300">{message}</p>
        </div>
      )}
      {state === "live" && message && <p role="status" className="absolute bottom-2 left-2 z-40 rounded bg-neutral-950 p-2 text-sm text-white">{message}</p>}
      {state === "live" && pins.map((pin) => {
        const position = positions[pin.id];
        return position && <PinMarker key={pin.id} pin={{ ...pin, ...position }}
          isActive={activePinId === pin.id} onClick={() => onSelect(pin.id, position)} />;
      })}
    </div>
  );
}
