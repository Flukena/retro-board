# UI standard

One set of sizes for every screen. Colours are not part of it: they stay the Warm Studio colours of
`src/client/ui/theme.js`. `src/client/ui/ui-standard.test.js` reads every stylesheet and every inline style, and fails
on a text size, weight, line height, corner, line, ring or shadow outside the scale. So extend the scale here and in
`theme.js` first, or do not use the value. Heights, spacing and touch sizes are measured in the browser by the
`spacing`, `mobile` and `poker` checks of `scripts/live-check-all.mjs`.

## Scale

| What | Values | Tokens |
|---|---|---|
| Text | 12, 13, 14, 16, 20, 28, 40px | `--type-caption` `-label` `-body` `-title` `-heading` `-page` `-display` |
| Weight | 400, 500, 600 | `--weight-regular` `-medium` `-strong` |
| Line height | 1.3 titles, 1.6 text; 1 for a lone glyph or number | `--leading-title` `--leading-text` |
| Corners | 6, 8, 12, 16px, capsule, circle | `--radius-sm` `-md` `-lg` `-xl` `-pill` `-round` |
| Lines | 1px; 1.5px around text fields; 2px for the focus ring | `--line-width` `--field-line-width` |
| Shadows | two | `--shadow-pop` `--shadow-modal` |
| Control height | 28, 36, 44px | `--control-small` `--control-height` `--control-touch` |
| Spacing | 4px grid | `--space-1` … `--space-8` |

- **Text.** 13px on controls, 14px for running text (16px on pages made for reading), 12px for the smallest notes;
  nothing is smaller. Headings are 600, controls, labels and links 500, the rest 400. No capitals and no
  letter-spacing: Thai has neither.
- **Corners.** 6 for small pieces inside something (menu rows, thumbnails), 8 for buttons and fields, 12 for cards,
  menus and floating bars, 16 for dialogs and large cards. The capsule is for badges, the circle for avatars and dots.
- **Shadows** belong to things that float: `--shadow-pop` for bars, menus and toasts, `--shadow-modal` for dialogs.
  Buttons and cards have none.
- **Touch.** On phones and touch tablets every control is at least 44px and every text field uses 16px text.

## Buttons

`Button` in `src/client/ui/UiPrimitives.jsx`; variants in `ui-variants.js`.

| Variant | Use |
|---|---|
| `PRIMARY` | The one main action of a screen or dialog |
| `DEFAULT` | Any other action |
| `QUIET` | Buttons on a bar, a countdown or a page header, and the close button of a card: no border and no fill, also under the pointer |
| `ACTIVE` | A mode that is switched on |
| `DANGER` | Confirming something that cannot be undone |

Icon-only buttons add `rb-btn--icon` (36px) or `rb-btn--icon-sm` (28px). A button that floats over the board by itself
adds `rb-btn--floating`, which gives it the surface and shadow of a bar. The banners at the top of the board keep
`DEFAULT` and `PRIMARY` for the action they ask for.

## Pages outside the board

`src/client/ui/page-frame.css` and the `--page-*` tokens give every page one 1200px frame with a 24px gutter (16px on
phones) and a 64px header, so the logo stays in place from page to page. The logo tile is 32px, the name beside it
16px / 600. Text pages read in an 800px column. Page titles are 28px; section titles are 20px and headings inside
cards and text pages 16px. The landing title alone is 40px (28px on phones).

A page that only carries a message (opening a room, a locked room, a crash) uses `MessageScreen` in `src/client/ui/`.

## Board

`src/client/chrome/chrome-layout.js` holds every layout number of the floating chrome; `theme.js` passes the ones the
stylesheets need on as `--chrome-*`. The top bar is 52px high, everything floats 12px from the window edge (8px on
phones), the tool rail is 84px wide (76px on phones), banners and countdowns are 48px high, and the controls in the
bottom row are 36px (44px on phones).

## Outside the standard

Stickies, zones, text and images are the board's content. They are also drawn into the minimap, PNG, PDF and the Public
Wall, and their sizes scale with the zoom, so they keep their own tokens. The other exceptions are listed with a reason
in `ui-standard.test.js`.
