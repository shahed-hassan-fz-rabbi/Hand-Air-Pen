"""Cubic interpolation helpers for filling gaps between filtered ink samples."""

from enum import Enum, auto
from math import acos, degrees, hypot

from .models import Point


class InterpolationMethod(Enum):
    LINEAR = auto()
    BEZIER = auto()
    CATMULL_ROM = auto()


def _cubic_bezier(p0: Point, p1: Point, p2: Point, p3: Point,
                  subdivisions: int) -> tuple[Point, ...]:
    result = []
    for step in range(1, subdivisions + 1):
        t = step / subdivisions
        u = 1.0 - t
        result.append(Point(
            u ** 3 * p0.x + 3 * u ** 2 * t * p1.x + 3 * u * t ** 2 * p2.x + t ** 3 * p3.x,
            u ** 3 * p0.y + 3 * u ** 2 * t * p1.y + 3 * u * t ** 2 * p2.y + t ** 3 * p3.y,
        ))
    return tuple(result)


def sample_segment(a: Point, b: Point, before: Point | None = None,
                   after: Point | None = None, method: InterpolationMethod = InterpolationMethod.CATMULL_ROM,
                   subdivisions: int = 5) -> tuple[Point, ...]:
    """Sample an interpolating cubic from a to b, returning points after a through b."""
    if subdivisions < 1:
        raise ValueError("subdivisions must be positive")
    if method == InterpolationMethod.LINEAR:
        return tuple(Point(a.x + (b.x - a.x) * i / subdivisions,
                           a.y + (b.y - a.y) * i / subdivisions)
                     for i in range(1, subdivisions + 1))

    p0 = before or a
    p3 = after or b
    tension = 1.0 / 6.0 if method == InterpolationMethod.CATMULL_ROM else 0.25
    control1 = Point(a.x + tension * (b.x - p0.x), a.y + tension * (b.y - p0.y))
    control2 = Point(b.x - tension * (p3.x - a.x), b.y - tension * (p3.y - a.y))
    return _cubic_bezier(a, control1, control2, b, subdivisions)


class StrokeInterpolator:
    """Streaming interpolator. Cubic modes hold one sample to estimate tangents."""

    def __init__(self, method: InterpolationMethod = InterpolationMethod.CATMULL_ROM,
                 subdivisions: int = 5, preserve_corners: bool = True,
                 corner_angle_degrees: float = 45.0):
        if subdivisions < 1:
            raise ValueError("subdivisions must be positive")
        if not 0.0 < corner_angle_degrees < 180.0:
            raise ValueError("corner_angle_degrees must be in (0, 180)")
        self.method = method
        self.subdivisions = subdivisions
        self.preserve_corners = preserve_corners
        self.corner_angle_degrees = corner_angle_degrees
        self._points: list[Point] = []
        self._resolved = 0

    def start(self, point: Point) -> None:
        self._points = [point]
        self._resolved = 0

    def append(self, point: Point) -> tuple[Point, ...]:
        self._points.append(point)
        if self.method == InterpolationMethod.LINEAR:
            self._resolved = len(self._points) - 1
            return (point,)
        if len(self._points) < 3:
            return ()
        end_index = len(self._points) - 2
        start_index = end_index - 1
        before = self._points[max(0, start_index - 1)]
        after = self._points[end_index + 1]
        result = self._sample(self._points[start_index], self._points[end_index], before, after)
        self._resolved = end_index
        return result

    def _sample(self, start: Point, end: Point, before: Point, after: Point) -> tuple[Point, ...]:
        if self.preserve_corners and max(
            self._turn(before, start, end), self._turn(start, end, after)
        ) >= self.corner_angle_degrees:
            return sample_segment(start, end, method=InterpolationMethod.LINEAR,
                                  subdivisions=self.subdivisions)
        return sample_segment(start, end, before, after, self.method, self.subdivisions)

    @staticmethod
    def _turn(before: Point, pivot: Point, after: Point) -> float:
        ax, ay = pivot.x - before.x, pivot.y - before.y
        bx, by = after.x - pivot.x, after.y - pivot.y
        a_length, b_length = hypot(ax, ay), hypot(bx, by)
        if a_length == 0 or b_length == 0:
            return 0.0
        cosine = (ax * bx + ay * by) / (a_length * b_length)
        return degrees(acos(min(1.0, max(-1.0, cosine))))

    def finish(self) -> tuple[Point, ...]:
        if self.method == InterpolationMethod.LINEAR or len(self._points) < 2:
            return ()
        end_index = len(self._points) - 1
        if end_index <= self._resolved:
            return ()
        start_index = end_index - 1
        before = self._points[max(0, start_index - 1)]
        result = self._sample(self._points[start_index], self._points[end_index], before,
                              self._points[end_index])
        self._resolved = end_index
        return result
