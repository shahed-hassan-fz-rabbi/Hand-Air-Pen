"use client";

import { forwardRef, useCallback, useEffect, useImperativeHandle, useRef } from "react";
import type { BoardDocument, BoardObject, Point, StrokeKind, StrokeObject, TextObject } from "@/lib/board-document";
import { drawBoard, fitViewport, hitTest, type MovingObject } from "@/lib/canvas-renderer";
import { normalizedCameraPoint, screenToWorld, zoomAround, type CanvasPoint, type ViewportTransform } from "@/lib/coordinates";
import { OneEuroFilter2D } from "@/lib/one-euro-filter";

export type CanvasTool = "select" | "hand" | "pen" | "highlighter" | "eraser" | "sticky" | "text" | "rectangle" | "ellipse" | "line";

export interface WhiteboardHandle {
  zoomBy: (factor: number) => void;
  fit: () => void;
  exportPng: () => string | null;
  acceptAirSample: (sample: { point: CanvasPoint; penDown: boolean } | null) => void;
  zoomLevel: () => number;
}

interface Props {
  document: BoardDocument;
  tool: CanvasTool;
  color: string;
  strokeWidth: number;
  selectedIndex: number | null;
  onSelect: (index: number | null) => void;
  onDocumentChange: (document: BoardDocument) => void;
  onTextRequest: (point: CanvasPoint) => void;
  onZoomChange: (scale: number) => void;
}

type Gesture = {
  mode: "draw" | "pan" | "move" | "erase" | "pinch";
  pointerId: number;
  startScreen: CanvasPoint;
  lastScreen: CanvasPoint;
  startWorld: CanvasPoint;
  initialView?: ViewportTransform;
  initialDistance?: number;
  itemIndex?: number;
  originalPosition?: Point;
};

