import { createRoot } from "react-dom/client";
import "./base.css";
import "./extra.css";
import { App } from "./App";

createRoot(document.getElementById("root")!).render(<App />);
