"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";
import type { BoardDocument, BoardObject, Point, StrokeKind, StrokeObject, TextObject } from "@/lib/board-document";
import { drawBoard, fitViewport, hitTest, orderedItemIndices, rotateSelection, scaleSelection, selectLasso, selectionBounds, translateSelection, type MovingObject, type WorldBounds } from "@/lib/canvas-renderer";
import { cameraFromViewport, normalizedCameraPoint, screenToWorld, viewportFromCamera, worldToScreen, zoomAround, type CanvasCamera, type CanvasPoint, type ViewportTransform } from "@/lib/coordinates";
import { OneEuroFilter2D } from "@/lib/one-euro-filter";

export type CanvasTool = "select" | "hand" | "pen" | "highlighter" | "eraser" | "sticky" | "text" | "rectangle" | "ellipse" | "line";
export type SensitivityPreset = "natural" | "smooth" | "precision";

export interface AirDiagnostics {
  cameraFps: number;
  trackingFps: number;
  renderingFps: number;
  confidence: number;
  latencyMs: number;
  gesture: string;
  raw: CanvasPoint | null;
  filtered: CanvasPoint | null;
}

function nextLayer(items: BoardObject[]) {
  return items.reduce((highest, item, index) => Math.max(highest, item.layer ?? index), -1) + 1;
}

export interface WhiteboardHandle {
  zoomBy: (factor: number) => void;
  fit: () => void;
  exportPng: () => string | null;
  acceptAirSample: (sample: { point: CanvasPoint; penDown: boolean; confidence?: number; latencyMs?: number; trackingFps?: number; cameraFps?: number } | null) => void;
  getDiagnostics: () => AirDiagnostics;
  zoomLevel: () => number;
  getCamera: () => CanvasCamera | null;
  setCamera: (camera: CanvasCamera) => void;
}

interface Props {
  document: BoardDocument;
  tool: CanvasTool;
  color: string;
  strokeWidth: number;
  selectedIndices: number[];
  onSelect: (indices: number[]) => void;
  onDocumentChange: (document: BoardDocument) => void;
  onTextRequest: (point: CanvasPoint) => void;
  onZoomChange: (scale: number) => void;
  onViewportChange?: (camera: CanvasCamera) => void;
  onContextRequest: (x: number, y: number, hitIndex: number | null) => void;
  sensitivity: SensitivityPreset;
}

type Gesture = {
  mode: "draw" | "pan" | "move" | "resize" | "rotate" | "lasso" | "erase" | "pinch";
  pointerId: number;
  startScreen: CanvasPoint;
  lastScreen: CanvasPoint;
  startWorld: CanvasPoint;
  initialView?: ViewportTransform;
  initialDistance?: number;
  itemIndices?: number[];
  anchor?: CanvasPoint;
  handle?: CanvasPoint;
  bounds?: WorldBounds;
  center?: CanvasPoint;
  startAngle?: number;
};

