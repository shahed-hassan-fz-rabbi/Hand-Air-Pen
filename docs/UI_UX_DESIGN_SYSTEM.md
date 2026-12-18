# UI/UX design system

Likhio Board follows the brand colors, typography, and workspace rules in the root DESIGN_SYSTEM.md and BRAND_GUIDELINES.md files.

The implemented view is canvas first: official logo and editable board name at top left, board history/background/save controls beside it, Air Pen/presentation/export/settings at top right, a narrow real-tools rail on the left, drawing properties at bottom center, camera and gesture state at bottom left, and zoom/fit at bottom right. The camera preview is only shown after the user starts tracking.

Light/dark chrome and board paper are separate. New boards start with pure white paper; board color and paper pattern are stored in the .likhio file. Ink items are editable vectors and use a separate scene layer. The settings panel includes color, pattern, spacing, pattern color, and opacity controls.

English and Bengali interface labels use bundled Inter/Manrope and Hind Siliguri fonts. UI icons use consistent 20px strokes and accessible names/tooltips. Camera frames stay local. The current prototype does not offer sharing, accounts, image/PDF import, multiple pages, or OCR; absent tools are intentionally not presented as active controls.

No hardware scaling, accessibility, Bengali/English handwriting, or live camera performance claim has been validated yet. See TEST_REPORT.md for actual offscreen UI checks.
