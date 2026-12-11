import { useRoute } from "./router";
import { Home } from "./screens/Home";
import { Play } from "./screens/Play";
import { Results } from "./screens/Results";
import { Settings } from "./screens/Settings";

export function App() {
  const [page] = useRoute();
  const route = (page ?? "").split("?")[0];
  let screen;
  switch (route) {
    case "run":
      screen = <Play key={window.location.hash} mode="run" />;
      break;
    case "exam":
      screen = <Play key={window.location.hash} mode="exam" />;
      break;
    case "result":
      screen = <Results />;
      break;
    case "settings":
      screen = <Settings />;
      break;
    default:
      screen = <Home />;
  }
  return <div className={`app${route === "run" || route === "exam" ? " app-game" : ""}`}>{screen}</div>;
}
