# Shared Likhio board format

The current browser and Windows prototypes exchange `.likhio` files as UTF-8 JSON with `format: "likhio-board"` and `schema_version: 1`. The schema is documented in `src/likhio/project.py` and `web/src/lib/board-document.ts`.

## Existing objects

- Strokes and shapes: `type` is `stroke`, `rectangle`, `ellipse`, or `line`; `points` contains pairs of floating-point world coordinates; `position`, `color`, `width`, `opacity`, and `smoothing` retain the existing desktop meanings.
- Text: `type: "text"` stores `text`, `position`, `color`, `font_family`, and `font_size`.
- Board paper stores background color, pattern, pattern color, opacity, and spacing.

Text cards extend the existing text object with optional `background_color`, `text_width`, and `padding`. Those additions are ignored by old readers but are now rendered and round-tripped by the current desktop code. Old version-1 files without them retain the same appearance.

Colors from Qt use `#AARRGGBB`. The browser converts them before CSS Canvas rendering and writes the same format back so desktop color parsing stays compatible.

Future collaborative operations, comments, history, groups, and permissions need a versioned document migration and conflict semantics before they are added to the file contract. Cloud and real-time services are not part of the current local web prototype.
