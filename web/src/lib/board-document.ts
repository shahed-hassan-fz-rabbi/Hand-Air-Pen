export const LIKHIO_FORMAT = "likhio-board" as const;
export const LIKHIO_SCHEMA_VERSION = 1 as const;

export type Point = [number, number];
export type StrokeKind = "stroke" | "rectangle" | "ellipse" | "line";

export interface StrokeObject {
  id?: string;
  type: StrokeKind;
  points: Point[];
  color: string;
  width: number;
  opacity: number;
  smoothing: number;
  position: Point;
  rotation?: number;
  locked?: boolean;
  group_id?: string;
  layer?: number;
}

export interface TextObject {
  type: "text";
  id?: string;
  text: string;
  position: Point;
  color: string;
  font_family: string;
  font_size: number;
  /** Optional additive fields; the desktop reader ignores these on older builds. */
  background_color?: string;
  text_width?: number;
  padding?: number;
  rotation?: number;
  locked?: boolean;
  group_id?: string;
  layer?: number;
}

export type BoardObject = StrokeObject | TextObject;

export interface BoardPaper {
  background_color: string;
  pattern: string;
  pattern_color: string;
  pattern_opacity: number;
  pattern_spacing: number;
}

export interface BoardDocument {
  format: typeof LIKHIO_FORMAT;
  schema_version: typeof LIKHIO_SCHEMA_VERSION;
  title: string;
  board: BoardPaper;
  items: BoardObject[];
}

export const DEFAULT_PAPER: BoardPaper = {
  background_color: "#FFFFFFFF",
  pattern: "plain",
  pattern_color: "#FFDFE9E9",
  pattern_opacity: 0.75,
  pattern_spacing: 24,
};

