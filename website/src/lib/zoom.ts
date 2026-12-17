export const ZOOM = { min: 70, max: 160, step: 10, default: 100 } as const;

export type ZoomAction = "in" | "out" | "reset";

export function nextZoom(zoom: number, action: ZoomAction): number {
  if (action === "reset") return ZOOM.default;
  const next = zoom + (action === "in" ? ZOOM.step : -ZOOM.step);
  return Math.min(ZOOM.max, Math.max(ZOOM.min, next));
}
