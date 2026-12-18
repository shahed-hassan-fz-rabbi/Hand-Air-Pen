"""User-local mapping between normalized camera coordinates and the board."""

from dataclasses import dataclass
import json
from pathlib import Path

from .models import Point


@dataclass(frozen=True)
class CalibrationProfile:
    left: float = 0.08
    top: float = 0.08
    right: float = 0.92
    bottom: float = 0.92
    mirror_x: bool = True
    sensitivity: float = 1.0

    def __post_init__(self) -> None:
        if not (0 <= self.left < self.right <= 1 and 0 <= self.top < self.bottom <= 1):
            raise ValueError("Calibration bounds must be ordered within [0, 1].")
        if not 0.25 <= self.sensitivity <= 2.0:
            raise ValueError("Sensitivity must be in the range [0.25, 2.0].")

    def map(self, point: Point) -> Point:
        x = (point.x - self.left) / (self.right - self.left)
        y = (point.y - self.top) / (self.bottom - self.top)
        x = min(1.0, max(0.0, x))
        y = min(1.0, max(0.0, y))
        x = min(1.0, max(0.0, 0.5 + (x - 0.5) * self.sensitivity))
        y = min(1.0, max(0.0, 0.5 + (y - 0.5) * self.sensitivity))
        return Point(1.0 - x if self.mirror_x else x, y)

    def save(self, path: str | Path) -> None:
        payload = {"schema_version": 1, "left": self.left, "top": self.top,
                   "right": self.right, "bottom": self.bottom,
                   "mirror_x": self.mirror_x, "sensitivity": self.sensitivity}
        target = Path(path)
        target.parent.mkdir(parents=True, exist_ok=True)
        target.write_text(json.dumps(payload, indent=2), encoding="utf-8")

    @classmethod
    def load(cls, path: str | Path) -> "CalibrationProfile":
        payload = json.loads(Path(path).read_text(encoding="utf-8"))
        if payload.get("schema_version") != 1:
            raise ValueError("Unsupported calibration profile version.")
        return cls(left=payload["left"], top=payload["top"], right=payload["right"],
                   bottom=payload["bottom"], mirror_x=payload["mirror_x"],
                   sensitivity=payload.get("sensitivity", 1.0))


class CalibrationSession:
    """Builds a local profile from a guided stream of fingertip positions."""

    def __init__(self, mirror_x: bool = True, sensitivity: float = 1.0):
        self.mirror_x = mirror_x
        self.sensitivity = sensitivity
        self._samples: list[Point] = []

    def add(self, point: Point) -> None:
        if not (0.0 <= point.x <= 1.0 and 0.0 <= point.y <= 1.0):
            raise ValueError("Calibration samples must use normalized camera coordinates.")
        self._samples.append(point)

    def finish(self, margin: float = 0.015, minimum_samples: int = 16) -> CalibrationProfile:
        if len(self._samples) < minimum_samples:
            raise ValueError(f"Collect at least {minimum_samples} calibration samples first.")
        if not 0 <= margin < 0.1:
            raise ValueError("Calibration margin must be in [0, 0.1).")

        def percentile(values: list[float], fraction: float) -> float:
            ordered = sorted(values)
            index = round((len(ordered) - 1) * fraction)
            return ordered[index]

        xs = [sample.x for sample in self._samples]
        ys = [sample.y for sample in self._samples]
        left = max(0.0, percentile(xs, 0.05) - margin)
        right = min(1.0, percentile(xs, 0.95) + margin)
        top = max(0.0, percentile(ys, 0.05) - margin)
        bottom = min(1.0, percentile(ys, 0.95) + margin)
        if right - left < 0.25 or bottom - top < 0.25:
            raise ValueError("Calibration movement was too small; repeat and reach all four edges.")
        return CalibrationProfile(left, top, right, bottom, self.mirror_x, self.sensitivity)
