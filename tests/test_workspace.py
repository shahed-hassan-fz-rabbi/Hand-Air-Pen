"""Offscreen UI and local project checks for the Likhio workspace."""

from __future__ import annotations

import os

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

import tempfile
import unittest
from pathlib import Path

from PySide6.QtCore import QEvent, QPoint, QPointF, Qt
from PySide6.QtGui import QColor, QKeyEvent, QMouseEvent, QUndoStack, QWheelEvent
from PySide6.QtWidgets import QApplication

from likhio.board import BoardScene, BoardTextItem, CanvasView, StrokeItem
from likhio.project import load_board, save_board
from likhio.workspace import LikhioWindow, create_application


class WorkspaceTests(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        cls.app = QApplication.instance() or create_application([])

    def test_theme_changes_do_not_change_board_paper_and_new_board_is_white(self):
        window = LikhioWindow()
        window._dirty = False
        self.assertEqual(window.workspace.scene.background_color.name(), "#ffffff")
        window.workspace.background_panel.set_color("#173C45")
        window._dirty = False
        window.change_theme("dark")
        self.assertEqual(window.workspace.scene.background_color.name(), "#173c45")
        window.change_theme("light")
        self.assertEqual(window.workspace.scene.background_color.name(), "#173c45")
        window.new_board()
        self.assertEqual(window.workspace.scene.background_color.name(), "#ffffff")
        window._dirty = False
        window.close()

    def test_project_round_trip_preserves_bengali_text_vector_ink_and_paper(self):
        source = BoardScene()
        source.background_color = __import__("PySide6.QtGui", fromlist=["QColor"]).QColor("#173C45")
        source.pattern = "graph"
        source.pattern_spacing = 32
        source.pattern_opacity = 0.4
        source.addItem(StrokeItem([QPointF(2, 3), QPointF(8, 11), QPointF(15, 14)],
                                  "#269C93", 5, 0.8))
        source.addItem(BoardTextItem("বাতাসে লিখিও।", QPointF(22, 30),
                                     "#FFFFFF", "Hind Siliguri", 20))
        with tempfile.TemporaryDirectory() as directory:
            path = save_board(Path(directory) / "lesson", "বাংলা পাঠ", source)
            target = BoardScene()
            title, items = load_board(path, target)
        self.assertEqual(title, "বাংলা পাঠ")
        self.assertEqual(target.background_color.name(), "#173c45")
        self.assertEqual(target.pattern, "graph")
        self.assertEqual(target.pattern_spacing, 32)
        self.assertAlmostEqual(target.pattern_opacity, 0.4)
        strokes = [item for item in items if isinstance(item, StrokeItem)]
        texts = [item for item in items if isinstance(item, BoardTextItem)]
        self.assertEqual(len(strokes), 1)
        self.assertEqual(len(strokes[0].points), 3)
        self.assertEqual(strokes[0].color.name(), "#269c93")
        self.assertEqual(len(texts), 1)
        self.assertEqual(texts[0].toPlainText(), "বাতাসে লিখিও।")
        self.assertEqual(texts[0].font_family, "Hind Siliguri")

    def test_text_card_background_and_width_survive_likhio_round_trip(self):
        with tempfile.TemporaryDirectory() as directory:
            source = BoardScene()
            source.addItem(BoardTextItem("A shared note", QPointF(12, 18), "#173C45",
                                         "Manrope", 20, "#FFFFE6A6", 260, 16))
            path = save_board(Path(directory) / "card.likhio", "Card test", source)
            restored = BoardScene()
            _, items = load_board(path, restored)

        self.assertEqual(len(items), 1)
        card = items[0]
        self.assertEqual(card.background_color.name(QColor.NameFormat.HexArgb), "#ffffe6a6")
        self.assertAlmostEqual(card.text_width, 260)
        self.assertAlmostEqual(card.padding, 16)

    def test_mouse_draw_and_undo_redo_keep_vector_stroke(self):
        scene = BoardScene()
        history = QUndoStack()
        view = CanvasView(scene, history)
        view.resize(640, 480)
        view.show()
        self.app.processEvents()
        point_a, point_b = QPointF(100, 120), QPointF(156, 166)
        viewport = view.viewport()
        press = QMouseEvent(QEvent.Type.MouseButtonPress, point_a, point_a,
                            Qt.MouseButton.LeftButton, Qt.MouseButton.LeftButton,
                            Qt.KeyboardModifier.NoModifier)
        move = QMouseEvent(QEvent.Type.MouseMove, point_b, point_b,
                           Qt.MouseButton.NoButton, Qt.MouseButton.LeftButton,
                           Qt.KeyboardModifier.NoModifier)
        release = QMouseEvent(QEvent.Type.MouseButtonRelease, point_b, point_b,
                              Qt.MouseButton.LeftButton, Qt.MouseButton.NoButton,
                              Qt.KeyboardModifier.NoModifier)
        QApplication.sendEvent(viewport, press)
        QApplication.sendEvent(viewport, move)
        QApplication.sendEvent(viewport, release)
        strokes = [item for item in scene.items() if isinstance(item, StrokeItem)]
        self.assertEqual(len(strokes), 1)
        self.assertGreaterEqual(len(strokes[0].points), 2)
        history.undo()
        self.assertFalse([item for item in scene.items() if isinstance(item, StrokeItem)])
        history.redo()
        self.assertTrue([item for item in scene.items() if isinstance(item, StrokeItem)])
        view.close()

    def test_world_screen_mapping_and_cursor_anchored_zoom(self):
        view = CanvasView(BoardScene(), QUndoStack())
        view.resize(720, 500)
        view.show()
        self.app.processEvents()
        world = QPointF(1723.25, -884.75)
        screen = view.world_to_screen(world)
        round_trip = view.screen_to_world(screen)
        self.assertAlmostEqual(round_trip.x(), world.x(), delta=0.01)
        self.assertAlmostEqual(round_trip.y(), world.y(), delta=0.01)

        anchor = QPointF(157.5, 203.5)
        world_under_anchor = view.screen_to_world(anchor)
        view.zoom_at(2.35, anchor)
        after_zoom = view.screen_to_world(anchor)
        self.assertAlmostEqual(after_zoom.x(), world_under_anchor.x(), delta=1.0)
        self.assertAlmostEqual(after_zoom.y(), world_under_anchor.y(), delta=1.0)
        view.close()

    def test_wheel_pan_and_space_drag_expand_the_world(self):
        scene = BoardScene()
        view = CanvasView(scene, QUndoStack())
        view.resize(720, 500)
        view.show()
        self.app.processEvents()
        initial_rect = scene.sceneRect()
        center = QPointF(view.viewport().width() / 2, view.viewport().height() / 2)
        start_world = view.screen_to_world(center)

        view.pan_by(QPointF(72000, -52000))
        after_pan = view.screen_to_world(center)
        self.assertAlmostEqual(after_pan.x(), start_world.x() - 72000, delta=2)
        self.assertAlmostEqual(after_pan.y(), start_world.y() + 52000, delta=2)
        self.assertLess(scene.sceneRect().left(), initial_rect.left())
        self.assertGreater(scene.sceneRect().bottom(), initial_rect.bottom())

        center = QPointF(view.viewport().width() / 2, view.viewport().height() / 2)
        start_world = view.screen_to_world(center)
        wheel = QWheelEvent(QPointF(180, 140), QPointF(180, 140), QPoint(0, 32), QPoint(0, 0),
                            Qt.MouseButton.NoButton, Qt.KeyboardModifier.NoModifier,
                            Qt.ScrollPhase.NoScrollPhase, False)
        view.wheelEvent(wheel)
        after_wheel = view.screen_to_world(center)
        self.assertGreater(after_wheel.y(), start_world.y())
        start_mouse_wheel = after_wheel
        mouse_wheel = QWheelEvent(QPointF(180, 140), QPointF(180, 140), QPoint(0, 0), QPoint(0, 120),
                                  Qt.MouseButton.NoButton, Qt.KeyboardModifier.NoModifier,
                                  Qt.ScrollPhase.NoScrollPhase, False)
        view.wheelEvent(mouse_wheel)
        self.assertGreater(view.screen_to_world(center).y(), start_mouse_wheel.y())

        space_down = QKeyEvent(QEvent.Type.KeyPress, Qt.Key.Key_Space,
                               Qt.KeyboardModifier.NoModifier)
        QApplication.sendEvent(view, space_down)
        drag_start = QPointF(180, 180)
        drag_end = QPointF(235, 205)
        drag_press = QMouseEvent(QEvent.Type.MouseButtonPress, drag_start, drag_start,
                                 Qt.MouseButton.LeftButton, Qt.MouseButton.LeftButton,
                                 Qt.KeyboardModifier.NoModifier)
        drag_move = QMouseEvent(QEvent.Type.MouseMove, drag_end, drag_end,
                                Qt.MouseButton.NoButton, Qt.MouseButton.LeftButton,
                                Qt.KeyboardModifier.NoModifier)
        drag_release = QMouseEvent(QEvent.Type.MouseButtonRelease, drag_end, drag_end,
                                   Qt.MouseButton.LeftButton, Qt.MouseButton.NoButton,
                                   Qt.KeyboardModifier.NoModifier)
        center = QPointF(view.viewport().width() / 2, view.viewport().height() / 2)
        center_before_drag = view.screen_to_world(center)
        QApplication.sendEvent(view.viewport(), drag_press)
        QApplication.sendEvent(view.viewport(), drag_move)
        QApplication.sendEvent(view.viewport(), drag_release)
        center_after_drag = view.screen_to_world(center)
        self.assertAlmostEqual(center_after_drag.x(), center_before_drag.x() - 55 / view.zoom_level,
                               delta=2)
        self.assertAlmostEqual(center_after_drag.y(), center_before_drag.y() - 25 / view.zoom_level,
                               delta=2)
        space_up = QKeyEvent(QEvent.Type.KeyRelease, Qt.Key.Key_Space,
                             Qt.KeyboardModifier.NoModifier)
        QApplication.sendEvent(view, space_up)
        self.assertFalse(view._space_pan)
        view.close()

    def test_air_coordinates_share_the_view_transform_at_each_zoom(self):
        view = CanvasView(BoardScene(), QUndoStack())
        view.resize(720, 500)
        view.show()
        self.app.processEvents()
        camera_center = view.coordinates.normalized_to_world(
            QPointF(0.5, 0.5), view.viewport().size()
        )
        screen_center = view.screen_to_world(QPointF(view.viewport().width() / 2,
                                                     view.viewport().height() / 2))
        self.assertAlmostEqual(camera_center.x(), screen_center.x(), delta=0.01)
        self.assertAlmostEqual(camera_center.y(), screen_center.y(), delta=0.01)
        view.pan_by(QPointF(-130, 87))
        view.zoom_at(3.0, QPointF(220, 140))
        mapped = view.coordinates.normalized_to_world(QPointF(0.25, 0.65), view.viewport().size())
        screen_point = QPointF(0.06 * view.viewport().width() + 0.25 * 0.88 * view.viewport().width(),
                               0.08 * view.viewport().height() + 0.65 * 0.84 * view.viewport().height())
        expected = view.screen_to_world(screen_point)
        self.assertAlmostEqual(mapped.x(), expected.x(), delta=0.01)
        self.assertAlmostEqual(mapped.y(), expected.y(), delta=0.01)

        anchor = QPointF(160, 110)
        world_before = view.screen_to_world(anchor)
        zoom_wheel = QWheelEvent(anchor, anchor, QPoint(0, 48), QPoint(0, 0),
                                 Qt.MouseButton.NoButton, Qt.KeyboardModifier.ControlModifier,
                                 Qt.ScrollPhase.NoScrollPhase, False)
        view.wheelEvent(zoom_wheel)
        world_after = view.screen_to_world(anchor)
        self.assertAlmostEqual(world_after.x(), world_before.x(), delta=1.0)
        self.assertAlmostEqual(world_after.y(), world_before.y(), delta=1.0)
        view.close()

    def test_png_and_pdf_export_render_canvas(self):
        window = LikhioWindow()
        window._dirty = False
        window.workspace.scene.addItem(StrokeItem([QPointF(0, 0), QPointF(70, 50)],
                                                  "#269C93", 4))
        with tempfile.TemporaryDirectory() as directory:
            png = Path(directory) / "board.png"
            pdf = Path(directory) / "board.pdf"
            window._render_export(png, "png", True)
            window._render_export(pdf, "pdf", True)
            self.assertGreater(png.stat().st_size, 500)
            self.assertGreater(pdf.stat().st_size, 500)
        window._dirty = False
        window.close()


if __name__ == "__main__":
    unittest.main()
