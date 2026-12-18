import { describe, expect, it } from "vitest";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createBoardDocument, parseBoardFile, serializeBoardFile, toCanvasColor, validateBoardDocument } from "@/lib/board-document";
import { normalizedCameraPoint, screenToWorld, worldToScreen, zoomAround } from "@/lib/coordinates";
import { OneEuroFilter2D } from "@/lib/one-euro-filter";
import { fitViewport, itemBounds, orderedItemIndices, rotateSelection, scaleSelection, selectLasso, selectionBounds, translateSelection } from "@/lib/canvas-renderer";

describe("shared .likhio document contract", () => {
  it("round trips the cross-platform editing fixture without losing transforms or layers", () => {
    const fixture = readFileSync(resolve(process.cwd(), "..", "tests", "fixtures", "shared-editing.likhio"), "utf8");
    const document = parseBoardFile(fixture);
    expect(parseBoardFile(serializeBoardFile(document))).toEqual(document);
    expect(document.items[0]).toMatchObject({ rotation: -6.5, group_id: "shared-round-trip", layer: 2 });
    expect(document.items[1]).toMatchObject({ rotation: 11.25, locked: true, layer: 1 });
  });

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

  it("lassos, moves, and orders multiple editable objects while respecting locks", () => {
    const items = [
      { type: "line" as const, points: [[0, 0], [20, 10]] as [number, number][], color: "#173C45", width: 2, opacity: 1, smoothing: 0, position: [10, 5] as [number, number], layer: 1 },
      { type: "text" as const, text: "Locked", position: [30, 10] as [number, number], color: "#173C45", font_family: "Manrope", font_size: 16, locked: true, layer: 3 },
      { type: "text" as const, text: "Top", position: [50, 10] as [number, number], color: "#173C45", font_family: "Manrope", font_size: 16, layer: 2 },
    ];
    expect(orderedItemIndices(items)).toEqual([0, 2, 1]);
    expect(selectLasso(items, [[0, 0], [60, 0], [60, 40], [0, 40]])).toEqual([0, 1]);
    expect(selectionBounds(items, [0, 1])).not.toBeNull();
    const moved = translateSelection(items, [0, 1], 12.5, -4.25);
    expect(moved[0].position).toEqual([22.5, 0.75]);
    expect(moved[1].position).toEqual([30, 10]);
  });

  it("includes rotation in vector bounds for selection and viewport culling", () => {
    const item = { type: "line" as const, points: [[0, 0], [80, 0]] as [number, number][], color: "#173C45", width: 2, opacity: 1, smoothing: 0, position: [20, 20] as [number, number], rotation: 90 };
    const bounds = itemBounds(item);
    expect(bounds.left).toBeCloseTo(59, 0);
    expect(bounds.right).toBeCloseTo(61, 0);
    expect(bounds.top).toBeCloseTo(-21, 0);
    expect(bounds.bottom).toBeCloseTo(61, 0);
  });

  it("fits board content beside the floating tool rail", () => {
    const document = createBoardDocument("Fit preview");
    document.items = [
      { type: "text", text: "First", position: [-360, -120], color: "#FF173C45", font_family: "Manrope", font_size: 18, background_color: "#FFFFE6A6", text_width: 232, padding: 18 },
      { type: "text", text: "Last", position: [220, 120], color: "#FF173C45", font_family: "Manrope", font_size: 18, background_color: "#FFECE7F8", text_width: 232, padding: 18 },
    ];
    const view = fitViewport(document, 390, 780);
    const firstLeft = worldToScreen({ x: itemBounds(document.items[0]).left, y: 0 }, view).x;
    expect(firstLeft).toBeGreaterThan(68);
  });

  it("resizes and rotates selected vectors without altering locked objects", () => {
    const items = [
      { type: "line" as const, points: [[0, 0], [10, 10]] as [number, number][], color: "#173C45", width: 4, opacity: 1, smoothing: 0, position: [10, 10] as [number, number] },
      { type: "text" as const, text: "Locked", position: [30, 10] as [number, number], color: "#173C45", font_family: "Manrope", font_size: 16, locked: true },
    ];
    const resized = scaleSelection(items, [0, 1], { x: 0, y: 0 }, 2, 2);
    expect(resized[0]).toMatchObject({ position: [0, 0], points: [[20, 20], [40, 40]], width: 8 });
    expect(resized[1]).toEqual(items[1]);
    const rotated = rotateSelection(items, [0, 1], { x: 0, y: 0 }, 90);
    expect(rotated[0].rotation).toBe(90);
    expect(rotated[1]).toEqual(items[1]);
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
