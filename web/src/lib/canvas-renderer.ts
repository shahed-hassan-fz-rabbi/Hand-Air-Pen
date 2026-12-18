import type { BoardDocument, BoardObject, Point, StrokeObject, TextObject } from "@/lib/board-document";
import { screenToWorld, worldToScreen, type CanvasPoint, type ViewportTransform } from "@/lib/coordinates";
import { toCanvasColor } from "@/lib/board-document";

export interface WorldBounds { left: number; top: number; right: number; bottom: number }

export function itemBounds(item: BoardObject): WorldBounds {
  if (item.type === "text") {
    const [x, y] = item.position;
    const lines = item.text.split("\n");
    const width = item.text_width ?? Math.max(item.font_size * 3, ...lines.map((line) => line.length * item.font_size * 0.58)) + (item.padding ?? 0) * 2;
    const height = Math.max(item.font_size * 1.35, lines.length * item.font_size * 1.4) + (item.padding ?? 0) * 2;
    return { left: x, top: y, right: x + width, bottom: y + height };
  }
  const [originX, originY] = item.position;
  const xs = item.points.map(([x]) => x + originX);
  const ys = item.points.map(([, y]) => y + originY);
  const pad = item.width / 2;
  return {
    left: Math.min(...xs) - pad,
    top: Math.min(...ys) - pad,
    right: Math.max(...xs) + pad,
    bottom: Math.max(...ys) + pad,
  };
}

export function hitTest(item: BoardObject, point: CanvasPoint, tolerance: number): boolean {
  const bounds = itemBounds(item);
  return point.x >= bounds.left - tolerance && point.x <= bounds.right + tolerance &&
    point.y >= bounds.top - tolerance && point.y <= bounds.bottom + tolerance;
}

export interface MovingObject { index: number; dx: number; dy: number }

export function drawBoard(
  context: CanvasRenderingContext2D,
  width: number,
  height: number,
  pixelRatio: number,
  document: BoardDocument,
  view: ViewportTransform,
  draft: BoardObject | null,
  selectedIndex: number | null,
  moving: MovingObject | null,
  erased: ReadonlySet<number>,
): void {
  context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
  context.clearRect(0, 0, width, height);
  context.fillStyle = toCanvasColor(document.board.background_color);
  context.fillRect(0, 0, width, height);
  drawPaper(context, width, height, document, view);

  const visible = {
    left: screenToWorld({ x: 0, y: 0 }, view).x,
    top: screenToWorld({ x: 0, y: 0 }, view).y,
    right: screenToWorld({ x: width, y: height }, view).x,
    bottom: screenToWorld({ x: width, y: height }, view).y,
  };
  document.items.forEach((item, index) => {
    if (erased.has(index)) return;
    const bounds = itemBounds(item);
    if (bounds.right < visible.left || bounds.left > visible.right || bounds.bottom < visible.top || bounds.top > visible.bottom) return;
    const offset = moving?.index === index ? { x: moving.dx, y: moving.dy } : undefined;
    drawItem(context, item, view, offset);
    if (selectedIndex === index && !moving) drawSelection(context, bounds, view);
  });
  if (draft) drawItem(context, draft, view);
  if (moving && selectedIndex === moving.index) {
    drawSelection(context, itemBounds(document.items[moving.index]), view, { x: moving.dx, y: moving.dy });
  }
}

function drawPaper(ctx: CanvasRenderingContext2D, width: number, height: number, document: BoardDocument, view: ViewportTransform) {
  const paper = document.board;
  if (paper.pattern === "plain") return;
  const color = toCanvasColor(paper.pattern_color);
  const spacing = Math.max(12, paper.pattern_spacing * view.scale);
  const firstX = ((view.tx % spacing) + spacing) % spacing;
  const firstY = ((view.ty % spacing) + spacing) % spacing;
  ctx.save();
  ctx.globalAlpha = paper.pattern_opacity;
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1;
  if (paper.pattern === "dots") {
    for (let x = firstX; x < width; x += spacing) for (let y = firstY; y < height; y += spacing) {
      ctx.beginPath(); ctx.arc(x, y, 1, 0, Math.PI * 2); ctx.fill();
    }
  } else {
    const gap = paper.pattern === "large-grid" ? spacing * 4 : spacing;
    ctx.beginPath();
    for (let x = ((view.tx % gap) + gap) % gap; x < width; x += gap) { ctx.moveTo(x, 0); ctx.lineTo(x, height); }
    if (paper.pattern !== "small-grid") for (let y = ((view.ty % gap) + gap) % gap; y < height; y += gap) { ctx.moveTo(0, y); ctx.lineTo(width, y); }
    ctx.stroke();
  }
  ctx.restore();
}

