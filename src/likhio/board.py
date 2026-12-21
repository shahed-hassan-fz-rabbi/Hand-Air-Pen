"""Vector canvas, board patterns, real drawing tools, and undo commands."""

from __future__ import annotations

from math import atan2, cos, floor, hypot, pi, sin
from uuid import uuid4

from PySide6.QtCore import QPointF, QRectF, Qt, Signal
from PySide6.QtGui import QColor, QFont, QPainter, QPainterPath, QPen, QPolygonF, QUndoCommand, QUndoStack
from PySide6.QtWidgets import (
    QGraphicsItem, QGraphicsPathItem, QGraphicsScene, QGraphicsTextItem,
    QGraphicsView, QMenu,
)

from .coordinates import CanvasCoordinateMapper


def _qpoint(value: QPointF) -> tuple[float, float]:
    return value.x(), value.y()


class StrokeItem(QGraphicsPathItem):
    """An editable vector stroke or shape with portable point-based data."""

    def __init__(self, points: list[QPointF], color: str, width: float,
                 opacity: float = 1.0, kind: str = "stroke", smoothing: float = 0.65,
                 rotation: float = 0.0, locked: bool = False,
                 group_id: str | None = None, layer: float | None = None,
                 object_id: str | None = None):
        super().__init__()
        self.points = [QPointF(p) for p in points]
        self.color = QColor(color)
        self.width = float(width)
        self.opacity_value = float(opacity)
        self.kind = kind
        self.smoothing = min(1.0, max(0.0, float(smoothing)))
        self.rotation_degrees = float(rotation)
        self.locked = bool(locked)
        self.group_id = group_id
        self.layer = float(layer) if layer is not None else None
        self.object_id = object_id
        self.setOpacity(self.opacity_value)
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsSelectable, True)
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsMovable, not self.locked)
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemSendsGeometryChanges, True)
        self.setZValue(self.layer if self.layer is not None else 1)
        self.rebuild()
        self.setTransformOriginPoint(self.boundingRect().center())
        self.setRotation(self.rotation_degrees)

    def rebuild(self) -> None:
        path = QPainterPath()
        if not self.points:
            self.setPath(path)
            return
        if self.kind == "rectangle" and len(self.points) >= 2:
            path.addRect(QRectF(self.points[0], self.points[-1]).normalized())
        elif self.kind == "ellipse" and len(self.points) >= 2:
            path.addEllipse(QRectF(self.points[0], self.points[-1]).normalized())
        elif self.kind == "line" and len(self.points) >= 2:
            path.moveTo(self.points[0])
            path.lineTo(self.points[-1])
        else:
            path = self._smooth_path(self.points, self.smoothing)
        pen = QPen(self.color, self.width, Qt.PenStyle.SolidLine,
                   Qt.PenCapStyle.RoundCap, Qt.PenJoinStyle.RoundJoin)
        pen.setCosmetic(True)
        self.setPen(pen)
        self.setPath(path)

    @staticmethod
    def _smooth_path(points: list[QPointF], amount: float) -> QPainterPath:
        path = QPainterPath()
        if not points:
            return path
        path.moveTo(points[0])
        if len(points) == 1:
            path.lineTo(points[0] + QPointF(0.01, 0.01))
            return path
        for i in range(len(points) - 1):
            first, second = points[i], points[i + 1]
            if i == 0 or i + 2 >= len(points) or amount <= 0.001:
                path.lineTo(second)
                continue
            before, after = points[i - 1], points[i + 2]
            a1 = atan2(first.y() - before.y(), first.x() - before.x())
            a2 = atan2(second.y() - first.y(), second.x() - first.x())
            a3 = atan2(after.y() - second.y(), after.x() - second.x())
            turn1 = abs((a2 - a1 + pi) % (2 * pi) - pi)
            turn2 = abs((a3 - a2 + pi) % (2 * pi) - pi)
            if max(turn1, turn2) >= pi / 4:
                path.lineTo(second)
                continue
            tension = amount / 6.0
            c1 = QPointF(first.x() + (second.x() - before.x()) * tension,
                         first.y() + (second.y() - before.y()) * tension)
            c2 = QPointF(second.x() - (after.x() - first.x()) * tension,
                         second.y() - (after.y() - first.y()) * tension)
            path.cubicTo(c1, c2, second)
        return path

    def append_point(self, point: QPointF) -> None:
        self.points.append(QPointF(point))
        self.rebuild()

    def serialise(self) -> dict:
        record = {
            "type": self.kind,
            "points": [_qpoint(p) for p in self.points],
            "color": self.color.name(QColor.NameFormat.HexArgb),
            "width": self.width,
            "opacity": self.opacity_value,
            "smoothing": self.smoothing,
            "position": _qpoint(self.pos()),
            "layer": float(self.zValue()),
        }
        if self.rotation_degrees:
            record["rotation"] = self.rotation_degrees
        if self.locked:
            record["locked"] = True
        if self.group_id:
            record["group_id"] = self.group_id
        if self.object_id:
            record["id"] = self.object_id
        return record


