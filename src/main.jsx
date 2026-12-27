import React from "react";
import { preload } from "react-dom";
import { createRoot } from "react-dom/client";
import { paths } from "./desktop/routes";

// A section's position changes across breakpoints and languages.
if ("scrollRestoration" in history) history.scrollRestoration = "manual";

function render({ App }) {
  createRoot(document.getElementById("root")).render(
    <React.StrictMode>
      <App />
    </React.StrictMode>,
  );
}

// Keep imports in separate branches so Vite preloads each layout's own CSS.
const desktop = location.pathname.startsWith(paths.home) || location.pathname === "/desktop";
if (location.pathname === "/" || location.pathname === "/folio/" || location.pathname === "/folio") {
  document.querySelector('meta[name="theme-color"]').content = "#151618";
  preload("/folio/allo-latin-variable.woff2", { as: "font", type: "font/woff2" });
  preload("/folio/id1-chassis.webp", { as: "image" });
  import("./folio/App").then(render);
} else if (location.pathname === "/pool/" || location.pathname === "/pool") {
  document.querySelector('meta[name="theme-color"]').content = "#f4f4f0";
  preload("/fonts/pool/funnel-latin.woff2", { as: "font", type: "font/woff2" });
  import("./pool-edition").then(render);
} else if (desktop) {
  document.querySelector('meta[name="theme-color"]').content = "#ffffff";
  preload("/images/bg.webp", { as: "image" });
  preload("/portraits/avatar.webp", { as: "image" });
  preload("/fonts/TestDieGroteskB-Regular.woff2", { as: "font", type: "font/woff2" });
  import("./desktop/App").then(render);
} else {
  preload("/fonts/montreal.woff2", { as: "font", type: "font/woff2" });
  preload("/fonts/playfair.woff2", { as: "font", type: "font/woff2" });
  preload("/portraits/hero.webp", { as: "image" });
  import("./App").then(render);
}
