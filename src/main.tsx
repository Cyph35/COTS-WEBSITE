import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";
import { initStore } from "./store";
initStore().then(() => createRoot(document.getElementById("root")!).render(<App />));
