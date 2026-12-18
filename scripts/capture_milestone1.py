"""Capture a deterministic, camera-free Likhio Board workspace screenshot."""

from __future__ import annotations

import os
import sys
import tempfile
from pathlib import Path

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
_settings_home = tempfile.TemporaryDirectory(prefix="likhio-capture-")
os.environ["LOCALAPPDATA"] = _settings_home.name
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from PySide6.QtCore import QPointF, QSettings  # noqa: E402

QSettings.setDefaultFormat(QSettings.Format.IniFormat)
QSettings.setPath(QSettings.Format.IniFormat, QSettings.Scope.UserScope,
                  os.environ["LOCALAPPDATA"])

from likhio.board import BoardTextItem, StrokeItem  # noqa: E402
from likhio.workspace import LikhioWindow, create_application  # noqa: E402


def main() -> int:
    app = create_application(["likhio-milestone1-screenshot"])
    window = LikhioWindow()
    window.resize(1440, 900)
    window.workspace.title_edit.setText("Workshop plan")
    window.board_title = "Workshop plan"
    scene = window.workspace.scene

    scene.addItem(StrokeItem([QPointF(-98, 32), QPointF(-52, 32)], "#269C93", 2.4,
                             kind="line", smoothing=0))
    scene.addItem(StrokeItem([QPointF(120, 32), QPointF(166, 32)], "#269C93", 2.4,
                             kind="line", smoothing=0))

    cards = (
        (-270, "Capture ideas", "Start with the useful\nquestions and signals."),
        (-52, "Shape a plan", "Group the thoughts\ninto clear next steps."),
        (166, "Share clearly", "Keep the whole team\non the same page."),
    )
    for x, title, detail in cards:
        scene.addItem(StrokeItem([QPointF(x, -28), QPointF(x + 172, 92)],
                                 "#8BBDBA", 1.4, kind="rectangle", smoothing=0))
        scene.addItem(StrokeItem([QPointF(x + 10, -18), QPointF(x + 56, -18)],
                                 "#269C93", 4, kind="line", smoothing=0))
        scene.addItem(BoardTextItem(title, QPointF(x + 12, 0), "#173C45", "Manrope", 15))
        scene.addItem(BoardTextItem(detail, QPointF(x + 12, 31), "#587478", "Inter", 11))

    scene.addItem(BoardTextItem("Ideas become clearer when they can move.",
                                QPointF(-267, 133), "#587478", "Inter", 14))
    scene.addItem(BoardTextItem("আজকের ভাবনা", QPointF(166, 132), "#269C93",
                                "Hind Siliguri", 17))
    try:
        window.show()
        app.processEvents()
        window.workspace.canvas.centerOn(QPointF(-45, 42))
        app.processEvents()

        target = Path(__file__).resolve().parents[1] / "docs" / "screenshots" / "likhio-board-milestone-1.png"
        target.parent.mkdir(parents=True, exist_ok=True)
        if not window.grab().save(str(target), "PNG"):
            raise RuntimeError(f"Could not write screenshot: {target}")
        print(f"saved={target} size={target.stat().st_size} bytes")
    finally:
        window.close()
        app.processEvents()
        _settings_home.cleanup()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
