"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { AirDiagnostics, SensitivityPreset, WhiteboardHandle } from "@/components/board/canvas-surface";

type State = "off" | "requesting" | "loading" | "on" | "error";
type WorkerMessage = {
  type: "ready" | "sample" | "error";
  message?: string;
  sample?: { point: { x: number; y: number }; penDown: boolean; confidence?: number } | null;
  trackingFps?: number;
  processingMs?: number;
};

export function AirWritingControl({ canvasRef, sensitivity, onSensitivityChange }: { canvasRef: React.RefObject<WhiteboardHandle | null>; sensitivity: SensitivityPreset; onSensitivityChange: (value: SensitivityPreset) => void }) {
  const [state, setState] = useState<State>("off");
  const [message, setMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);
  const [diagnostics, setDiagnostics] = useState<AirDiagnostics | null>(null);
  const cameraWindow = useRef({ started: 0, frames: 0, fps: 0 });

  function stop() {
    if (timerRef.current !== null) window.clearInterval(timerRef.current);
    timerRef.current = null;
    workerRef.current?.terminate();
    workerRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (videoRef.current) videoRef.current.srcObject = null;
    canvasRef.current?.acceptAirSample(null);
    busyRef.current = false;
    cameraWindow.current = { started: 0, frames: 0, fps: 0 };
    if (mountedRef.current) setState("off");
  }

  useEffect(() => {
    const canvas = canvasRef.current;
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      workerRef.current?.terminate();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      canvas?.acceptAirSample(null);
    };
  }, [canvasRef]);

  async function start() {
    if (!navigator.mediaDevices?.getUserMedia) {
      setMessage("Camera access is available on localhost or a secure HTTPS site.");
      setState("error");
      return;
    }
    setState("requesting");
    setMessage("Allow camera access to begin local Air Writing.");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: false,
        video: { width: { ideal: 640 }, height: { ideal: 480 }, facingMode: "user" },
      });
      streamRef.current = stream;
      const video = videoRef.current;
      if (!video) throw new Error("The local camera preview could not be opened.");
      video.srcObject = stream;
      await video.play();
      setState("loading");
      setMessage("Loading the hand model from this Likhio site…");

      const worker = new Worker(new URL("../../workers/hand-tracking.worker.ts", import.meta.url), { type: "module", name: "likhio-hand-tracker" });
      workerRef.current = worker;
      worker.onmessage = (event: MessageEvent<WorkerMessage>) => {
        const payload = event.data;
        if (payload.type === "ready") {
          if (mountedRef.current) { setState("on"); setMessage("Air Writing is on. Camera frames stay on this device."); }
          timerRef.current = window.setInterval(async () => {
            const currentVideo = videoRef.current;
            if (busyRef.current || !currentVideo || currentVideo.readyState < HTMLMediaElement.HAVE_CURRENT_DATA) return;
            busyRef.current = true;
            try {
              const now = performance.now();
              cameraWindow.current.frames += 1;
              if (!cameraWindow.current.started) cameraWindow.current.started = now;
              if (now - cameraWindow.current.started >= 1000) {
                cameraWindow.current.fps = Math.round(cameraWindow.current.frames * 1000 / (now - cameraWindow.current.started));
                cameraWindow.current.started = now;
                cameraWindow.current.frames = 0;
              }
              const bitmap = await createImageBitmap(currentVideo);
              worker.postMessage({ type: "frame", image: bitmap, timestamp: now }, [bitmap]);
            } catch {
              busyRef.current = false;
            }
          }, 45);
        } else if (payload.type === "sample") {
          busyRef.current = false;
          const sample = payload.sample ? { ...payload.sample, trackingFps: payload.trackingFps, latencyMs: payload.processingMs, cameraFps: cameraWindow.current.fps } : null;
          canvasRef.current?.acceptAirSample(sample);
        } else if (payload.type === "error") {
          stop();
          if (mountedRef.current) { setState("error"); setMessage(payload.message ?? "Local hand tracking could not start."); }
        }
      };
      worker.onerror = () => {
        stop();
        if (mountedRef.current) { setState("error"); setMessage("The local hand-tracking worker could not start."); }
      };
      worker.postMessage({ type: "init" });
    } catch (reason) {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      setState("error");
      setMessage(reason instanceof Error ? reason.message : "Camera permission was not granted.");
    }
  }

  useEffect(() => {
    if (state !== "on") return;
    const interval = window.setInterval(() => setDiagnostics(canvasRef.current?.getDiagnostics() ?? null), 350);
    return () => window.clearInterval(interval);
  }, [canvasRef, state]);

  const busy = state === "requesting" || state === "loading";
  return (
    <div className="relative flex items-center gap-2">
      {state === "on" && <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] xl:inline-flex"><ShieldCheck size={14} aria-hidden="true" /> Local only</span>}
      {state === "on" ? <Button variant="accent" size="small" onClick={stop} aria-label="Stop Air Writing"><CameraOff size={15} aria-hidden="true" /><span className="max-[420px]:hidden">Stop</span></Button>
        : <Button variant="primary" size="small" onClick={() => void start()} disabled={busy} aria-label="Start Air Writing and request camera access">
          {busy ? <LoaderCircle className="animate-spin" size={15} aria-hidden="true" /> : <Camera size={15} aria-hidden="true" />}
          <span className="max-[420px]:hidden">{state === "requesting" ? "Requesting" : state === "loading" ? "Loading model" : "Air Writing"}</span>
        </Button>}
      <details className="relative">
        <summary aria-label="Air Writing settings" title="Air Writing settings" className="grid h-9 w-9 list-none place-items-center rounded-xl border border-[var(--line)] text-[var(--muted-ink)] hover:bg-[var(--accent-soft)] hover:text-[var(--primary)]"><ShieldCheck size={15} aria-hidden="true" /></summary>
        <div className="panel-float absolute right-0 top-11 z-40 max-h-[calc(100dvh-60px)] w-[min(310px,calc(100vw-24px))] overflow-y-auto rounded-xl border border-[var(--line)] bg-white p-4 max-[420px]:fixed max-[420px]:left-1/2 max-[420px]:right-auto max-[420px]:top-[68px] max-[420px]:max-h-[calc(100dvh-84px)] max-[420px]:-translate-x-1/2">
          <h2 className="text-xs font-semibold text-[var(--primary)]">Air Writing settings</h2>
          <label className="mt-3 flex items-center justify-between gap-3 text-xs text-[var(--muted-ink)]">Stroke feel<select value={sensitivity} onChange={(event) => onSensitivityChange(event.target.value as SensitivityPreset)} className="h-9 rounded-lg border border-[var(--line)] bg-white px-2 text-xs text-[var(--ink)]"><option value="natural">Natural</option><option value="smooth">Smooth</option><option value="precision">Precision</option></select></label>
          <video ref={videoRef} className={`mt-3 w-full rounded-lg bg-[#102e34] object-cover ${state === "on" ? "h-32 -scale-x-100" : "sr-only"}`} playsInline muted aria-label="Local camera preview" />
          <div className="mt-4 border-t border-[var(--line)] pt-3">
            <h3 className="text-xs font-semibold text-[var(--primary)]">Live diagnostics</h3>
            {state === "on" && diagnostics ? <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-2 text-[11px]"><Metric label="Camera FPS" value={diagnostics.cameraFps} /><Metric label="Tracking FPS" value={diagnostics.trackingFps} /><Metric label="Rendering FPS" value={diagnostics.renderingFps} /><Metric label="Confidence" value={`${Math.round(diagnostics.confidence * 100)}%`} /><Metric label="Processing" value={`${diagnostics.latencyMs.toFixed(1)} ms`} /><Metric label="Gesture" value={diagnostics.gesture} /><Metric label="Raw tip" value={formatPoint(diagnostics.raw)} /><Metric label="Filtered tip" value={formatPoint(diagnostics.filtered)} /></dl> : <p className="mt-2 text-[11px] leading-5 text-[var(--quiet-ink)]">Start Air Writing to see live camera and rendering metrics. Camera frames remain on this device.</p>}
          </div>
        </div>
      </details>
      {state === "error" && <span role="alert" className="fixed right-3 top-[72px] z-40 max-w-[min(330px,calc(100vw-24px))] rounded-xl border border-rose-200 bg-white px-3 py-2 text-xs leading-5 text-rose-900 shadow-lg">{message}</span>}
      {message && <span role="status" className={`sr-only ${state === "error" ? "text-rose-800" : ""}`}>{message}</span>}
      <span className="sr-only">{message}</span>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number | string }) {
  return <div className="min-w-0"><dt className="text-[10px] text-[var(--quiet-ink)]">{label}</dt><dd className="truncate font-semibold tabular-nums text-[var(--primary-strong)]">{value}</dd></div>;
}

function formatPoint(point: { x: number; y: number } | null) {
  return point ? `${point.x.toFixed(1)}, ${point.y.toFixed(1)}` : "—";
}
