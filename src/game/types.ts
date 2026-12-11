import type { Question } from "../content/types";

export type GameMode = "run" | "exam";

export interface Violation {
  kind: "speed" | "stop" | "red" | "pedestrian";
  title: string;
  detail: string;
  points: number;
  fine: number;
  source: string;
}

export interface WrongGate {
  q: Question;
  picked: string;
  correct: string;
}

export interface RunResult {
  mode: GameMode;
  score: number;
  distanceM: number;
  gatesRight: number;
  gatesWrong: number;
  bestCombo: number;
  wrong: WrongGate[];
  violations: Violation[];
  pointsLeft: number;
  endReason: "fuel" | "points" | "quit" | "exam-pass" | "exam-fail";
  examPractice: boolean;
  seconds: number;
}

export type StageId = "city" | "road" | "autovia";

export interface Stage {
  id: StageId;
  name: string;
  /** Generic limit when no sign has been passed yet. */
  baseLimit: number;
  /** Limits that speed signs may show on this stage (all are Annex IV columns). */
  signLimits: number[];
  /** Car's top speed: higher than the limit, so speeding is a real temptation. */
  topSpeed: number;
  events: ("stop" | "light" | "crossing" | "speed" | "traffic")[];
  topics: string[];
}
