# Performance and package report

## 2026-12-22 — UI refinement

- No performance benchmark was run for this visual-only update. Existing hardware and synthetic measurements remain unchanged and environment-specific.

Measurements in this report describe this Windows 10 host and the current prototype build. They are not targets or guarantees for low-end laptops.

## Windows package

| Measure | Result | Method / limits |
| --- | ---: | --- |
| Inno Setup installer | 112.6 MiB | `dist/installer/LikhioBoard-Setup-0.2.0.exe`, built with Python 3.14, PyInstaller 6.22.3, and Inno Setup. |
| Installed app folder | 411.8 MiB | Recursive file total for the one-folder PyInstaller bundle. |
| Idle working set | 68.4 MiB | Installed app after a 4-second offscreen launch; no camera, board objects, or visible window. |
| Sampled idle CPU | 0% | Two-second sample after the same offscreen startup, rounded to 0.01%, normalized by logical processor count. A short idle sample is not a sustained-use benchmark. |
| Startup check | Alive after 4 seconds | The installer smoke test verifies the process remains running after four seconds; it does not time first paint or camera readiness. |

The refreshed installer passed silent install, required-file checks, offscreen app launch, and silent uninstall. It is unsigned and remains a prototype distribution artifact.

## Existing canvas benchmark

The synthetic desktop benchmark uses Qt's BSP index, simple rectangles, 200 viewport queries, and one 1280×720 offscreen render. Existing measurements at BSP depth 12 were:

| Objects | Median query | P95 query | Render |
| ---: | ---: | ---: | ---: |
| 1,000 | 0.081 ms | 0.242 ms | 3.68 ms |
| 5,000 | 0.153 ms | 0.596 ms | 5.33 ms |
| 10,000 | 0.107 ms | 0.317 ms | 3.54 ms |

These host-specific synthetic figures exclude realistic mixtures of text, notes, strokes, interaction, and camera input. They do not establish user-perceived latency.

## Browser

- Optimized Next.js 16.5.3 production build passed for `/`, `/workspace`, and `/board/[id]`.
- Responsive UI checks covered 280px through 1440px viewports, including 640×360 and 280×360. No browser memory or frame-time benchmark was run for this layout pass.
- `npm audit --audit-level=low` reported zero vulnerabilities.
- Browser memory, frame time, and 1,000+ object performance were not measured in this refinement.

## Camera and active drawing

Camera-to-ink latency, live tracking/render FPS, long-session CPU, active drawing memory, and webcam compatibility were not measured. The diagnostics panel reports local live values when a user starts Air Writing; no camera was activated during this review.

## Package size candidates

- The app source does not call `sounddevice`; the current MediaPipe dependency graph still bundles it and several PortAudio variants.
- The app source does not call Matplotlib; PyInstaller's MediaPipe import graph includes Matplotlib and its data files.
- The current spec collects broad MediaPipe modules and Qt translations. Hand-landmarker runtime dependency tracing could reduce the package, but these exclusions need an installed-app tracking smoke test before they are applied.
- Do not remove license and notice files to reduce size. Recheck Qt, MediaPipe, OpenCV, NumPy, model, and font distribution terms before a commercial release.
