"""Offscreen UI and local project checks for the Likhio workspace."""

from __future__ import annotations

import os

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")

import tempfile
import unittest
from pathlib import Path

from PySide6.QtCore import QEvent, QPointF, Qt
from PySide6.QtGui import QMouseEvent, QUndoStack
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
