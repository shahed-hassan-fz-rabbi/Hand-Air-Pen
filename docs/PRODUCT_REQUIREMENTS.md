# Product requirements draft

## Goal

Provide a Windows whiteboard where users can write naturally with finger movement observed by a standard webcam. Core writing should work offline, camera processing should remain local, and the app must not claim pressure sensing.

The current prototype captures language-neutral freeform ink. Bengali and English support means users can draw either script as strokes; OCR, transliteration, and script-aware correction are not implemented.

## First release scope

1. Locally track one hand and expose landmark confidence and tracking loss.
2. Use calibration and configurable draw/hover/erase/pause/select gestures.
3. Produce separated, smoothed ink strokes with undo and local autosave.
4. Provide clear camera lifecycle controls, keyboard access, light/dark themes, and English/Bengali localization foundations.
5. Offer local PNG/PDF export before account or subscription requirements are introduced.

## Acceptance approach

Writing quality, gesture accuracy, latency, and frame rate are release gates to be defined from real users and held out recordings. The 60 FPS rendering, 30 FPS tracking, under 80 ms latency, and 95% gesture accuracy values in the brief are targets, not measured results. Bengali vowel signs, headline strokes, dots, punctuation, cursive English, and mathematical notation must be included in evaluation.

## Deferred scope

Infinite canvas, multi-page projects, imports, selection and shape tools, presentation/recording, accounts, payments, admin, and marketing site are later milestones. Real payment activation and public publishing require owner authorization.
