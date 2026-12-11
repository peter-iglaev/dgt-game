import { questions, topics } from "../content";
import { Screen } from "../components/Screen";
import { readiness } from "../engine/readiness";
import { topicScore } from "../engine/session";
import { level, LEVEL_XP, useProgress } from "../engine/store";
import { go } from "../router";

export function Home() {
  const p = useProgress();
  const ready = readiness(
    questions.map((q) => q.id),
    p.cards,
  );
  const lv = level(p.xp);
  const lastExam = p.exams[p.exams.length - 1];
  const weakest = topics
    .map((t) => ({ t, s: topicScore(t.id, questions, p.cards) }))
    .filter((x) => questions.some((q) => q.topic === x.t.id))
    .sort((a, b) => a.s - b.s || a.t.priority - b.t.priority)
    .slice(0, 3);

  return (
    <Screen
      title="DGT Rush"
      back={false}
      right={
        <>
          <span className="chip">🔥 {p.streak.count}</span>
          <span className="chip">Lv {lv.level}</span>
        </>
      }
      footer={
        <button className="btn big" onClick={() => go("#/run")}>
          🚗 Drive
        </button>
      }
    >
      <div className="stack">
        <div className="card hero">
          <Ring value={ready} />
          <div className="stack" style={{ gap: 6 }}>
            <b>Exam readiness</b>
            <div className="muted small">Chance to pass with ≤ 3 errors, from your answers so far.</div>
            <div className="bar">
              <i style={{ width: `${(lv.into / LEVEL_XP) * 100}%` }} />
            </div>
            <div className="muted small">
              Best run {p.best.toLocaleString("en")} · {p.runs} runs
            </div>
          </div>
        </div>

        <button className="mode wide" onClick={() => go("#/exam")}>
          <span className="emoji">🏁</span>
          <div>
            <b>Boss: DGT Exam</b>
            <span>
              30 gates, max 3 errors.{" "}
              {lastExam ? `Last: ${lastExam.errors} error${lastExam.errors === 1 ? "" : "s"}` : "Not taken yet"}
            </span>
          </div>
        </button>

        <div className="card stack" style={{ gap: 10 }}>
          <b>Weakest topics — coming up first</b>
          {weakest.map(({ t, s }) => (
            <div key={t.id} className="stack" style={{ gap: 4 }}>
              <div className="small" style={{ display: "flex", justifyContent: "space-between", gap: 8 }}>
                <span>{t.name}</span>
                <span className="muted">{Math.round(s * 100)}%</span>
              </div>
              <div className="bar">
                <i style={{ width: `${Math.max(2, s * 100)}%` }} />
              </div>
            </div>
          ))}
        </div>

        <button className="btn ghost" onClick={() => go("#/settings")}>
          Settings & account
        </button>
      </div>
    </Screen>
  );
}

function Ring({ value }: { value: number }) {
  const r = 40;
  const c = 2 * Math.PI * r;
  const pct = Math.round(value * 100);
  return (
    <svg className="ring" viewBox="0 0 96 96" aria-label={`Readiness ${pct}%`}>
      <circle cx="48" cy="48" r={r} fill="none" stroke="#e2e8f0" strokeWidth="10" />
      <circle
        cx="48"
        cy="48"
        r={r}
        fill="none"
        stroke={value >= 0.8 ? "#16a34a" : value >= 0.5 ? "#f59e0b" : "#dc2626"}
        strokeWidth="10"
        strokeLinecap="round"
        strokeDasharray={`${c * value} ${c}`}
        transform="rotate(-90 48 48)"
      />
      <text x="48" y="54" textAnchor="middle" fontSize="20" fill="#0f172a">
        {pct}%
      </text>
    </svg>
  );
}
