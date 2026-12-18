import { copyFileSync, existsSync, mkdirSync, readdirSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const webRoot = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const projectRoot = resolve(webRoot, "..");
const packageEntry = fileURLToPath(import.meta.resolve("@mediapipe/tasks-vision"));
const wasmSource = resolve(dirname(packageEntry), "wasm");
const wasmTarget = resolve(webRoot, "public/mediapipe/wasm");
mkdirSync(wasmTarget, { recursive: true });

const wasmFiles = readdirSync(wasmSource).filter((name) =>
  /\.(?:wasm|js)$/.test(name),
);
if (wasmFiles.length === 0) {
  throw new Error(`MediaPipe WASM files were not found at ${wasmSource}`);
}
for (const name of wasmFiles) {
  copyFileSync(resolve(wasmSource, name), resolve(wasmTarget, name));
}

const modelSource = resolve(projectRoot, "models/hand_landmarker.task");
const modelTarget = resolve(webRoot, "public/models/hand_landmarker.task");
if (existsSync(modelSource)) {
  mkdirSync(dirname(modelTarget), { recursive: true });
  copyFileSync(modelSource, modelTarget);
  console.log(`Prepared local MediaPipe model (${wasmFiles.length} WASM runtime files).`);
} else {
  console.warn(
    "Hand model is absent. The whiteboard will build, but Air Writing needs models/hand_landmarker.task; run scripts/download_hand_model.ps1 first.",
  );
}
