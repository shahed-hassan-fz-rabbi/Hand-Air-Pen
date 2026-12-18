import { describe, expect, it } from "vitest";
import { createBoardDocument, parseBoardFile, serializeBoardFile, toCanvasColor, validateBoardDocument } from "@/lib/board-document";
import { normalizedCameraPoint, screenToWorld, worldToScreen, zoomAround } from "@/lib/coordinates";
import { OneEuroFilter2D } from "@/lib/one-euro-filter";
import { itemBounds } from "@/lib/canvas-renderer";

describe("shared .likhio document contract", () => {
  it("round trips the existing desktop schema and optional sticky-note styling", () => {
    const document = createBoardDocument("বাংলা planning");
    document.items = [{
      type: "text", text: "পরিকল্পনা", position: [18.25, -4.5], color: "#FF173C45",
      font_family: "Hind Siliguri", font_size: 20, background_color: "#FFFFE6A6",
      text_width: 236, padding: 16,
    }];
    const result = parseBoardFile(serializeBoardFile(document));
    expect(result.title).toBe("বাংলা planning");
    expect(result.items[0]).toMatchObject({ background_color: "#FFFFE6A6", text_width: 236, padding: 16 });
    expect(result.board.background_color).toBe("#FFFFFFFF");
  });

  it("rejects unsupported and non-finite board data", () => {
    expect(() => parseBoardFile("{ broken" )).toThrow("valid JSON");
    expect(() => validateBoardDocument({ format: "likhio-board", schema_version: 9, board: {}, items: [] }))
      .toThrow("supported Likhio");
    const document = createBoardDocument();
    document.items = [{ type: "line", points: [[Number.NaN, 1]], color: "#FF173C45", width: 4, opacity: 1, smoothing: 0, position: [0, 0] }];
    expect(() => validateBoardDocument(document)).toThrow("finite coordinates");
  });

  it("maps world and camera coordinates and zooms around the pointer", () => {
    const original = { scale: 1.3, tx: 250, ty: 170 };
    const world = { x: -450.25, y: 982.5 };
    const screen = worldToScreen(world, original);
    expect(screenToWorld(screen, original).x).toBeCloseTo(world.x, 8);
    expect(screenToWorld(screen, original).y).toBeCloseTo(world.y, 8);

    const anchor = { x: 73, y: 411 };
    const before = screenToWorld(anchor, original);
    const zoomed = zoomAround(original, 2.45, anchor);
    expect(screenToWorld(anchor, zoomed).x).toBeCloseTo(before.x, 8);
    expect(screenToWorld(anchor, zoomed).y).toBeCloseTo(before.y, 8);
    const camera = normalizedCameraPoint({ x: 0, y: 1 }, 1000, 500);
    expect(camera.x).toBeCloseTo(60, 8);
    expect(camera.y).toBeCloseTo(460, 8);
  });

  it("converts the desktop AARRGGBB colors for browser canvas rendering", () => {
    expect(toCanvasColor("#FF173C45")).toBe("rgba(23, 60, 69, 1)");
    expect(toCanvasColor("#269C93")).toBe("#269C93");
  });

  it("keeps older text objects with omitted sticky-note fields selectable", () => {
    const bounds = itemBounds({
      type: "text", text: "older desktop note", position: [12, 34], color: "#FF173C45",
      font_family: "Manrope", font_size: 20,
    });
    expect(bounds.left).toBe(12);
    expect(bounds.top).toBe(34);
    expect(bounds.right).toBeGreaterThan(bounds.left);
    expect(bounds.bottom).toBeGreaterThan(bounds.top);
    expect(Object.values(bounds).every(Number.isFinite)).toBe(true);
  });

  it("dampens slow tracking jitter and responds more quickly during fast motion", () => {
    const filter = new OneEuroFilter2D();
    expect(filter.filter({ x: 500, y: 300 }, 0)).toEqual({ x: 500, y: 300 });
    const settled = filter.filter({ x: 520, y: 300 }, 0.033);
    expect(settled.x).toBeGreaterThan(500);
    expect(settled.x).toBeLessThan(520);
    const fast = filter.filter({ x: 800, y: 300 }, 0.066);
    expect(fast.x - settled.x).toBeGreaterThan(200);
  });
});
