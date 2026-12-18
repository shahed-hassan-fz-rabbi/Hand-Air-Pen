"""Offscreen UI and local project checks for the Likhio workspace."""

from __future__ import annotations

import os
import json

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

import tempfile
import unittest
from pathlib import Path

from PySide6.QtCore import QEvent, QPoint, QPointF, Qt
from PySide6.QtGui import QColor, QKeyEvent, QMouseEvent, QUndoStack, QWheelEvent
from PySide6.QtWidgets import QApplication, QGraphicsItem

from likhio.board import BoardScene, BoardTextItem, CanvasView, ItemStateCommand, MoveItemsCommand, StrokeItem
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

    def test_editing_metadata_survives_likhio_round_trip(self):
        source = BoardScene()
        source.addItem(StrokeItem([QPointF(1.25, 2.5), QPointF(8.75, 9.5)],
                                  "#269C93", 3, rotation=17.5, locked=True,
                                  group_id="shared-group"))
        source.addItem(BoardTextItem("Shared note", QPointF(20.5, 30.25),
                                     rotation=-12.25, group_id="shared-group"))
        with tempfile.TemporaryDirectory() as directory:
            path = save_board(Path(directory) / "metadata.likhio", "Metadata", source)
            restored = BoardScene()
            _, items = load_board(path, restored)

        stroke = next(item for item in items if isinstance(item, StrokeItem))
        text = next(item for item in items if isinstance(item, BoardTextItem))
        self.assertEqual(stroke.serialise()["rotation"], 17.5)
        self.assertTrue(stroke.locked)
        self.assertFalse(stroke.flags() & QGraphicsItem.GraphicsItemFlag.ItemIsMovable)
        self.assertEqual(stroke.group_id, "shared-group")
        self.assertEqual(text.serialise()["rotation"], -12.25)
        self.assertEqual(text.group_id, "shared-group")

    def test_multi_object_move_is_one_undoable_desktop_command(self):
        scene = BoardScene()
        first = BoardTextItem("First", QPointF(10, 20))
        second = BoardTextItem("Second", QPointF(-4.5, 7.25))
        scene.addItem(first)
        scene.addItem(second)
        history = QUndoStack()
        history.push(MoveItemsCommand([
            (first, QPointF(10, 20), QPointF(18, 26)),
            (second, QPointF(-4.5, 7.25), QPointF(3.5, 13.25)),
        ]))
        self.assertEqual((first.pos().x(), first.pos().y()), (18, 26))
        self.assertEqual((second.pos().x(), second.pos().y()), (3.5, 13.25))
        history.undo()
        self.assertEqual((first.pos().x(), first.pos().y()), (10, 20))
        self.assertEqual((second.pos().x(), second.pos().y()), (-4.5, 7.25))
        history.redo()
        self.assertEqual((first.pos().x(), first.pos().y()), (18, 26))

    def test_desktop_context_edit_commands_are_undoable(self):
        scene = BoardScene()
        first = BoardTextItem("First", QPointF(10, 20))
        second = BoardTextItem("Second", QPointF(80, 20))
        scene.addItem(first)
        scene.addItem(second)
        history = QUndoStack()
        view = CanvasView(scene, history)
        view.set_tool("select")

        view._set_selected_group([first, second], "group-1", "Group selection")
        self.assertEqual((first.group_id, second.group_id), ("group-1", "group-1"))
        history.undo()
        self.assertIsNone(first.group_id)
        self.assertIsNone(second.group_id)
        history.redo()

        view._set_selected_state([first], "locked", True, "Lock selection")
        self.assertTrue(first.locked)
        self.assertFalse(first.flags() & QGraphicsItem.GraphicsItemFlag.ItemIsMovable)
        history.undo()
        self.assertFalse(first.locked)
        self.assertTrue(first.flags() & QGraphicsItem.GraphicsItemFlag.ItemIsMovable)

        old_layers = (first.zValue(), second.zValue())
        view._change_selected_layers([first, second], front=True)
        self.assertGreater(first.zValue(), old_layers[0])
        self.assertGreater(second.zValue(), old_layers[1])
        history.undo()
        self.assertEqual((first.zValue(), second.zValue()), old_layers)

        view._duplicate_items([first, second])
        self.assertEqual(len(view._document_items()), 4)
        history.undo()
        self.assertEqual(len(view._document_items()), 2)
        history.redo()
        self.assertEqual(len(view._document_items()), 4)
        view.close()

    def test_shared_browser_fixture_round_trips_through_desktop(self):
        fixture = Path(__file__).parent / "fixtures" / "shared-editing.likhio"
        expected = json.loads(fixture.read_text(encoding="utf-8"))
        scene = BoardScene()
        title, _ = load_board(fixture, scene)
        with tempfile.TemporaryDirectory() as directory:
            output = save_board(Path(directory) / "shared", title, scene)
            actual = json.loads(output.read_text(encoding="utf-8"))
        self.assertEqual(actual["title"], expected["title"])
        self.assertEqual(actual["board"], {
            **expected["board"],
            "background_color": expected["board"]["background_color"].lower(),
            "pattern_color": expected["board"]["pattern_color"].lower(),
        })
        self.assertEqual(len(actual["items"]), len(expected["items"]))
        for result, source in zip(actual["items"], expected["items"]):
            normalized = {key: (value.lower() if key in {"color", "background_color"} else value)
                          for key, value in source.items()}
            self.assertEqual({key: result.get(key) for key in source}, normalized)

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
