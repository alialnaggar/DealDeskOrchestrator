# Console style file

Every later card follows this file. Part 1 describes the tokens in `phase-2-implementation/console/console.css` and `theme.js`. Part 2 is the rule set (rewritten in card 12: liquid glass and motion). Part 3 says what card 12 built, where, and what is left. Front end only. Libraries are allowed if they clearly improve the look (see `overhaul/libraries.md`; none was needed so far). Words on screen change only when a fix needs it.

## 1. Tokens as built

All tokens are CSS custom properties on `:root`. Dark is the default; `:root[data-theme="light"]` overrides the colours only.

### Theme switching (`theme.js`, `js/palette.js`)
- `theme.js` runs in `<head>` before first paint. It sets `data-theme="dark"` or `"light"` on `<html>` from `localStorage["dd-theme"]`; if that is missing or not one of the two, from `prefers-color-scheme`; if matchMedia is unavailable, dark.
- The sun/moon button (`data-action="theme"`) and the command-bar items "Theme: Dark" / "Theme: Light" change it and save it.
- Before the script runs (or with scripts off) a `@media (prefers-color-scheme: light)` block on `:root:not([data-theme])` gives the light colours.

### Colour (dark / light)
| Token | Dark | Light | Use |
|---|---|---|---|
| `--bg` | #07080b | #f4f5f8 | page (a soft light at the top, `body::before`, scrolls away with the page) |
| `--surface` | #0c0d11 | #ffffff | panels |
| `--inner` | #121319 | #eff1f5 | boxes inside a panel, table heads, inputs |
| `--raised` | #16181f | #ffffff | command bar fallback |
| `--hover` | #ffffff08 | #00000007 | row and button hover |
| `--ink` / `--ink2` / `--ink3` | #f4f5f8 / #a9b0bd / #8d93a0 | #15161b / #4d515b / #5f636d | text, secondary text, labels (only `--ink` and `--ink2` on glass) |
| `--line` / `--line2` / `--line3` | #1d1f26 / #2a2d36 / #3a3e4a | #e4e6ec / #d7dae2 / #c3c7d1 | borders: faint, normal, strong |
| `--brand` / `--brand-2` | #5b5fe8 / #4a4fd6 | same | fills of the one accent button ("New deal"), primary buttons, logo mark: a top-to-bottom gradient from `--brand` to `--brand-2` (white text 4.94:1 at the light end) |
| `--accent` | #8b8cff | #5b5fe8 | focus ring, selected state, current-page mark, reading-progress line |
| `--link` | #9aa2ff | #4247c4 | links |
| `--accent-bg` / `--accent-line` / `--accent-tint` / `--ring` | accent at 12% / 35% / 8% / 33% | accent at 8% / 28% / 5% / 28% | selected and focus tints |
| `--ok` `--ok-bg` `--ok-line` | #5fcf8e, 10% tint, 33% line | #18703f, #e6f4ec, #a8d5bb | ready for approval, pass |
| `--warn` `--warn-bg` `--warn-line` `--warn-dot` | #f0b84a family | #8a5300, #fdf1d8, #ecd29b, #d98a00 | needs correction, approval needed |
| `--crit` `--crit-bg` `--crit-line` `--crit-solid` | #f47b72 family, solid #c23b3b | #b42318, #fdecea, #f1b5af, solid #c9322a | fail, failed |
| `--unk` `--unk-bg` | #b4bcd0, 8% tint | #4b5160, #eef0f3 | cannot confirm, unknown |

| `--glass` / `--glass-2` | #121319 at 85% / #0c0d11 at 88% | white at 89% / #f8f9fc at 91% | glass fill, top and bottom stop |
| `--glass-edge` `--glass-hi` `--glass-glow` `--glass-solid` | white 10% / 14% / indigo glow / #14151b | ink 8% / white 90% / white glow / #fbfbfd | hairline edge, inner top highlight, pointer glow, solid fallback |
| `--pill` `--pill-edge` `--btn` `--btn-hi` `--lift` | | | header hover pill, button fill and top highlight, hover lift shadow |

