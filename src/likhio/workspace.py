"""Likhio Board's canvas-first Windows workspace and real desktop actions."""

from __future__ import annotations

import sys
from datetime import datetime
from pathlib import Path

from PySide6.QtCore import QPoint, QPointF, QRectF, QSize, Qt, QSettings, QTimer, Signal
from PySide6.QtGui import (
    QAction, QColor, QFont, QFontDatabase, QIcon, QImage, QKeySequence, QPainter, QPen,
    QPageLayout, QPageSize, QPdfWriter, QPixmap, QShortcut, QUndoStack,
)
from PySide6.QtWidgets import (
    QApplication, QButtonGroup, QCheckBox, QColorDialog, QDialog, QDialogButtonBox,
    QFileDialog, QFrame, QGraphicsDropShadowEffect, QGraphicsEllipseItem,
    QGraphicsItem, QGraphicsTextItem, QGridLayout, QHBoxLayout, QLabel, QLineEdit, QMainWindow,
    QMenu, QMessageBox, QPushButton, QSlider, QSizeGrip, QSpinBox, QToolButton,
    QVBoxLayout, QWidget, QInputDialog,
)

from airpen.calibration import CalibrationSession
from airpen.engine import InkEventType
from airpen.models import Point

from .board import (
    AddItemCommand, BoardScene, BoardTextItem, CanvasView, DeleteItemCommand,
    MoveItemCommand, StrokeItem,
)
from .camera import CameraWorker, calibration_path, default_model_path
from .icons import icon
from .project import PROJECT_SUFFIX, load_board, save_board
from .tokens import BOARD_COLORS, DARK, DEFAULT_BOARD, INK_PALETTE, LIGHT, PATTERNS, stylesheet


STRINGS = {
    "en": {
        "title": "Likhio Board", "untitled": "Untitled Board", "saved": "Saved",
        "saving": "Saving…", "start_air": "Start Air Pen", "stop_air": "Stop Air Pen",
        "present": "Presentation", "export": "Export", "settings": "Settings",
        "camera_off": "Camera off", "hand_wait": "Hand not detected",
        "hand_detected": "Hand detected", "writing": "Writing", "hovering": "Hovering",
        "erasing": "Erasing", "paused": "Paused", "tracking_lost": "Tracking lost",
        "select": "Select tool", "hand": "Hand / pan tool", "pen": "Pen",
        "pencil": "Pencil", "highlighter": "Highlighter", "eraser": "Eraser",
        "text": "Text", "rectangle": "Rectangle", "ellipse": "Ellipse", "line": "Line",
        "new": "New board", "open": "Open board…", "save": "Save board",
        "save_as": "Save as…", "export_png": "Export PNG…",
        "export_transparent": "Export transparent PNG…", "export_pdf": "Export PDF…",
        "background": "Board background", "light": "Light appearance",
        "dark": "Dark appearance", "english": "English", "bengali": "বাংলা",
        "language": "Language", "appearance": "Appearance", "camera_settings": "Camera settings…",
        "about": "About Likhio", "calibrate": "Calibrate writing area",
        "camera_ready": "Camera ready", "no_camera": "Camera off",
        "background_title": "Board background", "background_color": "Color",
        "pattern": "Pattern", "spacing": "Spacing", "pattern_opacity": "Pattern opacity",
        "custom_color": "Custom color…", "size": "Size", "opacity": "Opacity",
        "zoom": "Zoom", "fit": "Fit content", "fit_tooltip": "Fit board content",
        "new_unsaved": "This board has unsaved changes. Save them before starting a new board?",
        "open_unsaved": "This board has unsaved changes. Save them before opening another board?",
        "text_prompt": "Type on your board", "camera_model_missing": "Hand model not found",
        "calibration_title": "Writing area calibration", "capture": "Capture this area",
        "calibration_intro": "Move your hand through the writing area in four broad corners. Hold each position steady while it samples.",
        "calibration_corners": ("Top left", "Top right", "Bottom right", "Bottom left"),
        "calibrating": "Sampling hand position…", "calibration_retry": "No steady hand sample yet. Hold the index fingertip in position and capture again.",
        "calibration_done": "Writing area saved on this device.",
        "camera_error_title": "Air Pen could not start", "write_error": "Could not save this board",
        "open_error": "Could not open this board", "export_error": "Could not export this board",
        "about_text": "Likhio Board is an offline-first air-writing and whiteboard prototype. Camera frames are processed on this device and are not recorded or uploaded.",
        "color": "Ink color", "pen_width": "Stroke width", "smoothness": "Stroke smoothing",
        "smooth_short": "Smooth", "smoothing_settings": "Ink smoothing…",
        "settings_tooltip": "Settings and appearance", "save_tooltip": "Save board (Ctrl+S)",
        "undo_tooltip": "Undo (Ctrl+Z)", "redo_tooltip": "Redo (Ctrl+Y)",
        "air_tooltip": "Start or stop local hand tracking (A)",
        "present_tooltip": "Toggle presentation mode (F11)",
        "menu_tooltip": "Board menu", "theme_tooltip": "Change app appearance",
        "erase_hint": "Erase strokes or text", "press_space": "Hold Space and drag to pan",
        "saved_local": "Saved on this device", "camera_on": "Camera on",
        "confidence": "Hand confidence", "model_error": "Camera dependencies could not load. Rebuild the app or reinstall its bundled runtime.",
    },
    "bn": {
        "title": "Likhio Board", "untitled": "নামহীন বোর্ড", "saved": "সংরক্ষিত",
        "saving": "সংরক্ষণ হচ্ছে…", "start_air": "এয়ার পেন চালু", "stop_air": "এয়ার পেন বন্ধ",
        "present": "প্রেজেন্টেশন", "export": "এক্সপোর্ট", "settings": "সেটিংস",
        "camera_off": "ক্যামেরা বন্ধ", "hand_wait": "হাত শনাক্ত হয়নি",
        "hand_detected": "হাত শনাক্ত হয়েছে", "writing": "লেখা হচ্ছে", "hovering": "হোভার",
        "erasing": "মোছা হচ্ছে", "paused": "বিরতি", "tracking_lost": "ট্র্যাকিং বন্ধ",
        "select": "নির্বাচন", "hand": "হাত / প্যান", "pen": "কলম",
        "pencil": "পেন্সিল", "highlighter": "হাইলাইটার", "eraser": "মোছা",
        "text": "লেখা", "rectangle": "আয়তক্ষেত্র", "ellipse": "বৃত্ত", "line": "রেখা",
        "new": "নতুন বোর্ড", "open": "বোর্ড খুলুন…", "save": "বোর্ড সংরক্ষণ",
        "save_as": "নাম দিয়ে সংরক্ষণ…", "export_png": "PNG এক্সপোর্ট…",
        "export_transparent": "স্বচ্ছ PNG এক্সপোর্ট…", "export_pdf": "PDF এক্সপোর্ট…",
        "background": "বোর্ডের পটভূমি", "light": "হালকা থিম", "dark": "গাঢ় থিম",
        "english": "English", "bengali": "বাংলা", "language": "ভাষা",
        "appearance": "অ্যাপের থিম", "camera_settings": "ক্যামেরা সেটিংস…",
        "about": "Likhio সম্পর্কে", "calibrate": "লেখার জায়গা ক্যালিব্রেট করুন",
        "camera_ready": "ক্যামেরা প্রস্তুত", "no_camera": "ক্যামেরা বন্ধ",
        "background_title": "বোর্ডের পটভূমি", "background_color": "রং", "pattern": "প্যাটার্ন",
        "spacing": "দূরত্ব", "pattern_opacity": "প্যাটার্নের অস্বচ্ছতা",
        "custom_color": "নিজের রং…", "size": "মাপ", "opacity": "অস্বচ্ছতা",
        "zoom": "জুম", "fit": "কনটেন্ট দেখান", "fit_tooltip": "বোর্ডের সব লেখা দেখান",
        "new_unsaved": "এই বোর্ডে অসংরক্ষিত পরিবর্তন আছে। নতুন বোর্ড শুরুর আগে সংরক্ষণ করবেন?",
        "open_unsaved": "এই বোর্ডে অসংরক্ষিত পরিবর্তন আছে। অন্য বোর্ড খোলার আগে সংরক্ষণ করবেন?",
        "text_prompt": "বোর্ডে লিখুন", "camera_model_missing": "হাতের মডেল পাওয়া যায়নি",
        "calibration_title": "লেখার জায়গা ক্যালিব্রেশন", "capture": "এই জায়গাটি ধরুন",
        "calibration_intro": "লেখার জায়গার চার কোণে হাত নিন। প্রতিটি জায়গায় স্থির থাকুন।",
        "calibration_corners": ("উপরে বামে", "উপরে ডানে", "নিচে ডানে", "নিচে বামে"),
        "calibrating": "হাতের অবস্থান মাপা হচ্ছে…", "calibration_retry": "স্থির হাত পাওয়া যায়নি। আবার চেষ্টা করুন।",
        "calibration_done": "লেখার জায়গা এই ডিভাইসে সংরক্ষিত হয়েছে।",
        "camera_error_title": "এয়ার পেন চালু হয়নি", "write_error": "বোর্ড সংরক্ষণ করা যায়নি",
        "open_error": "বোর্ড খোলা যায়নি", "export_error": "বোর্ড এক্সপোর্ট করা যায়নি",
        "about_text": "Likhio Board একটি অফলাইন হাওয়ায় লেখা ও হোয়াইটবোর্ড প্রোটোটাইপ। ক্যামেরার ফ্রেম এই ডিভাইসেই প্রক্রিয়া হয়, রেকর্ড বা আপলোড করা হয় না।",
        "color": "কালির রং", "pen_width": "দাগের পুরুত্ব", "smoothness": "লেখা মসৃণতা",
        "smooth_short": "মসৃণ", "smoothing_settings": "লেখা মসৃণতা…",
        "settings_tooltip": "সেটিংস ও থিম", "save_tooltip": "বোর্ড সংরক্ষণ (Ctrl+S)",
        "undo_tooltip": "পূর্বাবস্থা (Ctrl+Z)", "redo_tooltip": "পুনরায় (Ctrl+Y)",
        "air_tooltip": "স্থানীয় হ্যান্ড ট্র্যাকিং চালু বা বন্ধ (A)",
        "present_tooltip": "প্রেজেন্টেশন মোড (F11)", "menu_tooltip": "বোর্ড মেনু",
        "theme_tooltip": "অ্যাপের থিম বদলান", "erase_hint": "দাগ বা লেখা মুছুন",
        "press_space": "প্যান করতে Space ধরে টানুন", "saved_local": "এই ডিভাইসে সংরক্ষিত",
        "camera_on": "ক্যামেরা চালু", "confidence": "হাতের নির্ভরতা",
        "model_error": "ক্যামেরার লাইব্রেরি লোড হয়নি। অ্যাপটি পুনরায় ইনস্টল করুন।",
    },
}


