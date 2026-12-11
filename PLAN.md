# DGT Drive — plan

A mobile-first web game that helps one learner (Peter) pass the Spanish DGT
**Permiso B theory exam in English** faster.

## 1. Goal and constraints

| Item | Decision |
|---|---|
| Learner | Adult, studies on a phone, exam not booked yet (as of 2026-12-11) |
| Exam format to mirror | 30 questions, 3 options each, one correct, pass with max 3 errors, 30 minutes |
| Language | Questions and answers in **English** (exam language). Explanation in English + **Russian hint on tap** |
| Platform | Web app opened in a phone browser; installable PWA; nothing may overflow or shift |
| Hosting | Vercel (static build) |
| Progress | Local first (IndexedDB/localStorage), synced to **Supabase** when signed in (email magic link) |
| Starting point | Weak topics from Peter's DentroTest stats (topic names and numbers only) |

### Content correctness — the most important rule

- The official DGT question bank is not public; commercial test sites (DentroTest,
  Practicatest, Todotest …) are copyrighted. **Never copy their questions.**
- Every question in this repo is written from scratch and grounded in the law:
  - **RGC** — Reglamento General de Circulación (RD 1428/2003, consolidated text)
  - **LSV** — Ley sobre Tráfico, Circulación de Vehículos a Motor y Seguridad Vial (RDL 6/2015)
  - **RGCond** — Reglamento General de Conductores (RD 818/2009)
  - **RGV** — Reglamento General de Vehículos (RD 2822/1998)
  - Official DGT pages / DGT manual for topics like first aid, risk perception
- Each question stores its source (law + article) and a `status`:
  `draft` → `verified` (checked against the article text by a second pass).
  Only `verified` questions appear in Exam Simulator.
- Rule changes are tracked in `content/FACTS.md` with date checked. Proposals
  that are **not in force** (e.g. the 0.2 g/l alcohol limit, as of 2026-12) are
  never taught as rules.

## 2. Game design

Short sessions (3–5 min), one-thumb play, instant feedback.

| Mode | What it trains | Mechanic |
|---|---|---|
| **Daily Drive** (main loop) | Everything | 10 cards: due reviews first, then new cards from the weakest topic. XP, daily streak, level |
| **Sign Sprint** | Traffic signs (biggest gap: 0/457 in DentroTest) | 60 s timer, sign drawn in SVG, pick meaning out of 3; combo multiplier |
| **Who Goes First** | Priority at junctions, roundabouts, narrow roads | SVG junction scene, tap vehicles in the order they pass |
| **Numbers Game** | Speed limits, distances, alcohol, ages, deadlines, points | Pick the right number; mistakes go to review |
| **Exam Simulator** | Exam readiness | 30 verified questions, 30 min, ≤3 errors = APTO, review screen at the end |
| **Mistakes** | Weak spots | Only cards answered wrong, until answered right twice in a row |

Learning engine: per-card spaced repetition (Leitner boxes 0–5, intervals
0d/1d/3d/7d/16d/35d), per-topic mastery %, and a **readiness score** =
estimated probability of ≤3 errors in a random 30-question exam.

## 3. Tech

- Vite + React + TypeScript, plain CSS (no UI framework), PWA (manifest + service worker)
- Content as JSON in `content/`, validated by `npm run validate` (schema + duplicate
  IDs + 3 options + exactly one answer + source present + RU hint present)
- Signs and junction scenes drawn as inline SVG components (no copied images)
- Supabase: `progress` table (user_id, card_id, box, due_at, stats…) with RLS
  `user_id = auth.uid()`; last-write-wins merge by `updated_at`
- Mobile layout rules (enforced by `npm run test:mobile`, Playwright):
  - viewports 360×640, 390×844, 430×932; no horizontal scroll on any screen
  - `100dvh`, `env(safe-area-inset-*)`, `viewport-fit=cover`, max content width 480px
  - tap targets ≥ 44px, font ≥ 16px (no iOS zoom on focus), `touch-action: manipulation`
  - fixed-size answer area so the layout never jumps between questions

## 4. Topics (DGT syllabus, grouped)

1. Signs — priority/regulatory (R), warning (P), information (S), road markings, traffic lights, agents' signals
2. Priority and junctions, roundabouts
3. Speed limits and safe distances
4. Overtaking, lane use, turning, reversing
5. Stopping and parking
6. Lights and signalling, V-16 beacon
7. Motorways and dual carriageways
8. Alcohol, drugs, medication, fatigue, distractions
9. Driver licence, points system, documents, insurance, ITV
10. Vehicle, loads, trailers, passengers, child seats, seat belts
11. Accidents and first aid (PAS), adverse weather
12. Eco-driving, environment, ZBE / environmental labels
13. Vulnerable road users: pedestrians, cyclists, PMV/e-scooters

## 5. Phases (status lives in PROGRESS.md)

- **P0** Plan, repo docs, handoff rules
- **P1** App skeleton: routing, layout shell, mobile test harness, deploy preview
- **P2** Content pipeline: schema, validator, FACTS.md, first topic set
- **P3** Game modes: Daily Drive + engine, Exam Simulator, Mistakes
- **P4** Sign Sprint with SVG sign library
- **P5** Who Goes First (junction scenes)
- **P6** Supabase auth + sync
- **P7** Content expansion to all topics (target ≥ 400 verified questions)
- **P8** Independent fact-check pass, polish, PWA install, Vercel production
