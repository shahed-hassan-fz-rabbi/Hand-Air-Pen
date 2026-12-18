"use client";

import { useEffect, useRef, useState } from "react";
import { Camera, CameraOff, LoaderCircle, ShieldCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { WhiteboardHandle } from "@/components/board/canvas-surface";

type State = "off" | "requesting" | "loading" | "on" | "error";
type WorkerMessage = {
  type: "ready" | "sample" | "error";
  message?: string;
  sample?: { point: { x: number; y: number }; penDown: boolean } | null;
};

export function AirWritingControl({ canvasRef }: { canvasRef: React.RefObject<WhiteboardHandle | null> }) {
  const [state, setState] = useState<State>("off");
  const [message, setMessage] = useState("");
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const workerRef = useRef<Worker | null>(null);
  const timerRef = useRef<number | null>(null);
  const busyRef = useRef(false);
  const mountedRef = useRef(true);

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
    if (mountedRef.current) setState("off");
  }

  useEffect(() => {
    mountedRef.current = true;
    return () => {
      mountedRef.current = false;
      if (timerRef.current !== null) window.clearInterval(timerRef.current);
      workerRef.current?.terminate();
      streamRef.current?.getTracks().forEach((track) => track.stop());
      canvasRef.current?.acceptAirSample(null);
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
              const bitmap = await createImageBitmap(currentVideo);
              worker.postMessage({ type: "frame", image: bitmap, timestamp: performance.now() }, [bitmap]);
            } catch {
              busyRef.current = false;
            }
          }, 45);
        } else if (payload.type === "sample") {
          busyRef.current = false;
          canvasRef.current?.acceptAirSample(payload.sample ?? null);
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

  const busy = state === "requesting" || state === "loading";
  return (
    <div className="relative flex items-center gap-2">
      {state === "on" && <span className="hidden items-center gap-1.5 text-[11px] font-semibold text-[var(--accent)] xl:inline-flex"><ShieldCheck size={14} aria-hidden="true" /> Local only</span>}
      {state === "on" ? <Button variant="accent" size="small" onClick={stop} aria-label="Stop Air Writing"><CameraOff size={15} aria-hidden="true" />Stop</Button>
        : <Button variant="primary" size="small" onClick={() => void start()} disabled={busy} aria-label="Start Air Writing and request camera access">
          {busy ? <LoaderCircle className="animate-spin" size={15} aria-hidden="true" /> : <Camera size={15} aria-hidden="true" />}
          {state === "requesting" ? "Requesting" : state === "loading" ? "Loading model" : "Air Writing"}
        </Button>}
      <video ref={videoRef} className="sr-only" playsInline muted aria-hidden="true" />
      {message && <span role="status" className={`sr-only ${state === "error" ? "text-rose-800" : ""}`}>{message}</span>}
      <span className="sr-only">{message}</span>
    </div>
  );
}
