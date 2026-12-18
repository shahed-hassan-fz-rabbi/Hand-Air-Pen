# Likhio Board design system

## Direction

Canvas first, quiet chrome, and one clear teal action. The official wordmark and sweeping pen arc are the distinctive brand element; the workspace around them stays calm and precise. Avoid permanent navigation sidebars, decorative gradients, neon accents, cards inside the canvas, or controls that do not work.

## Tokens

The canonical color map is in `src/likhio/tokens.py`; typography and logo rules are in [BRAND_GUIDELINES.md](BRAND_GUIDELINES.md).

- **Spacing:** 4, 8, 12, 16, 20, 24, 32, 48, 64 px.
- **Radii:** 8 px controls; 10 px buttons; 14 px floating rails; 16 px panels; 20 px dialogs.
- **Type:** 32/24/18/14/13/12 px scale for display/title/section/body/button/label.
- **Icons:** consistent 20 px stroke icons with rounded caps; icon-only tools have tooltips and accessible names.
- **Motion:** brief 120–220 ms responses for state changes; no decorative animation; respect reduced motion.
- **Contrast:** body text >=4.5:1; important control boundaries and icon states >=3:1.

## Workspace layout

```text
┌ logo · board title · menu · undo/redo · paper · save ─── Air Pen · Present · Export · Settings ┐
│                                                                                              │
│  Select                                                                                     │
│  Hand                                  writing canvas                                        │
│  Pen                                                                                         │
│  Pencil                                                                                      │
│  Highlighter                                                                                 │
│  Eraser                                                                                      │
│  Text                                                                                 camera │
│  Rectangle                                                                                   │
│  Ellipse                                                                                     │
│  Line                                                                                         │
│  Camera / hand / gesture status        color · width · opacity         zoom · fit             │
└──────────────────────────────────────────────────────────────────────────────────────────────┘
```

The canvas fills the window. Controls float over the paper with compact white or dark surfaces and soft shadows. The brand/menu strip sits top left; Air Pen is the only primary-colored call to action. The tool rail stays narrow and vertically centered. Ink properties float at the bottom center, camera and hand status bottom left, and zoom controls bottom right. The camera preview appears only when Air Pen is running; it can be moved, resized, minimized, or hidden.

## Interaction

- **Board paper:** pure white on new boards. Color, pattern, spacing, pattern color, and opacity are per-board and saved separately from ink. Theme changes preserve paper settings.
- **Ink:** editable vector strokes and text, rounded ends, color/width/opacity, and stroke smoothing. Tools shown in the rail are implemented: selection/move, pan, pen, pencil, highlighter, stroke eraser, text, rectangle, ellipse, and line.
- **History and files:** undo/redo, local recovery save, `.likhio` board files, PNG with or without paper, and PDF export.
- **Air Pen:** starts only after a user action. Camera frames stay local and are not persisted. Stop closes the camera. Tracking loss lifts the virtual pen.
- **Theme and language:** light/dark chrome is independent of the board. English/Bengali labels use bundled fonts.
- **Keyboard:** P pen, E eraser, H hand, V select, T text, R rectangle, O ellipse, L line, A Air Pen, Space+drag pan, Ctrl+Z/Y history, Ctrl+S save, Ctrl+O open, Ctrl+N new, Ctrl+wheel zoom, F11 presentation, Esc exit presentation.

## Accessibility and scope

Controls are keyboard focusable, icon-only controls have names/tooltips, and errors identify what happened. Low-motion UI is the default. At this milestone there is no share/account flow, multi-page board navigation, image/PDF import, or text recognition; these controls are omitted rather than presented as working tools.
