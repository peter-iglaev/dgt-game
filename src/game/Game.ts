import type { Question } from "../content/types";
import { arrange } from "../engine/session";
import { answer } from "../engine/store";
import type { CardState } from "../engine/srs";
import { Deck } from "./deck";
import { NOVICE_POINTS, PRIORITY_POINTS, speedSanction } from "./rules";
import type { GameMode, RunResult, Stage, Violation, WrongGate } from "./types";

// ---------------------------------------------------------------- config

const STAGES: Stage[] = [
  { id: "city", name: "City", baseLimit: 50, signLimits: [30, 50], topSpeed: 75, events: ["stop", "light", "crossing", "speed", "traffic"], topics: ["signs", "priority", "parking", "vulnerable"] },
  { id: "road", name: "Carretera", baseLimit: 90, signLimits: [60, 70, 90], topSpeed: 130, events: ["speed", "traffic", "crossing"], topics: ["speed", "maneuvers", "vehicle"] },
  { id: "autovia", name: "Autovía", baseLimit: 120, signLimits: [80, 100, 120], topSpeed: 165, events: ["speed", "traffic"], topics: ["motorways", "speed", "licence", "alcohol"] },
];
const GATES_PER_STAGE = 5;
const EXAM_GATES = 30;
const EXAM_MAX_ERRORS = 3;
const ACCEL = 24; // km/h per second
const BRAKE = 75;
const FUEL_DRAIN = 1.7; // % per second while driving
const FUEL_PER_RIGHT = 30;
const CRASH_FUEL = 12;

const COLORS = {
  road: "#3b4048",
  roadEdge: "#f4f4f4",
  dash: "#e5e7eb",
  grassRoad: "#4f8a3c",
  grassAutovia: "#5c9446",
  sidewalk: "#a8adb5",
  curb: "#d6d9de",
  banner: "rgba(15,23,42,0.94)",
  gate: "#1d4ed8",
  ok: "#16a34a",
  bad: "#dc2626",
  text: "#ffffff",
};

// ---------------------------------------------------------------- entities

type Ent =
  | { t: "speed"; wy: number; limit: number; passed: boolean }
  | { t: "radar"; wy: number; passed: boolean }
  | { t: "stop"; wy: number; passed: boolean; stopped: boolean; crossX: number; crossDir: 1 | -1; crossActive: boolean }
  | { t: "light"; wy: number; passed: boolean; phase: number; stopped: boolean }
  | { t: "crossing"; wy: number; passed: boolean; pedX: number; pedSpeed: number; pedStart: number }
  | { t: "car"; wy: number; lane: number; speed: number; color: string; hit: boolean }
  | { t: "deco"; wy: number; side: -1 | 1; kind: "building" | "tree"; w: number; h: number; color: string };

interface Gate {
  q: Question;
  options: string[];
  correct: number;
  wy: number;
  approach: number; // px/s while the banner is up
  rush: boolean;
  resolved: null | { picked: number; at: number };
  bannerLines: { text: string; size: number; bold?: boolean; color?: string }[];
  bannerH: number;
}

interface Toast {
  text: string;
  color: string;
  y: number;
  ttl: number;
  big?: boolean;
}

interface Options {
  mode: GameMode;
  cards: Record<string, CardState>;
  onEnd: (r: RunResult) => void;
}

const rand = (a: number, b: number) => a + Math.random() * (b - a);
const pickOne = <T,>(a: readonly T[]) => a[Math.floor(Math.random() * a.length)];

// ---------------------------------------------------------------- game

export class Game {
  private ctx: CanvasRenderingContext2D;
  private W = 360;
  private H = 640;
  private dpr = 1;
  private raf = 0;
  private last = 0;
  private running = false;
  private paused = false;

  // layout
  private roadX = 0;
  private roadW = 0;
  private laneW = 0;
  private carY = 0;
  private hudH = 76;

