import { questions, signs, topics, verifiedQuestions } from "../content";
import type { Question, SignInfo } from "../content/types";
import { isDue, type CardState } from "../engine/srs";
import { shuffle, topicScore } from "../engine/session";

/** "What does this sign mean?" — generated from the official catalogue data. */
export function signQuestion(s: SignInfo, rnd = Math.random): Question {
  const pool = signs.filter((o) => o.code !== s.code && o.category === s.category && o.name !== s.name);
  const others = shuffle(pool.length >= 2 ? pool : signs.filter((o) => o.code !== s.code), rnd).slice(0, 2);
  return {
    id: `sign:${s.code}`,
    topic: "signs",
    q: "What does this sign mean?",
    options: [s.name, others[0].name, others[1].name],
    answer: 0,
    explain: `${s.name}: ${s.meaning}`,
    ru: s.ru,
    source: s.source,
    image: { type: "sign", code: s.code },
    status: "draft",
  };
}

export const signQuestions = (): Question[] => signs.map((s) => signQuestion(s));

/**
 * Endless deck for a run: due reviews first, then weak topics (by mastery,
 * ties by DentroTest-seeded priority), never repeating within a run until exhausted.
 */
export class Deck {
  private used = new Set<string>();
  private pool: Question[];

  constructor(
    private cards: Record<string, CardState>,
    mode: "run" | "exam",
  ) {
    this.pool = mode === "exam" ? (verifiedQuestions.length >= 30 ? verifiedQuestions : questions) : [...questions, ...signQuestions()];
  }

  get examIsPractice() {
    return verifiedQuestions.length < 30;
  }

  next(stageTopics?: string[]): Question {
    const now = Date.now();
    let avail = this.pool.filter((q) => !this.used.has(q.id));
    if (avail.length === 0) {
      this.used.clear();
      avail = this.pool;
    }
    const due = avail.filter((q) => isDue(this.cards[q.id], now));
    let pick: Question | undefined;
    if (due.length && Math.random() < 0.5) {
      pick = due.sort((a, b) => this.cards[a.id]!.due - this.cards[b.id]!.due)[0];
    } else {
      const order = topics
        .map((t, i) => ({ t: t.id, i, s: topicScore(t.id, this.pool, this.cards) + (stageTopics?.includes(t.id) ? -0.25 : 0) }))
        .sort((a, b) => a.s - b.s || a.i - b.i);
      // Weighted: mostly the weakest topics, sometimes anything.
      const r = Math.random();
      const topicPick = r < 0.55 ? order[0] : r < 0.8 ? order[1] : order[Math.floor(Math.random() * order.length)];
      const inTopic = avail.filter((q) => q.topic === topicPick?.t);
      const fresh = inTopic.filter((q) => !this.cards[q.id]);
      pick = shuffle(fresh.length ? fresh : inTopic)[0] ?? shuffle(avail)[0];
    }
    if (pick.id.startsWith("sign:")) pick = signQuestion(signs.find((s) => `sign:${s.code}` === pick!.id)!);
    this.used.add(pick.id);
    return pick;
  }
}