export function createBoardDocument(title = "Untitled Board"): BoardDocument {
  return {
    format: LIKHIO_FORMAT,
    schema_version: LIKHIO_SCHEMA_VERSION,
    title,
    board: { ...DEFAULT_PAPER },
    items: [],
  };
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function point(value: unknown, label: string): Point {
  if (!Array.isArray(value) || value.length !== 2 ||
      !value.every((coordinate) => typeof coordinate === "number" && Number.isFinite(coordinate))) {
    throw new Error(`${label} must contain two finite coordinates.`);
  }
  return [value[0] as number, value[1] as number];
}

function color(value: unknown, label: string): string {
  if (typeof value !== "string" || !/^#(?:[0-9a-f]{3}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(value)) {
    throw new Error(`${label} must be a supported hex color.`);
  }
  return value;
}

function editingMetadata(raw: Record<string, unknown>, label: string) {
  if (raw.id !== undefined && (typeof raw.id !== "string" || !/^[A-Za-z0-9_-]{1,80}$/.test(raw.id))) {
    throw new Error(`${label} has an invalid object identifier.`);
  }
  const rotation = Number(raw.rotation ?? 0);
  if (!Number.isFinite(rotation) || Math.abs(rotation) > 36000) {
    throw new Error(`${label} has an invalid rotation.`);
  }
  if (raw.locked !== undefined && typeof raw.locked !== "boolean") {
    throw new Error(`${label} has an invalid lock state.`);
  }
  if (raw.group_id !== undefined && typeof raw.group_id !== "string") {
    throw new Error(`${label} has an invalid group identifier.`);
  }
  const groupId = raw.group_id as string | undefined;
  if (groupId !== undefined && (groupId.length === 0 || groupId.length > 80)) {
    throw new Error(`${label} has an invalid group identifier.`);
  }
  const layer = raw.layer === undefined ? undefined : Number(raw.layer);
  if (layer !== undefined && (!Number.isFinite(layer) || Math.abs(layer) > 1_000_000)) {
    throw new Error(`${label} has an invalid layer.`);
  }
  return {
    ...(typeof raw.id === "string" ? { id: raw.id } : {}),
    ...(rotation !== 0 ? { rotation } : {}),
    ...(raw.locked === true ? { locked: true } : {}),
    ...(groupId ? { group_id: groupId } : {}),
    ...(layer !== undefined ? { layer } : {}),
  };
}

export function validateBoardDocument(input: unknown): BoardDocument {
  if (!isRecord(input) || input.format !== LIKHIO_FORMAT ||
      input.schema_version !== LIKHIO_SCHEMA_VERSION || !isRecord(input.board) ||
      !Array.isArray(input.items)) {
    throw new Error("This is not a supported Likhio board project.");
  }
  const paper = input.board;
  const opacity = Number(paper.pattern_opacity ?? DEFAULT_PAPER.pattern_opacity);
  const spacing = Number(paper.pattern_spacing ?? DEFAULT_PAPER.pattern_spacing);
  const pattern = String(paper.pattern ?? "plain");
  if (!Number.isFinite(opacity) || opacity < 0 || opacity > 1 ||
      !Number.isFinite(spacing) || spacing < 8 || spacing > 128 ||
      !["plain", "dots", "small-grid", "large-grid", "ruled", "graph", "math", "isometric"].includes(pattern)) {
    throw new Error("The board paper settings are outside supported limits.");
  }

  const items: BoardObject[] = input.items.map((raw, index) => {
    if (!isRecord(raw)) throw new Error(`Board item ${index + 1} is invalid.`);
    const position = point(raw.position ?? [0, 0], `Board item ${index + 1} position`);
    const itemColor = color(raw.color ?? "#FF173C45", `Board item ${index + 1} color`);
    const metadata = editingMetadata(raw, `Board item ${index + 1}`);
    if (raw.type === "text") {
      const textWidth = raw.text_width === undefined ? undefined : Number(raw.text_width);
      const padding = raw.padding === undefined ? undefined : Number(raw.padding);
      if (textWidth !== undefined && (!Number.isFinite(textWidth) || textWidth < 32 || textWidth > 4096)) {
        throw new Error(`Board item ${index + 1} has an invalid text width.`);
      }
      if (padding !== undefined && (!Number.isFinite(padding) || padding < 0 || padding > 96)) {
        throw new Error(`Board item ${index + 1} has invalid padding.`);
      }
      return {
        type: "text",
        text: String(raw.text ?? ""),
        position,
        color: itemColor,
        font_family: String(raw.font_family ?? "Manrope"),
        font_size: Math.min(256, Math.max(8, Number(raw.font_size ?? 24))),
        ...(raw.background_color ? { background_color: color(raw.background_color, `Board item ${index + 1} background`) } : {}),
        ...(textWidth !== undefined ? { text_width: textWidth } : {}),
        ...(padding !== undefined ? { padding } : {}),
        ...metadata,
      };
    }
    if (!["stroke", "rectangle", "ellipse", "line"].includes(String(raw.type))) {
      throw new Error(`Board item ${index + 1} uses an unsupported type.`);
    }
    const points = Array.isArray(raw.points)
      ? raw.points.map((entry, pointIndex) => point(entry, `Board item ${index + 1} point ${pointIndex + 1}`))
      : [];
    if (points.length === 0) throw new Error(`Board item ${index + 1} has no points.`);
    const width = Number(raw.width ?? 4);
    const itemOpacity = Number(raw.opacity ?? 1);
    const smoothing = Number(raw.smoothing ?? 0.65);
    if (![width, itemOpacity, smoothing].every(Number.isFinite) || width < 1 || width > 128 ||
        itemOpacity < 0.05 || itemOpacity > 1 || smoothing < 0 || smoothing > 1) {
      throw new Error(`Board item ${index + 1} has invalid stroke settings.`);
    }
    return {
      type: raw.type as StrokeKind,
      points,
      color: itemColor,
      width,
      opacity: itemOpacity,
      smoothing,
      position,
      ...metadata,
    };
  });

  return {
    format: LIKHIO_FORMAT,
    schema_version: LIKHIO_SCHEMA_VERSION,
    title: String(input.title ?? "Untitled Board").trim() || "Untitled Board",
    board: {
      background_color: color(paper.background_color ?? DEFAULT_PAPER.background_color, "Board background"),
      pattern,
      pattern_color: color(paper.pattern_color ?? DEFAULT_PAPER.pattern_color, "Pattern color"),
      pattern_opacity: opacity,
      pattern_spacing: spacing,
    },
    items,
  };
}

export function parseBoardFile(source: string): BoardDocument {
  let value: unknown;
  try {
    value = JSON.parse(source);
  } catch {
    throw new Error("This file is not valid JSON.");
  }
  return validateBoardDocument(value);
}

export function serializeBoardFile(document: BoardDocument): string {
  return JSON.stringify(validateBoardDocument(document), null, 2);
}

/** Desktop QColor HexArgb values are #AARRGGBB; Canvas uses ordinary CSS color order. */
export function toCanvasColor(value: string): string {
  const hex = value.replace(/^#/, "");
  if (hex.length === 8) {
    const alpha = Number.parseInt(hex.slice(0, 2), 16) / 255;
    return `rgba(${Number.parseInt(hex.slice(2, 4), 16)}, ${Number.parseInt(hex.slice(4, 6), 16)}, ${Number.parseInt(hex.slice(6, 8), 16)}, ${alpha})`;
  }
  if (hex.length === 3) return `#${hex.split("").map((part) => part + part).join("")}`;
  return `#${hex}`;
}