class BoardTextItem(QGraphicsTextItem):
    """Movable board text with a compact JSON representation."""

    def __init__(self, text: str, position: QPointF, color: str = "#173C45",
                 font_family: str = "Manrope", font_size: int = 24,
                 background_color: str | None = None,
                 text_width: float | None = None, padding: float = 14.0,
                 rotation: float = 0.0, locked: bool = False,
                 group_id: str | None = None, layer: float | None = None,
                 object_id: str | None = None):
        super().__init__(text)
        self.text_color = QColor(color)
        self.font_family = font_family
        self.font_size = int(font_size)
        self.background_color = QColor(background_color) if background_color else None
        self.text_width = max(32.0, float(text_width)) if text_width is not None else None
        self.padding = min(96.0, max(0.0, float(padding)))
        self.rotation_degrees = float(rotation)
        self.locked = bool(locked)
        self.group_id = group_id
        self.layer = float(layer) if layer is not None else None
        self.object_id = object_id
        self.setDefaultTextColor(self.text_color)
        self.setFont(QFont(font_family, self.font_size))
        if self.background_color and self.background_color.isValid():
            self.document().setDocumentMargin(self.padding)
            if self.text_width is not None:
                self.setTextWidth(self.text_width)
        self.setPos(position)
        self.setTextInteractionFlags(Qt.TextInteractionFlag.NoTextInteraction)
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsSelectable, True)
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsMovable, not self.locked)
        self.setFlag(QGraphicsItem.GraphicsItemFlag.ItemSendsGeometryChanges, True)
        self.setZValue(self.layer if self.layer is not None else 2)
        self.setTransformOriginPoint(self.boundingRect().center())
        self.setRotation(self.rotation_degrees)

    def paint(self, painter: QPainter, option, widget=None) -> None:
        if self.background_color and self.background_color.isValid():
            painter.save()
            painter.setPen(Qt.PenStyle.NoPen)
            painter.setBrush(self.background_color)
            painter.drawRoundedRect(self.boundingRect(), 10, 10)
            painter.restore()
        super().paint(painter, option, widget)

    def serialise(self) -> dict:
        record = {
            "type": "text",
            "text": self.toPlainText(),
            "position": _qpoint(self.pos()),
            "color": self.text_color.name(QColor.NameFormat.HexArgb),
            "font_family": self.font_family,
            "font_size": self.font_size,
            "layer": float(self.zValue()),
        }
        if self.background_color and self.background_color.isValid():
            record["background_color"] = self.background_color.name(QColor.NameFormat.HexArgb)
            record["text_width"] = self.text_width or self.boundingRect().width()
            record["padding"] = self.padding
        if self.rotation_degrees:
            record["rotation"] = self.rotation_degrees
        if self.locked:
            record["locked"] = True
        if self.group_id:
            record["group_id"] = self.group_id
        if self.object_id:
            record["id"] = self.object_id
        return record


