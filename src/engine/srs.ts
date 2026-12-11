/** Leitner-style spaced repetition. Box 0 = new/failed, box 5 = mastered. */
export const INTERVAL_DAYS = [0, 1, 3, 7, 16, 35] as const;
export const MAX_BOX = INTERVAL_DAYS.length - 1;
const DAY = 24 * 60 * 60 * 1000;

export interface CardState {
  box: number;
  /** Epoch ms when the card is due again. */
  due: number;
  seen: number;
  right: number;
  wrong: number;
  /** Consecutive correct answers. */
  run: number;
  last: number;
}

export function newCard(): CardState {
  return { box: 0, due: 0, seen: 0, right: 0, wrong: 0, run: 0, last: 0 };
}

export function review(card: CardState | undefined, correct: boolean, now = Date.now()): CardState {
  const c = card ? { ...card } : newCard();
  c.seen += 1;
  c.last = now;
  if (correct) {
    c.right += 1;
    c.run += 1;
    c.box = Math.min(MAX_BOX, c.box + 1);
  } else {
    c.wrong += 1;
    c.run = 0;
    c.box = 0;
  }
  // A failed card comes back in 10 minutes; others follow the box interval.
  c.due = correct ? now + INTERVAL_DAYS[c.box] * DAY : now + 10 * 60 * 1000;
  return c;
}

export function isDue(card: CardState | undefined, now = Date.now()): boolean {
  return !!card && card.seen > 0 && card.due <= now;
}

/** A card belongs to "Mistakes" until it was answered right twice in a row. */
export function isMistake(card: CardState | undefined): boolean {
  return !!card && card.wrong > 0 && card.run < 2;
}

/** Estimated probability of answering the card correctly in the exam. */
export function pCorrect(card: CardState | undefined): number {
  if (!card || card.seen === 0) return 0.55;
  const byBox = [0.45, 0.62, 0.74, 0.84, 0.92, 0.97][card.box];
  return byBox;
}