export const CanvasSurface = forwardRef<WhiteboardHandle, Props>(function CanvasSurface(
  { document, tool, color, strokeWidth, selectedIndices, onSelect, onDocumentChange, onTextRequest, onZoomChange, onViewportChange, onContextRequest, sensitivity },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const documentRef = useRef(document);
  const viewRef = useRef<ViewportTransform>({ scale: 1, tx: 0, ty: 0 });
  const pendingCameraRef = useRef<CanvasCamera | null>(null);
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const gestureRef = useRef<Gesture | null>(null);
  const pointersRef = useRef(new Map<number, CanvasPoint>());
  const draftRef = useRef<BoardObject | null>(null);
  const movingRef = useRef<MovingObject | null>(null);
  const lassoRef = useRef<Point[]>([]);
  const previewItemsRef = useRef<BoardObject[] | null>(null);
  const erasedRef = useRef(new Set<number>());
  const selectedRef = useRef(selectedIndices);
  const callbacksRef = useRef({ onSelect, onDocumentChange, onTextRequest, onZoomChange, onViewportChange, onContextRequest });
  const spaceRef = useRef(false);
  const drawFrame = useRef<number | null>(null);
  const paintFallback = useRef<number | null>(null);
  const airRef = useRef({ candidateSince: 0, penDown: false, draft: null as StrokeObject | null });
  const airFilter = useRef(new OneEuroFilter2D());
  const diagnosticsRef = useRef<AirDiagnostics>({ cameraFps: 0, trackingFps: 0, renderingFps: 0, confidence: 0, latencyMs: 0, gesture: "Camera off", raw: null, filtered: null });
  const renderFrames = useRef({ last: performance.now(), count: 0 });

  documentRef.current = document;
  selectedRef.current = selectedIndices;
  callbacksRef.current = { onSelect, onDocumentChange, onTextRequest, onZoomChange, onViewportChange, onContextRequest };

  const notifyViewport = useCallback(() => {
    const { width, height } = sizeRef.current;
    if (width > 0 && height > 0) callbacksRef.current.onViewportChange?.(cameraFromViewport(viewRef.current, width, height));
  }, []);

  const paintNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height, dpr } = sizeRef.current;
    const context = canvas.getContext("2d", { alpha: false });
    if (context && width > 0 && height > 0) {
      const now = performance.now();
      renderFrames.current.count += 1;
      if (now - renderFrames.current.last >= 1000) {
        diagnosticsRef.current.renderingFps = Math.round(renderFrames.current.count * 1000 / (now - renderFrames.current.last));
        renderFrames.current = { last: now, count: 0 };
      }
      const boardForPaint = previewItemsRef.current ? { ...documentRef.current, items: previewItemsRef.current } : documentRef.current;
      drawBoard(context, width, height, dpr, boardForPaint, viewRef.current,
        draftRef.current ?? airRef.current.draft, selectedRef.current, movingRef.current, erasedRef.current, lassoRef.current);
    }
  }, []);

  const schedulePaint = useCallback(() => {
    if (drawFrame.current !== null) return;
    const frame = requestAnimationFrame(() => {
      if (drawFrame.current !== frame) return;
      if (paintFallback.current !== null) window.clearTimeout(paintFallback.current);
      paintFallback.current = null;
      drawFrame.current = null;
      paintNow();
    });
    drawFrame.current = frame;
    // Browsers can pause animation frames while a tab is backgrounded. A single
    // timer fallback keeps the canvas initialized for immediate screenshots and
    // restores the pending draw when the tab wakes.
    paintFallback.current = window.setTimeout(() => {
      if (drawFrame.current !== frame) return;
      cancelAnimationFrame(frame);
      drawFrame.current = null;
      paintFallback.current = null;
      paintNow();
    }, 80);
  }, [paintNow]);

  useEffect(() => { schedulePaint(); }, [document, selectedIndices, schedulePaint]);

  useEffect(() => {
    const settings: Record<SensitivityPreset, [number, number]> = {
      natural: [1.4, 0.035], smooth: [0.9, 0.02], precision: [1.8, 0.075],
    };
    airFilter.current = new OneEuroFilter2D(...settings[sensitivity]);
  }, [sensitivity]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const resize = () => {
      const rect = canvas.getBoundingClientRect();
      const width = Math.max(1, rect.width);
      const height = Math.max(1, rect.height);
      const old = sizeRef.current;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      sizeRef.current = { width, height, dpr };
      if (old.width === 0 || old.height === 0) {
        viewRef.current = { scale: 1, tx: width / 2, ty: height / 2 };
      } else {
        const centerWorld = screenToWorld({ x: old.width / 2, y: old.height / 2 }, viewRef.current);
        viewRef.current = { ...viewRef.current, tx: width / 2 - centerWorld.x * viewRef.current.scale, ty: height / 2 - centerWorld.y * viewRef.current.scale };
      }
      if (pendingCameraRef.current) {
        viewRef.current = viewportFromCamera(pendingCameraRef.current, width, height);
        pendingCameraRef.current = null;
      }
      schedulePaint();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return () => {
      observer.disconnect();
      if (drawFrame.current !== null) cancelAnimationFrame(drawFrame.current);
      drawFrame.current = null;
      if (paintFallback.current !== null) window.clearTimeout(paintFallback.current);
      paintFallback.current = null;
    };
  }, [notifyViewport, schedulePaint]);

  const commit = useCallback((next: BoardDocument) => {
    documentRef.current = next;
    callbacksRef.current.onDocumentChange(next);
    schedulePaint();
  }, [schedulePaint]);

  const setZoom = useCallback((nextScale: number, anchor?: CanvasPoint) => {
    const center = { x: sizeRef.current.width / 2, y: sizeRef.current.height / 2 };
    viewRef.current = zoomAround(viewRef.current, nextScale, anchor ?? center);
    callbacksRef.current.onZoomChange(viewRef.current.scale);
    notifyViewport();
    schedulePaint();
  }, [notifyViewport, schedulePaint]);

  const fit = useCallback(() => {
    viewRef.current = fitViewport(documentRef.current, sizeRef.current.width, sizeRef.current.height);
    callbacksRef.current.onZoomChange(viewRef.current.scale);
    notifyViewport();
    schedulePaint();
  }, [notifyViewport, schedulePaint]);

  const endAirStroke = useCallback(() => {
    const state = airRef.current;
    if (state.draft) {
      const next = { ...documentRef.current, items: [...documentRef.current.items, state.draft] };
      state.draft = null;
      state.penDown = false;
      state.candidateSince = 0;
      airFilter.current.reset();
      commit(next);
    } else {
      state.penDown = false;
      state.candidateSince = 0;
      airFilter.current.reset();
    }
  }, [commit]);

  const acceptAirSample = useCallback((sample: { point: CanvasPoint; penDown: boolean; confidence?: number; latencyMs?: number; trackingFps?: number; cameraFps?: number } | null) => {
    if (!sample) {
      diagnosticsRef.current = { ...diagnosticsRef.current, gesture: "Tracking lost", confidence: 0, raw: null, filtered: null };
      endAirStroke(); return;
    }
    const state = airRef.current;
    if (!sample.penDown) {
      diagnosticsRef.current = { ...diagnosticsRef.current, cameraFps: sample.cameraFps ?? diagnosticsRef.current.cameraFps, trackingFps: sample.trackingFps ?? diagnosticsRef.current.trackingFps, confidence: sample.confidence ?? 0, latencyMs: sample.latencyMs ?? 0, gesture: "Hover", raw: { ...sample.point }, filtered: null };
      endAirStroke(); return;
    }
    const screen = normalizedCameraPoint(sample.point, sizeRef.current.width, sizeRef.current.height);
    const filtered = airFilter.current.filter(screen, performance.now() / 1000);
    diagnosticsRef.current = { ...diagnosticsRef.current, cameraFps: sample.cameraFps ?? diagnosticsRef.current.cameraFps, trackingFps: sample.trackingFps ?? diagnosticsRef.current.trackingFps, confidence: sample.confidence ?? 0, latencyMs: sample.latencyMs ?? 0, gesture: state.penDown ? "Writing" : "Pinch debounce", raw: screen, filtered };
    const raw = screenToWorld(filtered, viewRef.current);
    const point = raw;
    if (!state.penDown) {
      if (!state.candidateSince) { state.candidateSince = performance.now(); return; }
      if (performance.now() - state.candidateSince < 130) return;
      state.penDown = true;
      state.draft = { type: "stroke", points: [[point.x, point.y]], color: "#FF269C93", width: 4, opacity: 1, smoothing: 0.55, position: [0, 0], layer: nextLayer(documentRef.current.items) };
    } else if (state.draft) {
      state.draft = { ...state.draft, points: [...state.draft.points, [point.x, point.y]] };
    }
    schedulePaint();
  }, [endAirStroke, schedulePaint]);

  useImperativeHandle(ref, () => ({
    zoomBy: (factor) => setZoom(viewRef.current.scale * factor),
    fit,
    exportPng: () => canvasRef.current?.toDataURL("image/png") ?? null,
    acceptAirSample,
    getDiagnostics: () => ({ ...diagnosticsRef.current, raw: diagnosticsRef.current.raw ? { ...diagnosticsRef.current.raw } : null, filtered: diagnosticsRef.current.filtered ? { ...diagnosticsRef.current.filtered } : null }),
    zoomLevel: () => viewRef.current.scale,
    getCamera: () => sizeRef.current.width > 0 && sizeRef.current.height > 0 ? cameraFromViewport(viewRef.current, sizeRef.current.width, sizeRef.current.height) : null,
    setCamera: (camera) => {
      if (sizeRef.current.width <= 0 || sizeRef.current.height <= 0) {
        pendingCameraRef.current = camera;
        return;
      }
      viewRef.current = viewportFromCamera(camera, sizeRef.current.width, sizeRef.current.height);
      callbacksRef.current.onZoomChange(viewRef.current.scale);
      schedulePaint();
    },
  }), [acceptAirSample, fit, schedulePaint, setZoom]);

  function localPoint(event: React.PointerEvent<HTMLCanvasElement> | React.WheelEvent<HTMLCanvasElement> | React.MouseEvent<HTMLCanvasElement>): CanvasPoint {
    const rect = event.currentTarget.getBoundingClientRect();
    return { x: event.clientX - rect.left, y: event.clientY - rect.top };
  }

  function pointerDown(event: React.PointerEvent<HTMLCanvasElement>) {
    if (event.button !== 0 && event.button !== 1) return;
    event.preventDefault();
    const screen = localPoint(event);
    pointersRef.current.set(event.pointerId, screen);
    const world = screenToWorld(screen, viewRef.current);
    const canvas = event.currentTarget;
    canvas.focus();
    canvas.setPointerCapture(event.pointerId);

    if (pointersRef.current.size >= 2) {
      if (draftRef.current?.type !== "text" && draftRef.current) {
        commit({ ...documentRef.current, items: [...documentRef.current.items, draftRef.current] });
        draftRef.current = null;
      }
      const [first, second] = [...pointersRef.current.values()].slice(0, 2);
      const centroid = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
      gestureRef.current = {
        mode: "pinch", pointerId: event.pointerId, startScreen: centroid,
        lastScreen: centroid, startWorld: screenToWorld(centroid, viewRef.current),
        initialView: { ...viewRef.current },
        initialDistance: Math.max(1, Math.hypot(second.x - first.x, second.y - first.y)),
      };
      return;
    }

    if (event.button === 1 || tool === "hand" || spaceRef.current) {
      gestureRef.current = { mode: "pan", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world };
      return;
    }
    if (tool === "text") { callbacksRef.current.onTextRequest(world); return; }
    if (tool === "select") {
      const currentItems = documentRef.current.items;
      const selectedBounds = selectionBounds(currentItems, selectedRef.current);
      const movable = selectedRef.current.filter((index) => currentItems[index] && !currentItems[index].locked);
      if (selectedBounds && movable.length) {
        const center = { x: (selectedBounds.left + selectedBounds.right) / 2, y: (selectedBounds.top + selectedBounds.bottom) / 2 };
        const rotateHandle = worldToScreen({ x: center.x, y: selectedBounds.top }, viewRef.current);
        rotateHandle.y -= 26;
        if (Math.hypot(screen.x - rotateHandle.x, screen.y - rotateHandle.y) <= 11) {
          gestureRef.current = { mode: "rotate", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world, itemIndices: movable, center, startAngle: Math.atan2(world.y - center.y, world.x - center.x) };
          return;
        }
        const handles = [
          { point: { x: selectedBounds.left, y: selectedBounds.top }, anchor: { x: selectedBounds.right, y: selectedBounds.bottom } },
          { point: { x: selectedBounds.right, y: selectedBounds.top }, anchor: { x: selectedBounds.left, y: selectedBounds.bottom } },
          { point: { x: selectedBounds.left, y: selectedBounds.bottom }, anchor: { x: selectedBounds.right, y: selectedBounds.top } },
          { point: { x: selectedBounds.right, y: selectedBounds.bottom }, anchor: { x: selectedBounds.left, y: selectedBounds.top } },
        ];
        const handle = handles.find(({ point }) => {
          const handleScreen = worldToScreen(point, viewRef.current);
          return Math.hypot(screen.x - handleScreen.x, screen.y - handleScreen.y) <= 10;
        });
        if (handle) {
          gestureRef.current = { mode: "resize", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world, itemIndices: movable, bounds: selectedBounds, anchor: handle.anchor, handle: handle.point };
          return;
        }
      }
      const order = orderedItemIndices(documentRef.current.items);
      const index = [...order].reverse().find((candidate) => hitTest(documentRef.current.items[candidate], world, 9 / viewRef.current.scale)) ?? null;
      if (index !== null) {
        const item = documentRef.current.items[index];
        const selected = new Set(selectedRef.current);
        if (event.shiftKey) {
          if (selected.has(index)) selected.delete(index);
          else selected.add(index);
        }
        else if (!selected.has(index)) {
          selected.clear();
          if (item.group_id) documentRef.current.items.forEach((candidate, candidateIndex) => { if (candidate.group_id === item.group_id) selected.add(candidateIndex); });
          else selected.add(index);
        }
        const nextSelection = [...selected].sort((a, b) => a - b);
        callbacksRef.current.onSelect(nextSelection);
        if (!item.locked && nextSelection.includes(index)) {
          gestureRef.current = { mode: "move", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world, itemIndices: nextSelection.filter((candidate) => !documentRef.current.items[candidate].locked) };
        }
      } else {
        callbacksRef.current.onSelect([]);
        lassoRef.current = [[world.x, world.y]];
        gestureRef.current = { mode: "lasso", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world };
      }
      schedulePaint();
      return;
    }
    if (tool === "sticky") {
      const note: TextObject = { type: "text", text: "A new idea", position: [world.x, world.y], color: "#FF173C45", font_family: "Manrope", font_size: 17, background_color: "#FFFFE6A6", text_width: 235, padding: 16, layer: nextLayer(documentRef.current.items) };
      const next = { ...documentRef.current, items: [...documentRef.current.items, note] };
      callbacksRef.current.onSelect([next.items.length - 1]);
      commit(next);
      return;
    }
    if (tool === "eraser") {
      gestureRef.current = { mode: "erase", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world };
      eraseAt(world);
      return;
    }
    const kind: StrokeKind = tool === "rectangle" || tool === "ellipse" || tool === "line" ? tool : "stroke";
    const draft: StrokeObject = { type: kind, points: [[world.x, world.y]], color: tool === "highlighter" ? "#FF60B9AD" : color, width: tool === "highlighter" ? Math.max(strokeWidth * 4, 15) : strokeWidth, opacity: tool === "highlighter" ? 0.32 : 1, smoothing: kind === "stroke" ? 0.55 : 0, position: [0, 0], layer: nextLayer(documentRef.current.items) };
    draftRef.current = draft;
    gestureRef.current = { mode: "draw", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world };
    callbacksRef.current.onSelect([]);
    schedulePaint();
  }

  function eraseAt(world: CanvasPoint) {
    const index = [...orderedItemIndices(documentRef.current.items)].reverse().find((candidate) => hitTest(documentRef.current.items[candidate], world, 14 / viewRef.current.scale));
    if (index !== undefined) erasedRef.current.add(index);
    schedulePaint();
  }

  function pointerMove(event: React.PointerEvent<HTMLCanvasElement>) {
    const gesture = gestureRef.current;
    if (!gesture || (gesture.mode !== "pinch" && gesture.pointerId !== event.pointerId)) return;
    event.preventDefault();
    const screen = localPoint(event);
    pointersRef.current.set(event.pointerId, screen);
    if (gesture.mode === "pinch" && gesture.initialView && gesture.initialDistance) {
      const values = [...pointersRef.current.values()].slice(0, 2);
      if (values.length === 2) {
        const [first, second] = values;
        const centroid = { x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 };
        const distance = Math.max(1, Math.hypot(second.x - first.x, second.y - first.y));
        const scale = Math.min(4, Math.max(0.25, gesture.initialView.scale * distance / gesture.initialDistance));
        const anchor = gesture.startWorld;
        viewRef.current = { scale, tx: centroid.x - anchor.x * scale, ty: centroid.y - anchor.y * scale };
        callbacksRef.current.onZoomChange(scale);
        notifyViewport();
      }
      schedulePaint();
      return;
    }
    const world = screenToWorld(screen, viewRef.current);
    if (gesture.mode === "pan") {
      viewRef.current = { ...viewRef.current, tx: viewRef.current.tx + screen.x - gesture.lastScreen.x, ty: viewRef.current.ty + screen.y - gesture.lastScreen.y };
      gesture.lastScreen = screen;
      notifyViewport();
    } else if (gesture.mode === "draw" && draftRef.current && draftRef.current.type !== "text") {
      const draft = draftRef.current;
      const events = event.nativeEvent.getCoalescedEvents?.() ?? [event.nativeEvent];
      const points = [...draft.points];
      for (const pointEvent of events) {
        const rect = event.currentTarget.getBoundingClientRect();
        const p = screenToWorld({ x: pointEvent.clientX - rect.left, y: pointEvent.clientY - rect.top }, viewRef.current);
        if (Math.hypot(p.x - points.at(-1)![0], p.y - points.at(-1)![1]) > 0.15) points.push([p.x, p.y]);
      }
      if (draft.type === "rectangle" || draft.type === "ellipse" || draft.type === "line") {
        draftRef.current = { ...draft, points: [[gesture.startWorld.x, gesture.startWorld.y], [world.x, world.y]] };
      } else draftRef.current = { ...draft, points };
    } else if (gesture.mode === "resize" && gesture.itemIndices && gesture.anchor && gesture.handle && gesture.bounds) {
      const scaleX = (world.x - gesture.anchor.x) / (gesture.handle.x - gesture.anchor.x || 1);
      const scaleY = (world.y - gesture.anchor.y) / (gesture.handle.y - gesture.anchor.y || 1);
      previewItemsRef.current = scaleSelection(documentRef.current.items, gesture.itemIndices, gesture.anchor, scaleX, scaleY);
    } else if (gesture.mode === "rotate" && gesture.itemIndices && gesture.center && gesture.startAngle !== undefined) {
      const currentAngle = Math.atan2(world.y - gesture.center.y, world.x - gesture.center.x);
      const delta = Math.atan2(Math.sin(currentAngle - gesture.startAngle), Math.cos(currentAngle - gesture.startAngle)) * 180 / Math.PI;
      previewItemsRef.current = rotateSelection(documentRef.current.items, gesture.itemIndices, gesture.center, delta);
    } else if (gesture.mode === "move" && gesture.itemIndices) {
      movingRef.current = { indices: gesture.itemIndices, dx: world.x - gesture.startWorld.x, dy: world.y - gesture.startWorld.y };
    } else if (gesture.mode === "lasso") {
      if (Math.hypot(screen.x - gesture.lastScreen.x, screen.y - gesture.lastScreen.y) > 4) lassoRef.current.push([world.x, world.y]);
    } else if (gesture.mode === "erase") eraseAt(world);
    gesture.lastScreen = screen;
    schedulePaint();
  }

  function pointerUp(event: React.PointerEvent<HTMLCanvasElement>) {
    const gesture = gestureRef.current;
    pointersRef.current.delete(event.pointerId);
    if (!gesture) return;
    if (gesture.mode === "pinch") {
      gestureRef.current = null;
      if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
      callbacksRef.current.onZoomChange(viewRef.current.scale);
      schedulePaint();
      return;
    }
    if (gesture.pointerId !== event.pointerId) return;
    const world = screenToWorld(localPoint(event), viewRef.current);
    if (gesture.mode === "draw" && draftRef.current) {
      const shape = draftRef.current;
      if ((shape.type === "rectangle" || shape.type === "ellipse" || shape.type === "line") && shape.points.length === 1) shape.points.push([world.x, world.y]);
      commit({ ...documentRef.current, items: [...documentRef.current.items, shape] });
      callbacksRef.current.onSelect([documentRef.current.items.length - 1]);
      draftRef.current = null;
    } else if ((gesture.mode === "resize" || gesture.mode === "rotate") && previewItemsRef.current) {
      commit({ ...documentRef.current, items: previewItemsRef.current });
      previewItemsRef.current = null;
    } else if (gesture.mode === "move" && gesture.itemIndices && movingRef.current) {
      const items = translateSelection(documentRef.current.items, gesture.itemIndices, movingRef.current.dx, movingRef.current.dy);
      if (movingRef.current.dx || movingRef.current.dy) commit({ ...documentRef.current, items });
      movingRef.current = null;
    } else if (gesture.mode === "lasso") {
      lassoRef.current.push([world.x, world.y]);
      callbacksRef.current.onSelect(selectLasso(documentRef.current.items, lassoRef.current));
      lassoRef.current = [];
    } else if (gesture.mode === "erase" && erasedRef.current.size) {
      const items = documentRef.current.items.filter((_, index) => !erasedRef.current.has(index));
      commit({ ...documentRef.current, items });
      callbacksRef.current.onSelect([]);
      erasedRef.current.clear();
    }
    gestureRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId);
    callbacksRef.current.onZoomChange(viewRef.current.scale);
    schedulePaint();
  }

  function wheel(event: React.WheelEvent<HTMLCanvasElement>) {
    event.preventDefault();
    if (event.ctrlKey || event.metaKey) {
      const anchor = localPoint(event);
      setZoom(viewRef.current.scale * 2 ** (-event.deltaY / 420), anchor);
    } else {
      const dx = event.shiftKey && !event.deltaX ? event.deltaY : event.deltaX;
      const dy = event.shiftKey && !event.deltaX ? 0 : event.deltaY;
      viewRef.current = { ...viewRef.current, tx: viewRef.current.tx - dx, ty: viewRef.current.ty - dy };
      notifyViewport();
      schedulePaint();
    }
  }

  function keyDown(event: React.KeyboardEvent<HTMLCanvasElement>) {
    if (event.code === "Space") { spaceRef.current = true; event.preventDefault(); }
  }

  function keyUp(event: React.KeyboardEvent<HTMLCanvasElement>) {
    if (event.code === "Space") { spaceRef.current = false; event.preventDefault(); }
  }

  function lostFocus() {
    spaceRef.current = false;
    gestureRef.current = null;
    draftRef.current = null;
    movingRef.current = null;
    previewItemsRef.current = null;
    lassoRef.current = [];
    erasedRef.current.clear();
    pointersRef.current.clear();
    schedulePaint();
  }

  const cursor = tool === "hand" || spaceRef.current ? "grab" : tool === "select" ? "default" : tool === "text" ? "text" : "crosshair";
  return (
    <canvas
      ref={canvasRef}
      className="workspace-canvas absolute inset-0 h-full w-full outline-none"
      aria-label="Likhio whiteboard canvas. Draw with the selected tool; hold Space and drag to pan."
      role="application"
      tabIndex={0}
      style={{ cursor }}
      onPointerDown={pointerDown}
      onPointerMove={pointerMove}
      onPointerUp={pointerUp}
      onPointerCancel={pointerUp}
      onLostPointerCapture={lostFocus}
      onBlur={lostFocus}
      onKeyDown={keyDown}
      onKeyUp={keyUp}
      onWheel={wheel}
      onContextMenu={(event) => {
        event.preventDefault();
        const world = screenToWorld(localPoint(event), viewRef.current);
        const hitIndex = [...orderedItemIndices(documentRef.current.items)].reverse().find((candidate) => hitTest(documentRef.current.items[candidate], world, 9 / viewRef.current.scale)) ?? null;
        callbacksRef.current.onContextRequest(event.clientX, event.clientY, hitIndex);
      }}
    />
  );
});
