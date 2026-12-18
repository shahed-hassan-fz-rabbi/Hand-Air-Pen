"""Gesture state transitions and filtered digital ink event generation."""

from dataclasses import dataclass
from enum import Enum, auto

from .calibration import CalibrationProfile
from .filters import MotionFilter, OneEuroFilter
from .gestures import Gesture, GestureClassifier
from .models import EngineState, HandObservation, Point


class InkEventType(Enum):
    STROKE_START = auto()
    STROKE_POINT = auto()
    STROKE_END = auto()


@dataclass(frozen=True)
class InkEvent:
    type: InkEventType
    point: Point | None = None
    timestamp: float = 0.0


@dataclass(frozen=True)
class EngineOutput:
    state: EngineState
    gesture: Gesture
    cursor: Point | None
    events: tuple[InkEvent, ...]


def _state(gesture: Gesture) -> EngineState:
    return {
        Gesture.DRAW: EngineState.DRAWING,
        Gesture.HOVER: EngineState.HOVER,
        Gesture.ERASE: EngineState.ERASING,
        Gesture.SELECT: EngineState.SELECTING,
        Gesture.PAUSE: EngineState.PAUSED,
        Gesture.NONE: EngineState.IDLE,
    }[gesture]


class AirPenEngine:
    """Turns tracked hands into unconnected, timestamped ink strokes."""

    def __init__(self, calibration: CalibrationProfile | None = None,
                 classifier: GestureClassifier | None = None, dwell_seconds: float = 0.10,
                 motion_filter: MotionFilter | None = None):
        self.calibration = calibration or CalibrationProfile()
        self.classifier = classifier or GestureClassifier()
        self.filter = motion_filter or OneEuroFilter()
        self.dwell_seconds = dwell_seconds
        self.state = EngineState.IDLE
        self._candidate = Gesture.NONE
        self._candidate_since: float | None = None
        self._drawing = False

    def _end_stroke(self, timestamp: float, events: list[InkEvent]) -> None:
        if self._drawing:
            events.append(InkEvent(InkEventType.STROKE_END, timestamp=timestamp))
            self._drawing = False
        self.filter.reset()

    def update(self, hand: HandObservation | None, timestamp: float) -> EngineOutput:
        events: list[InkEvent] = []
        if hand is None or hand.confidence < self.classifier.min_confidence or len(hand.landmarks) != 21:
            self._end_stroke(timestamp, events)
            self.classifier.reset()
            self._candidate, self._candidate_since = Gesture.NONE, None
            self.state = EngineState.TRACKING_LOST
            return EngineOutput(self.state, Gesture.NONE, None, tuple(events))

        raw = self.classifier.classify(hand)
        tip = hand.landmarks[8]
        cursor = self.calibration.map(Point(tip.x, tip.y))
        stable = raw == self._candidate and self._candidate_since is not None
        if not stable:
            self._candidate, self._candidate_since = raw, timestamp
        elapsed = timestamp - (self._candidate_since if self._candidate_since is not None else timestamp)

        # Lift immediately on an ambiguous pose or gesture change. Only a stable
        # draw pose can put the pen down again, preventing transition connectors.
        if raw != Gesture.DRAW:
            self._end_stroke(timestamp, events)
        if stable and elapsed >= self.dwell_seconds:
            self.state = _state(raw)
        else:
            # The pen is up while a new pose is being validated.
            self.state = EngineState.HOVER if raw != Gesture.NONE else EngineState.IDLE

        if raw == Gesture.DRAW and stable and elapsed >= self.dwell_seconds:
            point = self.filter.filter(cursor, timestamp)
            if not self._drawing:
                self._drawing = True
                events.append(InkEvent(InkEventType.STROKE_START, point, timestamp))
            else:
                events.append(InkEvent(InkEventType.STROKE_POINT, point, timestamp))
        return EngineOutput(self.state, raw, cursor, tuple(events))
