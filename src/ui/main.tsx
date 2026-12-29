import { createRoot } from "react-dom/client";
import "./extra.css";
import { App } from "./App";
import { wakeOnTouch } from "./sound/audio";
import { startOto } from "./sound/oto";
import { whenSaved } from "./store";
import { startUpdates } from "./update";

createRoot(document.getElementById("root")!).render(<App />);
wakeOnTouch();
startOto();
void startUpdates(whenSaved);
