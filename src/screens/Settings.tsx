import { Screen } from "../components/Screen";
import { resetProgress, setSettings, useProgress } from "../engine/store";
import { questions, signs, verifiedQuestions } from "../content";

export function Settings() {
  const p = useProgress();
  return (
    <Screen title="Settings">
      <div className="stack">
        <div className="card stack">
          <label className="toggle">
            <span>Always show the Russian hint</span>
            <input type="checkbox" checked={p.settings.showRu} onChange={(e) => setSettings({ showRu: e.target.checked })} />
          </label>
        </div>
        <div className="card stack small">
          <b>Account sync</b>
          <div className="muted">Coming next: sign in to keep progress on all your devices.</div>
        </div>
        <div className="card small muted">
          Content: {questions.length} questions ({verifiedQuestions.length} verified), {signs.length} signs from the official 2025 catalogue.
          Every question cites its article in the Reglamento General de Circulación, the Ley de Tráfico or related rules.
        </div>
        <button
          className="btn secondary"
          onClick={() => {
            if (confirm("Delete all progress on this device?")) resetProgress();
          }}
        >
          Reset progress
        </button>
      </div>
    </Screen>
  );
}
