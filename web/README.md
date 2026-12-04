# DE Lab web app

The DE Lab learning app as a standalone web app (Vite + React).

Screens: Projects (with the Montréal Transit target dashboard), Book (lessons and interactive
figures), Book challenges, SQL (lessons, animated explainer, several-ways problems) and
SQL practice, which runs real PostgreSQL in the browser with PGlite.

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

## Deploy

Every push to `main` that changes `web/` builds the app and publishes it to GitHub Pages
(`.github/workflows/deploy.yml`): https://boubabkk.github.io/DElab/
