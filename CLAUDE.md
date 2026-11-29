# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Project

VideoSync is a browser extension that lets several users watch a video together in sync on any website: it detects `<video>` elements on the current page and synchronizes playback between participants. The repo has two independent npm projects, each with its own `package.json` and lockfile. Run commands from inside the relevant folder.

- `app/` is the browser extension, built with [WXT](https://wxt.dev) and Vue 3 (TypeScript).
- `server/` is the sync server, built with Express and Socket.IO (plain ESM JavaScript).

The project is at an early stage. The extension detects videos, but nothing connects it to the server yet. The server is still the Socket.IO chat tutorial: it serves `index.html` and relays `chat message` events. `sqlite`/`sqlite3` are listed as dependencies but not used yet.

## Commands

Extension (`cd app`):
- `npm install`: also runs `wxt prepare`, which generates `.wxt/` (the auto-import types and tsconfig that `tsconfig.json` extends).
- `npm run dev` / `npm run dev:firefox`: dev build with HMR, opening a browser with the extension loaded.
- `npm run build` / `npm run build:firefox`: production build into `.output/`.
- `npm run zip`: package for store submission.
- `npm run compile`: type-check with `vue-tsc --noEmit`.

Server (`cd server`):
- `npm start`: runs `node index.js` on http://localhost:3000.
- `npm run dev`: uses `nodemon`, which is not in `devDependencies`, so it must be installed globally.

There is no test framework and no linter configured in either project.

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
