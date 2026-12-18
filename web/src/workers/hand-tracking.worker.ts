import { FilesetResolver, HandLandmarker } from "@mediapipe/tasks-vision";

type WorkerCommand =
  | { type: "init" }
  | { type: "frame"; image: ImageBitmap; timestamp: number };

const worker = self as unknown as EventTarget & { location: Location; postMessage: (message: unknown) => void };
let landmarker: HandLandmarker | null = null;
let trackingWindowStarted = 0;
let trackingFrames = 0;
let trackingFps = 0;

worker.addEventListener("message", async (rawEvent) => {
  const event = rawEvent as MessageEvent<WorkerCommand>;
  const command = event.data;
  if (command.type === "init") {
    try {
      const vision = await FilesetResolver.forVisionTasks(`${worker.location.origin}/mediapipe/wasm`);
      landmarker = await HandLandmarker.createFromOptions(vision, {
        baseOptions: { modelAssetPath: `${worker.location.origin}/models/hand_landmarker.task`, delegate: "CPU" },
        runningMode: "VIDEO",
        numHands: 1,
        minHandDetectionConfidence: 0.62,
        minHandPresenceConfidence: 0.56,
        minTrackingConfidence: 0.58,
      });
      worker.postMessage({ type: "ready" });
    } catch (reason) {
      worker.postMessage({ type: "error", message: reason instanceof Error ? reason.message : "The local hand model could not start." });
    }
    return;
  }
  if (command.type !== "frame" || !landmarker) {
    if (command.type === "frame") command.image.close();
    return;
  }
  try {
    const processingStarted = performance.now();
    trackingFrames += 1;
    if (!trackingWindowStarted) trackingWindowStarted = processingStarted;
    if (processingStarted - trackingWindowStarted >= 1000) {
      trackingFps = Math.round(trackingFrames * 1000 / (processingStarted - trackingWindowStarted));
      trackingFrames = 0;
      trackingWindowStarted = processingStarted;
    }
    const result = landmarker.detectForVideo(command.image, command.timestamp);
    const hand = result.landmarks[0];
    if (!hand || hand.length < 9) {
      worker.postMessage({ type: "sample", sample: null, trackingFps, processingMs: performance.now() - processingStarted });
    } else {
      const tip = hand[8];
      const thumb = hand[4];
      const pinchDistance = Math.hypot(tip.x - thumb.x, tip.y - thumb.y);
      worker.postMessage({
        type: "sample",
        sample: {
          point: { x: 1 - tip.x, y: tip.y },
          penDown: pinchDistance < 0.055,
          confidence: result.handednesses?.[0]?.[0]?.score ?? 0,
        },
        trackingFps,
        processingMs: performance.now() - processingStarted,
      });
    }
  } catch (reason) {
    worker.postMessage({ type: "error", message: reason instanceof Error ? reason.message : "Hand tracking stopped unexpectedly." });
  } finally {
    command.image.close();
  }
});

worker.addEventListener("messageerror", () => {
  worker.postMessage({ type: "error", message: "The camera frame could not be passed to the local worker." });
});