class BoardScene(QGraphicsScene):
    """World-space board; the paper pattern lives below ink items."""

    def __init__(self, parent=None):
        super().__init__(parent)
        # This is the starting extent, not a page boundary. CanvasView grows it
        # around the visible world area as the user pans or zooms outward.
        self.setSceneRect(-50000, -50000, 100000, 100000)
        self.setItemIndexMethod(QGraphicsScene.ItemIndexMethod.BspTreeIndex)
        self.setBspTreeDepth(12)
        self.background_color = QColor("#FFFFFF")
        self.pattern = "plain"
        self.pattern_color = QColor("#DFE9E9")
        self.pattern_opacity = 0.75
        self.pattern_spacing = 24
        self.draw_background = True

    def set_board_background(self, color: str, pattern: str | None = None) -> None:
        self.background_color = QColor(color)
        if pattern is not None:
            self.pattern = pattern
        self.update()

    def drawBackground(self, painter: QPainter, rect: QRectF) -> None:  # noqa: N802 - Qt API
        if not self.draw_background:
            return
        painter.save()
        painter.fillRect(rect, self.background_color)
        if self.pattern == "plain":
            painter.restore()
            return
        scale = max(abs(painter.worldTransform().m11()), 0.015)
        color = QColor(self.pattern_color)
        color.setAlphaF(min(1.0, max(0.0, self.pattern_opacity)))
        pen = QPen(color, 1.0 / scale)
        pen.setCosmetic(True)
        painter.setPen(pen)
        base = float(max(4, self.pattern_spacing))
        spacing = max(base, 10.0 / scale)
        if self.pattern == "large-grid":
            spacing *= 4
        x0 = floor(rect.left() / spacing) * spacing
        y0 = floor(rect.top() / spacing) * spacing
        x_count = min(2500, int((rect.right() - x0) / spacing) + 2)
        y_count = min(2500, int((rect.bottom() - y0) / spacing) + 2)
        if self.pattern == "dots":
            points = [QPointF(x0 + x * spacing, y0 + y * spacing)
                      for x in range(x_count) for y in range(y_count)]
            painter.drawPoints(QPolygonF(points))
        elif self.pattern == "isometric":
            lines = []
            diagonal = spacing * 0.8660254
            for x in range(x_count + y_count):
                x_value = x0 + x * spacing
                lines.append((QPointF(x_value, rect.top()), QPointF(x_value, rect.bottom())))
            for y in range(y_count + x_count):
                y_value = y0 + y * diagonal
                lines.append((QPointF(rect.left(), y_value),
                              QPointF(rect.right(), y_value - (rect.right() - rect.left()) * 0.57735)))
                lines.append((QPointF(rect.left(), y_value),
                              QPointF(rect.right(), y_value + (rect.right() - rect.left()) * 0.57735)))
            painter.drawLines([line for pair in lines for line in pair])
        else:
            lines = []
            for i in range(x_count):
                x = x0 + i * spacing
                if self.pattern in ("small-grid", "graph", "math"):
                    lines.append((QPointF(x, rect.top()), QPointF(x, rect.bottom())))
            for i in range(y_count):
                y = y0 + i * spacing
                if self.pattern in ("small-grid", "large-grid", "graph", "math", "ruled"):
                    lines.append((QPointF(rect.left(), y), QPointF(rect.right(), y)))
            painter.drawLines([line for pair in lines for line in pair])
            if self.pattern in ("graph", "math"):
                major = QPen(color, 1.5 / scale if self.pattern == "math" else 1.2 / scale)
                major.setCosmetic(True)
                painter.setPen(major)
                major_spacing = spacing * 5
                x = floor(rect.left() / major_spacing) * major_spacing
                while x <= rect.right():
                    painter.drawLine(QPointF(x, rect.top()), QPointF(x, rect.bottom()))
                    x += major_spacing
                y = floor(rect.top() / major_spacing) * major_spacing
                while y <= rect.bottom():
                    painter.drawLine(QPointF(rect.left(), y), QPointF(rect.right(), y))
                    y += major_spacing
        painter.restore()


class AddItemCommand(QUndoCommand):
    def __init__(self, scene: BoardScene, item: QGraphicsItem, label: str = "Add ink"):
        super().__init__(label)
        self.scene = scene
        self.item = item

    def redo(self) -> None:
        if self.item.scene() is None:
            self.scene.addItem(self.item)

    def undo(self) -> None:
        if self.item.scene() is self.scene:
            self.scene.removeItem(self.item)


class DeleteItemCommand(QUndoCommand):
    def __init__(self, scene: BoardScene, item: QGraphicsItem):
        super().__init__("Erase ink")
        self.scene = scene
        self.item = item

    def redo(self) -> None:
        if self.item.scene() is self.scene:
            self.scene.removeItem(self.item)

    def undo(self) -> None:
        if self.item.scene() is None:
            self.scene.addItem(self.item)


class DeleteItemsCommand(QUndoCommand):
    def __init__(self, scene: BoardScene, items: list[QGraphicsItem]):
        super().__init__("Delete selection")
        self.scene = scene
        self.items = list(items)

    def redo(self) -> None:
        for item in self.items:
            if item.scene() is self.scene:
                self.scene.removeItem(item)

    def undo(self) -> None:
        for item in self.items:
            if item.scene() is None:
                self.scene.addItem(item)


