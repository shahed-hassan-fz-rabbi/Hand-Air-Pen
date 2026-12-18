# Test report

## Likhio Board 0.2.0 prototype

Status: unit suite passed in this checkout.

The unit suite uses Python's built in `unittest` and synthetic 21 point landmark examples. It checks gesture recognition/hysteresis, hand selection, stable dwell, filtering, local calibration, interpolation/corner retention, and the invariant that tracking loss ends a stroke.

### Results

- `python -m unittest discover -s tests -v`: 25 tests passed, including Qt checks for vector drawing/history, Bengali project round-trip, PNG/PDF export, world/screen round trips, cursor-anchored zoom, Air Pen mapping, wheel/Space panning, and scene expansion. The optional sticky-note styling round-trip also passes.
- `python -m compileall -q src tests benchmarks scripts`: passed.
- `benchmarks/benchmark_canvas.py` ran at 1,000, 5,000, and 10,000 indexed objects (200 viewport queries each). At BSP depth 12, median/p95 query time was 0.081/0.242 ms, 0.153/0.596 ms, and 0.107/0.317 ms; offscreen 1280×720 renders were 3.68, 5.33, and 3.54 ms. At 10,000 objects depth 8 measured 4.938/10.919 ms in an earlier comparison, so depth 12 is used. These are synthetic, host-specific measurements.
- MediaPipe Tasks 1.4.0 loaded the external model and processed a synthetic 640x480 blank frame in VIDEO mode on LiteRT CPU/XNNPACK; `_select_hand` correctly returned no hand.
- `python -m airpen.camera_demo --help` passed with the optional packages in `.venv`.
- PyInstaller rebuilt the one-folder app from this tree. Inno Setup produced `dist\installer\LikhioBoard-Setup-0.2.0.exe` (112.5 MiB); the bundled app folder is 411.8 MiB. The package includes embedded Python, Qt Essentials, OpenCV, MediaPipe, NumPy, fonts, notices, and the hand model.
- `scripts/smoke_installer.ps1` passed: silent install to a unique temporary directory, checks for the executable/Python runtime/hand model/Hind Siliguri font, offscreen app startup, and silent uninstall. It uses isolated recovery storage and did not open a camera.
- `scripts/capture_milestone1.py` saved the camera-free UI image at `docs/screenshots/likhio-board-milestone-1.png`.
- The installer is unsigned and remains a prototype artifact, not a production release. Qt's commercial-use guidance calls for commercial wheels for commercial users; distribution terms and obligations need a release review.
- An OpenCV drawing smoke check confirmed fractional fixed-point coordinates render into the canvas.

## Browser product slice

- `cd web && npm run lint -- --quiet`: passed.
- `cd web && npm run typecheck`: passed.
- `cd web && npm test`: 6 tests passed for the shared `.likhio` document, transforms, adaptive filter, and text-object bounds.
- `cd web && npm run build`: optimized Next.js 16.5.3 production build passed for `/`, `/workspace`, and `/board/[id]`.
- `cd web && npm audit`: 0 vulnerabilities.
- Browser smoke check at desktop and 390 px mobile widths: the landing page and local guest board opened; a test pen stroke rendered and undo removed it; the board appeared in local workspace and was moved to recoverable Trash. Browser console reported no errors. The camera was not started, so browser camera compatibility remains unverified.
- `benchmarks/compare_ink.py` ran successfully. The reported timings are medians of 20 runs on this development environment; each filter run starts from a fresh filter instance. Results remain synthetic and hardware-specific.

### Motion filter benchmark

300 generated samples at 30 Hz; RMSE is normalized-coordinate error against the analytic path. Jitter is second-difference error ratio to raw input. Lower is better for the first two metrics.

| Trace | Filter | RMSE | Jitter ratio | µs/sample |
| --- | --- | ---: | ---: | ---: |
| Wave | Raw | 0.003649 | 1.000 | <0.1 |
| Wave | EMA | 0.006020 | 0.277 | 2.13 |
| Wave | One Euro default | 0.012866 | 0.144 | 7.58 |
| Wave | One Euro faster | 0.009132 | 0.195 | 7.39 |
| Wave | One Euro responsive | 0.004950 | 0.328 | 7.09 |
| Wave | Kalman | 0.002183 | 0.143 | 140.50 |
| Wave | Kalman + 20 ms prediction | 0.003042 | 0.157 | 118.82 |
| Corner | Raw | 0.003649 | 1.000 | <0.1 |
| Corner | EMA | 0.007259 | 0.279 | 1.90 |
| Corner | One Euro default | 0.015899 | 0.147 | 4.32 |
| Corner | One Euro faster | 0.011194 | 0.197 | 4.04 |
| Corner | One Euro responsive | 0.005863 | 0.330 | 3.98 |
| Corner | Kalman | 0.003268 | 0.146 | 132.38 |
| Corner | Kalman + 20 ms prediction | 0.004390 | 0.159 | 100.31 |

For these generated traces, Kalman had the lowest RMSE with jitter attenuation similar to the default One Euro setup. EMA was faster than either but attenuated less jitter. The tested 20 ms prediction increased RMSE. This does not select a production filter: recorded handwriting and live user trials are still required.

### Curve interpolation benchmark

80 clean samples per analytic path, 8 subdivisions per segment. Error is normalized-coordinate RMSE between interpolated samples and the analytic curve. Time is the median cost per input segment across 20 runs.

| Trace | Method | RMSE | µs/input segment |
| --- | --- | ---: | ---: |
| Wave | Linear | 0.000069 | 6.87 |
| Wave | Cubic Bezier | 0.000519 | 22.15 |
| Wave | Catmull-Rom | 0.000133 | 21.62 |
| Corner | Linear | 0.000417 | 6.88 |
| Corner | Cubic Bezier | 0.000687 | 24.74 |
| Corner | Catmull-Rom | 0.000336 | 21.58 |

Catmull-Rom had the lowest error for the corner trace among cubic methods; the live streaming interpolator falls back to linear samples around turns of 45 degrees or more to preserve corners. Linear interpolation performed best on the sampled smooth wave.

These checks do not measure live FPS, end to end latency, gesture accuracy on people, handwriting quality, lighting robustness, or device compatibility. The OpenCV `shift=8` renderer offers 1/256 pixel coordinate increments, not 1/256 pixel camera accuracy. No physical camera or target hardware test was possible in the current environment. EMA has only synthetic results; resampling remains unbenchmarked.