export const CanvasSurface = forwardRef<WhiteboardHandle, Props>(function CanvasSurface(
  { document, tool, color, strokeWidth, selectedIndex, onSelect, onDocumentChange, onTextRequest, onZoomChange },
  ref,
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const documentRef = useRef(document);
  const viewRef = useRef<ViewportTransform>({ scale: 1, tx: 0, ty: 0 });
  const sizeRef = useRef({ width: 0, height: 0, dpr: 1 });
  const gestureRef = useRef<Gesture | null>(null);
  const pointersRef = useRef(new Map<number, CanvasPoint>());
  const draftRef = useRef<BoardObject | null>(null);
  const movingRef = useRef<MovingObject | null>(null);
  const erasedRef = useRef(new Set<number>());
  const selectedRef = useRef(selectedIndex);
  const callbacksRef = useRef({ onSelect, onDocumentChange, onTextRequest, onZoomChange });
  const spaceRef = useRef(false);
  const drawFrame = useRef<number | null>(null);
  const airRef = useRef({ candidateSince: 0, penDown: false, draft: null as StrokeObject | null });
  const airFilter = useRef(new OneEuroFilter2D());

  documentRef.current = document;
  selectedRef.current = selectedIndex;
  callbacksRef.current = { onSelect, onDocumentChange, onTextRequest, onZoomChange };

  const paintNow = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const { width, height, dpr } = sizeRef.current;
    const context = canvas.getContext("2d", { alpha: false });
    if (context && width > 0 && height > 0) {
      drawBoard(context, width, height, dpr, documentRef.current, viewRef.current,
        draftRef.current ?? airRef.current.draft, selectedRef.current, movingRef.current, erasedRef.current);
    }
  }, []);

  const schedulePaint = useCallback(() => {
    if (drawFrame.current !== null) return;
    drawFrame.current = requestAnimationFrame(() => { drawFrame.current = null; paintNow(); });
  }, [paintNow]);

  useEffect(() => { schedulePaint(); }, [document, selectedIndex, schedulePaint]);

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
      schedulePaint();
    };
    const observer = new ResizeObserver(resize);
    observer.observe(canvas);
    resize();
    return () => { observer.disconnect(); if (drawFrame.current !== null) cancelAnimationFrame(drawFrame.current); };
  }, [schedulePaint]);

  const commit = useCallback((next: BoardDocument) => {
    documentRef.current = next;
    callbacksRef.current.onDocumentChange(next);
    schedulePaint();
  }, [schedulePaint]);

  const setZoom = useCallback((nextScale: number, anchor?: CanvasPoint) => {
    const center = { x: sizeRef.current.width / 2, y: sizeRef.current.height / 2 };
    viewRef.current = zoomAround(viewRef.current, nextScale, anchor ?? center);
    callbacksRef.current.onZoomChange(viewRef.current.scale);
    schedulePaint();
  }, [schedulePaint]);

  const fit = useCallback(() => {
    viewRef.current = fitViewport(documentRef.current, sizeRef.current.width, sizeRef.current.height);
    callbacksRef.current.onZoomChange(viewRef.current.scale);
    schedulePaint();
  }, [schedulePaint]);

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

  const acceptAirSample = useCallback((sample: { point: CanvasPoint; penDown: boolean } | null) => {
    if (!sample) { endAirStroke(); return; }
    const state = airRef.current;
    if (!sample.penDown) { endAirStroke(); return; }
    const screen = normalizedCameraPoint(sample.point, sizeRef.current.width, sizeRef.current.height);
    const filtered = airFilter.current.filter(screen, performance.now() / 1000);
    const raw = screenToWorld(filtered, viewRef.current);
    const point = raw;
    if (!state.penDown) {
      if (!state.candidateSince) { state.candidateSince = performance.now(); return; }
      if (performance.now() - state.candidateSince < 130) return;
      state.penDown = true;
      state.draft = { type: "stroke", points: [[point.x, point.y]], color: "#FF269C93", width: 4, opacity: 1, smoothing: 0.55, position: [0, 0] };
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
    zoomLevel: () => viewRef.current.scale,
  }), [acceptAirSample, fit, setZoom]);

  function localPoint(event: React.PointerEvent<HTMLCanvasElement> | React.WheelEvent<HTMLCanvasElement>): CanvasPoint {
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
      const index = [...documentRef.current.items.keys()].reverse().find((candidate) => hitTest(documentRef.current.items[candidate], world, 9 / viewRef.current.scale)) ?? null;
      callbacksRef.current.onSelect(index);
      if (index !== null) {
        const item = documentRef.current.items[index];
        gestureRef.current = { mode: "move", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world, itemIndex: index, originalPosition: [...item.position] as Point };
      }
      schedulePaint();
      return;
    }
    if (tool === "sticky") {
      const note: TextObject = { type: "text", text: "A new idea", position: [world.x, world.y], color: "#FF173C45", font_family: "Manrope", font_size: 17, background_color: "#FFFFE6A6", text_width: 235, padding: 16 };
      const next = { ...documentRef.current, items: [...documentRef.current.items, note] };
      callbacksRef.current.onSelect(next.items.length - 1);
      commit(next);
      return;
    }
    if (tool === "eraser") {
      gestureRef.current = { mode: "erase", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world };
      eraseAt(world);
      return;
    }
    const kind: StrokeKind = tool === "rectangle" || tool === "ellipse" || tool === "line" ? tool : "stroke";
    const draft: StrokeObject = { type: kind, points: [[world.x, world.y]], color: tool === "highlighter" ? "#FF60B9AD" : color, width: tool === "highlighter" ? Math.max(strokeWidth * 4, 15) : strokeWidth, opacity: tool === "highlighter" ? 0.32 : 1, smoothing: kind === "stroke" ? 0.55 : 0, position: [0, 0] };
    draftRef.current = draft;
    gestureRef.current = { mode: "draw", pointerId: event.pointerId, startScreen: screen, lastScreen: screen, startWorld: world };
    callbacksRef.current.onSelect(null);
    schedulePaint();
  }

  function eraseAt(world: CanvasPoint) {
    const index = [...documentRef.current.items.keys()].reverse().find((candidate) => hitTest(documentRef.current.items[candidate], world, 14 / viewRef.current.scale));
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
      }
      schedulePaint();
      return;
    }
    const world = screenToWorld(screen, viewRef.current);
    if (gesture.mode === "pan") {
      viewRef.current = { ...viewRef.current, tx: viewRef.current.tx + screen.x - gesture.lastScreen.x, ty: viewRef.current.ty + screen.y - gesture.lastScreen.y };
      gesture.lastScreen = screen;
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
    } else if (gesture.mode === "move" && gesture.itemIndex !== undefined) {
      movingRef.current = { index: gesture.itemIndex, dx: world.x - gesture.startWorld.x, dy: world.y - gesture.startWorld.y };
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
      callbacksRef.current.onSelect(documentRef.current.items.length - 1);
      draftRef.current = null;
    } else if (gesture.mode === "move" && gesture.itemIndex !== undefined && movingRef.current) {
      const items = [...documentRef.current.items];
      const original = items[gesture.itemIndex];
      items[gesture.itemIndex] = { ...original, position: [original.position[0] + movingRef.current.dx, original.position[1] + movingRef.current.dy] } as BoardObject;
      commit({ ...documentRef.current, items });
      movingRef.current = null;
    } else if (gesture.mode === "erase" && erasedRef.current.size) {
      const items = documentRef.current.items.filter((_, index) => !erasedRef.current.has(index));
      const removedBeforeSelection = selectedRef.current !== null && [...erasedRef.current].some((index) => index <= selectedRef.current!);
      commit({ ...documentRef.current, items });
      if (removedBeforeSelection) callbacksRef.current.onSelect(null);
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
      onContextMenu={(event) => event.preventDefault()}
    />
  );
});
