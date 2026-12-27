# Prototype Instructions

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

## Portfolio
- Follow the desktop and mobile composition, type and interactions of https://www.tomdekoning.work/ with Jiajie Hao's identity and projects. Chinese by default, with an English switch.
- Keep replacement covers under public/projects/ using the slugs in src/content.ts. Generated illustrations are concept visuals.
- ProjecTo comes from the local qijie.wang portfolio. Keep its full interactive case study, using haojiajie.me's existing project carousel, language switch, close and next-project controls as the entry and navigation.
- Keep the original homepage at /. Its navigation includes a bilingual 互动版 / Interactive link to the Dayeon-style portfolio at /desktop/. Keep the two layouts separate and share language preference, project content, assets and the full ProjecTo case.
- Keep a bilingual 泳池版 / Pool link in the original homepage dock alongside 互动版. Load the 3D pool portfolio at /pool/ without replacing / or /desktop/. Share the existing language preference and project content.
- The Ricky Zhang reference gets an independent 档案版 / Folio entry at /folio/. Keep its movable desktop desk and mobile vertical stack in src/folio/, with shared Jiajie Hao data, projects and language preference. Preserve the original, Interactive and Pool editions.