function drawItem(ctx: CanvasRenderingContext2D, item: BoardObject, view: ViewportTransform, offset?: CanvasPoint) {
  if (item.type === "text") { drawText(ctx, item, view, offset); return; }
  const stroke = item as StrokeObject;
  const [ox, oy] = stroke.position;
  const movedX = offset?.x ?? 0;
  const movedY = offset?.y ?? 0;
  const toScreen = ([x, y]: Point) => worldToScreen({ x: x + ox + movedX, y: y + oy + movedY }, view);
  ctx.save();
  ctx.globalAlpha = stroke.opacity;
  ctx.strokeStyle = toCanvasColor(stroke.color);
  ctx.lineWidth = stroke.width;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.beginPath();
  if (stroke.type === "rectangle" && stroke.points.length > 1) {
    const a = toScreen(stroke.points[0]); const b = toScreen(stroke.points.at(-1)!);
    ctx.rect(Math.min(a.x, b.x), Math.min(a.y, b.y), Math.abs(b.x - a.x), Math.abs(b.y - a.y));
  } else if (stroke.type === "ellipse" && stroke.points.length > 1) {
    const a = toScreen(stroke.points[0]); const b = toScreen(stroke.points.at(-1)!);
    ctx.ellipse((a.x + b.x) / 2, (a.y + b.y) / 2, Math.abs(b.x - a.x) / 2, Math.abs(b.y - a.y) / 2, 0, 0, Math.PI * 2);
  } else {
    const points = stroke.points.map(toScreen);
    if (points.length === 1) {
      ctx.arc(points[0].x, points[0].y, Math.max(1, stroke.width / 2), 0, Math.PI * 2);
      ctx.fillStyle = toCanvasColor(stroke.color);
      ctx.fill();
    } else {
      ctx.moveTo(points[0].x, points[0].y);
      if (stroke.smoothing > 0 && points.length >= 3) {
        for (let i = 1; i < points.length - 1; i++) {
          const midX = (points[i].x + points[i + 1].x) / 2;
          const midY = (points[i].y + points[i + 1].y) / 2;
          ctx.quadraticCurveTo(points[i].x, points[i].y, midX, midY);
        }
      }
      ctx.lineTo(points.at(-1)!.x, points.at(-1)!.y);
    }
  }
  if (stroke.type !== "stroke" || stroke.points.length > 1) ctx.stroke();
  ctx.restore();
}

function drawText(ctx: CanvasRenderingContext2D, item: TextObject, view: ViewportTransform, offset?: CanvasPoint) {
  const [x, y] = item.position;
  const point = worldToScreen({ x: x + (offset?.x ?? 0), y: y + (offset?.y ?? 0) }, view);
  const size = item.font_size * view.scale;
  const padding = (item.padding ?? 0) * view.scale;
  const maxWidth = item.text_width ? item.text_width * view.scale - padding * 2 : Infinity;
  const familyToken = item.font_family === "Hind Siliguri" ? "--font-hind-siliguri" : "--font-manrope";
  const family = typeof window === "undefined" ? "sans-serif" : getComputedStyle(window.document.documentElement).getPropertyValue(familyToken).trim() || "sans-serif";
  ctx.save();
  ctx.font = `${size}px ${family}`;
  ctx.textBaseline = "top";
  const lines = wrapCanvasText(ctx, item.text, maxWidth);
  const lineHeight = size * 1.4;
  const widest = Math.max(0, ...lines.map((line) => ctx.measureText(line).width));
  const boxWidth = item.text_width ? item.text_width * view.scale : widest + padding * 2;
  const boxHeight = lines.length * lineHeight + padding * 2;
  if (item.background_color) {
    ctx.fillStyle = toCanvasColor(item.background_color);
    roundedRect(ctx, point.x, point.y, boxWidth, boxHeight, 12 * view.scale);
  }
  ctx.fillStyle = toCanvasColor(item.color);
  lines.forEach((line, index) => ctx.fillText(line, point.x + padding, point.y + padding + index * lineHeight));
  ctx.restore();
}

function wrapCanvasText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string[] {
  if (!Number.isFinite(maxWidth) || maxWidth <= 0) return text.split("\n");
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/(\s+)/)) {
      if (line && ctx.measureText(line + word).width > maxWidth) { lines.push(line.trimEnd()); line = word.trimStart(); }
      else line += word;
    }
    lines.push(line);
  }
  return lines;
}

function roundedRect(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, height: number, radius: number) {
  ctx.beginPath();
  ctx.roundRect(x, y, width, height, Math.min(radius, Math.max(0, Math.min(width, height) / 2)));
  ctx.fill();
}

function drawSelection(ctx: CanvasRenderingContext2D, bounds: WorldBounds, view: ViewportTransform, offset?: CanvasPoint) {
  const a = worldToScreen({ x: bounds.left + (offset?.x ?? 0), y: bounds.top + (offset?.y ?? 0) }, view);
  const b = worldToScreen({ x: bounds.right + (offset?.x ?? 0), y: bounds.bottom + (offset?.y ?? 0) }, view);
  ctx.save(); ctx.strokeStyle = "#269c93"; ctx.lineWidth = 1; ctx.setLineDash([4, 3]);
  ctx.strokeRect(a.x - 4, a.y - 4, b.x - a.x + 8, b.y - a.y + 8);
  ctx.setLineDash([]); ctx.fillStyle = "#ffffff"; ctx.strokeStyle = "#269c93";
  for (const [x, y] of [[a.x - 4, a.y - 4], [b.x + 4, a.y - 4], [a.x - 4, b.y + 4], [b.x + 4, b.y + 4]]) { ctx.beginPath(); ctx.rect(x - 3, y - 3, 6, 6); ctx.fill(); ctx.stroke(); }
  ctx.restore();
}

export function fitViewport(document: BoardDocument, width: number, height: number): ViewportTransform {
  if (document.items.length === 0) return { scale: 1, tx: width / 2, ty: height / 2 };
  const bounds = document.items.map(itemBounds).reduce((all, item) => ({
    left: Math.min(all.left, item.left), top: Math.min(all.top, item.top),
    right: Math.max(all.right, item.right), bottom: Math.max(all.bottom, item.bottom),
  }));
  const itemWidth = Math.max(1, bounds.right - bounds.left);
  const itemHeight = Math.max(1, bounds.bottom - bounds.top);
  const scale = Math.min(4, Math.max(0.25, Math.min((width - 160) / itemWidth, (height - 180) / itemHeight)));
  const centerX = (bounds.left + bounds.right) / 2;
  const centerY = (bounds.top + bounds.bottom) / 2;
  return { scale, tx: width / 2 - centerX * scale, ty: height / 2 - centerY * scale };
}
