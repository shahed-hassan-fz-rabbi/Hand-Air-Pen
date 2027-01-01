import { describe, expect, it } from "vitest";
import { cameraFromViewport, screenToWorld, viewportFromCamera, type ViewportTransform } from "@/lib/coordinates";

describe("shared canvas camera", () => {
  it("preserves a world center and zoom across different viewport sizes", () => {
    const teacherView: ViewportTransform = { scale: 1.6, tx: -210, ty: 90 };
    const camera = cameraFromViewport(teacherView, 1440, 900);
    const studentView = viewportFromCamera(camera, 390, 844);

    expect(screenToWorld({ x: 195, y: 422 }, studentView)).toEqual(camera.center);
    expect(studentView.scale).toBe(camera.scale);
  });

  it("clamps shared zoom to the canvas interaction range", () => {
    expect(viewportFromCamera({ center: { x: 10, y: -5 }, scale: 20 }, 800, 600).scale).toBe(4);
    expect(viewportFromCamera({ center: { x: 10, y: -5 }, scale: 0 }, 800, 600).scale).toBe(0.25);
  });
});
