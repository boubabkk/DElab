# DE Lab

A personal learning app to go from SQL developer to data engineer by March 2027.
It combines *Designing Data-Intensive Applications* (Kleppmann, 1st edition), SQL practice,
interview drills and three portfolio projects.

**Web app:** https://boubabkk.github.io/DElab/ (source in `web/`, see `web/README.md`).

Prototype versions (private to the owner on claude.ai):

- DE Lab app: https://claude.ai/artifact/H9sZWArB5piQcoeuFNSYox
- DE Lab Tutor (AI): https://claude.ai/artifact/2zo393iaG2H8dFtnb4byuQ

## What is in the app

| Screen | What it does |
|---|---|
| Projects | 3 portfolio projects: description, architecture, why each tool, how it helps get hired, setup checklist, then-vs-now timeline |
| Projects › Montréal Transit | Target dashboard for project P1 |
| Book | 12 DDIA chapters, 72 concepts with 4-tab lessons, one interactive figure per chapter |
| Book › Book challenges | 24 fill-the-gap challenges (2 per chapter) on the transit project, with tests and interview questions |
| Book › Book tutor (AI) | Chat tutor with interactive visuals (opens as a separate page) |
| SQL | 17 lessons from basics to expert, animated SQL explainer, "solve it several ways" problems |
| SQL › SQL practice | 94 progressive questions in 10 topics, 204 solution ways, runs real PostgreSQL in the browser |
| Interview drill | Multiple-choice interview questions |
| GitHub exercises | Tracker for danielbeach/data-engineering-practice |

## Repository layout

```
web/            The web app (Vite + React), deployed to GitHub Pages
app/            Design-canvas screens (*.dc.html) and canvas.json
  lab/          One file per screen
tutor/          AI tutor page (single HTML file)
content/        Lesson, figure, challenge and "why this tool" data as plain JS
sql-practice/   Practice schema (seed.sql), questions per topic, test harness
```

## Running it

- **app/**: these files use the Claude design-canvas runtime (`support.js`, provided by claude.ai),
  so they render on claude.ai, not by opening them locally. Keep them here as the source of truth.
- **tutor/index.html**: calls Claude through the claude.ai page runtime, so it works only when
  opened as the published claude.ai page.
- **SQL practice in the browser** loads a bundled PGlite (PostgreSQL compiled to WebAssembly)
  uploaded as an asset on claude.ai.

## Verify the SQL practice answers locally

```bash
cd sql-practice
npm install
npm test
```

The harness loads `seed.sql` into PGlite, runs every PostgreSQL solution, checks that all
alternative solutions return the same rows, and checks each technique detector.
SQL Server solutions are written by hand and are not executed.

## Content notes

- Lesson text, figures, challenges and practice questions are original. They explain the
  book's ideas and point to section and page numbers; they do not reproduce the book.
- Practice data is synthetic. No employer data, schemas or code are used anywhere.
- STM data in project P1 is open data and is credited in that project.
