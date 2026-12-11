import topicsJson from "../../content/topics.json";
import factsJson from "../../content/facts.json";
import signsJson from "../../content/signs.json";
import type { Fact, Question, SignInfo, Topic, TopicId } from "./types";

const files = import.meta.glob("../../content/questions/*.json", { eager: true, import: "default" });

export const topics = (topicsJson as Topic[]).slice().sort((a, b) => a.priority - b.priority);
export const topicById = Object.fromEntries(topics.map((t) => [t.id, t])) as Record<TopicId, Topic>;
export const facts = factsJson as Fact[];
export const signs = signsJson as SignInfo[];
export const signByCode = Object.fromEntries(signs.map((s) => [s.code, s])) as Record<string, SignInfo>;

export const questions: Question[] = Object.values(files).flat() as Question[];
export const questionById = Object.fromEntries(questions.map((q) => [q.id, q])) as Record<string, Question>;

export const verifiedQuestions = questions.filter((q) => q.status === "verified");

/** Card id used by Sign Sprint for each sign. */
export const signCardId = (code: string) => `sign:${code}`;
