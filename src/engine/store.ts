import { useSyncExternalStore } from "react";
import { review, type CardState } from "./srs";

export interface ExamResult {
  at: number;
  errors: number;
  total: number;
  seconds: number;
}

export interface Progress {
  version: 1;
  cards: Record<string, CardState>;
  xp: number;
  streak: { count: number; best: number; lastDay: string };
  exams: ExamResult[];
  best: number;
  runs: number;
  settings: { showRu: boolean; sound: boolean };
  updatedAt: number;
}

const KEY = "dgt-drive:v1";

function empty(): Progress {
  return {
    version: 1,
    cards: {},
    xp: 0,
    streak: { count: 0, best: 0, lastDay: "" },
    exams: [],
    best: 0,
    runs: 0,
    settings: { showRu: false, sound: false },
    updatedAt: 0,
  };
}

function load(): Progress {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return empty();
    const p = JSON.parse(raw) as Progress;
    return { ...empty(), ...p, settings: { ...empty().settings, ...p.settings } };
  } catch {
    return empty();
  }
}

let state: Progress = typeof localStorage === "undefined" ? empty() : load();
const listeners = new Set<() => void>();

function emit() {
  for (const l of listeners) l();
}

function save(next: Progress, touch = true) {
  state = touch ? { ...next, updatedAt: Date.now() } : next;
  try {
    localStorage.setItem(KEY, JSON.stringify(state));
  } catch {
    /* storage full or blocked: keep in memory */
  }
  emit();
}

export function getProgress(): Progress {
  return state;
}

export function subscribe(fn: () => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}

export function useProgress(): Progress {
  return useSyncExternalStore(subscribe, getProgress, getProgress);
}

export function today(now = new Date()): string {
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}

function bumpStreak(s: Progress["streak"]): Progress["streak"] {
  const t = today();
  if (s.lastDay === t) return s;
  const y = today(new Date(Date.now() - 86_400_000));
  const count = s.lastDay === y ? s.count + 1 : 1;
  return { count, best: Math.max(s.best, count), lastDay: t };
}

export function answer(cardId: string, correct: boolean, xp: number) {
  const s = getProgress();
  save({
    ...s,
    cards: { ...s.cards, [cardId]: review(s.cards[cardId], correct) },
    xp: s.xp + xp,
    streak: bumpStreak(s.streak),
  });
}

export function addExam(r: ExamResult) {
  const s = getProgress();
  save({ ...s, exams: [...s.exams, r].slice(-50) });
}

export function addRun(score: number) {
  const s = getProgress();
  save({ ...s, best: Math.max(s.best, score), runs: s.runs + 1, streak: bumpStreak(s.streak) });
}

export function setSettings(patch: Partial<Progress["settings"]>) {
  const s = getProgress();
  save({ ...s, settings: { ...s.settings, ...patch } });
}

/** Replace state with a merged copy (used by cloud sync). */
export function replaceProgress(p: Progress) {
  save(p, false);
}

export function resetProgress() {
  save(empty());
}

export const LEVEL_XP = 200;
export function level(xp: number) {
  return { level: Math.floor(xp / LEVEL_XP) + 1, into: xp % LEVEL_XP };
}
