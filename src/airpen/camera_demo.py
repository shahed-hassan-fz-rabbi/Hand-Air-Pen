"""Optional OpenCV + MediaPipe Tasks webcam demo for the AirPen core."""

from __future__ import annotations

import argparse
import os
import sys
from math import hypot
from pathlib import Path
from time import monotonic

from .calibration import CalibrationProfile, CalibrationSession
from .engine import AirPenEngine, InkEventType
from .filters import ExponentialMovingAverageFilter, KalmanFilter2D, OneEuroFilter
from .interpolation import InterpolationMethod, StrokeInterpolator
from .models import HandObservation, Landmark, Point


def _select_hand(result, timestamp: float, previous: HandObservation | None = None) -> HandObservation | None:
    candidates = []
    for index, landmarks in enumerate(result.hand_landmarks or []):
        categories = result.handedness[index] if index < len(result.handedness) else []
        category = categories[0] if categories else None
        confidence = float(category.score) if category else 0.5
        points = tuple(Landmark(float(p.x), float(p.y), float(p.z)) for p in landmarks)
        if len(points) == 21:
            candidates.append(HandObservation(
                timestamp=timestamp,
                landmarks=points,
                confidence=confidence,
                handedness=str(category.category_name) if category else "unknown",
            ))
    if not candidates:
        return None
    if previous is None:
        return max(candidates, key=lambda hand: hand.confidence)

    if previous.handedness != "unknown":
        same_hand = [hand for hand in candidates if hand.handedness == previous.handedness]
        if same_hand:
            return max(same_hand, key=lambda hand: hand.confidence)

    old_wrist = previous.landmarks[0]
    closest = min(candidates, key=lambda hand: hypot(
        hand.landmarks[0].x - old_wrist.x,
        hand.landmarks[0].y - old_wrist.y,
    ))
    # If the selected hand vanished and another hand appeared far away, expose
    # a loss frame so the engine lifts the pen instead of switching mid-stroke.
    if hypot(closest.landmarks[0].x - old_wrist.x,
             closest.landmarks[0].y - old_wrist.y) > 0.2:
        return None
    return closest


def _draw_points(cv2, canvas, points, previous):
    height, width = canvas.shape[:2]
    for point in points:
        current = (round(point.x * (width - 1) * 256), round(point.y * (height - 1) * 256))
        if previous is None:
            cv2.circle(canvas, current, 2 * 256, (30, 45, 210), -1, cv2.LINE_AA, shift=8)
        else:
            cv2.line(canvas, previous, current, (30, 45, 210), 4, cv2.LINE_AA, shift=8)
        previous = current
    return previous


def _default_calibration_path() -> Path:
    local_app_data = Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData" / "Local"))
    return local_app_data / "AirPen AI" / "calibration.json"


def _default_model_path() -> Path:
    if getattr(sys, "frozen", False):
        root = Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
    else:
        root = Path(__file__).resolve().parents[2]
    return root / "models" / "hand_landmarker.task"


