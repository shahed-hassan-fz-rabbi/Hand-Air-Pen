export interface CanvasPoint { x: number; y: number }
export interface ViewportTransform { scale: number; tx: number; ty: number }
export interface CanvasCamera { center: CanvasPoint; scale: number }

export function worldToScreen(point: CanvasPoint, view: ViewportTransform): CanvasPoint {
  return { x: point.x * view.scale + view.tx, y: point.y * view.scale + view.ty };
}

export function screenToWorld(point: CanvasPoint, view: ViewportTransform): CanvasPoint {
  return { x: (point.x - view.tx) / view.scale, y: (point.y - view.ty) / view.scale };
}

export function zoomAround(
  view: ViewportTransform,
  nextScale: number,
  anchor: CanvasPoint,
): ViewportTransform {
  const scale = Math.min(4, Math.max(0.25, nextScale));
  const world = screenToWorld(anchor, view);
  return { scale, tx: anchor.x - world.x * scale, ty: anchor.y - world.y * scale };
}

export function normalizedCameraPoint(point: CanvasPoint, width: number, height: number): CanvasPoint {
  return {
    x: (0.06 + point.x * 0.88) * width,
    y: (0.08 + point.y * 0.84) * height,
  };
}

export function cameraFromViewport(view: ViewportTransform, width: number, height: number): CanvasCamera {
  return {
    center: screenToWorld({ x: width / 2, y: height / 2 }, view),
    scale: view.scale,
  };
}

export function viewportFromCamera(camera: CanvasCamera, width: number, height: number): ViewportTransform {
  const scale = Math.min(4, Math.max(0.25, camera.scale));
  return {
    scale,
    tx: width / 2 - camera.center.x * scale,
    ty: height / 2 - camera.center.y * scale,
  };
}
