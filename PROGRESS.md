# Progress

Update this file in the same commit as the work it describes.
Format: `- [x] item — commit/notes`. Newest log entries at the top of the Log.

## Status

- [x] P0 Plan, PROGRESS, AGENTS handoff rules
- [x] P0b Game concept "DGT Rush" approved by owner (2026-12-11) — see PLAN.md §2
- [x] Legal sources downloaded to `sources/` (BOE consolidated texts + 2025 sign catalogue)
- [x] P1 App skeleton: menus, storage, SRS engine, mobile test harness (Playwright 360/390/430)
- [~] P2 Content: validator ✓, facts.json (45) ✓, 375 official sign images ✓, 47 draft questions + 82 generated sign questions. TODO: more questions
- [x] P3 Game core: road, lanes, swipe/brake, answer gates, rush, fuel, score/combo, review screen
- [~] P4 Live rules: radar (Annex IV), STOP, lights, pedestrians, points — first version in `src/game/Game.ts`; needs playtesting
- [ ] P5 Stages + Boss exam
- [~] P6 Vercel deploy ✓ https://dgt-rush.vercel.app (project `dgt-rush`, team peter-iglaevs-projects, auto-deploys from `main`). TODO: Supabase auth/sync
- [ ] P7 Content: all 13 topics, ≥ 400 verified questions
- [ ] P8 Independent fact-check, sound/juice, polish, PWA

## Weak topics (from DentroTest, to seed priorities)

Snapshot 2026-12-10 (from Pi Pocket tracker of DentroTest "Mi progreso", stats only):
9/200 tests, 2 passed, avg 6.7 errors, 96 in review, signs studied 0/457.

| DentroTest topic | Error rate | Our topic |
|---|---|---|
| Types of Vehicles | 32% | 10 Vehicle (definitions, categories) |
| Use of Public Roads | 24% | 4 Lanes / positioning, 7 Motorways |
| Speed | 20% | 3 Speed and distances |
| Maneuvers | 20% | 4 Overtaking, turning, reversing |
| Car Maintenance | n/a (9 in review) | 10 Vehicle (maintenance, ITV, tyres) |
| Signs | never studied | 1 Signs |

Content priority: Signs → Vehicle types → Use of roads → Speed → Maneuvers → Maintenance → rest.

## Log

- 2026-12-11 — Deployed to Vercel: https://dgt-rush.vercel.app (production = main). Next: owner playtest, independent fact-check of draft questions, more content, Supabase sync.

- 2026-12-11 — First playable DGT Rush: canvas game (src/game), 3 stages, boss exam, results review. Official sign images extracted from BOE-A-2025-12199. Annex IV speed sanctions unit-tested.

- 2026-12-11 — Owner rejected a plain quiz; approved arcade concept "DGT Rush" (lanes = answers, licence points = lives). Downloaded BOE sources; RGC/LSV/RGV consolidated to 26 Jun 2026.

- 2026-12-11 — P0: plan written. Decisions: EN questions + RU hint, Vercel + Supabase sync,
  start from DentroTest weak topics, original questions grounded in RGC/LSV/RGCond.