def run_camera(model_path: Path, camera_index: int, width: int, height: int,
               filter_name: str, prediction_ms: float, interpolation_name: str,
               calibration_path: Path) -> int:
    try:
        import cv2
        import mediapipe as mp
        import numpy as np
    except ImportError as exc:
        raise SystemExit(
            "Could not load the bundled camera dependencies "
            f"({exc}). Reinstall AirPen AI or, for source development, run: "
            "python -m pip install -r requirements-camera.txt"
        ) from exc

    if not model_path.is_file():
        raise SystemExit(
            f"Hand model not found: {model_path}\n"
            "Run: powershell -ExecutionPolicy Bypass -File scripts/download_hand_model.ps1"
        )

    options = mp.tasks.vision.HandLandmarkerOptions(
        base_options=mp.tasks.BaseOptions(model_asset_path=str(model_path.resolve())),
        running_mode=mp.tasks.vision.RunningMode.VIDEO,
        num_hands=2,
        min_hand_detection_confidence=0.5,
        min_hand_presence_confidence=0.5,
        min_tracking_confidence=0.5,
    )
    landmarker = mp.tasks.vision.HandLandmarker.create_from_options(options)
    camera = cv2.VideoCapture(camera_index, cv2.CAP_DSHOW)
    if not camera.isOpened():
        camera.release()
        landmarker.close()
        raise SystemExit(f"Could not open camera index {camera_index}.")
    camera.set(cv2.CAP_PROP_FRAME_WIDTH, width)
    camera.set(cv2.CAP_PROP_FRAME_HEIGHT, height)
    motion_filter = {
        "one-euro": OneEuroFilter,
        "kalman": lambda: KalmanFilter2D(prediction_horizon=prediction_ms / 1000),
        "ema": ExponentialMovingAverageFilter,
    }[filter_name]()
    profile = CalibrationProfile(mirror_x=False)
    if calibration_path.is_file():
        try:
            profile = CalibrationProfile.load(calibration_path)
        except (OSError, ValueError, KeyError):
            print(f"Could not load calibration file; using defaults: {calibration_path}")
    engine = AirPenEngine(calibration=profile, motion_filter=motion_filter)
    canvas = np.full((600, 800, 3), 255, dtype=np.uint8)
    previous = None
    interpolation = InterpolationMethod[interpolation_name.upper().replace("-", "_")]
    stroke = None
    last_timestamp_ms = -1
    last_frame_time = monotonic()
    selected_hand = None
    fps = 0.0
    status = "IDLE"
    calibration_session = None
    calibration_corner = 0
    calibration_capture_until = None
    calibration_sample_count = 0
    calibration_corners = ("top left", "top right", "bottom right", "bottom left")

    try:
        while True:
            ok, frame = camera.read()
            now = monotonic()
            if not ok:
                output = engine.update(None, now)
                status = output.state.name
                previous = None
                continue

            frame = cv2.flip(frame, 1)
            rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
            mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
            timestamp_ms = max(last_timestamp_ms + 1, round(now * 1000))
            last_timestamp_ms = timestamp_ms
            result = landmarker.detect_for_video(mp_image, timestamp_ms)
            hand = _select_hand(result, now, selected_hand)
            selected_hand = hand
            if calibration_session is None:
                output = engine.update(hand, now)
                status = output.state.name
            else:
                output = engine.update(None, now)
                status = f"CALIBRATING {calibration_corner + 1}/4"
                if calibration_capture_until is not None:
                    if hand is not None:
                        tip = hand.landmarks[8]
                        calibration_session.add(Point(tip.x, tip.y))
                        calibration_sample_count += 1
                    if now >= calibration_capture_until:
                        if calibration_sample_count >= 5:
                            calibration_corner += 1
                            calibration_capture_until = None
                            calibration_sample_count = 0
                            if calibration_corner == len(calibration_corners):
                                try:
                                    profile = calibration_session.finish()
                                    profile.save(calibration_path)
                                    engine.calibration = profile
                                    status = "CALIBRATION SAVED"
                                except (OSError, ValueError) as exc:
                                    print(f"Calibration failed: {exc}")
                                    status = "CALIBRATION FAILED"
                                calibration_session = None
                                calibration_corner = 0
                        else:
                            calibration_capture_until = now + 0.2

            if hand:
                tip = hand.landmarks[8]
                cv2.circle(frame, (round(tip.x * frame.shape[1]), round(tip.y * frame.shape[0])),
                           9, (50, 220, 255), 2, cv2.LINE_AA)
            for event in output.events:
                if event.type == InkEventType.STROKE_START and event.point is not None:
                    stroke = StrokeInterpolator(interpolation)
                    stroke.start(event.point)
                    previous = _draw_points(cv2, canvas, (event.point,), None)
                elif event.type == InkEventType.STROKE_POINT and event.point is not None and stroke:
                    previous = _draw_points(cv2, canvas, stroke.append(event.point), previous)
                elif event.type == InkEventType.STROKE_END and stroke:
                    previous = _draw_points(cv2, canvas, stroke.finish(), previous)
                    previous = None
                    stroke = None

            elapsed = max(now - last_frame_time, 1e-6)
            fps = 0.9 * fps + 0.1 / elapsed if fps else 1.0 / elapsed
            last_frame_time = now
            cv2.putText(canvas, "AirPen AI  |  local camera prototype", (20, 32),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.65, (35, 42, 53), 2, cv2.LINE_AA)
            cv2.putText(canvas, f"{status}   {filter_name}   {interpolation_name}   {fps:.0f} FPS   Q: quit   C: clear", (20, 565),
                        cv2.FONT_HERSHEY_SIMPLEX, 0.52, (35, 42, 53), 1, cv2.LINE_AA)
            if calibration_session is not None:
                prompt = ("Hold index at " + calibration_corners[calibration_corner] +
                          ", then press SPACE" if calibration_capture_until is None else
                          "Hold still; sampling fingertip")
                cv2.putText(canvas, prompt, (20, 520), cv2.FONT_HERSHEY_SIMPLEX,
                            0.55, (35, 42, 53), 1, cv2.LINE_AA)
            display = cv2.hconcat((cv2.resize(frame, (640, 480)), cv2.resize(canvas, (640, 480))))
            cv2.putText(display, f"Gesture: {status}", (665, 54), cv2.FONT_HERSHEY_SIMPLEX,
                        0.7, (45, 49, 60), 2, cv2.LINE_AA)
            cv2.imshow("AirPen AI - Webcam prototype", display)
            key = cv2.waitKey(1) & 0xFF
            if key in (ord("q"), 27):
                break
            if key == ord("c"):
                canvas[:] = 255
                previous = None
            if key == ord("k") and calibration_session is None:
                calibration_session = CalibrationSession(mirror_x=False, sensitivity=profile.sensitivity)
                calibration_corner = 0
                calibration_sample_count = 0
            if key == ord(" ") and calibration_session is not None and calibration_capture_until is None:
                if hand is not None:
                    calibration_capture_until = now + 0.4
                    calibration_sample_count = 0
    finally:
        camera.release()
        landmarker.close()
        cv2.destroyAllWindows()
    return 0


def main() -> int:
    parser = argparse.ArgumentParser(description="Run the AirPen local webcam and ink prototype.")
    parser.add_argument("--model", type=Path, default=_default_model_path())
    parser.add_argument("--camera-index", type=int, default=0)
    parser.add_argument("--width", type=int, default=640)
    parser.add_argument("--height", type=int, default=480)
    parser.add_argument("--filter", choices=("one-euro", "kalman", "ema"), default="one-euro")
    parser.add_argument("--prediction-ms", type=float, default=0.0,
                        help="Kalman prediction horizon; keep at zero until tuned with real handwriting")
    parser.add_argument("--interpolation", choices=("linear", "bezier", "catmull-rom"), default="catmull-rom")
    parser.add_argument("--calibration-file", type=Path, default=_default_calibration_path())
    args = parser.parse_args()
    return run_camera(args.model, args.camera_index, args.width, args.height,
                      args.filter, args.prediction_ms, args.interpolation, args.calibration_file)


if __name__ == "__main__":
    raise SystemExit(main())
