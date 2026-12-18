"""Measure indexed viewport queries and rendering for thousands of objects."""

from __future__ import annotations

import argparse
import os
import statistics
import sys
import time
from pathlib import Path

os.environ.setdefault("QT_QPA_PLATFORM", "offscreen")
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "src"))

from PySide6.QtCore import QRectF, Qt  # noqa: E402
from PySide6.QtGui import QColor, QImage, QPainter, QPen, QUndoStack  # noqa: E402
from PySide6.QtWidgets import QApplication, QGraphicsRectItem, QGraphicsScene  # noqa: E402

from likhio.board import BoardScene, CanvasView  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--objects", type=int, default=5000)
    parser.add_argument("--queries", type=int, default=200)
    parser.add_argument("--depth", type=int, default=12)
    args = parser.parse_args()
    if args.objects < 1 or args.queries < 1:
        parser.error("objects and queries must be positive")

    app = QApplication.instance() or QApplication([])
    scene = BoardScene()
    scene.setItemIndexMethod(QGraphicsScene.ItemIndexMethod.BspTreeIndex)
    scene.setBspTreeDepth(args.depth)
    pen = QPen(QColor("#269C93"), 2)
    pen.setCosmetic(True)
    columns = 100
    rows = (args.objects + columns - 1) // columns
    for index in range(args.objects):
        row, column = divmod(index, columns)
        x = column * 120 - (columns - 1) * 60
        y = row * 120 - (rows - 1) * 60
        item = QGraphicsRectItem(QRectF(x, y, 72, 48))
        item.setPen(pen)
        item.setBrush(QColor("#D8ECEB"))
        scene.addItem(item)

    view = CanvasView(scene, QUndoStack())
    view.resize(1280, 720)
    view.show()
    app.processEvents()
    source = view.mapToScene(view.viewport().rect()).boundingRect()

    query_ms: list[float] = []
    visible_counts: list[int] = []
    for index in range(args.queries):
        offset = (index % 5) * 24
        query = QRectF(-640 + offset, -360 + offset / 2, 1280, 720)
        started = time.perf_counter()
        matches = scene.items(query, Qt.ItemSelectionMode.IntersectsItemBoundingRect,
                              Qt.SortOrder.DescendingOrder)
        query_ms.append((time.perf_counter() - started) * 1000)
        visible_counts.append(len(matches))

    image = QImage(1280, 720, QImage.Format.Format_ARGB32_Premultiplied)
    image.fill(QColor("#FFFFFF"))
    painter = QPainter(image)
    started = time.perf_counter()
    scene.render(painter, QRectF(image.rect()), source, Qt.AspectRatioMode.IgnoreAspectRatio)
    painter.end()
    render_ms = (time.perf_counter() - started) * 1000
    query_sorted = sorted(query_ms)
    p95 = query_sorted[min(len(query_sorted) - 1, int(len(query_sorted) * 0.95))]

    print(f"objects={args.objects} queries={args.queries} index=BSP depth={args.depth}")
    print(f"visible_items={statistics.median(visible_counts):.0f} median/query={statistics.median(query_ms):.3f} ms p95/query={p95:.3f} ms")
    print(f"viewport_render={render_ms:.2f} ms at 1280x720")
    view.close()
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
