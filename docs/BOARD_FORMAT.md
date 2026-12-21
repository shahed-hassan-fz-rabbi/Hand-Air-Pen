# Shared Likhio board format

The current browser and Windows prototypes exchange `.likhio` files as UTF-8 JSON with `format: "likhio-board"` and `schema_version: 1`. The schema is documented in `src/likhio/project.py` and `web/src/lib/board-document.ts`.

## Existing objects

- Strokes and shapes: `type` is `stroke`, `rectangle`, `ellipse`, or `line`; `points` contains pairs of floating-point world coordinates; `position`, `color`, `width`, `opacity`, and `smoothing` retain the existing desktop meanings.
- Text: `type: "text"` stores `text`, `position`, `color`, `font_family`, and `font_size`.
- Board paper stores background color, pattern, pattern color, opacity, and spacing.

Text cards extend the existing text object with optional `background_color`, `text_width`, and `padding`. Objects can also carry an optional stable `id` used by the browser Yjs adapter. The current desktop code preserves that ID while loading and saving; older version-1 files without IDs retain the same appearance.

Colors from Qt use `#AARRGGBB`. The browser converts them before CSS Canvas rendering and writes the same format back so desktop color parsing stays compatible.

Rotation, lock, group, and layer metadata also remain additive fields. The browser collaboration layer uses object IDs and ephemeral Yjs updates; the shared file still stores a validated board snapshot. Comment threads, permission records, and durable Yjs operation history live outside the `.likhio` document.

Cross-platform snapshot round-trip is covered by `tests/fixtures/shared-editing.likhio`. Hosted collaboration and offline operation replay still need validation before the file contract is considered production-ready.
