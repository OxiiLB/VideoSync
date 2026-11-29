# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

VideoSync is an extension for Chromium-based browsers that lets several users watch a video together in sync on any website. Each group self-hosts the sync server. The full feature plan (rooms, sync, side panel, themes, plugins, chat, WebRTC calls), with milestones F0–F11, is in `docs/ROADMAP.md`. Follow its design decisions: plugins are compiled in at build time (Manifest V3 forbids running downloaded code), calls are peer-to-peer WebRTC, and the room UI lives in the Chromium side panel.

The repo is one npm workspace (root `package.json`, single root lockfile). Run `npm install` at the root only.
- `app/` (`@videosync/extension`): the extension, built with [WXT](https://wxt.dev) and Vue 3 (TypeScript). Chromium only, so there are no Firefox scripts.
- `server/` (`@videosync/server`): the sync server, Express + Socket.IO in TypeScript, run directly with `tsx` (no build step). `src/app.ts` exports `createServer()` without listening, so tests can bind port 0; `src/index.ts` listens on `PORT` (default 3000).
- `packages/protocol/` (`@videosync/protocol`): event names, payload types and zod schemas shared by both sides, consumed as TypeScript source (`exports` points at `src/index.ts`). Define every socket event here once, and have the server validate incoming payloads with its schema. Bump `PROTOCOL_VERSION` on incompatible changes.

Status: F0 (foundations) is done. The server only has `GET /health`; rooms and sync (F1–F3) are next. Nothing connects the extension to the server yet.

## Commands

All from the repo root:
- `npm run dev:app` / `npm run dev:server`: extension dev build with HMR (opens a browser) / server with auto-restart.
- `npm run build`: production build of the extension into `app/.output/chrome-mv3`.
- `npm run typecheck`: runs each workspace's `typecheck` (`vue-tsc` for the app, `tsc` elsewhere).
- `npm test`: Vitest over all workspaces (root `vitest.config.ts`; tests are `*.test.ts` next to the code). Single file: `npx vitest run app/utils/videoActions.test.ts`; single test: add `-t "<name>"`.
- `npm run test:e2e`: builds the extension, then runs Playwright tests in `e2e/` (`*.e2e.ts`). `e2e/fixtures.ts` provides a Chromium `context` with the extension loaded and its `extensionId`. Needs `npx playwright install chromium` once.
- Workspace-specific: `npm <script> -w app|server|@videosync/protocol`.

`app`'s `postinstall` runs `wxt prepare`, which generates `app/.wxt/` (auto-import types and the tsconfig that `app/tsconfig.json` extends). CI (`.github/workflows/ci.yml`) runs typecheck, Vitest and the e2e tests. There is no linter yet.

## Extension architecture (WXT conventions)

WXT generates the manifest from the file layout, so there is no hand-written `manifest.json`:
- Each file in `app/entrypoints/` is an extension entrypoint. `background.ts` uses `defineBackground`, `content.ts` uses `defineContentScript` (it runs on `<all_urls>`), and `popup/` is the Vue popup UI.
- WXT auto-imports `defineBackground`, `defineContentScript`, `browser`, and exports from `utils/`, `components/`, and `composables/`. The `@/` alias points to the `app/` root.
- Manifest and module settings go in `wxt.config.ts`.

Video handling is split into two layers in `app/utils/`:
- `videoDetector.ts` (`observeVideos`) finds `<video>` elements that already exist and watches for new ones with a `MutationObserver`. It reports each element once, using a `WeakSet`, and reports it again on its `loadstart` event, so source changes on SPAs are caught.
- `videoActions.ts` is the single place for generic playback actions (play, pause, seek). Per its header comment, all video-control actions belong here and must stay site-agnostic, with no logic specific to one site or element.

## Knowledge graph (graphify)

`graphify-out/` holds a graphify knowledge graph of the repo. It is gitignored and generated locally, so it may be missing or out of date.
- `GRAPH_REPORT.md` is the summary: communities, most-connected nodes and suggested questions. `graph.json` is the raw graph and `graph.html` the interactive view.
- For questions about how files relate, run `graphify query "<question>"` before searching the code by hand. For a single lookup, `grep` is enough.
- To rebuild, use `/graphify . --code-only` (code structure only, no tokens) or `/graphify --update` (re-extracts only changed files). The current graph is code-only, so it doesn't cover the docs or images.
- Known gap: graphify doesn't resolve the `@/` alias, so `content.ts` → `utils/videoDetector.ts` shows up as an unresolved edge.
