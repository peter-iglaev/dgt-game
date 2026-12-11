import { pCorrect, type CardState } from "./srs";

/** P(X <= k) for X ~ Binomial(n, q). */
export function binomCdf(n: number, q: number, k: number): number {
  let sum = 0;
  let coef = 1;
  for (let i = 0; i <= k; i++) {
    if (i > 0) coef = (coef * (n - i + 1)) / i;
    sum += coef * Math.pow(q, i) * Math.pow(1 - q, n - i);
  }
  return Math.min(1, Math.max(0, sum));
}

/**
 * Probability of passing a 30-question exam with at most 3 errors,
 * assuming questions are drawn uniformly from `ids`.
 */
export function readiness(ids: string[], cards: Record<string, CardState>): number {
  if (ids.length === 0) return 0;
  const mean = ids.reduce((s, id) => s + pCorrect(cards[id]), 0) / ids.length;
  return binomCdf(30, 1 - mean, 3);
}
