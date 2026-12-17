"use client";

import { useSyncExternalStore } from "react";
import { RotateCcw, ZoomIn, ZoomOut } from "lucide-react";
import { ZOOM, nextZoom, type ZoomAction } from "@/lib/zoom";

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(document.documentElement, { attributes: true, attributeFilter: ["style"] });
  return () => observer.disconnect();
}
const readZoom = () =>
  parseInt(document.documentElement.style.getPropertyValue("--zoom"), 10) || ZOOM.default;

const buttonClass =
  "grid h-full w-7 place-items-center text-muted-foreground outline-none first:rounded-l-[5px] last:rounded-r-[5px] hover:bg-foreground/10 hover:text-foreground focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-inset aria-disabled:cursor-not-allowed aria-disabled:opacity-40";

export default function ZoomControls() {
  const zoom = useSyncExternalStore(subscribe, readZoom, () => ZOOM.default);

  const change = (action: ZoomAction) => {
    const next = nextZoom(zoom, action);
    document.documentElement.style.setProperty("--zoom", `${next}%`);
    try {
      localStorage.setItem("zoom", String(next));
    } catch {
      /* private mode: zoom just won't persist */
    }
  };

  // aria-disabled, not disabled: a keyboard user keeps focus on reaching a limit.
  return (
    <div
      role="group"
      aria-label="Page zoom"
      className="relative flex h-8 shrink-0 items-center rounded-md border bg-muted/50 max-[440px]:hidden"
    >
      <button
        type="button"
        onClick={() => change("out")}
        aria-label="Zoom out"
        title="Zoom out"
        aria-disabled={zoom === ZOOM.min}
        className={buttonClass}
      >
        <ZoomOut className="size-4" aria-hidden />
      </button>
      {/* sr-only on phones, not hidden: screen readers still announce changes */}
      <output className="w-11 text-center text-xs text-foreground tabular-nums max-sm:sr-only">{zoom}%</output>
      <button
        type="button"
        onClick={() => change("in")}
        aria-label="Zoom in"
        title="Zoom in"
        aria-disabled={zoom === ZOOM.max}
        className={buttonClass}
      >
        <ZoomIn className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        onClick={() => change("reset")}
        aria-label="Reset zoom"
        title="Reset zoom"
        className={buttonClass}
      >
        <RotateCcw className="size-3.5" aria-hidden />
      </button>
    </div>
  );
}
