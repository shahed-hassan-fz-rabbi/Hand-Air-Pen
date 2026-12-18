# Roadmap

## Phase 1 — Likhio identity and design system (implemented)

- [x] Use the supplied lowercase wordmark without changing its colors or proportions.
- [x] Define Mist & Lagoon tokens, light/dark themes, type roles, spacing, and UI rules.
- [x] Bundle Manrope, Inter, and Hind Siliguri fonts with OFL notices.
- [x] Add English and Bengali labels for the workspace.

## Phase 2 — Whiteboard workspace (implemented prototype)

- [x] Canvas-first window with floating top, side, and bottom controls.
- [x] Vector pen, pencil, highlighter, stroke eraser, shapes, text, selection, and pan.
- [x] Paper colors/patterns, custom colors, spacing/opacity controls, and independent app theme.
- [x] Local save/recovery, .likhio open/save, undo/redo, PNG and PDF export.
- [x] Camera preview and gesture/status overlay integrated with the local MediaPipe core.
- [x] Keyboard shortcuts and presentation mode.
- [ ] Validate at 1366×768, 1600×900, 1920×1080, 2560×1440, 4K, and 100–200% scaling on Windows devices.
- [ ] Test on physical cameras and complete accessibility/keyboard review.

## Phase 3 — Natural air ink and calibration

- [ ] Capture representative, consented English and Bengali writing traces for held-out evaluation.
- [ ] Compare filter, resampling, and prediction settings against human stroke quality and end-to-end latency.
- [ ] Tune camera robustness, hand orientation, occlusion recovery, and personal calibration.
- [ ] Validate long-running camera lifecycle and recovery on lower-end laptops.

## Phase 4 — Broader board workflows

- [ ] Add pages, import, templates, presentation controls, and richer local project recovery.
- [ ] Add OCR/script-aware features only after Bengali and English data evaluation and offline model review.

## Phase 5 — Distribution

- [ ] Complete Qt, model, and transitive dependency licensing/notice review and select source license.
- [ ] Sign the installer and update packages; complete privacy/security review and installer QA.
- [ ] Build website, account, education/business licensing, and payments only after owner approval. Do not publish or activate real payments without authorization.
