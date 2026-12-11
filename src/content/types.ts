export type TopicId =
  | "signs"
  | "priority"
  | "speed"
  | "maneuvers"
  | "parking"
  | "lights"
  | "motorways"
  | "alcohol"
  | "licence"
  | "vehicle"
  | "accidents"
  | "eco"
  | "vulnerable";

export interface Topic {
  id: TopicId;
  name: string;
  ru: string;
  /** Lower number = studied earlier (seeded from DentroTest weak topics). */
  priority: number;
}

export type QuestionImage =
  | { type: "sign"; code: string }
  | { type: "scene"; id: string };

export interface Question {
  id: string;
  topic: TopicId;
  /** Question text in English (exam language). */
  q: string;
  /** Exactly three options, like the DGT exam. */
  options: [string, string, string];
  /** Index of the correct option (0-2). */
  answer: 0 | 1 | 2;
  /** Short explanation in English. */
  explain: string;
  /** Russian hint: translation of the key idea, shown on tap. */
  ru: string;
  /** Legal source, e.g. "RGC art. 48". */
  source: string;
  /** Ids from content/facts.json this question depends on. */
  facts?: string[];
  image?: QuestionImage;
  /** Keep options in the written order (e.g. "Yes / No / Only if ..."). */
  fixedOrder?: boolean;
  status: "draft" | "verified";
}

export interface Fact {
  id: string;
  text: string;
  value: string;
  source: string;
  checked: string;
  note?: string;
}

export type SignCategory = "warning" | "priority" | "prohibition" | "obligation" | "information" | "end";

export interface SignInfo {
  code: string;
  category: SignCategory;
  name: string;
  ru: string;
  /** What the driver must do / know, short EN. */
  meaning: string;
  source: string;
}
