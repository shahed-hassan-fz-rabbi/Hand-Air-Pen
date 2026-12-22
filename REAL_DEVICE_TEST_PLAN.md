# Likhio real device and classroom test plan

Status: **prepared, not physically executed**. The loopback LiveKit setup only accepts the same laptop. A public HTTPS staging frontend and reachable LiveKit project are prerequisites for the laptop-to-Android and different-network cases below.

## Evidence labels

- **Simulated:** Playwright/Edge contexts, generated camera/display tracks, synthetic socket loss, or a desktop browser resized to a phone viewport.
- **Physical:** a person-selected real device, camera, microphone, display surface, and network. Record device/browser/OS, date, result, and any failure. A physical result must not be inferred from a simulated test.

## Required matrix

| Scenario | Setup | Procedure | Result |
| --- | --- | --- | --- |
| Laptop teacher, Android student | HTTPS staging URL; laptop on Wi-Fi; Android on the same Wi-Fi; LiveKit reachable from both | Host creates a guest room, copies invite/QR, student joins with display name, both draw, exchange audio, then end room | Not run — physical devices and hosted staging required |
| Independent browsers | Laptop Edge/Chrome profiles or a second computer | Join as different participants; verify host/guest roles and board updates in both directions | Simulated local two-context path exists; latest share/recovery rerun pending |
| Different internet connections | Laptop on broadband; Android on mobile data or a separate ISP | Join, draw, speak, share screen, reconnect after a short network interruption | Not run — hosted SFU/TURN required |
| Real microphone and webcam | Physical laptop and Android media devices | Grant permission only after tapping each control; check both participants hear/see each other; deny and retry permissions | Not run — prior checks use browser fake devices |
| Webcam plus Air Writing | Laptop with working camera | Start local Air Writing, then separately enable meeting camera; write while the meeting is active; confirm the Air Writing frames remain local and are not the meeting video unless the user chose to broadcast the camera | Not run — physical camera required |
| Late join and reconnection | Hosted room with at least one existing participant | Join after drawing has started; interrupt one client’s network; verify current board arrives and new edits continue | Simulated signaling close/reconnect and replay was previously verified locally; physical path not run |
| Full-screen/window/tab share | Desktop browser and a second participant | Use the browser picker to choose each offered surface; verify readable remote video; try system audio; stop from Likhio and from browser’s native stop control | Simulated capture lifecycle is under automated verification. Physical picker choices and audio support are browser/OS-specific and unverified |
| Presenter switch | Two participants share in turn | Select each active presenter; end one share and verify the stage falls back to the remaining share; ensure camera tiles remain available | Simulated multi-presenter coverage is under automated verification; physical devices not run |
| Android responsive layout | Android Chrome on actual phone | Join via link/QR, use chat/raise hand, view shared screen, and draw when permitted in portrait and landscape | Not run — a resized desktop viewport is only simulated evidence |

## Recording a physical result

For each scenario, record the device model, Android/Windows version, browser version, network type, approximate time, exact steps, and outcome. Capture screenshots only when they do not expose private board content. Keep webcam processing opt-in. Do not record microphone/camera footage for debugging without the participant’s explicit consent.

