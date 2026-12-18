"""21 point landmark geometry and temporally validated default gestures."""

from enum import Enum, auto
from math import acos, degrees, hypot

from .models import HandObservation, Landmark


class Gesture(Enum):
    NONE = auto()
    DRAW = auto()
    HOVER = auto()
    ERASE = auto()
    PAUSE = auto()
    SELECT = auto()


def _distance(a: Landmark, b: Landmark) -> float:
    return hypot(hypot(a.x - b.x, a.y - b.y), a.z - b.z)


def _angle(a: Landmark, b: Landmark, c: Landmark) -> float:
    ux, uy, uz = a.x - b.x, a.y - b.y, a.z - b.z
    vx, vy, vz = c.x - b.x, c.y - b.y, c.z - b.z
    nu, nv = hypot(hypot(ux, uy), uz), hypot(hypot(vx, vy), vz)
    if nu == 0 or nv == 0:
        return 0.0
    dot = (ux * vx + uy * vy + uz * vz) / (nu * nv)
    return degrees(acos(min(1.0, max(-1.0, dot))))


class GestureClassifier:
    """Classifies simple poses; thresholds are normalized by palm width."""

    def __init__(self, min_confidence: float = 0.5, pinch_ratio: float = 0.28):
        self.min_confidence = min_confidence
        self.pinch_ratio = pinch_ratio
        self._extended = [False, False, False, False]
        self._thumb_extended = False
        self._pinched = False

    def reset(self) -> None:
        self._extended = [False, False, False, False]
        self._thumb_extended = False
        self._pinched = False

    @staticmethod
    def _hysteresis(value: float, previous: bool, enter: float, release: float) -> bool:
        return value >= (release if previous else enter)

    def classify(self, hand: HandObservation) -> Gesture:
        if len(hand.landmarks) != 21 or hand.confidence < self.min_confidence:
            return Gesture.NONE
        lm = hand.landmarks
        if min(p.confidence for p in lm) < self.min_confidence:
            return Gesture.NONE
        palm_width = max(_distance(lm[5], lm[17]), 1e-4)
        pinch_distance = _distance(lm[4], lm[8]) / palm_width
        self._pinched = pinch_distance <= (self.pinch_ratio * 1.28 if self._pinched else self.pinch_ratio)
        if self._pinched:
            return Gesture.SELECT
        for index, (pip, tip) in enumerate(((6, 8), (10, 12), (14, 16), (18, 20))):
            angle = _angle(lm[pip - 1], lm[pip], lm[tip])
            self._extended[index] = self._hysteresis(angle, self._extended[index], 150, 140)
        thumb_angle = _angle(lm[2], lm[3], lm[4])
        thumb_spread = _distance(lm[4], lm[5]) / palm_width
        thumb_ready = min(thumb_angle / 145, thumb_spread / 0.45)
        self._thumb_extended = self._hysteresis(thumb_ready, self._thumb_extended, 1.0, 0.9)
        extended = self._extended
        thumb_extended = self._thumb_extended
        count = sum(extended)
        if count == 0 and not thumb_extended:
            return Gesture.PAUSE
        if count == 4 and thumb_extended:
            return Gesture.ERASE
        if extended == [True, True, False, False] and not thumb_extended:
            return Gesture.HOVER
        if extended == [True, False, False, False] and not thumb_extended:
            return Gesture.DRAW
        return Gesture.NONE
