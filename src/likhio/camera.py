"""Local camera and MediaPipe worker; it never records or uploads frames."""

from __future__ import annotations

import os
import sys
import threading
from pathlib import Path
from time import monotonic

from PySide6.QtCore import QThread, Signal
from PySide6.QtGui import QImage

from airpen.calibration import CalibrationProfile
from airpen.engine import AirPenEngine
from airpen.filters import OneEuroFilter
from airpen.models import Point


def default_model_path() -> Path:
    if getattr(sys, "frozen", False):
        root = Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
    else:
        root = Path(__file__).resolve().parents[2]
    return root / "models" / "hand_landmarker.task"


def calibration_path() -> Path:
    base = Path(os.environ.get("LOCALAPPDATA", Path.home() / "AppData" / "Local"))
    return base / "Likhio" / "calibration.json"


class CameraWorker(QThread):
    frameReady = Signal(QImage)  # noqa: N815 - Qt signal naming
    inkEvent = Signal(object)  # noqa: N815
    handPoint = Signal(object)  # noqa: N815
    cursorPosition = Signal(object, bool)  # noqa: N815: normalized point, pen down
    statusChanged = Signal(str, str, float)  # noqa: N815: state, gesture, confidence
    fpsChanged = Signal(float)  # noqa: N815
    failed = Signal(str)
    stopped = Signal()

    def __init__(self, model: Path | None = None, camera_index: int = 0, parent=None):
        super().__init__(parent)
        self.model = model or default_model_path()
        self.camera_index = int(camera_index)
        self._calibration_lock = threading.Lock()
        self._pending_calibration: CalibrationProfile | None = None

    def set_calibration(self, profile: CalibrationProfile) -> None:
        with self._calibration_lock:
            self._pending_calibration = profile

    def run(self) -> None:
        camera = None
        landmarker = None
        try:
            import cv2
            import mediapipe as mp
            import numpy as np

            if not self.model.is_file():
                self.failed.emit(
                    f"The hand model was not found at {self.model}. "
                    "Download it with scripts/download_hand_model.ps1, then restart Likhio."
                )
                return

            options = mp.tasks.vision.HandLandmarkerOptions(
                base_options=mp.tasks.BaseOptions(model_asset_path=str(self.model.resolve())),
                running_mode=mp.tasks.vision.RunningMode.VIDEO,
                num_hands=2,
                min_hand_detection_confidence=0.5,
                min_hand_presence_confidence=0.5,
                min_tracking_confidence=0.5,
            )
            landmarker = mp.tasks.vision.HandLandmarker.create_from_options(options)
            camera = cv2.VideoCapture(self.camera_index, cv2.CAP_DSHOW)
            if not camera.isOpened():
                raise RuntimeError(f"Could not open camera {self.camera_index}. Check that it is connected and not in use by another app.")
            camera.set(cv2.CAP_PROP_FRAME_WIDTH, 640)
            camera.set(cv2.CAP_PROP_FRAME_HEIGHT, 480)
            camera.set(cv2.CAP_PROP_BUFFERSIZE, 1)

            try:
                profile = CalibrationProfile.load(calibration_path())
            except (OSError, ValueError, KeyError):
                profile = CalibrationProfile(mirror_x=False)
            engine = AirPenEngine(calibration=profile, motion_filter=OneEuroFilter())
            from airpen.camera_demo import _select_hand

            previous = None
            last_timestamp_ms = -1
            last_frame = monotonic()
            fps = 0.0
            frame_number = 0
            while not self.isInterruptionRequested():
                ok, frame = camera.read()
                now = monotonic()
                if not ok:
                    self.statusChanged.emit("TRACKING_LOST", "NONE", 0.0)
                    continue
                frame = cv2.flip(frame, 1)
                rgb = cv2.cvtColor(frame, cv2.COLOR_BGR2RGB)
                mp_image = mp.Image(image_format=mp.ImageFormat.SRGB, data=rgb)
                timestamp_ms = max(last_timestamp_ms + 1, round(now * 1000))
                last_timestamp_ms = timestamp_ms
                result = landmarker.detect_for_video(mp_image, timestamp_ms)
                hand = _select_hand(result, now, previous)
                previous = hand
                output = engine.update(hand, now)
                confidence = hand.confidence if hand else 0.0
                self.cursorPosition.emit(output.cursor if hand else None,
                                         output.state.name == "DRAWING")
                if hand:
                    tip = hand.landmarks[8]
                    self.handPoint.emit(Point(tip.x, tip.y))
                for event in output.events:
                    self.inkEvent.emit(event)
                gesture = output.gesture.name if hand else "NONE"
                self.statusChanged.emit(output.state.name, gesture, confidence)

                elapsed = max(now - last_frame, 1e-6)
                fps = 0.9 * fps + 0.1 / elapsed if fps else 1.0 / elapsed
                last_frame = now
                self.fpsChanged.emit(fps)
                frame_number += 1
                if frame_number % 2 == 0:
                    image = QImage(rgb.data, rgb.shape[1], rgb.shape[0],
                                   int(rgb.strides[0]), QImage.Format.Format_RGB888).copy()
                    self.frameReady.emit(image)
                with self._calibration_lock:
                    new_profile = self._pending_calibration
                    self._pending_calibration = None
                if new_profile is not None:
                    engine.calibration = new_profile
                    engine.filter.reset()
        except Exception as exc:  # Device/runtime errors are presented with a recovery path.
            self.failed.emit(str(exc))
        finally:
            if camera is not None:
                camera.release()
            if landmarker is not None:
                landmarker.close()
            self.stopped.emit()
