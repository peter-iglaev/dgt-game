import { useEffect, useRef, useState } from "react";
import { Game } from "../game/Game";
import type { GameMode, RunResult } from "../game/types";
import { addExam, addRun, getProgress } from "../engine/store";
import { go } from "../router";

let lastResult: RunResult | null = null;
export const getLastResult = () => lastResult;

const TUTORIAL_KEY = "dgt-drive:tutorial-seen";

export function Play({ mode }: { mode: GameMode }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const [paused, setPaused] = useState(false);
  const [tutorial, setTutorial] = useState(() => {
    try {
      return !localStorage.getItem(TUTORIAL_KEY);
    } catch {
      return true;
    }
  });

  useEffect(() => {
    if (tutorial) return;
    const canvas = canvasRef.current!;
    const game = new Game(canvas, {
      mode,
      cards: getProgress().cards,
      onEnd: (r) => {
        lastResult = r;
        if (r.mode === "run") addRun(r.score);
        else if (!r.examPractice && r.endReason !== "quit")
          addExam({ at: Date.now(), errors: r.gatesWrong, total: r.gatesRight + r.gatesWrong, seconds: r.seconds });
        go("#/result");
      },
    });
    gameRef.current = game;
    game.start();
    const onResize = () => game.resize();
    const onVis = () => {
      if (document.hidden) {
        game.setPaused(true);
        setPaused(true);
      }
    };
    window.addEventListener("resize", onResize);
    document.addEventListener("visibilitychange", onVis);
    return () => {
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVis);
      game.destroy();
    };
  }, [mode, tutorial]);

  function togglePause() {
    const p = !paused;
    setPaused(p);
    gameRef.current?.setPaused(p);
  }

  return (
    <div className="play">
      <canvas ref={canvasRef} className="game-canvas" />
      {!tutorial ? (
        <button className="pause-btn" aria-label="Pause" onClick={togglePause}>
          ❚❚
        </button>
      ) : null}
      {paused ? (
        <div className="overlay">
          <div className="card stack" style={{ width: "100%" }}>
            <h2>Paused</h2>
            <button className="btn" onClick={togglePause}>
              Resume
            </button>
            <button className="btn secondary" onClick={() => gameRef.current?.quit()}>
              End run
            </button>
          </div>
        </div>
      ) : null}
      {tutorial ? (
        <div className="overlay">
          <div className="card stack" style={{ width: "100%" }}>
            <h2>How to drive</h2>
            <div className="howto">
              <span>👆↔️</span>
              <div>
                <b>Swipe left / right</b> to change lane. Questions come as three gates: drive through <b>A, B or C</b>.
              </div>
              <span>✋</span>
              <div>
                <b>Hold</b> anywhere to brake. Stop fully at <b>STOP</b>, red lights and when a pedestrian crosses.
              </div>
              <span>📷</span>
              <div>
                Watch the <b>speed signs</b>: radars take real DGT points (Annex IV).
              </div>
              <span>⛽</span>
              <div>
                Fuel only refills with <b>right answers</b>. You start with <b>8 points</b>, like a new driver.
              </div>
              <span>⚡</span>
              <div>
                <b>Swipe up</b> when you know the answer: rush the gate for ×1.5.
              </div>
            </div>
            <button
              className="btn"
              onClick={() => {
                try {
                  localStorage.setItem(TUTORIAL_KEY, "1");
                } catch {
                  /* ignore */
                }
                setTutorial(false);
              }}
            >
              Let's go
            </button>
          </div>
        </div>
      ) : null}
    </div>
  );
}
