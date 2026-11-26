# UI style brief: university internship management app

Design a professional, calm administrative web app for Selçuk University. All copy is in Turkish. Build it on Bootstrap 5 with a balanced, information-dense layout. Don't add helper text, decorative icons, illustrations, gradients, shadows or animations.

## Typography
- Montserrat, weights 400–700. Base size 14px, line-height 1.6.
- Page h1 24px/700. Section h2 16px/700. Both use the heading color `#0d2d5e`.
- Eyebrow labels are 12px/700, uppercase, letter-spacing .06em, color `#8a6500`.

## Colors
- Navy (sidebar) `#153165`, darkest `#0a1628`
- Primary blue `#1c458b`, hover `#0d2d5e`
- Accent yellow `#ffc90d`. Use it sparingly, only for active and current states.
- Text: ink `#1e293b`, body `#334155`, muted `#64748b`
- Lines `#e2e8f0`, soft surface `#f5f8fc`, app background `#f3f6fb`

## Status badges (pill, 12px/600)
| Tone | Background / text |
|---|---|
| Neutral | `#eef2f7` / `#52637a` |
| Waiting | `#fff4d1` / `#7d5d00` |
| Warning | `#ffecdf` / `#a2521b` |
| Success | `#e3f4ea` / `#1f6f4c` |
| Stopped | `#fbe7e7` / `#a23d3d` |
| Info | `#e5edfa` / `#1c458b` |
                                                                                                    ## Layout
- **Sidebar**: 248px wide, navy, sticky. The white logo sits at the top with a 2px yellow divider under it. Nav links are 13px/500 in `#c9d3ea`. The active link gets a yellow tint background (`rgba(255,201,13,.12)`), yellow text and a 3px yellow inset bar on the left. At the bottom, show a yellow circular avatar, the user's d logout icon button.
- **Top bar**: 56px tall, white, with a bottom border. It holds a breadcrumb or unit name on the left and today's date in muted text on the right.
- **Content**: max width 1640px, 22–28px padding. A heading row has the h1 on the left and the main action on the right.
- **Mobile** (below 760px): the sidebar becomes an off-canvas drawer opened by a hamburger button, and tables collapse into stacked, labeled rows.                                                    ## Components
- **Panels**: white, 1px `#e2e8f0` border, 10px radius, 20px padding, 18px gap between panels. Use one panel per section and never nes
- **Buttons**: 8px radius, 13px/600, 10×18px padding. Primary is filled blue. Secondary is white
with a thin border. Small buttons a
- **Tables**: 13px text. The header row uses a `#f5f8fc` background with 12px/600 text in `#475569`. In each cell, show bold primary text with a small muted line under it. Put a single action in the rightmost column.
- **Step bar**: a row of small rouned dot.
  - Done: green (`#effaf3`, dot `#1f8a5c`) with a tick.
  - Current: pale yellow (`#fffaeb`, dot `#ffc90d`).
  - Stopped: red (`#fdf1f1`, dot `#
  - Waiting: muted grey.
- **Timeline** (activity history): a 2px `#dce5f2` line on the left, with small dots that have a white fill and a blue ring.
- **Dialog**: centered, max 460px w navy backdrop.
- **Focus**: a 3px `#0d2d5e` outline. On navy backgrounds, use a yellow outline instead.

## Login
A split screen. The left side is a navy panel with the university seal and the app name. The right side is a centered white login card.