"""Local, versioned Likhio board project files."""

from __future__ import annotations

import json
from math import isfinite
import os
from pathlib import Path
import re
from tempfile import NamedTemporaryFile

from PySide6.QtCore import QPointF
from PySide6.QtGui import QColor
from PySide6.QtWidgets import QGraphicsItem

from .board import BoardScene, BoardTextItem, StrokeItem
from .tokens import DEFAULT_BOARD, PATTERNS


PROJECT_VERSION = 1
PROJECT_SUFFIX = ".likhio"


def _pair(value) -> QPointF:
    if not isinstance(value, (list, tuple)) or len(value) != 2:
        raise ValueError("A board point must have two coordinates.")
    return QPointF(float(value[0]), float(value[1]))


def _editing_metadata(record: dict) -> dict:
    object_id = record.get("id")
    if object_id is not None and (not isinstance(object_id, str) or not re.fullmatch(r"[A-Za-z0-9_-]{1,80}", object_id)):
        raise ValueError("A board item has an invalid object identifier.")
    rotation = float(record.get("rotation", 0.0))
    if not isfinite(rotation) or abs(rotation) > 36000:
        raise ValueError("A board item has an invalid rotation.")
    locked = record.get("locked", False)
    if not isinstance(locked, bool):
        raise ValueError("A board item has an invalid lock state.")
    group_id = record.get("group_id")
    if group_id is not None and (not isinstance(group_id, str) or not 1 <= len(group_id) <= 80):
        raise ValueError("A board item has an invalid group identifier.")
    layer_value = record.get("layer")
    layer = None if layer_value is None else float(layer_value)
    if layer is not None and (not isfinite(layer) or abs(layer) > 1_000_000):
        raise ValueError("A board item has an invalid layer.")
    return {"rotation": rotation, "locked": locked, "group_id": group_id,
            "layer": layer, "object_id": object_id}


def serialise_board(title: str, scene: BoardScene) -> dict:
    items = []
    for item in scene.items():
        if isinstance(item, (StrokeItem, BoardTextItem)):
            items.append(item.serialise())
    return {
        "format": "likhio-board",
        "schema_version": PROJECT_VERSION,
        "title": title.strip() or DEFAULT_BOARD["title"],
        "board": {
            "background_color": scene.background_color.name(QColor.NameFormat.HexArgb),
            "pattern": scene.pattern,
            "pattern_color": scene.pattern_color.name(QColor.NameFormat.HexArgb),
            "pattern_opacity": scene.pattern_opacity,
            "pattern_spacing": scene.pattern_spacing,
        },
        "items": items,
    }


def save_board(path: str | Path, title: str, scene: BoardScene) -> Path:
    target = Path(path).expanduser()
    if target.suffix.lower() != PROJECT_SUFFIX:
        target = target.with_suffix(PROJECT_SUFFIX)
    target.parent.mkdir(parents=True, exist_ok=True)
    payload = json.dumps(serialise_board(title, scene), ensure_ascii=False,
                         indent=2, allow_nan=False)
    temp_path = None
    try:
        with NamedTemporaryFile("w", encoding="utf-8", newline="\n",
                                dir=target.parent, prefix=target.name + ".",
                                suffix=".tmp", delete=False) as stream:
            temp_path = Path(stream.name)
            stream.write(payload)
            stream.flush()
            os.fsync(stream.fileno())
        temp_path.replace(target)
    finally:
        if temp_path is not None and temp_path.exists():
            temp_path.unlink()
    return target


def load_board(path: str | Path, scene: BoardScene) -> tuple[str, list]:
    payload = json.loads(Path(path).expanduser().read_text(encoding="utf-8"))
    if payload.get("format") != "likhio-board" or payload.get("schema_version") != PROJECT_VERSION:
        raise ValueError("This is not a supported Likhio board project.")
    board = payload.get("board", {})
    background = QColor(board.get("background_color", DEFAULT_BOARD["background_color"]))
    pattern_color = QColor(board.get("pattern_color", "#DFE9E9"))
    pattern = board.get("pattern", "plain")
    if not background.isValid() or not pattern_color.isValid():
        raise ValueError("The board contains an invalid color.")
    if pattern not in {value for _, value in PATTERNS}:
        raise ValueError("The board uses an unknown background pattern.")
    opacity = float(board.get("pattern_opacity", 0.75))
    spacing = int(board.get("pattern_spacing", 24))
    if not 0.0 <= opacity <= 1.0 or not 8 <= spacing <= 128:
        raise ValueError("The board pattern settings are outside supported limits.")

    items = []
    for record in payload.get("items", []):
        if not isinstance(record, dict):
            raise ValueError("A board item is invalid.")
        item_type = record.get("type")
        color = QColor(record.get("color", "#173C45"))
        if not color.isValid():
            raise ValueError("A board item has an invalid color.")
        position = _pair(record.get("position", (0, 0)))
        metadata = _editing_metadata(record)
        if item_type == "text":
            item = BoardTextItem(
                str(record.get("text", "")), position,
                color.name(QColor.NameFormat.HexArgb),
                str(record.get("font_family", "Manrope")),
                int(record.get("font_size", 24)),
                str(record["background_color"]) if record.get("background_color") else None,
                float(record["text_width"]) if record.get("text_width") is not None else None,
                float(record.get("padding", 14.0)),
                **metadata,
            )
        else:
            kind = item_type if item_type in {"stroke", "rectangle", "ellipse", "line"} else None
            if kind is None:
                raise ValueError(f"Unsupported board item type: {item_type}")
            points = [_pair(p) for p in record.get("points", [])]
            if not points:
                continue
            width = min(128.0, max(1.0, float(record.get("width", 4.0))))
            item = StrokeItem(points, color.name(QColor.NameFormat.HexArgb), width,
                              min(1.0, max(0.05, float(record.get("opacity", 1.0)))),
                              kind, min(1.0, max(0.0, float(record.get("smoothing", 0.65)))),
                              **metadata)
            item.setPos(position)
        items.append(item)

    for item in scene.items():
        if isinstance(item, (StrokeItem, BoardTextItem)):
            scene.removeItem(item)
    scene.background_color = background
    scene.pattern = pattern
    scene.pattern_color = pattern_color
    scene.pattern_opacity = opacity
    scene.pattern_spacing = spacing
    for item in items:
        scene.addItem(item)
    scene.update()
    return str(payload.get("title") or DEFAULT_BOARD["title"]), items
