import type { Question, TopicId } from "../content/types";
import { isDue, isMistake, type CardState } from "./srs";

export function shuffle<T>(arr: readonly T[], rnd = Math.random): T[] {
  const a = arr.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rnd() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Topic accuracy in [0,1]; unseen topics count as 0 so they get studied. */
export function topicScore(topic: TopicId, pool: Question[], cards: Record<string, CardState>): number {
  const qs = pool.filter((q) => q.topic === topic);
  if (qs.length === 0) return 1;
  let sum = 0;
  for (const q of qs) sum += (cards[q.id]?.box ?? 0) / 5;
  return sum / qs.length;
}

/**
 * Daily Drive: due reviews first, then new cards from the weakest topics
 * (ties broken by the topic priority order passed in `topicOrder`).
 */
export function buildDaily(
  pool: Question[],
  cards: Record<string, CardState>,
  topicOrder: TopicId[],
  size = 10,
  now = Date.now(),
): Question[] {
  const due = pool
    .filter((q) => isDue(cards[q.id], now))
    .sort((a, b) => (cards[a.id]!.due - cards[b.id]!.due));
  const picked = due.slice(0, Math.ceil(size * 0.6));
  const taken = new Set(picked.map((q) => q.id));

  const ranked = topicOrder
    .map((t, i) => ({ t, i, s: topicScore(t, pool, cards) }))
    .sort((a, b) => a.s - b.s || a.i - b.i);

  for (const { t } of ranked) {
    if (picked.length >= size) break;
    const fresh = shuffle(pool.filter((q) => q.topic === t && !cards[q.id] && !taken.has(q.id)));
    for (const q of fresh.slice(0, size - picked.length)) {
      picked.push(q);
      taken.add(q.id);
    }
  }
  // Still short (everything seen): least-mastered cards.
  if (picked.length < size) {
    const rest = pool
      .filter((q) => !taken.has(q.id))
      .sort((a, b) => (cards[a.id]?.box ?? 0) - (cards[b.id]?.box ?? 0));
    picked.push(...rest.slice(0, size - picked.length));
  }
  return shuffle(picked);
}

export function buildMistakes(pool: Question[], cards: Record<string, CardState>, size = 10): Question[] {
  return shuffle(pool.filter((q) => isMistake(cards[q.id]))).slice(0, size);
}

export function buildTopic(pool: Question[], topic: TopicId, cards: Record<string, CardState>, size = 10) {
  const qs = pool.filter((q) => q.topic === topic);
  return shuffle(qs)
    .sort((a, b) => (cards[a.id]?.box ?? -1) - (cards[b.id]?.box ?? -1))
    .slice(0, size);
}

export function buildExam(pool: Question[], size = 30): Question[] {
  return shuffle(pool).slice(0, size);
}

/** Options in display order + index of the correct one. */
export function arrange(q: Question, rnd = Math.random): { options: string[]; correct: number } {
  const order = q.fixedOrder ? [0, 1, 2] : shuffle([0, 1, 2], rnd);
  return { options: order.map((i) => q.options[i]), correct: order.indexOf(q.answer) };
}
