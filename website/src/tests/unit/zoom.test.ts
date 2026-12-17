import { expect, it } from "vitest";
import { nextZoom } from "@/lib/zoom";

it("zooms in 10% steps, stops at both limits and resets to 100%", () => {
  expect(nextZoom(100, "in")).toBe(110);
  expect(nextZoom(100, "out")).toBe(90);
  expect(nextZoom(160, "in")).toBe(160);
  expect(nextZoom(70, "out")).toBe(70);
  expect(nextZoom(130, "reset")).toBe(100);
});