  // state
  private mode: GameMode;
  private deck: Deck;
  private stageIdx = 0;
  private worldY = 0;
  private speed = 0;
  private limit = 50;
  private lane = 1;
  private carX = 0;
  private braking = false;
  private spin = 0;
  private shake = 0;
  private fuel = 100;
  private points = NOVICE_POINTS;
  private score = 0;
  private combo = 0;
  private bestCombo = 0;
  private distanceM = 0;
  private gatesRight = 0;
  private gatesWrong = 0;
  private gatesInStage = 0;
  private time = 0;
  private ents: Ent[] = [];
  private gate: Gate | null = null;
  private nextGateAt = 500;
  private nextEventAt = 250;
  private nextDecoAt = 0;
  private toasts: Toast[] = [];
  private wrong: WrongGate[] = [];
  private violations: Violation[] = [];
  private hintStop = 0;
  private flash: { color: string; ttl: number } | null = null;
  private images = new Map<string, HTMLImageElement>();
  private onEnd: (r: RunResult) => void;
  private pointer: { id: number; x: number; y: number; t: number; swiped: boolean } | null = null;
  private brakeTimer = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    opts: Options,
  ) {
    this.ctx = canvas.getContext("2d")!;
    this.mode = opts.mode;
    this.onEnd = opts.onEnd;
    this.deck = new Deck(opts.cards, opts.mode);
    this.limit = STAGES[0].baseLimit;
    this.speed = 30;
    this.bindInput();
    this.resize();
    this.carX = this.laneCenter(this.lane);
  }

  // ------------------------------------------------------------ lifecycle

  start() {
    this.running = true;
    this.last = performance.now();
    const loop = (t: number) => {
      if (!this.running) return;
      const dt = Math.min(0.05, (t - this.last) / 1000);
      this.last = t;
      if (!this.paused) this.update(dt);
      this.draw();
      this.raf = requestAnimationFrame(loop);
    };
    this.raf = requestAnimationFrame(loop);
  }

  destroy() {
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.unbind?.();
  }

  setPaused(p: boolean) {
    this.paused = p;
    this.braking = false;
  }

  quit() {
    this.end("quit");
  }

  resize() {
    const rect = this.canvas.getBoundingClientRect();
    this.W = Math.max(280, rect.width);
    this.H = Math.max(400, rect.height);
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    this.canvas.width = Math.round(this.W * this.dpr);
    this.canvas.height = Math.round(this.H * this.dpr);
    this.roadW = Math.min(this.W * 0.78, 330);
    this.roadX = (this.W - this.roadW) / 2;
    this.laneW = this.roadW / 3;
    this.hudH = 76;
    this.carY = this.H - this.hudH - 70;
    this.carX = this.laneCenter(this.lane);
    if (this.gate) this.layoutBanner(this.gate);
  }

  private get stage() {
    return STAGES[this.stageIdx % STAGES.length];
  }

  private laneCenter(l: number) {
    return this.roadX + this.laneW * (l + 0.5);
  }

  /** World Y → screen Y. Objects ahead (larger wy) are higher on screen. */
  private sy(wy: number) {
    return this.carY - (wy - this.worldY);
  }

  private scrollSpeed(kmh: number) {
    return 40 * Math.sqrt(Math.max(0, kmh));
  }

  // ------------------------------------------------------------ input

  private unbind?: () => void;

  private bindInput() {
    const c = this.canvas;
    const down = (e: PointerEvent) => {
      e.preventDefault();
      c.setPointerCapture?.(e.pointerId);
      this.pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, t: performance.now(), swiped: false };
      this.brakeTimer = 0.12;
    };
    const move = (e: PointerEvent) => {
      const p = this.pointer;
      if (!p || p.id !== e.pointerId) return;
      const dx = e.clientX - p.x;
      const dy = e.clientY - p.y;
      if (Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(dy)) {
        this.changeLane(dx > 0 ? 1 : -1);
        p.x = e.clientX;
        p.y = e.clientY;
        p.swiped = true;
        this.braking = false;
        this.brakeTimer = 0;
      } else if (dy < -45 && Math.abs(dy) > Math.abs(dx)) {
        this.rush();
        p.swiped = true;
        p.y = e.clientY;
        this.braking = false;
        this.brakeTimer = 0;
      }
    };
    const up = (e: PointerEvent) => {
      if (this.pointer?.id !== e.pointerId) return;
      this.pointer = null;
      this.braking = false;
      this.brakeTimer = 0;
    };
    const key = (e: KeyboardEvent, isDown: boolean) => {
      if (e.repeat && e.key !== " " && e.key !== "ArrowDown") return;
      if (isDown && e.key === "ArrowLeft") this.changeLane(-1);
      else if (isDown && e.key === "ArrowRight") this.changeLane(1);
      else if (isDown && e.key === "ArrowUp") this.rush();
      else if (e.key === "ArrowDown" || e.key === " ") {
        this.braking = isDown;
        e.preventDefault();
      }
    };
    const kd = (e: KeyboardEvent) => key(e, true);
    const ku = (e: KeyboardEvent) => key(e, false);
    const ctx = (e: Event) => e.preventDefault();
    c.addEventListener("pointerdown", down);
    c.addEventListener("pointermove", move);
    c.addEventListener("pointerup", up);
    c.addEventListener("pointercancel", up);
    c.addEventListener("contextmenu", ctx);
    window.addEventListener("keydown", kd);
    window.addEventListener("keyup", ku);
    this.unbind = () => {
      c.removeEventListener("pointerdown", down);
      c.removeEventListener("pointermove", move);
      c.removeEventListener("pointerup", up);
      c.removeEventListener("pointercancel", up);
      c.removeEventListener("contextmenu", ctx);
      window.removeEventListener("keydown", kd);
      window.removeEventListener("keyup", ku);
    };
  }

  private changeLane(d: number) {
    if (this.spin > 0) return;
    this.lane = Math.max(0, Math.min(2, this.lane + d));
  }

  private rush() {
    if (this.gate && !this.gate.resolved && !this.gate.rush) {
      this.gate.rush = true;
      this.toast("RUSH ×1.5", "#fbbf24");
    }
  }

  // ------------------------------------------------------------ update

  private update(dt: number) {
    this.time += dt;
    if (this.brakeTimer > 0) {
      this.brakeTimer -= dt;
      if (this.brakeTimer <= 0 && this.pointer && !this.pointer.swiped) this.braking = true;
    }
    this.carX += (this.laneCenter(this.lane) - this.carX) * Math.min(1, dt * 14);
    this.spin = Math.max(0, this.spin - dt);
    this.shake = Math.max(0, this.shake - dt * 2.5);
    if (this.flash) {
      this.flash.ttl -= dt;
      if (this.flash.ttl <= 0) this.flash = null;
    }

    const g = this.gate;
    let scroll: number;
    if (g && !g.resolved) {
      // Slow-motion approach while the question is on screen.
      scroll = g.approach * (g.rush ? 5 : 1);
    } else {
      if (this.spin > 0) this.speed = Math.max(0, this.speed - BRAKE * dt);
      else if (this.braking) this.speed = Math.max(0, this.speed - BRAKE * dt);
      else this.speed = Math.min(this.stage.topSpeed, this.speed + ACCEL * dt);
      scroll = this.scrollSpeed(this.speed);
      if (this.mode === "run" && this.speed > 0) this.fuel -= FUEL_DRAIN * dt;
      this.score += scroll * dt * 0.02 * (1 + this.speed / 80);
      this.distanceM += (this.speed / 3.6) * dt;
    }
    this.worldY += scroll * dt;

    this.spawn();
    this.updateEnts(dt);
    this.updateGate();

    for (const t of this.toasts) {
      t.ttl -= dt;
      t.y -= dt * 28;
    }
    this.toasts = this.toasts.filter((t) => t.ttl > 0);

    if (this.mode === "run" && this.fuel <= 0) this.end("fuel");
    else if (this.points <= 0) this.end("points");
  }

  private spawn() {
    const top = this.worldY + this.carY + 80; // just above the screen
    // scenery
    while (this.nextDecoAt < top + 200) {
      const city = this.stage.id === "city";
      for (const side of [-1, 1] as const) {
        if (Math.random() < (city ? 0.9 : 0.45)) {
          this.ents.push({
            t: "deco",
            wy: this.nextDecoAt + rand(0, 40),
            side,
            kind: city ? "building" : "tree",
            w: city ? rand(26, 46) : rand(16, 26),
            h: city ? rand(50, 110) : 0,
            color: city ? pickOne(["#cbd5e1", "#e2c9a6", "#d6b4a1", "#b8c4d6", "#e7dcc8"]) : pickOne(["#2f6b2a", "#3d7d35", "#2a5e2a"]),
          });
        }
      }
      this.nextDecoAt += city ? rand(70, 120) : rand(60, 140);
    }

    if (this.gate) return;
    const gapToGate = this.nextGateAt - this.worldY;
    if (gapToGate <= 0 && this.clearAhead(260)) {
      this.spawnGate();
      return;
    }
    if (this.mode === "exam") return;
    if (this.worldY < this.nextEventAt || gapToGate < 700) return;

    const kind = pickOne(this.stage.events);
    const wy = top + 40;
    if (kind === "speed") {
      const lim = pickOne(this.stage.signLimits.filter((l) => l !== this.limit).concat(this.stage.signLimits));
      this.ents.push({ t: "speed", wy, limit: lim, passed: false });
      if (Math.random() < 0.8) this.ents.push({ t: "radar", wy: wy + rand(380, 650), passed: false });
      this.nextEventAt = this.worldY + 950;
    } else if (kind === "stop") {
      this.ents.push({ t: "stop", wy, passed: false, stopped: false, crossX: -60, crossDir: 1, crossActive: Math.random() < 0.7 });
      this.nextEventAt = this.worldY + 900;
    } else if (kind === "light") {
      this.ents.push({ t: "light", wy, passed: false, phase: rand(0, 6), stopped: false });
      this.nextEventAt = this.worldY + 900;
    } else if (kind === "crossing") {
      this.ents.push({ t: "crossing", wy, passed: false, pedX: -1, pedSpeed: rand(38, 55), pedStart: rand(0.2, 1.6) });
      this.nextEventAt = this.worldY + 700;
    } else if (kind === "traffic") {
      const n = Math.random() < 0.4 ? 2 : 1;
      const lanes = [0, 1, 2].sort(() => Math.random() - 0.5).slice(0, n);
      for (const l of lanes) {
        this.ents.push({
          t: "car",
          wy: wy + rand(0, 120),
          lane: l,
          speed: this.stage.baseLimit * rand(0.45, 0.7),
          color: pickOne(["#2563eb", "#f59e0b", "#10b981", "#e5e7eb", "#7c3aed", "#0ea5e9"]),
          hit: false,
        });
      }
      this.nextEventAt = this.worldY + 520;
    }
  }

  /** No junction/crossing/traffic within `px` ahead of the car. */
  private clearAhead(px: number) {
    return !this.ents.some((e) => e.t !== "deco" && e.t !== "speed" && e.t !== "radar" && e.wy > this.worldY - 60 && e.wy < this.worldY + px + this.carY);
  }

  private updateEnts(dt: number) {
    const carFront = this.worldY + 26;
    for (const e of this.ents) {
      switch (e.t) {
        case "speed":
          if (!e.passed && e.wy <= this.worldY) {
            e.passed = true;
            this.limit = e.limit;
          }
          break;
        case "radar":
          if (!e.passed && e.wy <= this.worldY) {
            e.passed = true;
            const s = speedSanction(this.limit, this.speed);
            if (s.fine > 0) {
              this.violation({
                kind: "speed",
                title: `Radar: ${Math.floor(this.speed)} km/h in a ${this.limit} zone`,
                detail:
                  s.points > 0
                    ? `Fine €${s.fine} and −${s.points} points (${s.label}).`
                    : `Fine €${s.fine}, no points: you were less than the first points band over the limit.`,
                points: s.points,
                fine: s.fine,
                source: "LSV Annex IV",
              });
            } else {
              this.toast("Radar ✓", COLORS.ok);
              this.score += 40;
            }
          }
          break;
        case "stop": {
          const line = e.wy;
          const dist = line - carFront;
          if (!e.passed && dist < 170 && dist > -5 && this.speed < 2) e.stopped = true;
          if (!e.passed && dist <= 0) {
            e.passed = true;
            if (!e.stopped) {
              this.violation({
                kind: "stop",
                title: "Did not stop at STOP",
                detail: "At a STOP sign you must come to a complete stop at the line and give way, even if nobody is coming.",
                points: PRIORITY_POINTS,
                fine: 200,
                source: "RGC Annex I R-2; LSV Annex II.10",
              });
            } else {
              this.toast("Good stop ✓", COLORS.ok);
              this.score += 60;
            }
          }
          if (e.crossActive) {
            e.crossX += e.crossDir * dt * 120;
            if (e.crossX > this.W + 60) e.crossActive = false;
            // Crash with crossing car
            const cy = this.sy(line + 34);
            if (Math.abs(cy - this.carY) < 34 && Math.abs(e.crossX - this.carX) < 40 && this.spin <= 0) this.crash();
          }
          break;
        }
        case "light": {
          const onScreen = this.sy(e.wy) > -50;
          if (onScreen) e.phase += dt;
          const dist = e.wy - carFront;
          const col = this.lightColor(e.phase);
          if (!e.passed && dist <= 0) {
            e.passed = true;
            if (col === "red") {
              this.violation({
                kind: "red",
                title: "Ran a red light",
                detail: "A red light means stop at the stop line. Crossing on red costs 4 points.",
                points: PRIORITY_POINTS,
                fine: 200,
                source: "LSV Annex II.10",
              });
            } else if (dist > -5) {
              this.score += 30;
            }
          }
          break;
        }
        case "crossing": {
          const sy = this.sy(e.wy);
          if (e.pedX < 0 && sy > 60) {
            e.pedStart -= dt;
            if (e.pedStart <= 0) e.pedX = this.roadX - 18;
          } else if (e.pedX >= 0 && e.pedX < this.roadX + this.roadW + 30) {
            e.pedX += e.pedSpeed * dt;
          }
          const onRoad = e.pedX > this.roadX - 6 && e.pedX < this.roadX + this.roadW + 6;
          if (!e.passed && e.wy - 14 <= carFront) {
            e.passed = true;
            if (onRoad) {
              this.violation({
                kind: "pedestrian",
                title: "Did not give way to a pedestrian",
                detail: "At a pedestrian crossing, pedestrians crossing have priority: stop and let them pass.",
                points: PRIORITY_POINTS,
                fine: 200,
                source: "RGC art. 65; LSV Annex II.10",
              });
            }
          }
          break;
        }
        case "car": {
          e.wy += this.scrollSpeed(e.speed) * dt * (this.gate && !this.gate.resolved ? 0 : 1);
          const dy = this.sy(e.wy) - this.carY;
          const dx = Math.abs(this.laneCenter(e.lane) - this.carX);
          if (!e.hit && Math.abs(dy) < 54 && dx < this.laneW * 0.62 && this.spin <= 0) {
            e.hit = true;
            this.crash();
          }
          break;
        }
      }
    }
    // Drop entities far behind.
    this.ents = this.ents.filter((e) => this.sy(e.wy) < this.H + 200);
    // Hint for STOP / red light the first few times.
    const near = this.ents.find(
      (e) => (e.t === "stop" || (e.t === "light" && this.lightColor(e.phase) !== "green")) && !e.passed && e.wy - this.worldY < 320 && e.wy - this.worldY > 0,
    );
    this.hintStop = near && this.speed > 2 ? Math.min(1, this.hintStop + dt * 4) : Math.max(0, this.hintStop - dt * 4);
  }

  private lightColor(phase: number): "green" | "amber" | "red" {
    const p = phase % 7.5;
    return p < 3.2 ? "green" : p < 4.4 ? "amber" : "red";
  }

  private crash() {
    this.spin = 0.9;
    this.shake = 1;
    this.speed = 0;
    this.combo = 0;
    if (this.mode === "run") this.fuel -= CRASH_FUEL;
    this.toast(this.mode === "run" ? `Crash! −${CRASH_FUEL}% fuel` : "Crash!", COLORS.bad, true);
    navigator.vibrate?.(120);
  }

  private violation(v: Violation) {
    this.violations.push(v);
    this.points = Math.max(0, this.points - v.points);
    this.score = Math.max(0, this.score - v.fine / 2);
    this.flash = { color: "rgba(220,38,38,0.35)", ttl: 0.4 };
    this.shake = 0.6;
    this.toast(v.points ? `−${v.points} points · €${v.fine}` : `Fine €${v.fine}`, COLORS.bad, true);
    navigator.vibrate?.([60, 40, 60]);
  }

  // ------------------------------------------------------------ gates

  private spawnGate() {
    const q = this.deck.next(this.stage.topics);
    const { options, correct } = arrange(q);
    const g: Gate = { q, options, correct, wy: 0, approach: 0, rush: false, resolved: null, bannerLines: [], bannerH: 0 };
    this.layoutBanner(g);
    const startY = g.bannerH + 26; // gate appears right under the banner
    const dist = this.carY - startY;
    g.wy = this.worldY + dist;
    const chars = q.q.length + options.join("").length;
    const readS = Math.min(14, Math.max(4.5, 2.2 + chars / 20 + (q.image ? 1.2 : 0)));
    g.approach = dist / readS;
    this.gate = g;
    if (q.image?.type === "sign") this.img(q.image.code);
    // Clear traffic that would sit inside the gate.
    this.ents = this.ents.filter((e) => e.t !== "car" || Math.abs(e.wy - g.wy) > 140);
  }

  private layoutBanner(g: Gate) {
    const ctx = this.ctx;
    const maxW = this.W - 28;
    for (const base of [17, 16, 15, 14, 13]) {
      const lines: Gate["bannerLines"] = [];
      ctx.font = `700 ${base}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
      for (const l of this.wrap(g.q.q, maxW - (g.q.image ? 86 : 0))) lines.push({ text: l, size: base, bold: true });
      ctx.font = `500 ${base - 1}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
      g.options.forEach((o, i) => {
        const wrapped = this.wrap(`${"ABC"[i]}  ${o}`, maxW - 8);
        wrapped.forEach((w, k) => lines.push({ text: k === 0 ? w : `    ${w}`, size: base - 1, color: "#cbd5e1" }));
      });
      let h = 16;
      lines.forEach((l, i) => {
        h += l.size * 1.3 + (i > 0 && !l.bold && lines[i - 1].bold ? 8 : 0);
      });
      if (g.q.image) h = Math.max(h, 96);
      g.bannerLines = lines;
      g.bannerH = h + 12;
      if (g.bannerH < this.H * 0.48) break;
    }
  }

  private wrap(text: string, maxW: number): string[] {
    const words = text.split(/\s+/);
    const out: string[] = [];
    let cur = "";
    for (const w of words) {
      const t = cur ? `${cur} ${w}` : w;
      if (this.ctx.measureText(t).width > maxW && cur) {
        out.push(cur);
        cur = w;
      } else cur = t;
    }
    if (cur) out.push(cur);
    return out;
  }

  private updateGate() {
    const g = this.gate;
    if (!g) return;
    if (!g.resolved && g.wy <= this.worldY) {
      const picked = this.lane;
      const ok = picked === g.correct;
      g.resolved = { picked, at: this.time };
      if (ok) {
        this.combo++;
        this.bestCombo = Math.max(this.bestCombo, this.combo);
        this.gatesRight++;
        const pts = Math.round(100 * (1 + (this.combo - 1) * 0.25) * (g.rush ? 1.5 : 1));
        this.score += pts;
        if (this.mode === "run") this.fuel = Math.min(100, this.fuel + FUEL_PER_RIGHT);
        this.toast(`+${pts}${this.combo > 1 ? `  combo ×${this.combo}` : ""}`, "#4ade80", true);
        this.flash = { color: "rgba(22,163,74,0.25)", ttl: 0.3 };
      } else {
        this.combo = 0;
        this.gatesWrong++;
        this.wrong.push({ q: g.q, picked: g.options[picked], correct: g.options[g.correct] });
        this.crash();
      }
      answer(g.q.id, ok, ok ? 10 : 2);
      this.gatesInStage++;
      if (this.mode === "exam") {
        if (this.gatesWrong > EXAM_MAX_ERRORS) return this.end("exam-fail");
        if (this.gatesRight + this.gatesWrong >= EXAM_GATES) return this.end("exam-pass");
      }
    }
    if (g.resolved && this.time - g.resolved.at > 0.9) {
      this.gate = null;
      this.nextGateAt = this.worldY + (this.mode === "exam" ? 260 : rand(1300, 1700));
      if (this.mode === "run" && this.gatesInStage >= GATES_PER_STAGE) this.nextStage();
    }
  }

  private nextStage() {
    this.gatesInStage = 0;
    this.stageIdx++;
    this.limit = this.stage.baseLimit;
    this.toast(`→ ${this.stage.name} · limit ${this.limit}`, "#93c5fd", true);
    if (this.stage.id === "autovia") this.img("S-1a");
  }

  private end(reason: RunResult["endReason"]) {
    if (!this.running) return;
    this.running = false;
    cancelAnimationFrame(this.raf);
    this.unbind?.();
    this.onEnd({
      mode: this.mode,
      score: Math.round(this.score),
      distanceM: Math.round(this.distanceM),
      gatesRight: this.gatesRight,
      gatesWrong: this.gatesWrong,
      bestCombo: this.bestCombo,
      wrong: this.wrong,
      violations: this.violations,
      pointsLeft: this.points,
      endReason: reason,
      examPractice: this.mode === "exam" && this.deck.examIsPractice,
      seconds: Math.round(this.time),
    });
  }

  private toast(text: string, color: string, big = false) {
    this.toasts.push({ text, color, y: this.carY - 70, ttl: 1.4, big });
  }

  private img(code: string) {
    let im = this.images.get(code);
    if (!im) {
      im = new Image();
      im.src = `/signs/${code}.jpg`;
      this.images.set(code, im);
    }
    return im;
  }

  // ------------------------------------------------------------ draw

  private draw() {
    const { ctx, W, H } = this;
    ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    ctx.save();
    if (this.shake > 0) ctx.translate(rand(-4, 4) * this.shake, rand(-4, 4) * this.shake);
    this.drawGround();
    this.drawRoad();
    for (const e of this.ents) if (e.t === "deco") this.drawDeco(e);
    for (const e of this.ents) if (e.t !== "deco" && e.t !== "car") this.drawEvent(e);
    for (const e of this.ents) if (e.t === "car") this.drawCar(this.laneCenter(e.lane), this.sy(e.wy), e.color, 0);
    if (this.gate) this.drawGate(this.gate);
    this.drawCar(this.carX, this.carY, "#dc2626", this.spin > 0 ? this.spin * 14 : (this.laneCenter(this.lane) - this.carX) * 0.006, true);
    ctx.restore();
    if (this.flash) {
      ctx.fillStyle = this.flash.color;
      ctx.fillRect(0, 0, W, H);
    }
    this.drawToasts();
    if (this.gate && !this.gate.resolved) this.drawBanner(this.gate);
    else this.drawTopHud();
    this.drawHud();
    if (this.hintStop > 0) this.drawHint();
    if (this.paused) {
      ctx.fillStyle = "rgba(0,0,0,0.5)";
      ctx.fillRect(0, 0, W, H);
    }
  }

  private drawGround() {
    const { ctx, W, H } = this;
    const city = this.stage.id === "city";
    ctx.fillStyle = city ? COLORS.sidewalk : this.stage.id === "autovia" ? COLORS.grassAutovia : COLORS.grassRoad;
    ctx.fillRect(0, 0, W, H);
    if (city) {
      ctx.fillStyle = COLORS.curb;
      ctx.fillRect(this.roadX - 6, 0, 6, H);
      ctx.fillRect(this.roadX + this.roadW, 0, 6, H);
    }
  }

  private drawRoad() {
    const { ctx, H } = this;
    ctx.fillStyle = COLORS.road;
    ctx.fillRect(this.roadX, 0, this.roadW, H);
    ctx.fillStyle = COLORS.roadEdge;
    ctx.fillRect(this.roadX + 4, 0, 3, H);
    ctx.fillRect(this.roadX + this.roadW - 7, 0, 3, H);
    ctx.fillStyle = COLORS.dash;
    const period = 46;
    const off = this.worldY % period;
    for (let l = 1; l < 3; l++) {
      const x = this.roadX + this.laneW * l - 1.5;
      for (let y = -period + off; y < H; y += period) ctx.fillRect(x, y, 3, 22);
    }
  }

  private drawDeco(e: Extract<Ent, { t: "deco" }>) {
    const { ctx } = this;
    const y = this.sy(e.wy);
    if (e.kind === "building") {
      const x = e.side < 0 ? this.roadX - 14 - e.w : this.roadX + this.roadW + 14;
      if (x < -e.w || x > this.W) return;
      ctx.fillStyle = e.color;
      ctx.fillRect(x, y - e.h, e.w, e.h);
      ctx.fillStyle = "rgba(0,0,0,0.12)";
      ctx.fillRect(x, y - 6, e.w, 6);
    } else {
      const x = e.side < 0 ? this.roadX - 22 - e.w / 2 - (e.w % 7) * 3 : this.roadX + this.roadW + 22 + (e.w % 7) * 3;
      ctx.fillStyle = e.color;
      ctx.beginPath();
      ctx.arc(x, y, e.w / 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  private drawSpeedSign(x: number, y: number, r: number, value: number) {
    const { ctx } = this;
    ctx.fillStyle = "#fff";
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = "#d7262b";
    ctx.lineWidth = r * 0.22;
    ctx.beginPath();
    ctx.arc(x, y, r * 0.88, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = "#111";
    ctx.font = `800 ${r * (value >= 100 ? 0.8 : 0.95)}px Arial, Helvetica, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(String(value), x, y + r * 0.04);
  }

  private pole(x: number, y: number) {
    this.ctx.fillStyle = "#6b7280";
    this.ctx.fillRect(x - 1.5, y, 3, 18);
  }

  private drawEvent(e: Ent) {
    const { ctx } = this;
    const y = this.sy(e.wy);
    if (y < -120 || y > this.H + 60) return;
    const signX = this.roadX + this.roadW + 22;
    switch (e.t) {
      case "speed":
        this.pole(signX, y);
        this.drawSpeedSign(signX, y - 4, 18, e.limit);
        break;
      case "radar":
        this.pole(signX, y);
        ctx.fillStyle = "#374151";
        ctx.fillRect(signX - 11, y - 18, 22, 18);
        ctx.fillStyle = "#93c5fd";
        ctx.beginPath();
        ctx.arc(signX, y - 9, 5, 0, Math.PI * 2);
        ctx.fill();
        break;
      case "stop": {
        // cross street
        ctx.fillStyle = COLORS.road;
        ctx.fillRect(0, y - 70, this.W, 64);
        ctx.fillStyle = "#fff";
        ctx.fillRect(this.roadX + 6, y - 6, this.roadW - 12, 6);
        ctx.font = `800 15px Arial, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.fillText("STOP", this.roadX + this.roadW / 2, y + 16);
        const im = this.img("R-2");
        this.pole(signX, y);
        if (im.complete && im.naturalWidth) ctx.drawImage(im, signX - 17, y - 36, 34, 34);
        if (e.crossActive) this.drawCarSide(e.crossX, y - 38, "#0ea5e9");
        break;
      }
      case "light": {
        ctx.fillStyle = "rgba(255,255,255,0.9)";
        ctx.fillRect(this.roadX + 6, y - 6, this.roadW - 12, 6);
        const col = this.lightColor(e.phase);
        const lx = signX;
        ctx.fillStyle = "#6b7280";
        ctx.fillRect(lx - 1.5, y - 10, 3, 28);
        ctx.fillStyle = "#111827";
        ctx.fillRect(lx - 10, y - 58, 20, 50);
        const lamps: ["red" | "amber" | "green", string][] = [
          ["red", "#ef4444"],
          ["amber", "#f59e0b"],
          ["green", "#22c55e"],
        ];
        lamps.forEach(([name, c], i) => {
          ctx.fillStyle = col === name ? c : "#374151";
          ctx.beginPath();
          ctx.arc(lx, y - 49 + i * 15, 6, 0, Math.PI * 2);
          ctx.fill();
        });
        break;
      }
      case "crossing": {
        ctx.fillStyle = "#f8fafc";
        for (let x = this.roadX + 10; x < this.roadX + this.roadW - 10; x += 18) ctx.fillRect(x, y - 28, 10, 26);
        const im = this.img("S-13");
        this.pole(signX, y);
        if (im.complete && im.naturalWidth) ctx.drawImage(im, signX - 15, y - 34, 30, 30);
        if (e.pedX >= 0) this.drawPed(e.pedX, y - 15);
        break;
      }
    }
  }

  private drawPed(x: number, y: number) {
    const { ctx } = this;
    ctx.fillStyle = "#facc15";
    ctx.beginPath();
    ctx.arc(x, y - 9, 5, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = "#1e3a8a";
    ctx.fillRect(x - 5, y - 4, 10, 13);
  }

  private drawCar(x: number, y: number, color: string, angle: number, player = false) {
    const { ctx } = this;
    const w = Math.min(38, this.laneW * 0.52);
    const h = w * 1.85;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = "rgba(0,0,0,0.25)";
    this.rr(-w / 2 + 3, -h / 2 + 4, w, h, 8);
    ctx.fill();
    ctx.fillStyle = color;
    this.rr(-w / 2, -h / 2, w, h, 8);
    ctx.fill();
    ctx.fillStyle = "rgba(15,23,42,0.75)";
    this.rr(-w / 2 + 5, -h / 2 + 12, w - 10, h * 0.2, 4);
    ctx.fill();
    this.rr(-w / 2 + 5, h / 2 - h * 0.24, w - 10, h * 0.14, 4);
    ctx.fill();
    if (player && this.braking) {
      ctx.fillStyle = "#ff3b3b";
      ctx.fillRect(-w / 2 + 2, h / 2 - 4, 9, 4);
      ctx.fillRect(w / 2 - 11, h / 2 - 4, 9, 4);
    }
    ctx.restore();
  }

  private drawCarSide(x: number, y: number, color: string) {
    const { ctx } = this;
    ctx.fillStyle = color;
    this.rr(x - 32, y - 16, 64, 32, 7);
    ctx.fill();
    ctx.fillStyle = "rgba(15,23,42,0.7)";
    this.rr(x + 8, y - 12, 14, 24, 3);
    ctx.fill();
  }

  private rr(x: number, y: number, w: number, h: number, r: number) {
    const { ctx } = this;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  private drawGate(g: Gate) {
    const { ctx } = this;
    const y = this.sy(g.wy);
    if (y < -60 || y > this.H + 40) return;
    for (let i = 0; i < 3; i++) {
      const x = this.roadX + this.laneW * i + 4;
      const w = this.laneW - 8;
      let fill: string = COLORS.gate;
      if (g.resolved) {
        if (i === g.correct) fill = COLORS.ok;
        else if (i === g.resolved.picked) fill = COLORS.bad;
        else fill = "#64748b";
      }
      ctx.fillStyle = fill;
      this.rr(x, y - 30, w, 30, 8);
      ctx.fill();
      ctx.fillStyle = "#fff";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.font = `800 18px system-ui, sans-serif`;
      const opt = g.options[i];
      ctx.font = `700 12px system-ui, sans-serif`;
      const short = opt.length <= 16 && ctx.measureText(opt).width < w - 26;
      if (short) {
        ctx.font = `800 13px system-ui, sans-serif`;
        ctx.fillText("ABC"[i], x + 11, y - 15);
        ctx.font = `700 12px system-ui, sans-serif`;
        ctx.fillText(opt, x + w / 2 + 6, y - 15);
      } else {
        ctx.font = `800 18px system-ui, sans-serif`;
        ctx.fillText("ABC"[i], x + w / 2, y - 15);
      }
      // cones
      ctx.fillStyle = "#f97316";
      ctx.beginPath();
      ctx.moveTo(x - 2, y + 6);
      ctx.lineTo(x + 3, y - 6);
      ctx.lineTo(x + 8, y + 6);
      ctx.fill();
    }
  }

  private drawBanner(g: Gate) {
    const { ctx, W } = this;
    ctx.fillStyle = COLORS.banner;
    ctx.fillRect(0, 0, W, g.bannerH);
    ctx.textAlign = "left";
    ctx.textBaseline = "top";
    let y = 12;
    let x = 14;
    if (g.q.image?.type === "sign") {
      const im = this.img(g.q.image.code);
      ctx.fillStyle = "#fff";
      this.rr(W - 88, 10, 76, 76, 10);
      ctx.fill();
      if (im.complete && im.naturalWidth) {
        const s = Math.min(68 / im.naturalWidth, 68 / im.naturalHeight);
        ctx.drawImage(im, W - 50 - (im.naturalWidth * s) / 2, 48 - (im.naturalHeight * s) / 2, im.naturalWidth * s, im.naturalHeight * s);
      }
    }
    g.bannerLines.forEach((l, i) => {
      if (i > 0 && !l.bold && g.bannerLines[i - 1].bold) y += 8;
      ctx.font = `${l.bold ? 700 : 500} ${l.size}px system-ui, -apple-system, Segoe UI, Roboto, sans-serif`;
      ctx.fillStyle = l.color ?? COLORS.text;
      ctx.fillText(l.text, x, y);
      y += l.size * 1.3;
    });
    // time bar
    const total = this.carY - (g.bannerH + 26);
    const left = Math.max(0, g.wy - this.worldY) / total;
    ctx.fillStyle = "rgba(255,255,255,0.15)";
    ctx.fillRect(0, g.bannerH - 4, W, 4);
    ctx.fillStyle = left < 0.3 ? "#f87171" : "#fbbf24";
    ctx.fillRect(0, g.bannerH - 4, W * left, 4);
    x = 0;
  }

  private drawTopHud() {
    const { ctx, W } = this;
    const top = 8;
    ctx.fillStyle = "rgba(15,23,42,0.72)";
    this.rr(8, top, 118, 30, 10);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `800 16px system-ui, sans-serif`;
    ctx.textAlign = "left";
    ctx.textBaseline = "middle";
    ctx.fillText(`${Math.round(this.score)}`, 18, top + 15);
    if (this.combo > 1) {
      ctx.fillStyle = "#fbbf24";
      ctx.font = `800 13px system-ui, sans-serif`;
      ctx.fillText(`×${this.combo}`, 92, top + 15);
    }
    ctx.textAlign = "right";
    ctx.fillStyle = "rgba(15,23,42,0.72)";
    this.rr(W - 112, top, 104, 30, 10);
    ctx.fill();
    ctx.fillStyle = "#e2e8f0";
    ctx.font = `700 13px system-ui, sans-serif`;
    const label = this.mode === "exam" ? `Q ${this.gatesRight + this.gatesWrong + 1}/${EXAM_GATES}` : this.stage.name;
    ctx.fillText(label, W - 18, top + 15);
  }

  private drawHud() {
    const { ctx, W, H } = this;
    const y0 = H - this.hudH;
    ctx.fillStyle = "rgba(15,23,42,0.92)";
    ctx.fillRect(0, y0, W, this.hudH);
    // speed
    ctx.textAlign = "left";
    ctx.textBaseline = "alphabetic";
    const over = this.speed > this.limit + 0.5;
    ctx.fillStyle = over ? "#f87171" : "#fff";
    ctx.font = `800 34px system-ui, sans-serif`;
    ctx.fillText(String(Math.round(this.speed)), 14, y0 + 42);
    ctx.fillStyle = "#94a3b8";
    ctx.font = `600 12px system-ui, sans-serif`;
    ctx.fillText("km/h", 16, y0 + 60);
    this.drawSpeedSign(98, y0 + 32, 20, this.limit);
    // points
    const px = W - 14;
    ctx.textAlign = "right";
    ctx.fillStyle = this.points <= 3 ? "#f87171" : "#fff";
    ctx.font = `800 26px system-ui, sans-serif`;
    ctx.fillText(String(this.points), px, y0 + 38);
    ctx.fillStyle = "#94a3b8";
    ctx.font = `600 12px system-ui, sans-serif`;
    ctx.fillText("points", px, y0 + 56);
    // fuel or exam errors
    const bx = 134;
    const bw = W - bx - 122;
    if (bw > 30) {
      if (this.mode === "run") {
        ctx.fillStyle = "#334155";
        this.rr(bx, y0 + 26, bw, 12, 6);
        ctx.fill();
        ctx.fillStyle = this.fuel < 25 ? "#f87171" : "#fbbf24";
        this.rr(bx, y0 + 26, Math.max(0, (bw * this.fuel) / 100), 12, 6);
        ctx.fill();
        ctx.fillStyle = "#94a3b8";
        ctx.textAlign = "left";
        ctx.font = `600 12px system-ui, sans-serif`;
        ctx.fillText("fuel", bx, y0 + 56);
      } else {
        ctx.textAlign = "left";
        ctx.fillStyle = this.gatesWrong > EXAM_MAX_ERRORS - 1 ? "#f87171" : "#fff";
        ctx.font = `800 18px system-ui, sans-serif`;
        ctx.fillText(`${this.gatesWrong}/${EXAM_MAX_ERRORS} errors`, bx, y0 + 38);
      }
    }
  }

  private drawHint() {
    const { ctx, W } = this;
    ctx.globalAlpha = this.hintStop;
    ctx.fillStyle = "rgba(220,38,38,0.92)";
    const w = 190;
    this.rr((W - w) / 2, this.carY - 150, w, 34, 17);
    ctx.fill();
    ctx.fillStyle = "#fff";
    ctx.font = `800 14px system-ui, sans-serif`;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText("HOLD TO BRAKE ✋", W / 2, this.carY - 133);
    ctx.globalAlpha = 1;
  }

  private drawToasts() {
    const { ctx, W } = this;
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    for (const t of this.toasts) {
      ctx.globalAlpha = Math.min(1, t.ttl * 2);
      ctx.font = `800 ${t.big ? 20 : 16}px system-ui, sans-serif`;
      ctx.lineWidth = 4;
      ctx.strokeStyle = "rgba(0,0,0,0.6)";
      ctx.strokeText(t.text, W / 2, t.y);
      ctx.fillStyle = t.color;
      ctx.fillText(t.text, W / 2, t.y);
    }
    ctx.globalAlpha = 1;
  }
}
