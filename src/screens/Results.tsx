import { useState } from "react";
import { Screen } from "../components/Screen";
import { Sign } from "../components/Sign";
import { useProgress } from "../engine/store";
import { go } from "../router";
import { getLastResult } from "./Play";

const REASON: Record<string, string> = {
  fuel: "Out of fuel",
  points: "Licence withdrawn — 0 points",
  quit: "Run ended",
  "exam-pass": "Exam finished",
  "exam-fail": "More than 3 errors",
};

export function Results() {
  const r = getLastResult();
  const progress = useProgress();
  if (!r) {
    go("#/");
    return null;
  }
  const exam = r.mode === "exam";
  const apto = exam && r.endReason === "exam-pass" && r.gatesWrong <= 3;
  const again = exam ? "#/exam" : "#/run";

  return (
    <Screen
      title={exam ? "Exam result" : "Run result"}
      footer={
        <div style={{ display: "grid", gridTemplateColumns: "1fr 2fr", gap: 10 }}>
          <button className="btn secondary" onClick={() => go("#/")}>
            Home
          </button>
          <button className="btn" onClick={() => go(again + "?" + Date.now())}>
            {exam ? "Retake" : "Drive again"}
          </button>
        </div>
      }
    >
      <div className="stack">
        <div className="card stack" style={{ alignItems: "center", textAlign: "center" }}>
          <div className="muted small">{REASON[r.endReason]}</div>
          {exam ? (
            <div className={`big-number ${apto ? "pass" : "fail"}`}>{apto ? "APTO" : "NO APTO"}</div>
          ) : (
            <div className="big-number">{r.score.toLocaleString("en")}</div>
          )}
          {!exam && r.score >= progress.best && r.score > 0 ? <div className="xp-pop">New best!</div> : null}
          <div className="stat-row">
            <div>
              <b>{r.gatesRight}</b>
              <span>right</span>
            </div>
            <div>
              <b>{r.gatesWrong}</b>
              <span>wrong</span>
            </div>
            <div>
              <b>{r.pointsLeft}</b>
              <span>points left</span>
            </div>
            <div>
              <b>{(r.distanceM / 1000).toFixed(1)}</b>
              <span>km</span>
            </div>
          </div>
          {r.examPractice ? (
            <div className="muted small">Practice exam: not enough checked questions yet, result not counted.</div>
          ) : null}
        </div>

        {r.wrong.length ? <h3>Wrong answers</h3> : null}
        {r.wrong.map((w, i) => (
          <WrongCard key={i} w={w} showRu={progress.settings.showRu} />
        ))}

        {r.violations.length ? <h3>Traffic violations</h3> : null}
        {r.violations.map((v, i) => (
          <div key={i} className="card feedback bad">
            <b>{v.title}</b>
            <div style={{ marginTop: 4 }}>{v.detail}</div>
            <div className="source">
              {v.points ? `−${v.points} points · ` : ""}€{v.fine} · {v.source}
            </div>
          </div>
        ))}

        {!r.wrong.length && !r.violations.length ? <div className="card">Clean run: no wrong answers and no violations. 👏</div> : null}
      </div>
    </Screen>
  );
}

function WrongCard({ w, showRu }: { w: NonNullable<ReturnType<typeof getLastResult>>["wrong"][number]; showRu: boolean }) {
  const [ru, setRu] = useState(showRu);
  return (
    <div className="card feedback bad stack" style={{ gap: 8 }}>
      {w.q.image?.type === "sign" ? (
        <div className="q-figure">
          <Sign code={w.q.image.code} size={96} />
        </div>
      ) : null}
      <b>{w.q.q}</b>
      <div className="small">
        <span className="fail">✗ {w.picked}</span>
        <br />
        <span className="pass">✓ {w.correct}</span>
      </div>
      <div>{w.q.explain}</div>
      {ru ? (
        <div className="ru" lang="ru">
          {w.q.ru}
        </div>
      ) : (
        <button className="btn ghost" onClick={() => setRu(true)}>
          Подсказка на русском
        </button>
      )}
      <div className="source">Source: {w.q.source}</div>
    </div>
  );
}
