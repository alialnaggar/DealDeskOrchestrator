# Front end libraries

Card 12 was allowed to add front end libraries, fonts, icon sets or a small build step if they clearly improve the look (conditions: exact versions, licence checked, installed with scripts disabled, nothing loaded from the internet at run time, committed build output).

**None was added.** Every effect the card asked for is available in the browsers themselves, so a library would only add weight:

| Need | What is used instead | Why no library |
|---|---|---|
| Spring motion | CSS `linear()` easing holding a sampled damped spring (`--spring` in `console.css`) | Safari 17.2+ and Chrome 113+ support it; a motion library (Motion, GSAP) would add 20 to 60 KB compressed for the same curve |
| Scroll-linked effects (progress line, compact bar, reveals, rows one after another) | One passive scroll listener writing one `transform` per frame, and `IntersectionObserver` (`js/motion.js`) | Linear and Ramp do the same with an observer inside their library |
| Page and shared-element transitions | Native View Transitions API (same-document), checked present in WebKit 27.2 and Chromium 145 | Native, no code to ship; browsers without it simply swap the page |
| Liquid glass | `backdrop-filter` with `-webkit-` prefix, gradients, inset highlights | Native |
| Icons | Hand-drawn inline SVG already in the console (status shapes, chat glyph) | No icon set needed for nine icons |
| Fonts | Inter and JetBrains Mono, already self-hosted (SIL Open Font License 1.1, licence files in `phase-2-implementation/console/fonts/`) | Unchanged |

Size added by card 12 (own code, gzip -9): `css/glass.css` 3.4 KB, `css/motion.css` 2.8 KB, `js/motion.js` 2.2 KB. All console CSS and JS together: 47.8 KB before, 55.7 KB after (limit 300 KB).
