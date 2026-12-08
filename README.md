# job-tracker-angular

**Track your job applications on a drag-and-drop Kanban board, with reminders for next steps and simple stats. Everything stays in your browser.**

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
![Angular 20](https://img.shields.io/badge/Angular-20-dd0031)
![Zoneless + signals](https://img.shields.io/badge/zoneless-signals-4f46e5)
![Tests: 51](https://img.shields.io/badge/tests-51%20passing-brightgreen)

**Live demo:** https://hiraa001.github.io/demos/job-tracker-angular/ (press **Load sample data** to look around)

![The board with sample data: five columns from Wishlist to Rejected, cards with location, salary and the next step, overdue steps in red](docs/demo.png)

_The board with the built-in sample data. All companies and people are made up._

## Why

When you apply for many jobs at once, details get lost: which recruiter to chase, when the interview is, which offers are still open. A spreadsheet works, but it does not show the pipeline at a glance. This app gives you:

- a **board** where each job is a card you drag from _Wishlist_ to _Applied_, _Interview_, _Offer_ or _Rejected_;
- a **reminders** list so no follow-up is forgotten;
- **stats** that show whether your applications turn into interviews.

There is no server and no account. Data is saved in `localStorage`, and you can export it to JSON or CSV at any time.

## Features

- **Kanban board** with drag and drop between and inside columns (`@angular/cdk/drag-drop`), touch friendly (short press-and-hold on phones so the page still scrolls).
- **Add / edit dialog** (`@angular/cdk/dialog`, typed reactive form): company, role, stage, location, salary, link, applied date, next step and date, notes. Validation with clear messages; links must be `http(s)`.
- **Reminders**: next steps grouped into _Overdue_, _Today_, _Next 7 days_ and _Later_, with a count badge in the top bar and a **Done** button.
- **Stats**: summary tiles, an SVG column chart of applications per week (hover tooltip, table view), a conversion funnel per stage, and where your jobs are now.
- **Search and filters**: free-text search (every word must match), minimum salary, show/hide rejected. Dragging still works while filtered.
- **Import / export** JSON (full backup, keeps history) and CSV (opens in Excel; safe against formula injection).
- **Light and dark theme**, starting from the system setting, remembered per browser.
- **Responsive**: on a phone the columns scroll sideways with snap.
- **Accessible**: real buttons, labels on every field, skip link, focus trap in the dialog, keyboard menu, visible focus, reduced-motion support.
- **Sample data** button with dates relative to today, so the demo always looks current.

## Tech stack

| Area          | Choice                                                                          |
| ------------- | ------------------------------------------------------------------------------- |
| Framework     | Angular 20: standalone components, signals, `@if` / `@for` control flow, OnPush |
| Change detect | **Zoneless** (`provideZonelessChangeDetection`), no zone.js in the bundle       |
| UI kit        | Angular CDK only (drag-drop, dialog, menu, overlay); hand-written SCSS tokens   |
| Charts        | Plain SVG computed from signals (no chart library)                              |
| Storage       | `localStorage` behind an injection token                                        |
| Routing       | Lazy-loaded routes with hash URLs (works on GitHub Pages without a 404 trick)   |
| Tests         | Karma + Jasmine in headless Chrome (the Angular 20 CLI default)                 |
| Formatting    | Prettier; CI on GitHub Actions                                                  |

The production bundle is about **95 kB** gzipped on first load; each page is a lazy chunk.

## Architecture

```mermaid
flowchart LR
    subgraph UI[Standalone components, OnPush]
        B[Board<br/>cdkDropList x5]
        R[Reminders]
        S[Stats<br/>SVG charts]
        D[Job dialog<br/>reactive form]
    end
    subgraph Core[core/]
        ST[JobStore<br/>signal + computed]
        F[Pure functions<br/>stats · reminders · csv/json]
    end
    B -- move / edit --> ST
    D -- add / update --> ST
    ST -- computed columns, filter, dueSoon --> B
    ST --> R
    ST --> S
    F --> ST
    F --> S
    ST <-- effect: save / load --> LS[(localStorage)]
```

- **One store, one writable signal.** `JobStore.state` holds the list of jobs. Everything else (`filtered`, `columns`, `dueSoon`, the stats) is a `computed`, so the board, the badge and the charts always agree and only the parts that changed re-render.
- **One `effect` saves** each new state to `localStorage`. Loading and saving are wrapped in `try/catch`, so private mode or a full disk never breaks the app.
- **Pure functions** (`stats.ts`, `reminders.ts`, `serialization.ts`, `dates.ts`) take data and return data. They have no Angular in them, which makes them easy to test.
- **Injection tokens** for `STORAGE` and `NOW` let tests use an in-memory storage and a fixed date.

### How drag and drop keeps order

Each card has a fractional `order` number. When you drop a card, it gets the average of its two new neighbours, so only that one card changes. The neighbours are looked up in the **full** column, not just the visible one, so dropping while a filter is on never shuffles hidden cards. If the gap between two numbers gets too small after many drops, the column is renumbered 0, 1, 2…

### How stats are worked out

- _Applications per week_: jobs grouped by the Monday of the week they were applied for; empty weeks are kept so the chart does not lie.
- _Conversion_: every stage change is stored in `history`, so a rejected job still counts as having reached the stage it got to. Conversion = reached this stage ÷ reached the stage before.

## Project structure

```
src/app/
  app.ts / app.html        top bar, nav, theme toggle, data menu, toasts
  app.config.ts            zoneless, router with hash URLs
  core/
    job.model.ts           types and stage list
    job-store.ts           the signal store (add, update, move, import, export)
    stats.ts, reminders.ts pure calculations
    serialization.ts       CSV parser/writer, JSON import with validation
    dates.ts, tokens.ts    calendar-day helpers, STORAGE and NOW tokens
    sample-data.ts         16 made-up applications
    ui-services.ts         theme, toasts, file download
  board/                   board page and job card
  job-dialog/              add / edit dialog
  reminders/               reminders page
  stats/                   stats page and chart geometry
  shared/icon.ts           inline SVG icons
```

## How to run

Requires Node 20.19+ or 22.

```bash
npm install
npm start              # http://localhost:4200
npm run build          # production build in dist/
npm run build:demo     # build for https://hiraa001.github.io/demos/job-tracker-angular/
```

## Tests

```bash
npm test               # watch mode
npm run test:ci        # single run in headless Chrome
```

51 tests:

| Spec                    | What it checks                                                                                                                    |
| ----------------------- | --------------------------------------------------------------------------------------------------------------------------------- |
| `job-store.spec.ts`     | add / update / history, `appliedOn`, saving and loading, broken storage, drag order inside and across columns, filtered drops, renumbering, import |
| `stats.spec.ts`         | weekly counts with empty weeks, furthest stage, funnel and conversion, median days to interview                                   |
| `reminders.spec.ts`     | buckets and sorting, rejected left out, badge count, calendar-day maths across month ends and clock changes                       |
| `serialization.spec.ts` | CSV quoting and new lines, round trip, formula injection, bad rows reported, JSON ids kept, unsafe links dropped                  |
| `board.spec.ts`         | empty state, column counts, search, hide rejected, drop handler, card opens the dialog                                            |
| `job-dialog.spec.ts`    | required fields, link validation, add into the chosen column, edit and delete                                                     |
| `stats-page.spec.ts`    | tiles, 8 columns, table view, funnel, tooltip, bar path and axis maths                                                            |
| `app.spec.ts`           | reminders badge, theme toggle saved                                                                                               |

I also checked the built demo in Chrome: a real mouse drag from Wishlist to Offer, a page reload (the card stays in Offer), and opening `#/stats` directly.

## What I would add next

- Optional sync to a small backend (or IndexedDB) so the data follows you between devices.
- Keyboard-only moving of cards between columns (today: change the stage in the dialog).
- Browser notifications for reminders due today.
- Tags (remote, contract, referral) and filters for them.
- Undo for delete and drag.
- Playwright end-to-end tests in CI.

## Licence

MIT © 2026 Hira Tanveer
