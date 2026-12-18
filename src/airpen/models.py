"""Shared immutable data contracts for the camera independent core."""

from dataclasses import dataclass
from enum import Enum, auto


@dataclass(frozen=True)
class Point:
    x: float
    y: float


@dataclass(frozen=True)
class Landmark:
    x: float
    y: float
    z: float = 0.0
    confidence: float = 1.0


@dataclass(frozen=True)
class HandObservation:
    timestamp: float
    landmarks: tuple[Landmark, ...]
    confidence: float = 1.0
    handedness: str = "unknown"


class EngineState(Enum):
    IDLE = auto()
    HOVER = auto()
    DRAWING = auto()
    ERASING = auto()
    SELECTING = auto()
    PAUSED = auto()
    TRACKING_LOST = auto()
