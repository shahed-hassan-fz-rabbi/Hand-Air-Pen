# Performance and native-code decision

## Current measurements

The reproducible comparison in `benchmarks/compare_ink.py` uses generated 30 Hz paths with fixed random noise. The filter comparison reports normalized-coordinate RMSE, residual jitter ratio, and median operation time per sample; the interpolation comparison reports analytic path error and median time per input segment. It does not represent a hand, a webcam, Bengali/English writing, or a low-end laptop. Current filter samples include EMA as a simple baseline.

On this development environment, the 20-run median was about 0.10–0.14 ms/sample for Kalman, 0.002 ms/sample for EMA, and 0.004–0.008 ms/sample for One Euro configurations. These are small fractions of a 33 ms frame budget, but the timings are host-specific and only measure the filter operation. MediaPipe Tasks loaded and ran on the LiteRT CPU/XNNPACK path for a synthetic blank image; its inference duration was not recorded. Full camera-to-ink latency is unknown.

The canvas benchmark places 1,000, 5,000, or 10,000 rect objects around the viewport, performs 200 indexed area queries, and renders a 1280×720 scene to an offscreen image. BSP depth 12 measured 0.081/0.153/0.107 ms median query and 0.242/0.596/0.317 ms p95 at those object counts; viewport render measured 3.68/5.33/3.54 ms. At 10,000 objects, depth 8 was substantially slower in an earlier run (4.938 ms median, 10.919 ms p95), so the scene uses depth 12. These timings describe QGraphicsScene queries and offscreen rendering on this host, not a physical display or low-end target machine. The final app bundle is 411.8 MiB before installer compression; the setup file is 112.5 MiB.

## Production direction

- Keep the gesture and ink algorithms in Python during research because core costs are small in this synthetic run and Python makes parameter iteration easy.
- MediaPipe's installed Tasks package already invokes native LiteRT CPU inference. Keep it as the tracking baseline until real camera profiling identifies a limit.
- Do not build a separate C++ engine yet. First profile p50/p95 capture, inference, gesture, filter, interpolation, and render time on a representative low-end laptop. Prototype a C++/native path only if a stage consumes a meaningful share of the latency budget or causes sustained dropped frames.
- If a native prototype is justified, compare the same saved landmark/video sequences and device using p95 end-to-end latency, dropped frames, CPU, memory, startup time, installer size, and license/build burden. Preserve one implementation as the reference and require measured improvement before replacing it.

## Low-end laptop settings in the prototype

The webcam demo defaults to 640x480, local CPU inference, and one active selected hand from at most two detections. It avoids uploading frames. Prediction remains opt-in because this synthetic benchmark increased error at a 20 ms horizon. Live user sessions are required before choosing production defaults.
