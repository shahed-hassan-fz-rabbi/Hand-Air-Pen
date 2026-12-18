# Gesture specification draft

| Pose | Action | Current rule |
| --- | --- | --- |
| Index only | Draw | Index PIP angle at least 150 degrees; other long fingers and thumb folded |
| Index + middle | Hover | Index and middle PIP angles at least 150 degrees; ring and pinky folded |
| Open palm | Erase | Four long fingers extended; thumb extended and separated from index MCP |
| Closed fist | Pause | No long finger extended; thumb folded |
| Thumb/index pinch | Select | Tip distance no more than 0.28 palm widths |

The prototype uses a 0.10 second stable-pose dwell before accepting an action. Long-finger joints enter the extended state at 150 degrees and remain extended until they fall below 140 degrees. Pinch enters at 0.28 palm widths and remains active until the tips separate beyond 0.358 palm widths. Ambiguous poses lift the pen immediately. Missing or low-confidence tracking ends the stroke and resets the filter; a returning hand must satisfy the draw dwell again. This prevents a line from bridging a tracking gap.

The prototype applies enter/release hysteresis to each long-finger joint and to thumb and pinch state. These geometry thresholds are initial defaults, not validated user settings. Follow-up work should add user adjustment, broader handedness/orientation tests, and an optional pinch-to-write mode. Finger extension based on landmark joint angles can be ambiguous under occlusion or strong perspective; the vision adapter should use world landmarks when available and be evaluated with held-out motion recordings.
