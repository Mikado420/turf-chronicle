import { createRoot } from "react-dom/client";
import "./base.css";
import "./extra.css";
import { App } from "./App";
import { whenSaved } from "./store";
import { startUpdates } from "./update";

createRoot(document.getElementById("root")!).render(<App />);
void startUpdates(whenSaved);
