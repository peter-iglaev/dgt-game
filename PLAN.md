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
- Rule changes are tracked in `content/facts.json` with date checked. Proposals
  that are **not in force** (e.g. the 0.2 g/l alcohol limit, as of 2026-12) are
  never taught as rules.

## 2. Game design — "DGT Rush" (approved 2026-12-11)

Not a quiz: a portrait, one-thumb **arcade driving game**. Exam knowledge is the
way you survive the road.

**Controls.** Swipe left/right = change lane (3 lanes). Hold anywhere = brake.
Release = car accelerates back to the cruising speed of the current road.

**Answer gates (core loop).** A question banner slides in at the top: question +
options A/B/C. Ahead, the road shows three gates over the three lanes, labelled
A/B/C (short options are printed on the gate itself). Drive through the right
lane before the gate. The game slows time while the banner is up, in proportion
to text length, so reading is possible. Right = fuel can + score + combo.
Wrong = crash into cones: car spins, speed drops, combo resets, mistake logged.

**Fuel.** The tank drains slowly; only correct answers refill it. Empty tank =
run over. This makes every answer matter without inventing fake rules.

**Licence points = lives.** You start with **8 points** (novice, LSV art. 63.2).
Breaking a road rule while driving costs exactly the real points (LSV Annex II
and IV): radar over the limit (2/4/6 by Annex IV table), running a STOP or red
light (4), not giving way to a pedestrian (4). 0 points = licence withdrawn,
run over. Each violation pops a short "why" card after the run.

**Road events (rules enforced live).** Roadside signs drawn from the official
2025 catalogue images: speed limits (R-301) with fixed radars, STOP (R-2) at
junctions, traffic lights, pedestrian crossings (P-20a / S-13) with people,
roundabouts later.

**Stages = road types** (each changes limits, events and question topics):
City (50/30/20, lights, crossings, STOP) → Carretera (90, bends, overtaking) →
Autovía (120, lanes) → Mountain pass (snow, chains) → Night & fog (lights, V-16).

**Boss: DGT Exam.** 30 gates in a row with verified questions only, max 3
errors, no fuel, 30-minute cap. Result APTO / NO APTO.

**After every run:** review of each wrong gate and each violation: explanation
(EN), Russian hint, law article. Spaced repetition (Leitner) picks which
questions come back as gates; weak topics first (DentroTest seed).

**Score.** distance × speed factor + answer bonus × combo. Personal best,
daily streak, XP levels.

## 3. Tech

- Vite + React + TypeScript for menus/review; the game itself is a full-screen `<canvas>`
  (fixed-timestep loop, DPR-aware) in `src/game/`, so nothing in the layout can shift
- Sign sprites = official images extracted from the BOE 2025 catalogue PDF (`public/signs/`)
- PWA (manifest + service worker)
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
- **P1** App skeleton: menus, storage, SRS engine, mobile test harness
- **P2** Content pipeline: schema, validator, `content/facts.json`, official sign images, first questions (weak topics)
- **P3** Game core: canvas road, lanes, swipe/brake, answer gates, fuel, score/combo, run end + review
- **P4** Live rules: speed signs + radar (Annex IV), STOP, traffic lights, pedestrian crossings, points
- **P5** Stages (city → carretera → autovía → mountain → night) + Boss exam
- **P6** Deploy to Vercel + Supabase auth/sync
- **P7** Content expansion to all topics (target ≥ 400 verified questions)
- **P8** Independent fact-check pass, sound/juice, polish, PWA install