def _resource_path(*parts: str) -> Path:
    if getattr(sys, "frozen", False):
        root = Path(getattr(sys, "_MEIPASS", Path(sys.executable).parent))
        return root.joinpath("likhio", "assets", *parts)
    return Path(__file__).resolve().parent.joinpath("assets", *parts)


def load_brand_fonts() -> None:
    for filename in (
        "fonts/Manrope-wght.ttf", "fonts/Inter-opsz-wght.ttf",
        "fonts/HindSiliguri-Regular.ttf", "fonts/HindSiliguri-SemiBold.ttf",
    ):
        QFontDatabase.addApplicationFont(str(_resource_path(*filename.split("/"))))


class IconButton(QToolButton):
    def __init__(self, name: str, label: str, parent=None, checkable: bool = False):
        super().__init__(parent)
        self.icon_name = name
        self.label = label
        self.setAccessibleName(label)
        self.setToolTip(label)
        self.setCheckable(checkable)
        self.setFocusPolicy(Qt.FocusPolicy.StrongFocus)
        self.setCursor(Qt.CursorShape.PointingHandCursor)
        self.setIcon(icon(name))
        self.setIconSize(QSize(20, 20))

    def refresh(self, color: str, checked_color: str) -> None:
        self.setIcon(icon(self.icon_name, checked_color if self.isChecked() else color))


def _pattern_preview(pattern: str, background: QColor, ink: QColor) -> QIcon:
    pixmap = QPixmap(60, 30)
    pixmap.fill(background)
    painter = QPainter(pixmap)
    color = QColor(ink)
    color.setAlphaF(min(1.0, max(0.05, color.alphaF())))
    painter.setPen(QPen(color, 1))
    if pattern == "dots":
        for x in range(6, 60, 10):
            for y in range(5, 30, 10):
                painter.drawPoint(x, y)
    elif pattern in ("small-grid", "graph", "math", "large-grid"):
        spacing = 6 if pattern in ("small-grid", "graph", "math") else 12
        for x in range(0, 61, spacing):
            painter.drawLine(x, 0, x, 30)
        for y in range(0, 31, spacing):
            painter.drawLine(0, y, 60, y)
        if pattern in ("graph", "math"):
            painter.setPen(QPen(color, 1.5))
            for x in range(0, 61, spacing * 3):
                painter.drawLine(x, 0, x, 30)
            for y in range(0, 31, spacing * 3):
                painter.drawLine(0, y, 60, y)
    elif pattern == "ruled":
        for y in range(7, 31, 8):
            painter.drawLine(0, y, 60, y)
    elif pattern == "isometric":
        for x in range(-30, 90, 12):
            painter.drawLine(x, 0, x, 30)
            painter.drawLine(x, 0, x + 18, 30)
            painter.drawLine(x, 0, x - 18, 30)
    painter.end()
    return QIcon(pixmap)


class CalibrationDialog(QDialog):
    def __init__(self, language: str, parent=None):
        super().__init__(parent)
        self.setWindowTitle(STRINGS[language]["calibration_title"])
        self.setModal(True)
        self.setMinimumWidth(410)
        self.language = language
        self.step = 0
        self.corners = STRINGS[language]["calibration_corners"]
        root = QVBoxLayout(self)
        root.setContentsMargins(24, 22, 24, 22)
        root.setSpacing(14)
        self.title = QLabel()
        self.title.setStyleSheet("font-family: Manrope; font-size: 20px; font-weight: 700;")
        self.intro = QLabel(STRINGS[language]["calibration_intro"])
        self.intro.setWordWrap(True)
        self.progress = QLabel()
        self.capture_button = QPushButton(STRINGS[language]["capture"])
        self.capture_button.setObjectName("primaryAction")
        self.capture_button.setMinimumHeight(42)
        self.buttons = QDialogButtonBox(QDialogButtonBox.StandardButton.Cancel)
        self.buttons.rejected.connect(self.reject)
        root.addWidget(self.title)
        root.addWidget(self.intro)
        root.addWidget(self.progress)
        root.addWidget(self.capture_button)
        root.addWidget(self.buttons)
        self.set_step(0)

    def set_step(self, step: int, message: str | None = None) -> None:
        self.step = step
        total = len(self.corners)
        self.title.setText(f"{step + 1} / {total} · {self.corners[step]}" if step < total else
                           STRINGS[self.language]["calibration_done"])
        if message:
            self.progress.setText(message)
        self.capture_button.setVisible(step < total)


class CameraPreview(QFrame):
    """A compact, movable live camera preview with a resize grip."""

    calibrateRequested = Signal()

    def __init__(self, language: str, parent=None):
        super().__init__(parent)
        self.language = language
        self.setObjectName("floatingPanel")
        self.setMinimumSize(230, 170)
        self.resize(300, 218)
        self._drag_origin = QPoint()
        root = QVBoxLayout(self)
        root.setContentsMargins(10, 8, 8, 8)
        root.setSpacing(5)
        header = QHBoxLayout()
        self.state = QLabel(STRINGS[language]["camera_ready"])
        self.state.setStyleSheet("font-weight: 600;")
        self.fps = QLabel("— FPS")
        self.fps.setStyleSheet("color: #718A8D;")
        self.calibrate_button = QPushButton(STRINGS[language]["calibrate"])
        self.calibrate_button.setMinimumHeight(30)
        self.calibrate_button.clicked.connect(self.calibrateRequested.emit)
        self.hide_button = IconButton("close", "Hide camera preview", self)
        self.hide_button.setFixedSize(28, 28)
        self.hide_button.clicked.connect(self.hide)
        header.addWidget(self.state, 1)
        header.addWidget(self.fps)
        header.addWidget(self.calibrate_button)
        header.addWidget(self.hide_button)
        self.image = QLabel("Camera preview")
        self.image.setAlignment(Qt.AlignmentFlag.AlignCenter)
        self.image.setMinimumSize(200, 120)
        self.image.setStyleSheet("background: #101D20; color: #A6C3C3; border-radius: 8px;")
        self.image.setScaledContents(False)
        self.grip = QSizeGrip(self)
        root.addLayout(header)
        root.addWidget(self.image, 1)
        grip_row = QHBoxLayout()
        grip_row.addStretch(1)
        grip_row.addWidget(self.grip)
        root.addLayout(grip_row)
        self.header = self.state

    def set_frame(self, frame: QImage) -> None:
        pixmap = QPixmap.fromImage(frame).scaled(self.image.size(),
                                                 Qt.AspectRatioMode.KeepAspectRatio,
                                                 Qt.TransformationMode.SmoothTransformation)
        self.image.setPixmap(pixmap)

    def mousePressEvent(self, event) -> None:  # noqa: N802
        if event.button() == Qt.MouseButton.LeftButton and event.position().y() < 42:
            self._drag_origin = event.globalPosition().toPoint() - self.frameGeometry().topLeft()
            event.accept()
            return
        super().mousePressEvent(event)

    def mouseMoveEvent(self, event) -> None:  # noqa: N802
        if event.buttons() & Qt.MouseButton.LeftButton and self._drag_origin != QPoint():
            parent = self.parentWidget()
            if parent:
                self.move(parent.mapFromGlobal(event.globalPosition().toPoint()) - self._drag_origin)
            event.accept()
            return
        super().mouseMoveEvent(event)

    def mouseReleaseEvent(self, event) -> None:  # noqa: N802
        self._drag_origin = QPoint()
        super().mouseReleaseEvent(event)


class DraggablePanel(QFrame):
    """A floating controls strip that can be repositioned by its empty edges."""

    def __init__(self, parent=None):
        super().__init__(parent)
        self.user_moved = False
        self._drag_offset = QPoint()

    def mousePressEvent(self, event) -> None:  # noqa: N802
        if event.button() == Qt.MouseButton.LeftButton:
            parent = self.parentWidget()
            if parent:
                self._drag_offset = parent.mapFromGlobal(event.globalPosition().toPoint()) - self.pos()
                event.accept()
                return
        super().mousePressEvent(event)

    def mouseMoveEvent(self, event) -> None:  # noqa: N802
        if event.buttons() & Qt.MouseButton.LeftButton and self._drag_offset != QPoint():
            parent = self.parentWidget()
            if parent:
                self.move(parent.mapFromGlobal(event.globalPosition().toPoint()) - self._drag_offset)
                self.user_moved = True
            event.accept()
            return
        super().mouseMoveEvent(event)

    def mouseReleaseEvent(self, event) -> None:  # noqa: N802
        self._drag_offset = QPoint()
        super().mouseReleaseEvent(event)


