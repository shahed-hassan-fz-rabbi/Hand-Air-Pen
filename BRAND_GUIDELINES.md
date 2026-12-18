# Likhio brand guidelines

## Brand

- **Brand name:** Likhio; use the lowercase wordmark artwork as supplied.
- **Product:** Likhio Board.
- **English tagline:** Write freely. Create effortlessly.
- **Bangla tagline:** বাতাসে লিখিও।
- **Category:** AI-powered air writing and interactive whiteboard.
- **Audience:** teachers, students, online educators, presenters, creators, and institutions.

## Logo use

Use `src/likhio/assets/likhio-logo.png` as the official supplied logo. It is an RGBA PNG with a transparent background. Preserve the original 2062:763 proportions, artwork, and teal colors. Do not redraw, crop, recolor, stretch, or add effects. The desktop keeps a small white chip behind the logo in both app themes so the dark wordmark remains legible.

## Mist & Lagoon palette

| Role | Token | Hex |
| --- | --- | --- |
| Primary teal | `primary` | `#245E68` |
| Primary hover | `primary-hover` | `#1D5059` |
| Primary pressed | `primary-pressed` | `#173C45` |
| Accent teal | `accent` | `#269C93` |
| Accent hover | `accent-hover` | `#20867F` |
| Mint light | `mint-light` | `#D8ECEB` |
| Mint soft | `mint-soft` | `#EDF7F6` |
| App background | `app-bg` | `#F7FAFA` |
| Board white | `canvas` | `#FFFFFF` |
| Primary text | `text` | `#173C45` |
| Secondary text | `text-secondary` | `#587478` |
| Muted text | `muted` | `#718A8D` |
| Border | `border` | `#DFE9E9` |
| Divider | `divider` | `#E7EEEE` |
| Success | `success` | `#218568` |
| Warning | `warning` | `#D99A32` |
| Error | `error` | `#D95353` |
| Information | `info` | `#397DB7` |

Use the exact values in `src/likhio/tokens.py`. Dark theme tokens are in the same module. A new board always starts at pure white; changing the app theme does not change its paper color or pattern.

## Typography

- **Manrope:** brand-adjacent headings and board title.
- **Inter:** English UI and controls.
- **Hind Siliguri:** Bengali interface and board text.

These font files and their SIL Open Font License notices ship in the repository and installer for offline display. System font fallback remains enabled.

## Voice

Use plain, concise verbs and sentence case. Buttons say what they do, such as “Save board” or “Start Air Pen.” Statuses identify the current state and include a recovery step for errors. Do not claim accuracy, latency, language recognition, or production readiness before measured verification.