class MoveItemCommand(QUndoCommand):
    def __init__(self, item: QGraphicsItem, old_pos: QPointF, new_pos: QPointF):
        super().__init__("Move selection")
        self.item, self.old_pos, self.new_pos = item, QPointF(old_pos), QPointF(new_pos)

    def redo(self) -> None:
        self.item.setPos(self.new_pos)

    def undo(self) -> None:
        self.item.setPos(self.old_pos)


class MoveItemsCommand(QUndoCommand):
    """Undo a single drag that moved several selected vector objects."""

    def __init__(self, moves: list[tuple[QGraphicsItem, QPointF, QPointF]]):
        super().__init__("Move selection")
        self.moves = [(item, QPointF(old), QPointF(new)) for item, old, new in moves]

    def redo(self) -> None:
        for item, _old, new in self.moves:
            item.setPos(new)

    def undo(self) -> None:
        for item, old, _new in self.moves:
            item.setPos(old)


class ItemStateCommand(QUndoCommand):
    """Undoable lock, group, and layer changes for a selected set."""

    def __init__(self, view: "CanvasView", states: list[tuple[QGraphicsItem, dict, dict]], label: str):
        super().__init__(label)
        self.view = view
        self.states = [(item, dict(old), dict(new)) for item, old, new in states]

    def _apply(self, state_index: int) -> None:
        for item, old, new in self.states:
            state = (new, old)[state_index]
            if "locked" in state:
                item.locked = state["locked"]
                item.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsMovable,
                             self.view.tool == "select" and not state["locked"])
            if "group_id" in state:
                item.group_id = state["group_id"]
            if "layer" in state:
                item.layer = state["layer"]
                item.setZValue(state["layer"])

    def redo(self) -> None:
        self._apply(0)

    def undo(self) -> None:
        self._apply(1)