class BackgroundPanel(QFrame):
    backgroundChanged = Signal()
    suggestWhiteInk = Signal()

    def __init__(self, scene: BoardScene, language: str, parent=None):
        super().__init__(parent)
        self.scene = scene
        self.language = language
        self.setObjectName("popupPanel")
        self.setFixedWidth(322)
        root = QVBoxLayout(self)
        root.setContentsMargins(18, 16, 18, 16)
        root.setSpacing(10)
        self.heading = QLabel(STRINGS[language]["background_title"])
        self.heading.setStyleSheet("font-family: Manrope; font-size: 17px; font-weight: 700;")
        root.addWidget(self.heading)
        root.addWidget(QLabel(STRINGS[language]["background_color"]))
        self.colors = QWidget()
        self.colors_layout = QGridLayout(self.colors)
        self.colors_layout.setContentsMargins(0, 0, 0, 0)
        self.colors_layout.setSpacing(7)
        for index, (name, value) in enumerate(BOARD_COLORS):
            chip = QPushButton()
            chip.setFixedSize(42, 32)
            chip.setToolTip(f"{name} {value}")
            chip.setAccessibleName(f"Board background {name}")
            chip.setStyleSheet(f"QPushButton {{ background: {value}; border: 1px solid #DFE9E9; border-radius: 8px; }} QPushButton:focus {{ border: 2px solid #269C93; }}")
            chip.clicked.connect(lambda checked=False, color=value: self.set_color(color))
            self.colors_layout.addWidget(chip, index // 5, index % 5)
        self.custom = QPushButton(STRINGS[language]["custom_color"])
        self.custom.clicked.connect(self.pick_color)
        root.addWidget(self.colors)
        root.addWidget(self.custom)
        self.white_ink_suggestion = QPushButton("Use white ink" if language == "en" else "সাদা কালি ব্যবহার করুন")
        self.white_ink_suggestion.clicked.connect(self.suggestWhiteInk.emit)
        root.addWidget(self.white_ink_suggestion)
        self.pattern_color_button = QPushButton("Pattern color…" if language == "en" else "প্যাটার্নের রং…")
        self.pattern_color_button.clicked.connect(self.pick_pattern_color)
        root.addWidget(self.pattern_color_button)
        root.addWidget(QLabel(STRINGS[language]["pattern"]))
        self.patterns = QWidget()
        grid = QGridLayout(self.patterns)
        grid.setContentsMargins(0, 0, 0, 0)
        grid.setSpacing(6)
        for index, (name, value) in enumerate(PATTERNS):
            local_names = {
                "en": {"plain": "Plain", "dots": "Dots", "small-grid": "Small grid",
                       "large-grid": "Large grid", "ruled": "Ruled", "graph": "Graph",
                       "math": "Math", "isometric": "Isometric"},
                "bn": {"plain": "সাধারণ", "dots": "বিন্দু", "small-grid": "ছোট গ্রিড",
                       "large-grid": "বড় গ্রিড", "ruled": "লাইন", "graph": "গ্রাফ",
                       "math": "গণিত", "isometric": "আইসোমেট্রিক"},
            }
            button = QToolButton()
            button.setText(local_names[language][value])
            button.setToolButtonStyle(Qt.ToolButtonStyle.ToolButtonTextUnderIcon)
            button.setIconSize(QSize(52, 26))
            button.setCheckable(True)
            button.setMinimumHeight(54)
            button.setAccessibleName(name)
            button.clicked.connect(lambda checked=False, pattern=value: self.set_pattern(pattern))
            setattr(self, f"pattern_{value.replace('-', '_')}", button)
            grid.addWidget(button, index // 2, index % 2)
        root.addWidget(self.patterns)
        self.spacing_label = QLabel(STRINGS[language]["spacing"])
        self.spacing_slider = QSlider(Qt.Orientation.Horizontal)
        self.spacing_slider.setRange(8, 128)
        self.spacing_slider.setValue(scene.pattern_spacing)
        self.spacing_slider.valueChanged.connect(self.set_spacing)
        root.addWidget(self.spacing_label)
        root.addWidget(self.spacing_slider)
        self.opacity_label = QLabel(STRINGS[language]["pattern_opacity"])
        self.opacity_slider = QSlider(Qt.Orientation.Horizontal)
        self.opacity_slider.setRange(5, 100)
        self.opacity_slider.setValue(round(scene.pattern_opacity * 100))
        self.opacity_slider.valueChanged.connect(self.set_opacity)
        root.addWidget(self.opacity_label)
        root.addWidget(self.opacity_slider)
        self.white_ink_suggestion.setVisible(QColor(scene.background_color).lightnessF() < 0.34)
        self._sync_pattern_buttons()
        self._refresh_previews()

    def set_color(self, value: str) -> None:
        self.scene.background_color = QColor(value)
        self.scene.update()
        self.white_ink_suggestion.setVisible(self.scene.background_color.lightnessF() < 0.34)
        self._refresh_previews()
        self.backgroundChanged.emit()

    def pick_color(self) -> None:
        color = QColorDialog.getColor(self.scene.background_color, self, "Board background")
        if color.isValid():
            self.set_color(color.name())

    def set_pattern(self, pattern: str) -> None:
        self.scene.pattern = pattern
        self.scene.update()
        self._sync_pattern_buttons()
        self._refresh_previews()
        self.backgroundChanged.emit()

    def pick_pattern_color(self) -> None:
        color = QColorDialog.getColor(self.scene.pattern_color, self, "Pattern color")
        if color.isValid():
            self.scene.pattern_color = color
            self._refresh_previews()
            self.scene.update()
            self.backgroundChanged.emit()

    def set_spacing(self, value: int) -> None:
        self.scene.pattern_spacing = value
        self.scene.update()
        self.backgroundChanged.emit()

    def set_opacity(self, value: int) -> None:
        self.scene.pattern_opacity = value / 100
        self.scene.update()
        self._refresh_previews()
        self.backgroundChanged.emit()

    def _sync_pattern_buttons(self) -> None:
        for _, value in PATTERNS:
            button = getattr(self, f"pattern_{value.replace('-', '_')}")
            button.setChecked(self.scene.pattern == value)

    def _refresh_previews(self) -> None:
        pattern_ink = QColor(self.scene.pattern_color)
        pattern_ink.setAlphaF(self.scene.pattern_opacity)
        for _, value in PATTERNS:
            button = getattr(self, f"pattern_{value.replace('-', '_')}")
            button.setIcon(_pattern_preview(value, self.scene.background_color, pattern_ink))


class BoardWorkspace(QWidget):
    def __init__(self, window: "LikhioWindow"):
        super().__init__(window)
        self.window = window
        self.setObjectName("workspace")
        self.scene = BoardScene(self)
        self.undo_stack = window.undo_stack
        self.canvas = CanvasView(self.scene, self.undo_stack, self)
        self.canvas.changed.connect(window.mark_dirty)
        self.canvas.zoomChanged.connect(window.update_zoom_label)
        self.canvas.textRequested.connect(window.add_text)
        self.canvas.setFocusPolicy(Qt.FocusPolicy.StrongFocus)

        self.top_left = QFrame(self)
        self.top_left.setObjectName("floatingPanel")
        left_layout = QHBoxLayout(self.top_left)
        left_layout.setContentsMargins(9, 6, 9, 6)
        left_layout.setSpacing(6)

        self.logo_chip = QFrame(self.top_left)
        self.logo_chip.setStyleSheet("background: #FFFFFF; border-radius: 8px;")
        logo_layout = QHBoxLayout(self.logo_chip)
        logo_layout.setContentsMargins(4, 2, 4, 2)
        self.logo = QLabel(self.logo_chip)
        logo_pix = QPixmap(str(_resource_path("likhio-logo.png")))
        self.logo.setPixmap(logo_pix.scaled(104, 42, Qt.AspectRatioMode.KeepAspectRatio,
                                           Qt.TransformationMode.SmoothTransformation))
        self.logo.setAccessibleName("Likhio logo")
        logo_layout.addWidget(self.logo)
        left_layout.addWidget(self.logo_chip)
        left_layout.addWidget(self._divider())

        self.title_edit = QLineEdit(window.board_title)
        self.title_edit.setObjectName("boardTitle")
        self.title_edit.setMaximumWidth(150)
        self.title_edit.setMinimumWidth(120)
        self.title_edit.setFont(QFont("Manrope", 11, QFont.Weight.DemiBold))
        self.title_edit.setToolTip("Board name")
        self.title_edit.setAccessibleName("Board name")
        self.title_edit.editingFinished.connect(window.update_title)
        left_layout.addWidget(self.title_edit)
        self.menu_button = IconButton("menu", STRINGS[window.language]["menu_tooltip"], self.top_left)
        self.menu_button.setFixedSize(34, 34)
        self.menu_button.clicked.connect(window.show_board_menu)
        left_layout.addWidget(self.menu_button)
        self.undo_button = IconButton("undo", STRINGS[window.language]["undo_tooltip"], self.top_left)
        self.undo_button.setFixedSize(34, 34)
        self.undo_button.clicked.connect(self.undo_stack.undo)
        self.redo_button = IconButton("redo", STRINGS[window.language]["redo_tooltip"], self.top_left)
        self.redo_button.setFixedSize(34, 34)
        self.redo_button.clicked.connect(self.undo_stack.redo)
        left_layout.addWidget(self.undo_button)
        left_layout.addWidget(self.redo_button)
        self.background_button = IconButton("background", STRINGS[window.language]["background"], self.top_left)
        self.background_button.setFixedSize(34, 34)
        self.background_button.clicked.connect(window.toggle_background_panel)
        left_layout.addWidget(self.background_button)
        self.save_label = QLabel(STRINGS[window.language]["saved"])
        self.save_label.setStyleSheet("color: #218568; font-size: 12px; padding: 0 3px;")
        left_layout.addWidget(self.save_label)

        self.top_right = QFrame(self)
        self.top_right.setObjectName("floatingPanel")
        right_layout = QHBoxLayout(self.top_right)
        right_layout.setContentsMargins(8, 6, 8, 6)
        right_layout.setSpacing(5)
        self.air_button = QPushButton(STRINGS[window.language]["start_air"], self.top_right)
        self.air_button.setObjectName("primaryAction")
        self.air_button.setIcon(icon("air", "#FFFFFF"))
        self.air_button.setIconSize(QSize(20, 20))
        self.air_button.setToolTip(STRINGS[window.language]["air_tooltip"])
        self.air_button.setAccessibleName(STRINGS[window.language]["start_air"])
        self.air_button.clicked.connect(window.toggle_airpen)
        right_layout.addWidget(self.air_button)
        self.present_button = IconButton("present", STRINGS[window.language]["present_tooltip"], self.top_right)
        self.present_button.setFixedSize(36, 36)
        self.present_button.clicked.connect(window.toggle_presentation)
        right_layout.addWidget(self.present_button)
        self.export_button = QPushButton(STRINGS[window.language]["export"], self.top_right)
        self.export_button.setIcon(icon("export"))
        self.export_button.setIconSize(QSize(19, 19))
        self.export_button.setToolTip("Export board as PNG or PDF")
        self.export_button.clicked.connect(window.show_export_menu)
        right_layout.addWidget(self.export_button)
        self.settings_button = IconButton("settings", STRINGS[window.language]["settings_tooltip"], self.top_right)
        self.settings_button.setFixedSize(36, 36)
        self.settings_button.clicked.connect(window.show_settings_menu)
        right_layout.addWidget(self.settings_button)

        self.left_rail = QFrame(self)
        self.left_rail.setObjectName("floatingPanel")
        rail_layout = QVBoxLayout(self.left_rail)
        rail_layout.setContentsMargins(6, 8, 6, 8)
        rail_layout.setSpacing(4)
        self.tool_buttons: dict[str, IconButton] = {}
        self.tool_group = QButtonGroup(self)
        self.tool_group.setExclusive(True)
        tool_defs = (
            ("select", "select", "V"), ("hand", "hand", "H"),
            ("pen", "pen", "P"), ("pencil", "pencil", ""),
            ("highlighter", "highlighter", ""), ("eraser", "eraser", "E"),
            ("text", "text", "T"), ("rectangle", "rectangle", "R"),
            ("ellipse", "ellipse", "O"), ("line", "line", "L"),
        )
        for index, (tool, icon_name, shortcut) in enumerate(tool_defs):
            if index in (2, 6):
                rail_layout.addWidget(self._divider(horizontal=True))
            tooltip = f"{STRINGS[window.language][tool]}" + (f" ({shortcut})" if shortcut else "")
            button = IconButton(icon_name, tooltip, self.left_rail, checkable=True)
            button.setFixedSize(38, 38)
            button.setProperty("tool", tool)
            button.clicked.connect(lambda checked=False, name=tool: window.set_tool(name))
            self.tool_group.addButton(button)
            self.tool_buttons[tool] = button
            rail_layout.addWidget(button)
        self.tool_buttons["pen"].setChecked(True)

        self.bottom_tools = DraggablePanel(self)
        self.bottom_tools.setObjectName("floatingPanel")
        bottom_layout = QHBoxLayout(self.bottom_tools)
        bottom_layout.setContentsMargins(12, 8, 12, 8)
        bottom_layout.setSpacing(6)
        self.tool_type_label = QLabel(STRINGS[window.language]["pen"])
        self.tool_type_label.setFont(QFont("Manrope", 10, QFont.Weight.DemiBold))
        bottom_layout.addWidget(self.tool_type_label)
        self.color_buttons: list[QToolButton] = []
        self.color_group = QButtonGroup(self)
        self.color_group.setExclusive(True)
        for color in INK_PALETTE:
            chip = QToolButton(self.bottom_tools)
            chip.setCheckable(True)
            chip.setFixedSize(24, 24)
            chip.setAccessibleName(f"{STRINGS[window.language]['color']} {color}")
            chip.setToolTip(f"{STRINGS[window.language]['color']} {color}")
            chip.setStyleSheet(
                f"QToolButton {{ min-width: 22px; min-height: 22px; padding: 0; background: {color}; border: 1px solid {LIGHT['border']}; border-radius: 12px; }}"
                "QToolButton:checked { min-width: 22px; min-height: 22px; border: 2px solid #269C93; }"
            )
            chip.clicked.connect(lambda checked=False, value=color: window.set_ink_color(value))
            self.color_group.addButton(chip)
            self.color_buttons.append(chip)
            bottom_layout.addWidget(chip)
        self.color_buttons[0].setChecked(True)
        self.custom_ink = IconButton("plus", "Choose a custom ink color", self.bottom_tools)
        self.custom_ink.setFixedSize(28, 28)
        self.custom_ink.clicked.connect(window.pick_ink_color)
        bottom_layout.addWidget(self.custom_ink)
        self.quick_eraser = IconButton("eraser", "Quick eraser (E)", self.bottom_tools)
        self.quick_eraser.setFixedSize(30, 30)
        self.quick_eraser.clicked.connect(lambda: window.set_tool("eraser"))
        bottom_layout.addWidget(self.quick_eraser)
        bottom_layout.addWidget(self._divider(horizontal=True))
        self.width_label = QLabel("4 px")
        self.width_label.setMinimumWidth(36)
        self.width_slider = QSlider(Qt.Orientation.Horizontal)
        self.width_slider.setRange(1, 28)
        self.width_slider.setValue(4)
        self.width_slider.setFixedWidth(74)
        self.width_slider.valueChanged.connect(window.set_ink_width)
        self.width_slider.setAccessibleName(STRINGS[window.language]["pen_width"])
        bottom_layout.addWidget(self.width_slider)
        self.width_value = self.width_label
        bottom_layout.addWidget(self.width_label)
        self.opacity_slider = QSlider(Qt.Orientation.Horizontal)
        self.opacity_slider.setRange(10, 100)
        self.opacity_slider.setValue(100)
        self.opacity_slider.setFixedWidth(58)
        self.opacity_slider.valueChanged.connect(window.set_ink_opacity)
        self.opacity_slider.setAccessibleName(STRINGS[window.language]["opacity"])
        self.opacity_label = QLabel("100%")
        self.opacity_label.setMinimumWidth(37)
        bottom_layout.addWidget(self.opacity_slider)
        bottom_layout.addWidget(self.opacity_label)
        self.smooth_slider = QSlider(Qt.Orientation.Horizontal)
        self.smooth_slider.setRange(0, 100)
        self.smooth_slider.setValue(65)
        self.smooth_slider.setFixedWidth(60)
        self.smooth_slider.valueChanged.connect(window.set_ink_smoothing)
        self.smooth_slider.setAccessibleName(STRINGS[window.language]["smoothness"])
        self.smooth_label = QLabel(STRINGS[window.language]["smooth_short"])
        self.smooth_label.setMinimumWidth(42)
        self.smooth_value = QLabel("65%")
        self.smooth_value.setMinimumWidth(35)
        bottom_layout.addWidget(self.smooth_label)
        bottom_layout.addWidget(self.smooth_slider)
        bottom_layout.addWidget(self.smooth_value)

        self.status_panel = QFrame(self)
        self.status_panel.setObjectName("floatingPanel")
        status_layout = QHBoxLayout(self.status_panel)
        status_layout.setContentsMargins(12, 7, 12, 7)
        status_layout.setSpacing(8)
        self.status_dot = QLabel("●")
        self.status_dot.setStyleSheet("color: #718A8D; font-size: 11px;")
        self.camera_status = QLabel(STRINGS[window.language]["camera_off"])
        self.hand_status = QLabel(STRINGS[window.language]["hand_wait"])
        self.status_divider = self._divider(horizontal=True)
        self.gesture_status = QLabel("—")
        for widget in (self.status_dot, self.camera_status, self.status_divider,
                       self.hand_status, self.gesture_status):
            status_layout.addWidget(widget)
        self.status_divider.setFixedHeight(18)

        self.zoom_panel = QFrame(self)
        self.zoom_panel.setObjectName("floatingPanel")
        zoom_layout = QHBoxLayout(self.zoom_panel)
        zoom_layout.setContentsMargins(7, 4, 7, 4)
        zoom_layout.setSpacing(3)
        self.zoom_out = IconButton("minus", "Zoom out", self.zoom_panel)
        self.zoom_in = IconButton("plus", "Zoom in", self.zoom_panel)
        self.zoom_fit = IconButton("fit", STRINGS[window.language]["fit_tooltip"], self.zoom_panel)
        for button in (self.zoom_out, self.zoom_in, self.zoom_fit):
            button.setFixedSize(32, 32)
        self.zoom_out.clicked.connect(lambda: self.canvas.zoom_by(1 / 1.15))
        self.zoom_in.clicked.connect(lambda: self.canvas.zoom_by(1.15))
        self.zoom_fit.clicked.connect(self.canvas.fit_content)
        self.zoom_label = QLabel("100%")
        self.zoom_label.setMinimumWidth(42)
        self.zoom_label.setAlignment(Qt.AlignmentFlag.AlignCenter)
        zoom_layout.addWidget(self.zoom_out)
        zoom_layout.addWidget(self.zoom_label)
        zoom_layout.addWidget(self.zoom_in)
        zoom_layout.addWidget(self._divider(horizontal=True))
        zoom_layout.addWidget(self.zoom_fit)

        self.background_panel = BackgroundPanel(self.scene, window.language, self)
        self.background_panel.backgroundChanged.connect(window.mark_dirty)
        self.background_panel.suggestWhiteInk.connect(lambda: window.set_ink_color("#FFFFFF"))
        self.background_panel.hide()
        self.camera_preview = CameraPreview(window.language, self)
        self.camera_preview.calibrateRequested.connect(window.start_calibration)
        self.camera_preview.hide()
        self.presentation_exit = QPushButton("Exit presentation · Esc", self)
        self.presentation_exit.clicked.connect(window.toggle_presentation)
        self.presentation_exit.hide()
        self._add_shadow(self.top_left)
        self._add_shadow(self.top_right)
        self._add_shadow(self.left_rail)
        self._add_shadow(self.bottom_tools)
        self._add_shadow(self.status_panel)
        self._add_shadow(self.zoom_panel)
        self._add_shadow(self.background_panel)
        self._add_shadow(self.camera_preview)
        self.reposition()

    @staticmethod
    def _divider(horizontal: bool = False):
        line = QFrame()
        line.setFrameShape(QFrame.Shape.HLine if horizontal else QFrame.Shape.VLine)
        line.setFrameShadow(QFrame.Shadow.Plain)
        line.setStyleSheet(f"color: {LIGHT['divider']}; background: {LIGHT['divider']};")
        if horizontal:
            line.setFixedHeight(1)
        else:
            line.setFixedWidth(1)
        return line

    @staticmethod
    def _add_shadow(widget: QWidget) -> None:
        effect = QGraphicsDropShadowEffect(widget)
        effect.setBlurRadius(18)
        effect.setOffset(0, 4)
        effect.setColor(QColor(23, 60, 69, 20))
        widget.setGraphicsEffect(effect)

    def reposition(self) -> None:
        width, height = self.width(), self.height()
        margin = 14
        self.canvas.setGeometry(0, 0, width, height)
        self.top_left.adjustSize()
        self.top_left.setGeometry(margin, margin, 560, 56)
        self.top_right.adjustSize()
        self.top_right.setGeometry(max(margin + 565, width - 410 - margin), margin, 410, 56)
        rail_height = self.left_rail.sizeHint().height()
        self.left_rail.setGeometry(margin, max(84, (height - rail_height) // 2), 56, rail_height)
        compact = width < 1300
        for widget in (self.smooth_label, self.smooth_slider,
                       self.smooth_value, self.quick_eraser):
            widget.setVisible(not compact)
        bottom_width = 620 if compact else min(760, max(720, width - 520))
        self.bottom_tools.adjustSize()
        if not self.bottom_tools.user_moved:
            bottom_x = max((width - bottom_width) // 2, 240) if compact else (width - bottom_width) // 2
            bottom_y = height - 74
        else:
            bottom_x = min(max(8, self.bottom_tools.x()), width - bottom_width - 8)
            bottom_y = min(max(8, self.bottom_tools.y()), height - self.bottom_tools.height() - 8)
        self.bottom_tools.setGeometry(bottom_x, bottom_y, bottom_width, 60)
        self.status_panel.adjustSize()
        self.status_panel.move(margin, height - 60)
        self.zoom_panel.adjustSize()
        self.zoom_panel.move(width - self.zoom_panel.width() - margin, height - 60)
        if self.camera_preview.isVisible():
            self.camera_preview.move(width - self.camera_preview.width() - margin,
                                     height - self.camera_preview.height() - 78)
        if self.background_panel.isVisible():
            self.background_panel.move(margin + 66, 78)
        self.presentation_exit.move((width - 190) // 2, margin)
        for widget in (self.top_left, self.top_right, self.left_rail, self.bottom_tools,
                       self.status_panel, self.zoom_panel):
            widget.raise_()
        if self.background_panel.isVisible():
            self.background_panel.raise_()
        if self.camera_preview.isVisible():
            self.camera_preview.raise_()
        if self.presentation_exit.isVisible():
            self.presentation_exit.raise_()

    def resizeEvent(self, event) -> None:  # noqa: N802
        super().resizeEvent(event)
        self.reposition()


class LikhioWindow(QMainWindow):
    def __init__(self):
        super().__init__()
        self.settings = QSettings("Likhio", "Likhio Board")
        self.theme_name = str(self.settings.value("appearance", "light"))
        self.language = str(self.settings.value("language", "en"))
        if self.language not in STRINGS:
            self.language = "en"
        self.colors = DARK if self.theme_name == "dark" else LIGHT
        self.board_title = STRINGS[self.language]["untitled"]
        self.current_path: Path | None = None
        self._dirty = False
        self._loading = False
        self._presenting = False
        self._camera_index = int(self.settings.value("camera_index", 0))
        self._worker: CameraWorker | None = None
        self._air_stroke: StrokeItem | None = None
        self._air_cursor: QGraphicsEllipseItem | None = None
        self._calibration = None
        self._cal_capture_active = False
        self._cal_capture_points: list[Point] = []
        self._calibration_step = 0
        self._last_raw_point: Point | None = None

        self.undo_stack = QUndoStack(self)
        self.undo_stack.indexChanged.connect(self.mark_dirty)
        self.autosave_timer = QTimer(self)
        self.autosave_timer.setSingleShot(True)
        self.autosave_timer.setInterval(1000)
        self.autosave_timer.timeout.connect(self._autosave)
        self.capture_timer = QTimer(self)
        self.capture_timer.setSingleShot(True)
        self.capture_timer.setInterval(800)
        self.capture_timer.timeout.connect(self._finish_calibration_capture)

        self.setWindowTitle("Likhio Board")
        self.setMinimumSize(1080, 600)
        self.resize(1440, 900)
        self.workspace = BoardWorkspace(self)
        self.workspace.canvas.set_ink_style(
            width=float(self.settings.value("ink_width", 4)),
            opacity=float(self.settings.value("ink_opacity", 1.0)),
            smoothing=float(self.settings.value("ink_smoothing", 0.65)),
        )
        self.workspace.width_slider.setValue(round(self.workspace.canvas.ink_width))
        self.workspace.opacity_slider.setValue(round(self.workspace.canvas.ink_opacity * 100))
        self.workspace.smooth_slider.setValue(round(self.workspace.canvas.smoothing * 100))
        self.setCentralWidget(self.workspace)
        self.set_ink_color(str(self.settings.value("ink_color", "#101D20")))
        self._create_menus()
        self._create_shortcuts()
        self._apply_theme()
        self.update_language()
        self._try_recovery()

    def _create_menus(self) -> None:
        self.board_menu = QMenu(self)
        self.board_menu.addAction(self._action("new", "Ctrl+N", self.new_board))
        self.board_menu.addAction(self._action("open", "Ctrl+O", self.open_board))
        self.board_menu.addSeparator()
        self.board_menu.addAction(self._action("save", "Ctrl+S", self.save_board))
        self.board_menu.addAction(self._action("save_as", "Ctrl+Shift+S", self.save_board_as))
        self.board_menu.addSeparator()
        self.board_menu.addAction(self._action("export_png", "", lambda: self.export_board("png", True)))
        self.board_menu.addAction(self._action("export_transparent", "", lambda: self.export_board("png", False)))
        self.board_menu.addAction(self._action("export_pdf", "", lambda: self.export_board("pdf", True)))
        self.board_menu.addSeparator()
        self.board_menu.addAction(self._action("about", "", self.show_about))

        self.export_menu = QMenu(self)
        self.export_menu.addAction(self._action("export_png", "", lambda: self.export_board("png", True)))
        self.export_menu.addAction(self._action("export_transparent", "", lambda: self.export_board("png", False)))
        self.export_menu.addAction(self._action("export_pdf", "", lambda: self.export_board("pdf", True)))

        self.settings_menu = QMenu(self)
        appearance = self.settings_menu.addMenu(STRINGS[self.language]["appearance"])
        light_action = QAction(STRINGS[self.language]["light"], self, checkable=True)
        dark_action = QAction(STRINGS[self.language]["dark"], self, checkable=True)
        light_action.triggered.connect(lambda: self.change_theme("light"))
        dark_action.triggered.connect(lambda: self.change_theme("dark"))
        appearance.addAction(light_action)
        appearance.addAction(dark_action)
        self.theme_actions = {"light": light_action, "dark": dark_action}
        language = self.settings_menu.addMenu(STRINGS[self.language]["language"])
        self.language_actions = {}
        for code, text in (("en", "English"), ("bn", "বাংলা")):
            action = QAction(text, self, checkable=True)
            action.triggered.connect(lambda checked=False, lang=code: self.change_language(lang))
            language.addAction(action)
            self.language_actions[code] = action
        self.settings_menu.addSeparator()
        self.settings_menu.addAction(self._action("camera_settings", "", self.camera_settings))
        self.settings_menu.addAction(self._action("smoothing_settings", "", self.adjust_ink_smoothing))
        self.settings_menu.addAction(self._action("about", "", self.show_about))

    def _action(self, key: str, shortcut: str, callback) -> QAction:
        action = QAction(STRINGS[self.language][key], self)
        if shortcut:
            action.setShortcut(QKeySequence(shortcut))
            action.setShortcutContext(Qt.ShortcutContext.WindowShortcut)
        action.triggered.connect(callback)
        return action

    def _create_shortcuts(self) -> None:
        self.shortcuts = []
        bindings = {
            "P": lambda: self.set_tool("pen"), "E": lambda: self.set_tool("eraser"),
            "H": lambda: self.set_tool("hand"), "V": lambda: self.set_tool("select"),
            "T": lambda: self.set_tool("text"), "R": lambda: self.set_tool("rectangle"),
            "O": lambda: self.set_tool("ellipse"), "L": lambda: self.set_tool("line"),
            "A": self.toggle_airpen, "F11": self.toggle_presentation,
        }
        for key, callback in bindings.items():
            shortcut = QShortcut(QKeySequence(key), self)
            shortcut.setContext(Qt.ShortcutContext.WindowShortcut)
            shortcut.activated.connect(callback)
            self.shortcuts.append(shortcut)
        self.workspace.canvas.undo_stack = self.undo_stack
        self.undo_stack.createUndoAction(self, "Undo").setShortcut(QKeySequence("Ctrl+Z"))
        self.undo_stack.createRedoAction(self, "Redo").setShortcut(QKeySequence("Ctrl+Y"))

    def _apply_theme(self) -> None:
        self.colors = DARK if self.theme_name == "dark" else LIGHT
        QApplication.instance().setStyleSheet(stylesheet(self.colors))
        for widget in self.findChildren(IconButton):
            widget.refresh(self.colors["text"], self.colors["accent"])
        self.workspace.background_panel.setStyleSheet(
            f"QFrame#popupPanel {{ background: {self.colors['surface']}; border: 1px solid {self.colors['border']}; border-radius: 16px; }}"
        )
        for action_name, action in getattr(self, "theme_actions", {}).items():
            action.setChecked(action_name == self.theme_name)
        self.settings.setValue("appearance", self.theme_name)

    def _apply_icon_colors(self) -> None:
        for widget in self.findChildren(IconButton):
            widget.refresh(self.colors["text"], self.colors["accent"])
        self.workspace.menu_button.refresh(self.colors["text"], self.colors["accent"])
        self.workspace.air_button.setIcon(icon("air", "#101D20" if self.theme_name == "dark" else "#FFFFFF"))

    def change_theme(self, theme: str) -> None:
        if theme not in ("light", "dark"):
            return
        self.theme_name = theme
        self._apply_theme()
        self._apply_icon_colors()
        # Board paper is deliberately independent from application appearance.

    def change_language(self, language: str) -> None:
        if language not in STRINGS or language == self.language:
            return
        self.language = language
        self.settings.setValue("language", language)
        self.update_language()

    def update_language(self) -> None:
        strings = STRINGS[self.language]
        workspace = self.workspace
        workspace.air_button.setText(strings["stop_air"] if self._worker and self._worker.isRunning()
                                     else strings["start_air"])
        workspace.present_button.setToolTip(strings["present_tooltip"])
        workspace.export_button.setText(strings["export"])
        workspace.settings_button.setToolTip(strings["settings_tooltip"])
        workspace.menu_button.setToolTip(strings["menu_tooltip"])
        workspace.undo_button.setToolTip(strings["undo_tooltip"])
        workspace.redo_button.setToolTip(strings["redo_tooltip"])
        workspace.background_button.setToolTip(strings["background"])
        workspace.title_edit.setPlaceholderText(strings["untitled"])
        for tool, button in workspace.tool_buttons.items():
            shortcut = {"select": "V", "hand": "H", "pen": "P", "eraser": "E",
                        "text": "T", "rectangle": "R", "ellipse": "O", "line": "L"}.get(tool, "")
            button.label = strings[tool] + (f" ({shortcut})" if shortcut else "")
            button.setToolTip(button.label)
            button.setAccessibleName(button.label)
        workspace.tool_type_label.setText(strings.get(self.workspace.canvas.tool, strings["pen"]))
        workspace.camera_preview.calibrate_button.setText(strings["calibrate"])
        workspace.camera_preview.image.setText(
            "Camera preview" if self.language == "en" else "ক্যামেরা প্রিভিউ"
        )
        workspace.camera_preview.state.setText(
            strings["camera_ready"] if self._worker and self._worker.isRunning()
            else strings["camera_off"]
        )
        workspace.camera_status.setText(
            strings["camera_on"] if self._worker and self._worker.isRunning()
            else strings["camera_off"]
        )
        workspace.hand_status.setText(strings["hand_wait"])
        workspace.gesture_status.setText("—")
        workspace.save_label.setText(strings["saving"] if self._dirty else strings["saved"])
        workspace.background_panel.heading.setText(strings["background_title"])
        workspace.background_panel.custom.setText(strings["custom_color"])
        workspace.background_panel.white_ink_suggestion.setText(
            "Use white ink" if self.language == "en" else "সাদা কালি ব্যবহার করুন"
        )
        workspace.background_panel.pattern_color_button.setText(
            "Pattern color…" if self.language == "en" else "প্যাটার্নের রং…"
        )
        workspace.background_panel.spacing_label.setText(strings["spacing"])
        workspace.background_panel.opacity_label.setText(strings["pattern_opacity"])
        pattern_names = {
            "en": {"plain": "Plain", "dots": "Dots", "small-grid": "Small grid",
                   "large-grid": "Large grid", "ruled": "Ruled", "graph": "Graph",
                   "math": "Math", "isometric": "Isometric"},
            "bn": {"plain": "সাধারণ", "dots": "বিন্দু", "small-grid": "ছোট গ্রিড",
                   "large-grid": "বড় গ্রিড", "ruled": "লাইন", "graph": "গ্রাফ",
                   "math": "গণিত", "isometric": "আইসোমেট্রিক"},
        }
        for _, value in PATTERNS:
            button = getattr(workspace.background_panel, f"pattern_{value.replace('-', '_')}")
            button.setText(pattern_names[self.language][value])
        workspace.status_panel.update()
        if self.language == "bn":
            QApplication.instance().setFont(QFont("Hind Siliguri", 10))
            workspace.title_edit.setFont(QFont("Hind Siliguri", 11, QFont.Weight.DemiBold))
        else:
            QApplication.instance().setFont(QFont("Inter", 10))
            workspace.title_edit.setFont(QFont("Manrope", 11, QFont.Weight.DemiBold))
        self.settings_menu.clear()
        self.export_menu.clear()
        self.board_menu.clear()
        self._create_menus()
        workspace.camera_preview.language = self.language
        workspace.smooth_label.setText(strings["smooth_short"])
        workspace.smooth_slider.setAccessibleName(strings["smoothness"])
        workspace.quick_eraser.setToolTip(strings["erase_hint"])
        self._apply_theme()
        self._apply_icon_colors()

    def show_board_menu(self) -> None:
        self.board_menu.exec(self.workspace.menu_button.mapToGlobal(
            QPoint(0, self.workspace.menu_button.height())
        ))

    def show_export_menu(self) -> None:
        self.export_menu.exec(self.workspace.export_button.mapToGlobal(
            QPoint(0, self.workspace.export_button.height())
        ))

    def show_settings_menu(self) -> None:
        self.settings_menu.exec(self.workspace.settings_button.mapToGlobal(
            QPoint(0, self.workspace.settings_button.height())
        ))

    def toggle_background_panel(self) -> None:
        panel = self.workspace.background_panel
        panel.setVisible(not panel.isVisible())
        self.workspace.reposition()

    def set_tool(self, tool: str) -> None:
        self.workspace.canvas.set_tool(tool)
        for name, button in self.workspace.tool_buttons.items():
            button.setChecked(name == tool)
        self.workspace.tool_type_label.setText(STRINGS[self.language].get(tool, STRINGS[self.language]["pen"]))
        self.workspace.bottom_tools.setVisible(not self._presenting)
        self._apply_icon_colors()

    def set_ink_color(self, color: str) -> None:
        self.workspace.canvas.set_ink_style(color=color)
        self.settings.setValue("ink_color", color)
        for button in self.workspace.color_buttons:
            button.setChecked(button.accessibleName().endswith(color))

    def pick_ink_color(self) -> None:
        color = QColorDialog.getColor(self.workspace.canvas.ink_color, self, STRINGS[self.language]["color"])
        if color.isValid():
            self.set_ink_color(color.name())

    def set_ink_width(self, value: int) -> None:
        self.workspace.canvas.set_ink_style(width=value)
        self.settings.setValue("ink_width", value)
        self.workspace.width_label.setText(f"{value} px")

    def set_ink_opacity(self, value: int) -> None:
        self.workspace.canvas.set_ink_style(opacity=value / 100)
        self.settings.setValue("ink_opacity", value / 100)
        self.workspace.opacity_label.setText(f"{value}%")

    def set_ink_smoothing(self, value: int) -> None:
        self.workspace.canvas.set_ink_style(smoothing=value / 100)
        self.settings.setValue("ink_smoothing", value / 100)
        self.workspace.smooth_value.setText(f"{value}%")

    def adjust_ink_smoothing(self) -> None:
        value, accepted = QInputDialog.getInt(
            self, STRINGS[self.language]["smoothness"],
            STRINGS[self.language]["smoothness"],
            round(self.workspace.canvas.smoothing * 100), 0, 100, 5,
        )
        if accepted:
            self.workspace.smooth_slider.setValue(value)

    def update_zoom_label(self, value: float) -> None:
        self.workspace.zoom_label.setText(f"{round(value * 100)}%")

    def update_title(self) -> None:
        value = self.workspace.title_edit.text().strip()
        if not value:
            value = STRINGS[self.language]["untitled"]
            self.workspace.title_edit.setText(value)
        if value != self.board_title:
            self.board_title = value
            self.setWindowTitle(f"{self.board_title} — Likhio Board")
            self.mark_dirty()

    def mark_dirty(self, *_args) -> None:
        if self._loading:
            return
        self._dirty = True
        self.workspace.save_label.setText(STRINGS[self.language]["saving"])
        self.workspace.save_label.setStyleSheet("color: #D99A32; font-size: 12px; padding: 0 3px;")
        self.autosave_timer.start()

    def _recovery_path(self) -> Path:
        base = Path(__import__("os").environ.get(
            "LOCALAPPDATA", Path.home() / "AppData" / "Local"
        ))
        return base / "Likhio" / "Recovery" / "current.likhio"

    def _autosave(self) -> None:
        try:
            target = save_board(self.current_path or self._recovery_path(),
                                self.board_title, self.workspace.scene)
            if self.current_path:
                self.current_path = target
            self._dirty = False
            self.workspace.save_label.setText(STRINGS[self.language]["saved"])
            self.workspace.save_label.setStyleSheet("color: #218568; font-size: 12px; padding: 0 3px;")
        except (OSError, ValueError):
            self.workspace.save_label.setText("Save error")
            self.workspace.save_label.setStyleSheet("color: #D95353; font-size: 12px; padding: 0 3px;")

    def save_board(self) -> None:
        if self.current_path is None:
            self.save_board_as()
            return
        self._save_to(self.current_path)

    def save_board_as(self) -> None:
        target, _ = QFileDialog.getSaveFileName(
            self, STRINGS[self.language]["save_as"], self.board_title + PROJECT_SUFFIX,
            f"Likhio Board (*{PROJECT_SUFFIX})",
        )
        if target:
            self.current_path = Path(target)
            self._save_to(self.current_path)

    def _save_to(self, path: Path) -> None:
        try:
            self.current_path = save_board(path, self.board_title, self.workspace.scene)
            self._dirty = False
            self.autosave_timer.stop()
            self.workspace.save_label.setText(STRINGS[self.language]["saved"])
            self.workspace.save_label.setStyleSheet("color: #218568; font-size: 12px; padding: 0 3px;")
        except (OSError, ValueError) as exc:
            QMessageBox.critical(self, STRINGS[self.language]["write_error"], str(exc))

    def open_board(self) -> None:
        if not self._confirm_discard_or_save("open_unsaved"):
            return
        path, _ = QFileDialog.getOpenFileName(self, STRINGS[self.language]["open"], "",
                                               f"Likhio Board (*{PROJECT_SUFFIX});;JSON (*.json)")
        if not path:
            return
        try:
            self._loading = True
            self.autosave_timer.stop()
            self.undo_stack.clear()
            self.board_title, _ = load_board(path, self.workspace.scene)
            self.current_path = Path(path)
            self.workspace.title_edit.setText(self.board_title)
            self.setWindowTitle(f"{self.board_title} — Likhio Board")
            self.workspace.canvas.fit_content()
            self._dirty = False
            self.workspace.save_label.setText(STRINGS[self.language]["saved"])
        except (OSError, ValueError, KeyError, TypeError) as exc:
            QMessageBox.critical(self, STRINGS[self.language]["open_error"], str(exc))
        finally:
            self._loading = False

    def new_board(self) -> None:
        if not self._confirm_discard_or_save("new_unsaved"):
            return
        self.autosave_timer.stop()
        self._loading = True
        for item in self.workspace.scene.items():
            if isinstance(item, (StrokeItem, BoardTextItem)):
                self.workspace.scene.removeItem(item)
        self.workspace.scene.background_color = QColor(DEFAULT_BOARD["background_color"])
        self.workspace.scene.pattern = DEFAULT_BOARD["pattern"]
        self.workspace.scene.pattern_color = QColor(DEFAULT_BOARD["pattern_color"])
        self.workspace.scene.pattern_opacity = DEFAULT_BOARD["pattern_opacity"]
        self.workspace.scene.pattern_spacing = DEFAULT_BOARD["pattern_spacing"]
        self.workspace.scene.update()
        self.undo_stack.clear()
        self._loading = False
        self.current_path = None
        self.board_title = STRINGS[self.language]["untitled"]
        self.workspace.title_edit.setText(self.board_title)
        self.setWindowTitle("Likhio Board")
        self._dirty = False
        self.workspace.canvas.resetTransform()
        self.workspace.canvas.centerOn(0, 0)
        self.workspace.zoom_label.setText("100%")
        self.workspace.save_label.setText(STRINGS[self.language]["saved"])

    def _confirm_discard_or_save(self, key: str) -> bool:
        if not self._dirty:
            return True
        box = QMessageBox(self)
        box.setWindowTitle(STRINGS[self.language]["title"])
        box.setText(STRINGS[self.language][key])
        box.setStandardButtons(QMessageBox.StandardButton.Save |
                               QMessageBox.StandardButton.Discard |
                               QMessageBox.StandardButton.Cancel)
        box.setDefaultButton(QMessageBox.StandardButton.Save)
        result = box.exec()
        if result == QMessageBox.StandardButton.Cancel:
            return False
        if result == QMessageBox.StandardButton.Save:
            self.save_board()
            return not self._dirty
        return True

    def add_text(self, position: QPointF) -> None:
        text, accepted = QInputDialog.getMultiLineText(
            self, STRINGS[self.language]["text"], STRINGS[self.language]["text_prompt"], ""
        )
        if not accepted or not text.strip():
            return
        family = "Hind Siliguri" if self.language == "bn" else "Manrope"
        item = BoardTextItem(text, position, self.workspace.canvas.ink_color.name(), family, 24)
        self.workspace.canvas.add_item(item, "Add text")

    def export_board(self, file_type: str, include_background: bool = True) -> None:
        extension = ".png" if file_type == "png" else ".pdf"
        filter_text = "PNG image (*.png)" if file_type == "png" else "PDF document (*.pdf)"
        default_name = (self.board_title or "Likhio board").replace("/", "-") + extension
        path, _ = QFileDialog.getSaveFileName(self, STRINGS[self.language]["export"],
                                               default_name, filter_text)
        if not path:
            return
        try:
            self._render_export(Path(path), file_type, include_background)
        except (OSError, ValueError, RuntimeError) as exc:
            QMessageBox.critical(self, STRINGS[self.language]["export_error"], str(exc))

    def _render_export(self, path: Path, file_type: str, include_background: bool) -> None:
        scene = self.workspace.scene
        bounds = scene.itemsBoundingRect()
        if bounds.isNull() or bounds.width() < 2 or bounds.height() < 2:
            view_rect = self.workspace.canvas.mapToScene(self.workspace.canvas.viewport().rect()).boundingRect()
            bounds = view_rect
        bounds.adjust(-24, -24, 24, 24)
        old_bg = scene.draw_background
        old_cursor = self._air_cursor.isVisible() if self._air_cursor else False
        scene.draw_background = include_background
        if self._air_cursor:
            self._air_cursor.hide()
        try:
            if file_type == "png":
                scale = min(2.0, 8192 / max(bounds.width(), bounds.height()))
                image = QImage(max(1, round(bounds.width() * scale)),
                               max(1, round(bounds.height() * scale)),
                               QImage.Format.Format_ARGB32_Premultiplied)
                image.fill(QColor(scene.background_color) if include_background else Qt.GlobalColor.transparent)
                painter = QPainter(image)
                painter.setRenderHint(QPainter.RenderHint.Antialiasing)
                scene.render(painter, QRectF(image.rect()), bounds,
                             Qt.AspectRatioMode.KeepAspectRatio)
                painter.end()
                if not image.save(str(path), "PNG"):
                    raise OSError("The PNG file could not be written.")
            else:
                writer = QPdfWriter(str(path))
                writer.setResolution(144)
                writer.setPageSize(QPageSize(QPageSize.PageSizeId.A4))
                writer.setPageOrientation(QPageLayout.Orientation.Landscape
                                          if bounds.width() > bounds.height()
                                          else QPageLayout.Orientation.Portrait)
                painter = QPainter(writer)
                painter.setRenderHint(QPainter.RenderHint.Antialiasing)
                page = QRectF(writer.pageLayout().paintRectPixels(writer.resolution()))
                if include_background:
                    painter.fillRect(page, scene.background_color)
                scene.render(painter, page, bounds, Qt.AspectRatioMode.KeepAspectRatio)
                painter.end()
        finally:
            scene.draw_background = old_bg
            if self._air_cursor:
                self._air_cursor.setVisible(old_cursor)
            scene.update()

    def toggle_airpen(self) -> None:
        if self._worker and self._worker.isRunning():
            self._worker.requestInterruption()
            self.workspace.camera_status.setText(STRINGS[self.language]["camera_off"])
            self.workspace.camera_preview.hide()
            self.workspace.air_button.setText(STRINGS[self.language]["start_air"])
            self.workspace.status_dot.setStyleSheet("color: #718A8D; font-size: 11px;")
            self._finish_air_stroke()
            self._worker.wait(3000)
            return
        model = default_model_path()
        if not model.is_file():
            QMessageBox.warning(self, STRINGS[self.language]["camera_model_missing"],
                                f"{model}\n\nRun scripts/download_hand_model.ps1 and restart Likhio.")
            return
        self._worker = CameraWorker(model, self._camera_index, self)
        self._worker.frameReady.connect(self.workspace.camera_preview.set_frame)
        self._worker.inkEvent.connect(self._handle_ink_event)
        self._worker.cursorPosition.connect(self._update_air_cursor)
        self._worker.handPoint.connect(self._collect_calibration_point)
        self._worker.statusChanged.connect(self._update_camera_status)
        self._worker.fpsChanged.connect(self._update_camera_fps)
        self._worker.failed.connect(self._camera_failed)
        self._worker.stopped.connect(self._camera_stopped)
        self.workspace.camera_preview.show()
        self.workspace.camera_preview.state.setText(STRINGS[self.language]["camera_ready"])
        self.workspace.air_button.setText(STRINGS[self.language]["stop_air"])
        self.workspace.camera_status.setText(STRINGS[self.language]["camera_on"])
        self.workspace.status_dot.setStyleSheet("color: #218568; font-size: 11px;")
        self.workspace.reposition()
        self._worker.start()

    def _camera_failed(self, message: str) -> None:
        QMessageBox.critical(self, STRINGS[self.language]["camera_error_title"], message)

    def _camera_stopped(self) -> None:
        self.workspace.air_button.setText(STRINGS[self.language]["start_air"])
        self.workspace.camera_status.setText(STRINGS[self.language]["camera_off"])
        self.workspace.status_dot.setStyleSheet("color: #718A8D; font-size: 11px;")
        self.workspace.camera_preview.hide()
        if self._air_cursor:
            self._air_cursor.hide()
        self._finish_air_stroke()

    def _update_camera_status(self, state: str, gesture: str, confidence: float) -> None:
        strings = STRINGS[self.language]
        names = {"DRAWING": "writing", "HOVER": "hovering", "ERASING": "erasing",
                 "PAUSED": "paused", "TRACKING_LOST": "tracking_lost"}
        self.workspace.camera_preview.state.setText(strings.get(names.get(state, "hand_detected"), "Hand detected"))
        gesture_names = {
            "en": {"NONE": "—", "POINTING": "Pointing", "PINCH": "Pinch",
                   "FIST": "Fist", "OPEN_PALM": "Open palm", "TWO_FINGER": "Two fingers"},
            "bn": {"NONE": "—", "POINTING": "নির্দেশ", "PINCH": "চিমটি",
                   "FIST": "মুষ্টি", "OPEN_PALM": "খোলা হাত", "TWO_FINGER": "দুই আঙুল"},
        }
        self.workspace.gesture_status.setText(
            gesture_names[self.language].get(gesture, gesture.replace("_", " ").title())
        )
        if confidence:
            self.workspace.hand_status.setText(f"{strings['hand_detected']} · {confidence * 100:.0f}%")
        else:
            self.workspace.hand_status.setText(strings["hand_wait"])
        color = {"DRAWING": self.colors["success"], "HOVER": self.colors["info"],
                 "ERASING": self.colors["warning"], "PAUSED": self.colors["muted"],
                 "TRACKING_LOST": self.colors["warning"]}.get(state, self.colors["success"] if confidence else self.colors["muted"])
        self.workspace.status_dot.setStyleSheet(f"color: {color}; font-size: 11px;")

    def _update_camera_fps(self, fps: float) -> None:
        self.workspace.camera_preview.fps.setText(f"{round(fps)} FPS")

    def _update_air_cursor(self, point, down: bool) -> None:
        if point is None:
            if self._air_cursor:
                self._air_cursor.hide()
            return
        if self._air_cursor is None:
            self._air_cursor = QGraphicsEllipseItem()
            self._air_cursor.setAcceptedMouseButtons(Qt.MouseButton.NoButton)
            self._air_cursor.setZValue(100)
            self.workspace.scene.addItem(self._air_cursor)
        normalized = point
        x = 0.06 + normalized.x * 0.88
        y = 0.08 + normalized.y * 0.84
        viewport_point = QPoint(round(x * self.workspace.canvas.viewport().width()),
                                round(y * self.workspace.canvas.viewport().height()))
        scene_point = self.workspace.canvas.mapToScene(viewport_point)
        radius = 8 / max(0.1, self.workspace.canvas.transform().m11())
        self._air_cursor.setRect(-radius, -radius, 2 * radius, 2 * radius)
        self._air_cursor.setPos(scene_point)
        cursor_color = QColor(self.colors["success"] if down else self.colors["accent"])
        pen = QPen(cursor_color, 1.7)
        pen.setCosmetic(True)
        self._air_cursor.setPen(pen)
        cursor_color.setAlpha(70 if down else 0)
        self._air_cursor.setBrush(cursor_color)
        self._air_cursor.show()

    def _handle_ink_event(self, event) -> None:
        if event.type == InkEventType.STROKE_START and event.point is not None:
            self._finish_air_stroke()
            scene_point = self._normalised_to_scene(event.point)
            self._air_stroke = StrokeItem([scene_point],
                                         self.workspace.canvas.ink_color.name(QColor.NameFormat.HexArgb),
                                         self.workspace.canvas.ink_width,
                                         self.workspace.canvas.ink_opacity,
                                         "stroke", self.workspace.canvas.smoothing)
            self.workspace.scene.addItem(self._air_stroke)
        elif event.type == InkEventType.STROKE_POINT and event.point is not None and self._air_stroke:
            self._air_stroke.append_point(self._normalised_to_scene(event.point))
        elif event.type == InkEventType.STROKE_END:
            self._finish_air_stroke()

    def _normalised_to_scene(self, point: Point) -> QPointF:
        x = 0.06 + point.x * 0.88
        y = 0.08 + point.y * 0.84
        return self.workspace.canvas.mapToScene(QPoint(round(x * self.workspace.canvas.viewport().width()),
                                                       round(y * self.workspace.canvas.viewport().height())))

    def _finish_air_stroke(self) -> None:
        if self._air_stroke is not None:
            item, self._air_stroke = self._air_stroke, None
            if item.scene() is self.workspace.scene:
                self.workspace.scene.removeItem(item)
            self.workspace.canvas.add_item(item, "Add air stroke")

    def camera_settings(self) -> None:
        index, accepted = QInputDialog.getInt(self, STRINGS[self.language]["camera_settings"],
                                               "Camera index", self._camera_index, 0, 16)
        if accepted:
            self._camera_index = index
            self.settings.setValue("camera_index", index)

    def start_calibration(self) -> None:
        if not self._worker or not self._worker.isRunning():
            QMessageBox.information(self, STRINGS[self.language]["calibration_title"],
                                    STRINGS[self.language]["camera_off"])
            return
        self._calibration = CalibrationSession(mirror_x=False)
        self._calibration_step = 0
        self._cal_capture_active = False
        self.calibration_dialog = CalibrationDialog(self.language, self)
        self.calibration_dialog.capture_button.clicked.connect(self._begin_calibration_capture)
        self.calibration_dialog.show()

    def _begin_calibration_capture(self) -> None:
        if not self._calibration:
            return
        self._cal_capture_points = []
        self._cal_capture_active = True
        self.calibration_dialog.capture_button.setEnabled(False)
        self.calibration_dialog.progress.setText(STRINGS[self.language]["calibrating"])
        self.capture_timer.start()

    def _collect_calibration_point(self, point: Point) -> None:
        self._last_raw_point = point
        if self._cal_capture_active:
            self._cal_capture_points.append(point)

    def _finish_calibration_capture(self) -> None:
        self._cal_capture_active = False
        if not self._calibration:
            return
        if len(self._cal_capture_points) < 5:
            self.calibration_dialog.progress.setText(STRINGS[self.language]["calibration_retry"])
            self.calibration_dialog.capture_button.setEnabled(True)
            return
        for point in self._cal_capture_points:
            self._calibration.add(point)
        self._calibration_step += 1
        if self._calibration_step < 4:
            self.calibration_dialog.set_step(self._calibration_step)
            self.calibration_dialog.progress.setText(STRINGS[self.language]["calibration_intro"])
            self.calibration_dialog.capture_button.setEnabled(True)
            return
        try:
            profile = self._calibration.finish()
            profile.save(calibration_path())
            if self._worker:
                self._worker.set_calibration(profile)
            self.calibration_dialog.set_step(4, STRINGS[self.language]["calibration_done"])
            QTimer.singleShot(1200, self.calibration_dialog.accept)
        except (OSError, ValueError) as exc:
            self.calibration_dialog.progress.setText(str(exc))
            self.calibration_dialog.capture_button.setEnabled(True)

    def show_about(self) -> None:
        QMessageBox.about(self, STRINGS[self.language]["about"],
                          STRINGS[self.language]["about_text"])

    def toggle_presentation(self) -> None:
        if self._presenting:
            self._presenting = False
            self.workspace.presentation_exit.hide()
            for widget in (self.workspace.top_left, self.workspace.top_right,
                           self.workspace.left_rail, self.workspace.bottom_tools,
                           self.workspace.status_panel, self.workspace.zoom_panel):
                widget.show()
            if self._was_maximized:
                self.showMaximized()
            else:
                self.showNormal()
            self.workspace.reposition()
            return
        self._presenting = True
        self._was_maximized = self.isMaximized()
        for widget in (self.workspace.top_left, self.workspace.top_right,
                       self.workspace.left_rail, self.workspace.bottom_tools,
                       self.workspace.status_panel, self.workspace.zoom_panel,
                       self.workspace.background_panel, self.workspace.camera_preview):
            widget.hide()
        self.workspace.presentation_exit.show()
        self.showFullScreen()

    def _try_recovery(self) -> None:
        path = self._recovery_path()
        if not path.is_file():
            return
        try:
            self._loading = True
            self.board_title, _ = load_board(path, self.workspace.scene)
            self.workspace.title_edit.setText(self.board_title)
            self.setWindowTitle(f"{self.board_title} — Likhio Board")
            self._dirty = False
            self.workspace.save_label.setText(STRINGS[self.language]["saved"])
        except (OSError, ValueError, KeyError, TypeError):
            pass
        finally:
            self._loading = False

    def closeEvent(self, event) -> None:  # noqa: N802
        if self._worker and self._worker.isRunning():
            self._worker.requestInterruption()
            self._worker.wait(5000)
        if self._dirty:
            self._autosave()
        super().closeEvent(event)


def create_application(argv: list[str] | None = None) -> QApplication:
    app = QApplication(argv or sys.argv)
    app.setApplicationName("Likhio Board")
    app.setOrganizationName("Likhio")
    app.setApplicationVersion("0.2.0")
    load_brand_fonts()
    app.setFont(QFont("Inter", 10))
    return app


def main() -> int:
    app = create_application()
    window = LikhioWindow()
    window.show()
    return app.exec()
