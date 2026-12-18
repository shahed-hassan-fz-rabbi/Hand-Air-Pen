"""Small, consistent vector-style controls drawn from inline Lucide-like SVGs."""

from __future__ import annotations

from PySide6.QtCore import QByteArray, QRectF, Qt
from PySide6.QtGui import QIcon, QPainter, QPixmap
from PySide6.QtSvg import QSvgRenderer


_PATHS = {
    "menu": '<path d="M4 7h16M4 12h16M4 17h16"/>',
    "undo": '<path d="M9 14 4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-2"/>',
    "redo": '<path d="m15 14 5-5-5-5"/><path d="M20 9H10a6 6 0 0 0 0 12h2"/>',
    "save": '<path d="M5 3h12l4 4v14H3V3z"/><path d="M7 3v6h10V3M7 21v-8h10v8"/>',
    "background": '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17M3.5 12h17"/>',
    "pen": '<path d="m4 20 4.5-1 10.8-10.8a2.5 2.5 0 0 0-3.5-3.5L5 15.5 4 20z"/><path d="m14.5 6.5 3 3"/>',
    "pencil": '<path d="m4 20 4.5-1L19 8.5 15.5 5 5 15.5 4 20z"/><path d="m13.5 7 3.5 3.5M3 21h18"/>',
    "highlighter": '<path d="m5 14 7-9 7 5-7 9H5z"/><path d="m4 19 1-5h7M3 21h12"/>',
    "eraser": '<path d="m7 20-4-4 9-11a2 2 0 0 1 3 0l6 5-8 10H7z"/><path d="m10 8 7 7M13 20h8"/>',
    "select": '<path d="m5 3 14 11-7 1-3 6L5 3z"/>',
    "hand": '<path d="M8 12V5a1.5 1.5 0 0 1 3 0v6-8a1.5 1.5 0 0 1 3 0v8-6a1.5 1.5 0 0 1 3 0v7-4a1.5 1.5 0 0 1 3 0v7c0 5-3 8-8 8h-1c-3 0-5-2-6-4l-2-4a1.8 1.8 0 0 1 3-2z"/>',
    "text": '<path d="M4 5h16M12 5v15M8 20h8"/>',
    "rect": '<rect x="4" y="5" width="16" height="14" rx="1.5"/>',
    "ellipse": '<circle cx="12" cy="12" r="8"/>',
    "line": '<path d="M5 19 19 5"/><circle cx="5" cy="19" r="1.5"/><circle cx="19" cy="5" r="1.5"/>',
    "camera": '<rect x="3" y="6" width="13" height="12" rx="2"/><path d="m16 10 5-3v10l-5-3z"/>',
    "present": '<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M8 21h8M12 17v4"/>',
    "export": '<path d="M12 15V3m0 0L7 8m5-5 5 5"/><path d="M5 13v7h14v-7"/>',
    "plus": '<path d="M12 5v14M5 12h14"/>',
    "minus": '<path d="M5 12h14"/>',
    "fit": '<path d="M8 3H5a2 2 0 0 0-2 2v3M16 3h3a2 2 0 0 1 2 2v3M21 16v3a2 2 0 0 1-2 2h-3M3 16v3a2 2 0 0 0 2 2h3"/>',
    "theme": '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z"/>',
    "settings": '<circle cx="12" cy="12" r="3"/><path d="m19.4 15 .1.1 1.1 1.9-2 3.4-2.3-.5-.2.1-2.2 1.3-.5 2.2h-4l-.5-2.2-2.2-1.3-.2-.1-2.3.5-2-3.4 1.1-1.9-.1-.2v-2.5l-1-1.9 2-3.4 2.2.5.2-.1 2.2-1.3L9.6 3h4l.5 2.2 2.2 1.3.2.1 2.3-.5 2 3.4-1.1 1.9.1.2v2.5z" transform="translate(1 -1) scale(.92)"/>',
    "close": '<path d="m6 6 12 12M18 6 6 18"/>',
    "air": '<path d="M4 16c2-1 3-5 5-5s2 4 4 4 3-8 7-8"/><circle cx="20" cy="7" r="2"/>',
    "check": '<path d="m5 12 4 4L19 6"/>',
    "calibrate": '<path d="M4 4h4M4 4v4M20 4h-4M20 4v4M4 20h4M4 20v-4M20 20h-4M20 20v-4"/><circle cx="12" cy="12" r="3"/>',
}


def icon(name: str, color: str = "#173C45") -> QIcon:
    path = _PATHS.get(name, _PATHS["air"])
    svg = f"""<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 24 24">
    <g fill="none" stroke="{color}" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">{path}</g></svg>"""
    renderer = QSvgRenderer(QByteArray(svg.encode("utf-8")))
    pixmap = QPixmap(64, 64)
    pixmap.fill(Qt.GlobalColor.transparent)
    painter = QPainter(pixmap)
    renderer.render(painter, QRectF(0, 0, 64, 64))
    painter.end()
    return QIcon(pixmap)
