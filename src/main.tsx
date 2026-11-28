import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter, HashRouter } from "react-router-dom";

import App from "./App";
import { BASE_PATH, IS_LOCAL } from "./lib/runtime";
import "./styles/index.css";

const Router = IS_LOCAL ? HashRouter : BrowserRouter;

document.documentElement.dataset.mode = IS_LOCAL ? "local" : "server";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <Router>
      <App />
    </Router>
  </StrictMode>,
);

if (IS_LOCAL && import.meta.env.PROD && "serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker.register(`${BASE_PATH}sw.js`).catch(() => undefined);
  });
}
