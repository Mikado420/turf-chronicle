import { createRoot } from "react-dom/client";
import "./extra.css";
import { App } from "./App";
import { wakeOnTouch } from "./sound/audio";
import { whenSaved } from "./store";
import { startUpdates } from "./update";

createRoot(document.getElementById("root")!).render(<App />);
wakeOnTouch();
void startUpdates(whenSaved);
