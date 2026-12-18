"""Shared viewport/world conversion for mouse, touchpad, and Air Pen input."""

from __future__ import annotations

from dataclasses import dataclass

from PySide6.QtCore import QPointF, QSize
from PySide6.QtGui import QTransform


@dataclass(frozen=True, slots=True)
class CanvasCoordinateMapper:
    """A snapshot of the current Qt scene-to-viewport transform."""

    viewport_transform: QTransform

    def world_to_screen(self, point: QPointF) -> QPointF:
        return self.viewport_transform.map(QPointF(point))

    def screen_to_world(self, point: QPointF) -> QPointF:
        inverse, invertible = self.viewport_transform.inverted()
        if not invertible:
            raise ValueError("The canvas viewport transform is not invertible.")
        return inverse.map(QPointF(point))

    def normalized_to_world(
        self,
        point: QPointF,
        viewport_size: QSize,
        bounds: tuple[float, float, float, float] = (0.06, 0.08, 0.88, 0.84),
    ) -> QPointF:
        """Map normalized camera coordinates into the same world used by mouse ink."""
        left, top, width, height = bounds
        screen_point = QPointF(
            (left + point.x() * width) * viewport_size.width(),
            (top + point.y() * height) * viewport_size.height(),
        )
        return self.screen_to_world(screen_point)
