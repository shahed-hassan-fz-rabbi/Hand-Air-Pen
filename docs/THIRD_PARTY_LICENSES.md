# Third-party license inventory (prototype)

This is an initial inventory for the local prototype, not a completed commercial license review. Package versions are pinned in the requirements files. PyInstaller gathers available Python wheel license directories into the install's licenses/python tree; font and overview notices are bundled separately. Review the actual generated installer payload before distribution.

| Component | Use | License/status |
| --- | --- | --- |
| PySide6 Essentials / Qt for Python 6.10.1 | Desktop UI, scene graphics, and vector export | The wheel metadata lists LGPL-3.0-only, GPL-2.0-only, or GPL-3.0-only. Qt for Python's current [commercial-use guidance](https://doc.qt.io/qtforpython-6/commercial/index.html) describes Community Edition as LGPLv3/GPLv3 and tells commercial users to obtain the commercial wheels rather than install the Community Edition from pip. This pip-built prototype is not cleared for closed-source commercial distribution. Resolve the Qt licensing path and applicable notices, relinking/source obligations before shipping. |
| Shiboken6 6.10.1 | PySide6 binding runtime | Qt for Python component; review its wheel license notices with PySide6. |
| MediaPipe Python Tasks 1.4.0 | Local 21-point hand landmark inference | MediaPipe repository is Apache-2.0; review exact wheel notices. |
| OpenCV contrib 5.1.0.95 | Webcam capture, color conversion, preview | Apache-2.0 for current OpenCV 5.x; audit enabled modules and include notices. |
| Google Hand Landmarker task asset | Local hand model in the app | Google's model card identifies Apache-2.0. Verify the downloaded model/version and include its notice. |
| NumPy 2.5.5 | Array frames for MediaPipe/OpenCV | Include resolved package notices. |
| Manrope variable font | Brand headings | SIL Open Font License 1.1; notice copied to licenses/fonts. |
| Inter variable font | Desktop UI | SIL Open Font License 1.1; notice copied to licenses/fonts. |
| Hind Siliguri Regular and SemiBold | Bengali UI/text | SIL Open Font License 1.1; notice copied to licenses/fonts. |
| PyInstaller 6.22.3 | Build-time freezer; Python runtime is embedded in app | Review PyInstaller license exception and notices against the pinned build. |
| AirPen/Likhio source | Prototype implementation | No project source license is selected. Owner must choose one before public source/commercial distribution. |

The setup includes the camera runtime and fonts; it is unsigned and for prototype evaluation only. The PySide6 Essentials wheel's `LicenseRef-Qt-Commercial.txt` notice is bundled with its distribution license directory. The license table should be reconciled against the exact transitive dependency tree and installer contents for each release.
