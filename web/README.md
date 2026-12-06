# DE Lab web app

The DE Lab learning app as a standalone web app (Vite + React).

Screens: Projects (with the Montréal Transit target dashboard), Book (lessons and interactive
figures), Book challenges, SQL (lessons, animated explainer, several-ways problems) and
SQL practice, which runs real PostgreSQL in the browser with PGlite, and the SQL workspace, which animates how a query runs step by step.

## Run it on your PC

```bash
cd web
npm install
npm run dev
```

Open the address Vite prints (http://localhost:5173/DElab/). Progress is saved in your browser.

## How it is built

- `src/screens/<Name>.html`: the screen's template: HTML with `{{holes}}`, `<sc-for>` loops
  and `<sc-if>` conditions.
- `src/screens/<Name>.logic.js`: the screen's logic class. `renderVals()` returns everything the
  template needs; `setState()` re-renders.
- `src/lib/template.jsx` and `src/lib/parse.js`: a small renderer that turns a template plus
  values into React elements.
- `index.html`: page shell styles (menu, fonts, layout). `src/App.jsx`: the sidebar and hash routes (`#/book`, `#/sql`, `#/practice?t=2`, ...).
- `tools/extract_screens.py`: regenerates `src/screens` from the design-canvas files in `app/lab`.

## Tests

Run them after every change:

```bash
npm test            # unit + integration (Vitest): parser, renderer, every screen's logic,
                    # all 24 challenges, all 204 SQL practice solutions on real PostgreSQL
npm run test:e2e    # browser tests (Playwright) against the production build:
                    # every screen, the side menu, navigation, SQL run/submit,
                    # challenges, figures, projects, and phone layout
npm run test:all    # both
```

The first time, install the browser for Playwright: `npx playwright install chromium`.

| Folder | What it covers |
|---|---|
| `tests/unit/parse.test.js` | Template parser |
| `tests/unit/template.test.jsx` | Holes, loops, conditions, styles, events, links between screens |
| `tests/unit/screens.test.js` | Every screen's logic: 72 lessons × 4 tabs, 12 figures, 24 challenges, 17 SQL lessons, explainer, projects, 91 practice questions |
| `tests/unit/practice.integration.test.js` | Submits every PostgreSQL solution to real PostgreSQL (PGlite) and expects "Correct" |
| `tests/e2e/app.spec.js` | Desktop browser: menu styling, navigation, and the main interactions on each screen; fails on any console error |
| `tests/unit/workspace.test.js` | SQL workspace: every lesson and step, keyboard, search, hover tracing, and each lesson result checked against real PostgreSQL |
| `tests/e2e/workspace.spec.js` | SQL workspace in the browser: steps, keyboard, autoplay, search, hover, zoom and pan |
| `tests/e2e/mobile.spec.js` | Phone size: top menu and no sideways scrolling |

## Deploy

Every push to `main` that changes `web/` runs all tests, then builds the app and publishes it to GitHub Pages. Pull requests run the tests only
(`.github/workflows/deploy.yml`): https://boubabkk.github.io/DElab/
