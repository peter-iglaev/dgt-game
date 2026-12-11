# Rules for any agent working on this repo

Work may be picked up by a different agent at any moment (usage limits).
Keep the repo always resumable.

## Start of a session

1. Read `PLAN.md` (what and why) and `PROGRESS.md` (where we are).
2. Pick the first unchecked item in PROGRESS.md unless the owner said otherwise.
3. `npm install`, then `npm run check` (typecheck + content validation + unit tests).

## While working

- Commit small and often: every finished sub-step, at least every ~30 minutes of work.
  Use conventional messages: `feat(signs): …`, `content(priority): …`, `fix(layout): …`.
- Update `PROGRESS.md` (checkbox + one Log line) in the same commit.
- Push after every commit: `git push origin main`.
- Never leave the build broken on `main`. If you must stop mid-change, commit to a
  branch `wip/<topic>` and note it in PROGRESS.md.

## Content rules (non-negotiable)

- Questions are written from scratch. Never copy questions from DGT test sites,
  DentroTest, Practicatest, Todotest, books, etc.
- Every question cites its legal source (`RGC art. 48`, `RGCond art. 4` …).
- Numbers (speeds, distances, alcohol, ages, points, deadlines) must match
  `content/facts.json`; add a fact there first, with the source and the date checked.
- Rules that are proposed but not in force are not taught.
- New questions start as `"status": "draft"`; only a separate verification pass
  sets `"verified"`. Exam Simulator uses verified questions only.
- English is the exam language: keep wording plain, close to DGT exam style.
  The `ru` hint is a short translation/explanation for the learner.

## Mobile layout rules

- Must work in a phone browser at 360px width with no horizontal scrolling.
- Run `npm run test:mobile` before pushing UI changes.
- See PLAN.md §3 for the layout checklist.
