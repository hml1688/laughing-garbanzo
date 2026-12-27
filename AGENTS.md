# Prototype Instructions

Run the local server yourself and open the preview in the browser available to this environment. Do not give the user server-start instructions when you can run it.

Before making substantial visual changes, use the Product Design plugin's `get-context` skill when the visual source is unclear or no longer matches the current goal. When the user gives durable prototype-specific design feedback, preferences, or decisions, record them in `AGENTS.md`.

When implementing from a selected generated mock, treat that image as the source of truth for layout, component anatomy, density, spacing, color, typography, visible content, and hierarchy.

Build app UI in `src/`. Keep `.openai/hosting.json`, `worker/index.js`, `scripts/prepare-sites-build.mjs`, and `tests/sites-worker.test.mjs` intact so the same local prototype can be handed to Sites. Before a Sites handoff, run `npm run build` and `npm run test:sites`; the build must leave `dist/client/index.html`, `dist/server/index.js`, and `dist/.openai/hosting.json`.

## Portfolio
- This is the standalone 档案版 / Folio project. Both / and /folio/ open src/folio/App.tsx. Follow https://rickyzhang.me/ for the movable desktop desk and vertical mobile stack. Use Jiajie Hao’s photos, biography and projects. Start in Chinese and provide an English switch.
- Keep the original homepage at /classic/ with its desktop and mobile styling inspired by https://www.tomdekoning.work/. Its navigation must offer separate bilingual links to 档案版 / Folio at /folio/, 互动版 / Interactive at /desktop/ and 泳池版 / Pool at /pool/. All links back to the original portfolio must open /classic/.
- Keep the Dayeon-style interactive layout and the 3D pool layout independent. Preserve /desktop/ subpages when adjusting routing. Keep src/main.jsx, vercel.json and the edition links in sync.
- Share project content, assets and language preference across all four editions. Keep replacement covers under public/projects/ using the slugs in src/content.ts. Generated illustrations are concept visuals.
- ProjecTo comes from the local qijie.wang portfolio. Keep the full interactive case study and each edition’s own navigation and language controls.