Measured contrast: every text colour is at least 4.5:1 on `--bg`, `--surface`, `--inner` and on `--bg` under the top light (lowest: light `--ink3` 5.05:1, light `--ok` 5.15:1). On glass, measured over the worst backdrop met while scrolling the two longest packages, see Part 3.

### Type
- `--font`: Inter, then system sans. `--mono`: JetBrains Mono, then system mono. (The fonts are now served from the console's own `fonts/` folder as woff2 files, Inter and JetBrains Mono, latin and latin-ext, with their licence files; nothing is loaded from another site. The system fonts remain the fallback.)
- Scale: `--t-micro` 12, `--t-xs` 12, `--t-sm` 13, `--t-base` 13 (body), `--t-md` 15, `--t-lg` 17, `--t-h3` 17, `--t-h2` 22 to 28 fluid, `--t-h1` 28 to 40 fluid.
- Weights 400, 500, 600. Headings have negative tracking (-0.028em h1, -0.022em h2). The big page titles carry a quiet top-to-bottom light (`--ink` to `--ink2`, `background-clip:text`; plain colour in forced-colours mode). Body has `font-variant-numeric: tabular-nums` and Inter features `cv01`, `ss03`.

### Spacing, radius
- `--s1` 4, `--s2` 8, `--s3` 12, `--s4` 16, `--s5` 24, `--s6` 32, `--s7` 48.
- `--r-s` 6 (tags, key caps), `--r-m` 10 (inputs, row highlights), `--r-l` 14 (panels, results matrix, tables), `--r-xl` 22 (floating glass), `--r-pill` 999 (buttons, chips, pills, header pills, Ask dock, compact bar).
- Page frame: `--page-pad` 16 to 48, `--bar-gap` 10 (8 on phones), `--bar-h` 56, `--stick` (where sticky things sit under the floating bar).

### Motion
- `--dur-fast` 140 ms (colour, light), `--dur` 260 ms (hover movement), `--dur-slow` 420 ms (reveals), `--dur-spring` 600 ms (spring entrances).
- `--ease-out` cubic-bezier(.22,1,.36,1); `--ease-drawer` cubic-bezier(.32,.72,0,1); `--spring` a `linear()` curve of a damped spring with about 4% overshoot (Safari 17.2+, Chrome 113+; older browsers ignore the declaration and fall back to `ease`).

### Depth
- Floating glass that stays on screen while the page scrolls (top bar, compact bar, Ask dock) has no outer shadow: an inset top highlight and a hairline only (see Part 3, frame time). `--shadow-up` (large) is kept for the command bar and the chat panel, which do not sit over a scrolling page. `--lift` is the short shadow under a lifted button or chip. `--overlay` is the dim behind the command bar.

## 2. Rules

### Colours
1. Two themes, dark and light, same layout. The accent `#5b5fe8` is used only for the one filled header action ("New deal"), primary buttons, focus, the selected state, the current-page mark, links and the reading-progress line.
2. Status colours are separate from the accent and never reused for decoration: ready for approval = green, needs correction = amber, cannot confirm = grey-blue, failed = red.
3. Status is never colour alone: every status carries its word and a shape. Ready/pass = tick or filled dot; needs correction = diamond with "!"; pass, approval needed = rounded square with "!"; failed check, failed run = triangle with "!"; cannot confirm = dashed circle with "?"; not assessed = dash. A triangle and a diamond are never used for each other.
4. Gradients are allowed for light, never for meaning: the glass fill, the accent button, the soft top light of the page, the edge ring of the command bar and chat panel, the big titles, the reading-progress line.

### Glass
5. Liquid glass only on the top bar (card 15). The compact title bar, the Ask bar, the command bar and the chat panel and sheet are fully solid (`--glass-solid`; a test in `tests/design.test.mjs` fails on any translucent background, blur or opacity on them). Never on tables, panels or reading text.
6. Recipe: two-stop tinted translucent fill (85 to 91% opaque), `backdrop-filter` and `-webkit-backdrop-filter` blur 20 px with saturate 170% (top bar only; the other floating surfaces are solid, rule 5), 1 px hairline edge, inset top highlight, large radius, and with a mouse a radial glow that follows the pointer (only while hovered). No SVG refraction filter.
7. Text on glass uses `--ink` or `--ink2` only, and reaches 4.5:1 over the worst backdrop measured while scrolling; status colours on glass colour the shape, not the word.
8. Without backdrop-filter support, or with `prefers-reduced-transparency: reduce`, every glass surface is a solid tinted surface (`--glass-solid`).
9. Surfaces that stay on screen while the page scrolls get no outer shadow and no masked ring, and only the top bar among them is blurred (each cost frame time in WebKit, see Part 3).
10. Header utility buttons (Search, theme, Deal queue) are plain words at rest; a glass pill with its edge fades and scales in on hover and on keyboard focus. "New deal" is the one filled accent button.

### Type
11. Inter for text, JetBrains Mono for numbers, ids and codes; both self-hosted. Tabular figures; number columns right-aligned with their header.
12. Base text 13 px; nothing under 12 px. Headings sentence case, tight tracking, left-aligned.

### Spacing, shape
13. Spacing in 4 px steps. Radii: 6 tags, 10 inputs, 14 panels and tables, 22 floating glass, capsules for buttons, chips and pills.
14. Every screen works at 1024 px and 390 px wide: no sideways page scroll (tables, the results matrix and the package jump strip scroll inside their own box).

### Motion
15. Hover moves things, not only colour: buttons and chips lift 1 px with a short shadow, arrows nudge, status shapes grow, queue rows slide an arrow in and grow their shape, results-matrix cells raise an outline layer, the Ask glyph tilts, the theme icon turns. On touch the same movement answers `:active` and `:focus-visible`.
16. Every `:hover` rule sits inside `@media (hover:hover)`; every movement on hover, press or focus sits inside `(prefers-reduced-motion: no-preference)`.
17. Spring (`--spring`) for movement that settles, `--ease-out` for fades and growth. Prefer `transform`, `translate`, `scale`, `opacity`; the only layout-moving animation left is the ladder pin (`left`, one small element).
18. The review package moves with the reading: a 2 px progress line at the top, a compact solid title bar (deal id, customer, outcome) once the big heading has scrolled under the top bar, section rules that draw in, sections that rise in, bars that grow to their value, run-record rows one after another.
19. Page changes use the View Transitions API (Safari 18+, Chrome 111+; others swap at once): the old page fades, the new one rises, the top bar stays, the deal id and outcome travel between a queue row and the package. The theme switch opens as a circle from the button.
20. Each effect runs once per trigger. Nothing loops, pulses or ticks (the matrix spinner while a check runs is the one exception). Values are never invented or counted up: a number shows its real value from the first frame; a bar only grows to a value already printed beside it.
21. `prefers-reduced-motion: reduce` turns all of it off: no view transitions, no reveals (everything shown at once), no hover movement, no pointer glow; colour and light changes stay.

### Touch and size
22. On touch screens every target is at least 44 x 44 px (phones keep the header buttons at 44 px; the filter and jump strips keep 44 px chips).

### Still banned
Emoji, icon bubbles, cards inside cards, thick coloured left borders, pulsing dots, glass on tables or reading text, outer shadows on glass that stays on screen while scrolling, loading anything from another site at run time.

## 3. What card 12 built, and what is left

Branch `work/overhaul-motion` (from 0e86289). Stage 1 `269157b`, Stage 2 `304abdb`, Stage 3 `fdcbfcb` and `27ac72c`. Files: `console.css` (tokens), `css/glass.css` (glass, header, dock, compact bar, chat panel, phone strips), `css/motion.css` (all hover, press, focus, scroll and page motion), `js/motion.js` (pointer glow, scroll effects, View Transitions); small hooks in `js/app.js`, `js/package.js`, `js/util.js`, `js/matrix.js`. No library, no build step.

| Rule | State |
|---|---|
| 1 to 4 colour and shapes | Done. Failed check and failed run use one triangle with "!" (was a cross, and a diamond in the run record); needs correction keeps the diamond. |
| 5 to 10 glass | Done. Measured text contrast on glass over the worst backdrop met while scrolling the two longest packages (text hidden, bar background sampled, darkest or brightest pixel): lowest 5.88:1 (dark, `--ink2` words), 6.25:1 (light); `--ink` words 11.6:1 or more. WebKit here paints no blur, so its figures are the unblurred worst case. |
| 11 to 14 type, shape, widths | Done. No sideways page scroll at 390 px on queue, four packages and form (Chromium and WebKit). |
| 15 to 21 motion | Done and checked by `tests/design.test.mjs` (hover inside `(hover:hover)`, movement inside `no-preference`, reduce block, no view transition with reduced motion, nothing counts up). The deal value no longer counts up. |
| 22 touch | Kept from card 10; the phone strips keep 44 px chips. |
| Size | All console CSS and JS 47.8 KB gzip before, 55.7 KB after (+7.9 KB). |
| Frame time while scrolling a package (16 px per frame) | Chromium 145: 16.7 ms mean, p95 16.7 ms (same as before). WebKit 27.2 here is a headless software build (no GPU), where even the old console misses 16 ms: 1024 px dark 72 ms mean (old 41 ms), 390 px light 41 ms (old 22 ms). Outer shadows and masked rings on the scrolling glass were removed and the blur kept on the top bar only among scrolling surfaces because of these measurements. |

Left:
- WebKit frame time is still about 1.8 times the old console in this software renderer; it must be checked on a real iPad (Safari Web Inspector, Timelines) before calling it smooth there.
- Final critique pass: the five-step strip names at 390 px now keep a 6 px gap (fixed); the items below were left as not cheap.
- A lone "details" fold under the package's next-step sentence; the chat sheet's empty log is a large blank area on phones.
- Tooltips are still the browser's own (`title`); none was made glass.
- The matrix spinner still turns while a check runs (the one allowed loop).

## Part 4: card 15 (branch work/overhaul-final-2, cut from work/overhaul-final 9fd07de)

- Visible words are those of the evaluated version e9f16e6, word for word and capital for capital: the section labels ("What to do", "How close to the limits", "What is wrong", "The fix, verified", "Ready to send", "How each check ended", "How the run went"), the heading shape ("ID / Review package", then the heading sentence, then the outcome pill), codes and ids in place (no "details" fold added), "approver message", "function message", "what changed", "Problem P1", the run-record lines, the matrix with its original words, the live-run heading, the new-deal intro and upload order, uppercase eyebrows and table heads. No sentence was reworded for readability. `overhaul/words_diff.py` proves it; the result is in `overhaul/words-check.md`.
- Controls without text keep a label for screen readers only (`aria-label`), never visible text.
- Ask pill: below 1600 px it is a solid bar docked at the foot of the window and the page keeps room under its last row. A reference (`.ref`) shows its longer text on focus or tap (CSS only, no page words added).
- Status shapes: circle with tick (ready), diamond with "!" (needs correction), dashed circle with "?" (cannot confirm), triangle with "!" (failed); the same shapes on queue rows, queue filter chips and command-bar deal items.
- Top bar: worst-case text contrast with no blur, over white or black behind, is 5.51:1 dark and 6.16:1 light (`overhaul/topbar_contrast.py`).

## Part 5: cards 17A, 17B and 18 (branch work/overhaul-final-3)

### Home page (`#queue`)
- Top to bottom: welcome block (headline and one line), one big primary button "Submit a new deal" with three small numbered steps, then "Deals already checked" with its hint line, the filter chips and the list. All words are in `js/words.js` (draft wording, one place).
- A list row is the deal id, the customer and the outcome word with its status shape. Intake-rejected deals also show "Kept in this browser tab only". No region, value or date column.
- On phones the button is full width, the steps stack, and each row is the id on its own line with customer and outcome below it.
- The header has no "Deal queue" button; the brand links home. The back link on the run and package pages says "Home" (so does the command-bar entry).

### Run page (`#run-…`)
- Title and description follow the check that is running ("Checking <customer>: <check>", one sentence about what that check looks at). When the run ends, the top block becomes the outcome block: title with the customer and the outcome in plain words, one sentence, the button "Open review package" (or "Open run record"). No auto-scroll. Never "Running", "Live run" or "Checking" after the end.
- Needs correction: amber panel with the diamond; the one-line problem is the first problem of the package that is already loaded for the result (its own wording, AI-marked if AI worded it). Without a problem entry the generic outcome sentence stays.
- The steps are an animated pipeline (`js/flow.js`, `css/flow.css`): one node per check (Intake and the four checks), a line between nodes that fills once the check before it has ended without stopping the chain, a soft pulse on the node being worked on, and a shape that draws itself by stroke when its check ends: circle with tick (pass), rounded square "!" (pass, approval needed), triangle "!" (fail or error), dashed circle "?" (cannot confirm, drawn through a mask), dash (not assessed). Plain SVG and CSS; the movement lives only in `@media (prefers-reduced-motion:no-preference)`; with reduced motion the shapes just appear. Vertical below 640 px. Each node carries its status word for screen readers.
- When the run has ended the pipeline shows the original deal's round (it matches the outcome); the repair-rounds table below is unchanged and shows every round.

### Package page
- Order of the top block: heading, outcome sentence, "Jump to results", "Jump to actions", "Resubmit …", then the section chips. Section order: details, problems, numbers, corrected deal, actions, messages, findings by check, run record. The "Next step." sentence sits at the top of Actions. Messages carry an email frame (To, Subject). Findings by check show "Original deal" and "Repair round N" heads when rounds are stored.

### Rules kept
Hover rules inside `(hover:hover)`, movement only without reduced motion, solid surfaces for the chat panel, title bar, Ask pill and command bar, nothing loaded from outside, no library, no build step. Tests: `tests/design.test.mjs`, `tests/run_page.test.mjs`.

## Part 6: card 20 (branch work/overhaul-final-5, cut from work/overhaul-final-4 1f4e3c4)

- **Run-page title follows the current stage** (`currentStage` in `js/run.js`, a pure function of the replayed rounds). In the original deal it names the check running now, and between checks keeps the previous check's name only until the next one starts. Once the repair loop has begun no check is ever named: the title is the repair-round line. Proof: `title-trace.md` (title every 250 ms, Chromium and WebKit, the repair showcase deal, 0 violations).
- **Round counter**: "(repair round N)", no maximum. N is the last round whose result has arrived, plus one only while that round failed and fewer than 5 have run; a round that cannot follow (the last one passed, or the limit) is never shown. The trace gives no "round started" event, so this is the nearest the display can tell.
- **Phones**: the Search button shows its word at 44 px, without the "/" key hint (`css/polish.css`).
- **Rounds table** (`css/package.css`, `js/matrix.js`): from 641 px the columns share the box (`--n` = number of rounds, text and result words wrap, tighter padding); at 1024 px six columns fit in 877 px. Below 641 px it scrolls sideways with a soft fade at the cut edge (`.mfade`, a sticky element after the last column, so it is gone at the end) and a thin scrollbar that stays visible (`scrollbar-width:thin`, `::-webkit-scrollbar`). Run page and package page share it.
- **Reduced motion**: the check spinner is a still dot (the general rule turned its endless spin into a flicker).
- **Failed triangle** fades in as a whole (`f-fade`), no stroke drawing, so no half-drawn side.
- **Jump buttons** use `.btn.outline` (transparent, no shadow). Primary blue is left for a page's one main action.