class CanvasView(QGraphicsView):
    """Canvas interaction layer with drawing, shape tools, pan, and selection."""

    changed = Signal()
    zoomChanged = Signal(float)  # noqa: N815 - Qt signal naming
    textRequested = Signal(QPointF)  # noqa: N815
    pointerMoved = Signal(QPointF)  # noqa: N815

    DRAW_TOOLS = {"pen", "pencil", "highlighter", "rectangle", "ellipse", "line"}

    def __init__(self, scene: BoardScene, undo_stack: QUndoStack, parent=None):
        super().__init__(scene, parent)
        self.board_scene = scene
        self.undo_stack = undo_stack
        self.tool = "pen"
        self.ink_color = QColor("#173C45")
        self.ink_width = 4.0
        self.ink_opacity = 1.0
        self.smoothing = 0.65
        self._active_item: StrokeItem | None = None
        self._active_start = QPointF()
        self._panning = False
        self._space_pan = False
        self._pan_origin = QPointF()
        self._move_before: dict[QGraphicsItem, QPointF] = {}
        self._erased: set[int] = set()
        self.setFrameShape(QGraphicsView.Shape.NoFrame)
        self.setRenderHints(QPainter.RenderHint.Antialiasing |
                            QPainter.RenderHint.TextAntialiasing |
                            QPainter.RenderHint.SmoothPixmapTransform)
        self.setViewportUpdateMode(QGraphicsView.ViewportUpdateMode.MinimalViewportUpdate)
        self.setTransformationAnchor(QGraphicsView.ViewportAnchor.AnchorUnderMouse)
        self.setResizeAnchor(QGraphicsView.ViewportAnchor.AnchorViewCenter)
        self.setHorizontalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.setVerticalScrollBarPolicy(Qt.ScrollBarPolicy.ScrollBarAlwaysOff)
        self.setBackgroundBrush(Qt.GlobalColor.white)
        self.setMouseTracking(True)
        self.viewport().setMouseTracking(True)
        self.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
        self.setCursor(Qt.CursorShape.CrossCursor)
        self.centerOn(0, 0)

    @property
    def zoom_level(self) -> float:
        return self.transform().m11()

    @property
    def coordinates(self) -> CanvasCoordinateMapper:
        """Return a fresh conversion adapter for the active view transform."""
        return CanvasCoordinateMapper(self.viewportTransform())

    def world_to_screen(self, point: QPointF) -> QPointF:
        return self.coordinates.world_to_screen(point)

    def screen_to_world(self, point: QPointF) -> QPointF:
        return self.coordinates.screen_to_world(point)

    def _viewport_center(self) -> QPointF:
        return QPointF(self.viewport().width() / 2.0, self.viewport().height() / 2.0)

    def _ensure_scene_area(self, center: QPointF, zoom: float) -> None:
        """Grow the indexed scene beyond the viewport instead of exposing an edge."""
        width = max(1, self.viewport().width()) / max(0.001, zoom)
        height = max(1, self.viewport().height()) / max(0.001, zoom)
        half_width, half_height = width / 2.0, height / 2.0
        visible = QRectF(center.x() - half_width, center.y() - half_height,
                         width, height)
        margin_x = max(1000.0, width * 2.0)
        margin_y = max(1000.0, height * 2.0)
        required = visible.adjusted(-margin_x, -margin_y, margin_x, margin_y)
        current = self.board_scene.sceneRect()
        if not current.contains(required):
            self.board_scene.setSceneRect(current.united(required))

    def set_tool(self, tool: str) -> None:
        self.tool = tool
        self._erased.clear()
        selectable = tool == "select"
        for item in self.board_scene.items():
            if item.flags() & QGraphicsItem.GraphicsItemFlag.ItemIsSelectable:
                item.setFlag(QGraphicsItem.GraphicsItemFlag.ItemIsMovable,
                             selectable and not getattr(item, "locked", False))
        self.setDragMode(QGraphicsView.DragMode.RubberBandDrag if selectable else
                         QGraphicsView.DragMode.NoDrag)
        self.setCursor({
            "select": Qt.CursorShape.ArrowCursor,
            "hand": Qt.CursorShape.OpenHandCursor,
            "eraser": Qt.CursorShape.PointingHandCursor,
            "text": Qt.CursorShape.IBeamCursor,
        }.get(tool, Qt.CursorShape.CrossCursor))

    def set_ink_style(self, color: str | None = None, width: float | None = None,
                      opacity: float | None = None, smoothing: float | None = None) -> None:
        if color is not None:
            self.ink_color = QColor(color)
        if width is not None:
            self.ink_width = max(1.0, float(width))
        if opacity is not None:
            self.ink_opacity = min(1.0, max(0.05, float(opacity)))
        if smoothing is not None:
            self.smoothing = min(1.0, max(0.0, float(smoothing)))

    def add_item(self, item: QGraphicsItem, label: str = "Add ink") -> None:
        self.undo_stack.push(AddItemCommand(self.board_scene, item, label))
        self.changed.emit()

    def set_zoom(self, value: float) -> None:
        self.zoom_at(value, self._viewport_center())

    def zoom_by(self, factor: float, screen_point: QPointF | None = None) -> None:
        anchor = self._viewport_center() if screen_point is None else screen_point
        self.zoom_at(self.zoom_level * factor, anchor)

    def zoom_at(self, value: float, screen_point: QPointF) -> None:
        """Set zoom while keeping the world point under a viewport position fixed."""
        target = min(4.0, max(0.25, float(value)))
        current = self.zoom_level
        if abs(target - current) < 1e-9:
            self.zoomChanged.emit(current)
            return
        anchor = QPointF(screen_point)
        center_screen = self._viewport_center()
        center_world = self.screen_to_world(center_screen)
        anchor_world = self.screen_to_world(anchor)
        new_center = anchor_world - (anchor_world - center_world) * (current / target)

        self.resetTransform()
        self.scale(target, target)
        self._ensure_scene_area(new_center, target)
        self.centerOn(new_center)
        self.zoomChanged.emit(self.zoom_level)

    def pan_by(self, screen_delta: QPointF) -> None:
        """Pan in viewport pixels and expand the world before reaching an edge."""
        if abs(screen_delta.x()) < 0.01 and abs(screen_delta.y()) < 0.01:
            return
        center = self.screen_to_world(self._viewport_center())
        target = center - QPointF(screen_delta.x() / self.zoom_level,
                                  screen_delta.y() / self.zoom_level)
        self._ensure_scene_area(target, self.zoom_level)
        self.centerOn(target)

    def fit_content(self) -> None:
        bounds = QRectF()
        for item in self.board_scene.items():
            if isinstance(item, (StrokeItem, BoardTextItem)):
                item_bounds = item.sceneBoundingRect()
                bounds = item_bounds if bounds.isNull() else bounds.united(item_bounds)
        if bounds.isNull() or bounds.width() < 1 or bounds.height() < 1:
            target, center = 1.0, QPointF(0, 0)
        else:
            bounds.adjust(-48, -48, 48, 48)
            target = min(4.0, max(0.25, min(
                self.viewport().width() / max(1.0, bounds.width()),
                self.viewport().height() / max(1.0, bounds.height()),
            )))
            center = bounds.center()
        self.resetTransform()
        self.scale(target, target)
        self._ensure_scene_area(center, target)
        self.centerOn(center)
        self.zoomChanged.emit(self.zoom_level)

    def mousePressEvent(self, event) -> None:  # noqa: N802 - Qt API
        self.setFocus(Qt.FocusReason.MouseFocusReason)
        scene_pos = self.screen_to_world(event.position())
        self.pointerMoved.emit(scene_pos)
        if event.button() == Qt.MouseButton.MiddleButton or (
            event.button() == Qt.MouseButton.LeftButton and
            (self.tool == "hand" or self._space_pan)
        ):
            self._panning = True
            self._pan_origin = event.position()
            self.setCursor(Qt.CursorShape.ClosedHandCursor)
            event.accept()
            return
        if event.button() != Qt.MouseButton.LeftButton:
            super().mousePressEvent(event)
            return
        if self.tool == "select":
            hit = self.itemAt(event.position().toPoint())
            if isinstance(hit, (StrokeItem, BoardTextItem)) and hit.group_id:
                if not hit.isSelected() and not event.modifiers() & Qt.KeyboardModifier.ShiftModifier:
                    self.board_scene.clearSelection()
                for item in self._document_items():
                    if item.group_id == hit.group_id:
                        item.setSelected(True)
            self._move_before = {
                item: QPointF(item.pos())
                for item in self.board_scene.selectedItems()
                if isinstance(item, (StrokeItem, BoardTextItem))
            }
            super().mousePressEvent(event)
            self._move_before = {
                item: QPointF(item.pos())
                for item in self.board_scene.selectedItems()
                if isinstance(item, (StrokeItem, BoardTextItem))
            }
            return
        if self.tool == "text":
            self.textRequested.emit(scene_pos)
            event.accept()
            return
        if self.tool == "eraser":
            self._erased.clear()
            self._erase_at(scene_pos)
            event.accept()
            return
        if self.tool not in self.DRAW_TOOLS:
            super().mousePressEvent(event)
            return
        self._active_start = QPointF(scene_pos)
        color = QColor(self.ink_color)
        width = self.ink_width
        opacity = self.ink_opacity
        kind = "stroke"
        if self.tool == "pencil":
            color.setAlphaF(color.alphaF() * 0.70)
            width = max(1.0, width * 0.8)
            opacity *= 0.78
        elif self.tool == "highlighter":
            width = max(8.0, width * 3.2)
            opacity *= 0.27
        elif self.tool in ("rectangle", "ellipse", "line"):
            kind = self.tool
        self._active_item = StrokeItem([scene_pos], color.name(QColor.NameFormat.HexArgb),
                                       width, opacity, kind, self.smoothing)
        self.board_scene.addItem(self._active_item)
        event.accept()

    def mouseMoveEvent(self, event) -> None:  # noqa: N802 - Qt API
        scene_pos = self.screen_to_world(event.position())
        self.pointerMoved.emit(scene_pos)
        if self._panning:
            current = event.position()
            delta = current - self._pan_origin
            self._pan_origin = current
            self.pan_by(delta)
            event.accept()
            return
        if self.tool == "eraser" and event.buttons() & Qt.MouseButton.LeftButton:
            self._erase_at(scene_pos)
            event.accept()
            return
        if self._active_item is not None and event.buttons() & Qt.MouseButton.LeftButton:
            if self._active_item.kind in ("rectangle", "ellipse", "line"):
                self._active_item.points = [self._active_start, scene_pos]
                self._active_item.rebuild()
            elif hypot(scene_pos.x() - self._active_item.points[-1].x(),
                       scene_pos.y() - self._active_item.points[-1].y()) >= 0.7:
                self._active_item.append_point(scene_pos)
            event.accept()
            return
        super().mouseMoveEvent(event)

    def mouseReleaseEvent(self, event) -> None:  # noqa: N802 - Qt API
        if self._panning and event.button() in (Qt.MouseButton.LeftButton, Qt.MouseButton.MiddleButton):
            self._panning = False
            self.setCursor(self._cursor_for_tool())
            event.accept()
            return
        if self.tool == "select":
            super().mouseReleaseEvent(event)
            moves = [
                (item, before, QPointF(item.pos()))
                for item, before in self._move_before.items()
                if item.scene() is self.board_scene and item.pos() != before
            ]
            self._move_before.clear()
            if moves:
                self.undo_stack.push(MoveItemsCommand(moves))
                self.changed.emit()
            return
        if self._active_item is not None:
            item, self._active_item = self._active_item, None
            if item.kind in ("rectangle", "ellipse", "line"):
                item.points = [self._active_start, self.screen_to_world(event.position())]
                item.rebuild()
            if item.scene() is self.board_scene:
                self.board_scene.removeItem(item)
            self.add_item(item, "Add shape" if item.kind != "stroke" else "Add stroke")
            event.accept()
            return
        if self.tool == "eraser":
            self.changed.emit()
        super().mouseReleaseEvent(event)

    def wheelEvent(self, event) -> None:  # noqa: N802 - Qt API
        pixel_delta = event.pixelDelta()
        angle_delta = event.angleDelta()
        if pixel_delta.isNull():
            delta_x = angle_delta.x() * 0.4
            delta_y = angle_delta.y() * 0.4
        else:
            delta_x = float(pixel_delta.x())
            delta_y = float(pixel_delta.y())
        if event.modifiers() & Qt.KeyboardModifier.ControlModifier:
            if abs(delta_y) > 0.01:
                self.zoom_by(2.0 ** (delta_y / 320.0), event.position())
            event.accept()
            return
        if event.modifiers() & Qt.KeyboardModifier.ShiftModifier and abs(delta_x) < 0.01:
            delta_x, delta_y = delta_y, 0.0
        self.pan_by(QPointF(-delta_x, -delta_y))
        event.accept()

    def _cursor_for_tool(self) -> Qt.CursorShape:
        return {
            "select": Qt.CursorShape.ArrowCursor,
            "hand": Qt.CursorShape.OpenHandCursor,
            "eraser": Qt.CursorShape.PointingHandCursor,
            "text": Qt.CursorShape.IBeamCursor,
        }.get(self.tool, Qt.CursorShape.CrossCursor)

    def keyPressEvent(self, event) -> None:  # noqa: N802 - Qt API
        if event.key() == Qt.Key.Key_Space and not event.isAutoRepeat():
            self._space_pan = True
            self.setCursor(Qt.CursorShape.OpenHandCursor)
            event.accept()
            return
        super().keyPressEvent(event)

    def keyReleaseEvent(self, event) -> None:  # noqa: N802 - Qt API
        if event.key() == Qt.Key.Key_Space and not event.isAutoRepeat():
            self._space_pan = False
            if not self._panning:
                self.setCursor(self._cursor_for_tool())
            event.accept()
            return
        super().keyReleaseEvent(event)

    def contextMenuEvent(self, event) -> None:  # noqa: N802 - Qt API
        if self.tool != "select":
            super().contextMenuEvent(event)
            return
        hit = self.itemAt(event.pos())
        if isinstance(hit, (StrokeItem, BoardTextItem)) and not hit.isSelected():
            self.board_scene.clearSelection()
            hit.setSelected(True)
        selected = [item for item in self.board_scene.selectedItems()
                    if isinstance(item, (StrokeItem, BoardTextItem))]
        if not selected:
            super().contextMenuEvent(event)
            return

        menu = QMenu(self)
        duplicate = menu.addAction("Duplicate")
        group_ids = {item.group_id for item in selected}
        if len(selected) > 1:
            group_action = menu.addAction("Ungroup" if len(group_ids) == 1 and None not in group_ids else "Group")
        else:
            group_action = menu.addAction("Ungroup" if selected[0].group_id else "Group")
        locked = all(item.locked for item in selected)
        lock_action = menu.addAction("Unlock" if locked else "Lock")
        menu.addSeparator()
        front_action = menu.addAction("Bring to front")
        back_action = menu.addAction("Send to back")
        menu.addSeparator()
        delete_action = menu.addAction("Delete")
        chosen = menu.exec(event.globalPos())
        if chosen is duplicate:
            self._duplicate_items(selected)
        elif chosen is group_action:
            self._set_selected_group(selected, None if all(item.group_id for item in selected) and len(group_ids) == 1 else uuid4().hex,
                                     "Ungroup selection" if all(item.group_id for item in selected) and len(group_ids) == 1 else "Group selection")
        elif chosen is lock_action:
            self._set_selected_state(selected, "locked", not locked, "Unlock selection" if locked else "Lock selection")
        elif chosen is front_action:
            self._change_selected_layers(selected, front=True)
        elif chosen is back_action:
            self._change_selected_layers(selected, front=False)
        elif chosen is delete_action:
            self.undo_stack.push(DeleteItemsCommand(self.board_scene, selected))
            self.changed.emit()
        event.accept()

    def _document_items(self) -> list[StrokeItem | BoardTextItem]:
        return [item for item in self.board_scene.items()
                if isinstance(item, (StrokeItem, BoardTextItem))]

    def _set_selected_state(self, items: list[QGraphicsItem], key: str, value, label: str) -> None:
        states = [(item, {key: getattr(item, key)}, {key: value}) for item in items]
        self.undo_stack.push(ItemStateCommand(self, states, label))
        self.changed.emit()

    def _set_selected_group(self, items: list[QGraphicsItem], group_id: str | None, label: str) -> None:
        self._set_selected_state(items, "group_id", group_id, label)

    def _change_selected_layers(self, items: list[QGraphicsItem], front: bool) -> None:
        layers = [item.zValue() for item in self._document_items()]
        edge = max(layers, default=0.0) if front else min(layers, default=0.0)
        ordered = sorted(items, key=lambda item: item.zValue())
        if not front:
            ordered.reverse()
        states = []
        for offset, item in enumerate(ordered, start=1):
            old = float(item.zValue())
            new = edge + offset if front else edge - offset
            states.append((item, {"layer": old}, {"layer": new}))
        self.undo_stack.push(ItemStateCommand(self, states, "Change layer order"))
        self.changed.emit()

    def _duplicate_items(self, items: list[QGraphicsItem]) -> None:
        self.undo_stack.beginMacro("Duplicate selection")
        duplicates: list[QGraphicsItem] = []
        for item in items:
            offset = QPointF(24, 24)
            if isinstance(item, StrokeItem):
                clone = StrokeItem(item.points, item.color.name(QColor.NameFormat.HexArgb),
                                   item.width, item.opacity_value, item.kind, item.smoothing,
                                   item.rotation_degrees, False, None, item.zValue())
                clone.setPos(item.pos() + offset)
            else:
                clone = BoardTextItem(item.toPlainText(), item.pos() + offset,
                                      item.text_color.name(QColor.NameFormat.HexArgb),
                                      item.font_family, item.font_size,
                                      item.background_color.name(QColor.NameFormat.HexArgb) if item.background_color else None,
                                      item.text_width, item.padding, item.rotation_degrees,
                                      False, None, item.zValue())
            self.undo_stack.push(AddItemCommand(self.board_scene, clone, "Duplicate object"))
            duplicates.append(clone)
        self.undo_stack.endMacro()
        self.board_scene.clearSelection()
        for item in duplicates:
            item.setSelected(True)
        if duplicates:
            self.changed.emit()

    def focusOutEvent(self, event) -> None:  # noqa: N802 - Qt API
        self._space_pan = False
        if not self._panning:
            self.setCursor(self._cursor_for_tool())
        super().focusOutEvent(event)

    def resizeEvent(self, event) -> None:  # noqa: N802 - Qt API
        super().resizeEvent(event)
        if hasattr(self, "board_scene"):
            center = self.screen_to_world(self._viewport_center())
            self._ensure_scene_area(center, self.zoom_level)
            self.centerOn(center)

    def _erase_at(self, scene_pos: QPointF) -> None:
        radius = max(7.0, self.ink_width * 2)
        area = QRectF(scene_pos.x() - radius, scene_pos.y() - radius,
                      radius * 2, radius * 2)
        for item in self.board_scene.items(area):
            if not isinstance(item, (StrokeItem, BoardTextItem)) or id(item) in self._erased:
                continue
            if isinstance(item, StrokeItem):
                if not item.shape().intersects(item.mapFromScene(area)):
                    continue
                if item.kind != "stroke" and not item.shape().contains(item.mapFromScene(scene_pos)):
                    continue
            self._erased.add(id(item))
            self.undo_stack.push(DeleteItemCommand(self.board_scene, item))
            self.changed.emit()
