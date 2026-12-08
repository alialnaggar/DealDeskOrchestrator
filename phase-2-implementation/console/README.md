# Deal Desk review console

A plain HTML, CSS and JavaScript front end (no build step, no packages) for the real backend. Same screens and look as the public prototype, but every value on screen comes from the API: queue, form choices, run replay, review package, numbers, drafted messages and chat.

## Run it

Needs PostgreSQL 16 (server programs `initdb` and `pg_ctl`) and the backend packages from `phase-2-implementation/backend/requirements-m1.1.lock`.

```
python phase-2-implementation/backend/scripts/run_console.py --showcase
```

It makes a private folder, starts its own PostgreSQL there (unix socket only), loads the company data into two new databases, starts the API with the console on `http://127.0.0.1:8765`, and prints a link ending in `#access=<token>`. Open that link. Press Ctrl+C to stop; the private folder is removed.

Options: `--showcase` submits the showcase deal files so the queue is not empty; `--port N` uses another port (default 8765, which must be free); `--pg-bin DIR` (or `DEALDESK_PG_BIN`) says where `initdb` is if it is not on the PATH or in `/usr/lib/postgresql/*/bin`; `--ai-wording` makes API runs word the package with AI (off by default; it needs the existing live switch `DEALDESK_GROQ_DEV_ENABLE=1` and a key, otherwise the scripted wording stays).

The token is made fresh at each start, is only in the printed link and the API's environment, is removed from the address bar at once and kept in this browser tab only. The console listens on 127.0.0.1 only; all data routes need the token.

## Files

- `css/package.css`: the look of the review package (flat sheet, sticky top block, check ledger); every rule sits under `.pk`, so no other screen changes.
- `index.html`, `console.css`, `theme.js`: the page and its look. `console.css` holds one set of tokens (colour, type, spacing, radius, motion) with a dark and a light theme; `theme.js` picks the saved theme, else the system setting, before the page paints; the sun/moon button (or the command bar) switches it. Fonts are Inter and JetBrains Mono, served from the console's own `fonts/` folder (woff2, with their licence files) with system fallbacks; nothing is loaded from another site.
- `css/glass.css` (liquid glass on the top bar, compact package title bar, Ask dock, command bar and chat panel, with a solid fallback) and `css/motion.css` (hover, press, focus, scroll and page motion; every hover inside `(hover:hover)`, every movement off with reduced motion) are loaded last; `js/motion.js` holds the pointer glow, the package scroll effects and the View Transitions. Rules: `overhaul/design.md`.
- `css/polish.css` holds the final small fixes: one-line top bar, flat result block, status shapes on the timeline, the chat button dock.
- `css/chat-form.css` (loaded after `console.css`) styles the chat panel, the new deal form and the Excel upload area, using only the tokens of `console.css`.
- `css/home.css` (welcome block, deals list, top of the run page) and `css/flow.css` (the animated pipeline of the checks) are loaded last. `js/words.js` holds every word of the home page and the run page (draft wording, one place); `js/flow.js` draws the pipeline (nodes, lines, shapes that draw themselves, plain SVG).
- `js/api.js` talks to the backend; `js/queue.js`, `js/form.js`, `js/run.js` (+ `js/matrix.js`), `js/package.js`, `js/chat.js`, `js/palette.js`; `js/app.js` is the router and event handling; `js/util.js`, `js/store.js` are helpers.

## What is shown and where it comes from

| Screen | Backend route |
| --- | --- |
| Queue | `GET /demo/assessments` |
| New deal form (customers, destinations, products, payment days, contract changes, business date, examples) | `GET /demo/form-data` |
| Submit | `POST /demo/assessments` (an intake rejection comes back with its problems and is kept in this browser tab only; the backend stores none) |
| Run replay | `GET /demo/assessments/{id}` and `/trace?after=N` |
| Review package, run failed | `GET /demo/assessments/{id}/review` |
| Gauges, discount ladders, results per repair round, original deal for "Resubmit" | `GET /demo/assessments/{id}/numbers` |
| Ready-to-send messages | `POST /demo/assessments/{id}/drafts` |
| Chat (answers, what-if, rule lookup) | `POST /demo/assessments/{id}/chat` |

Text is marked "AI" only where the backend says a model wrote it. With the live switch off (the default) the chat answers "not available" and messages stay scripted.

The run screen shows each trace event a little after the backend wrote it (pacing is animation only). "Skip to result" jumps to the end; the result appears only when the backend says the run ended.
