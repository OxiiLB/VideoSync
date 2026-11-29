# VideoSync roadmap

This document describes every planned feature of VideoSync: sync, rooms, iframe support, themes, a per-room plugin system, a chat plugin and a video-call plugin. For each feature it gives the **goal**, **how it works**, **how to use it** and **how to test it**.

It is a plan, not a description of what exists today. Details may change as features are built. If you want to work on one, open an issue first so we can agree on the approach.

## Starting point

When this roadmap was written, the repo had:
- two starter templates: the WXT + Vue extension in `app/` and the Socket.IO chat tutorial in `server/`;
- a working video detector, `app/utils/videoDetector.ts` (`observeVideos`);
- basic playback helpers in `app/utils/videoActions.ts`.

## Design decisions
- **Plugins are compiled in at build time.** They live in the repo and are bundled into both the extension and the server. Room hosts turn them on or off per room. Self-hosters add plugins by forking and rebuilding, which also follows Chrome's rule against running downloaded code.
- **Video calls are peer-to-peer WebRTC.** The server only relays the connection setup between browsers.
- **The room interface lives in Chromium's side panel.**

## Milestones

Each milestone is something a user can try:
- **v0.1:** F0–F3 (foundations, server connection, rooms, sync)
- **v0.2:** F4–F5 (iframes and video choice, side panel)
- **v0.3:** F6 (themes)
- **v0.4:** F7–F8 (plugin system and chat)
- **v0.5:** F9 (video calls)
- **v1.0:** F10–F11 (self-hosting and release)

---

## Shared conventions (apply to every feature)

- **Repo layout:** npm workspaces with a new root `package.json`:
  - `app/`: the extension
  - `server/`: the server, migrated to TypeScript and run with `tsx`
  - `packages/protocol/`: event names, payload types and validation schemas
  - `plugins/<id>/`: one folder per plugin
- **Message format:** every socket event is defined once in `packages/protocol`, with TypeScript types and a [zod](https://zod.dev) schema. The server validates every incoming payload against its schema and rejects invalid ones with an `error` event.
- **Tests:**
  - **Vitest** for unit tests and server integration tests. The integration tests start a real server on a random port and connect `socket.io-client` instances to it.
  - **Playwright** for end-to-end tests. They launch Chromium with the built extension (`launchPersistentContext` + `--load-extension`) twice, as two users, against a local test page that plays a short video stored in `e2e/fixtures/`.
- **CI:** a GitHub Actions workflow runs type-checking (`vue-tsc`, `tsc`), Vitest and Playwright on every PR.

---

## F0. Foundations and cleanup

- **Goal:** a clean, typed base that everything else builds on.
- **How it works:**
  - Remove the template leftovers: `HelloWorld.vue`, the Vue/WXT logos, `server/index.html` and the `chat message` handlers.
  - Rename both packages from their template names (`wxt-vue-starter`, `socket-chat-example`) and fix the `" escription"` typo in `app/package.json`.
  - Add the root workspace, `packages/protocol`, Vitest, Playwright and CI.
  - Merge the duplicate `seekVideo`/`jumpToTime` in `videoActions.ts` into one `seekVideo`. Make `playVideo` return the `play()` promise so autoplay blocking can be detected.
  - Drop `sqlite`/`sqlite3` from the server, since rooms are kept in memory (see F2).
- **How to use:** run `npm install` once at the root, then `npm run dev -w app` and `npm run dev -w server`.
- **How to test:** CI passes on an empty test suite. `npm run build -w app` produces `.output/chrome-mv3`. The server starts and answers `GET /health` with `200`.

## F1. Server connection and settings

- **Goal:** the extension connects to the user's own server, and the user can see whether the connection works.
- **How it works:**
  - The background service worker (`app/entrypoints/background.ts`) owns a single `socket.io-client` connection, opened only while the user is in a room.
  - Content scripts and the side panel talk to the background through `browser.runtime` messages, defined in `app/utils/messaging.ts`, never directly to the server.
  - **Keeping the connection alive:** Chrome may shut the service worker down when idle, but an open WebSocket that sends traffic keeps it running. Socket.IO's built-in ping/pong (every 20 s) provides that traffic, and the room is re-joined automatically after a reconnect.
  - **Settings:** the server address is stored in `browser.storage.sync`. A WXT options page lets the user edit it.
  - **Version check:** on connect, the server sends its protocol version. If it doesn't match the extension's, the user sees "Update the extension or the server".
- **How to use:** open the extension options, enter `http://localhost:3000` or your own domain, and click **Test connection**. The status shows Connected / Unreachable / Version mismatch.
- **How to test:**
  - Unit: the URL validator, and the status changes (connecting → connected → reconnecting).
  - Integration: the client connects, the server is restarted, and the client reconnects and re-joins its room.
  - E2E: set the address in the options page, then check that the status shows "Connected".

## F2. Rooms

- **Goal:** create a room, share it, see who's in it, and control who can join.
- **How it works:**
  - Rooms are kept in server memory using Socket.IO rooms (`socket.join(roomId)`), in `server/src/rooms.ts`.
  - Each room has an ID (a short code such as `K7P-4QD`), a host, participants (ID, nickname, color), an optional password stored as a scrypt hash, its enabled plugins and the current playback state (see F3).
  - Events: `room:create`, `room:join`, `room:leave`, `room:update`, `room:participants`, `room:kick`, `room:transfer-host`.
  - **Host role:** the host controls the room settings, the plugins and who gets kicked. If the host leaves, the participant who has been there longest becomes host. An empty room is deleted after 5 minutes.
  - **Sharing:** the share link has the form `https://<server>/r/<roomId>`. The server serves a small page at that address that opens the extension and joins the room, or links to the extension's install page if it isn't installed.
- **How to use:**
  1. In the side panel, click **Create room**, choose a nickname and optionally a password, then copy the code or the link.
  2. Friends click **Join room**, paste the code, and enter the password if there is one.
  3. The host manages people from the participants list.
- **How to test:**
  - Integration: create, join, leave; wrong password is rejected; the host is reassigned when they leave; a kicked user can't send events; an empty room is deleted after the timeout (use fake timers).
  - E2E: user A creates a room, user B joins with the code, and both see two participants.

## F3. Playback sync

- **Goal:** play, pause, seek and playback speed stay in sync for everyone in a room, including people who join late.
- **How it works:**
  - **Watching the video:** the content script uses `observeVideos` and attaches to the selected video's `play`, `pause`, `seeked` and `ratechange` events. When one fires, it sends `sync:action {type, position, rate, sentAt}`.
  - **The server keeps the true state** `{playing, position, rate, updatedAt}` for each room and broadcasts every change. The current position is calculated as `position + (now - updatedAt) * rate` while playing.
  - **Applying remote actions:** the client uses `videoActions.ts` and compensates for network delay. Clock offset is estimated with ping round trips, in `app/utils/clock.ts`.
  - **Avoiding echo loops:** while the extension is applying a remote action, it flags the events that action will cause (for example the `seeked` its own seek produces) and ignores them, so they aren't sent back to the server. This lives in `app/utils/syncEngine.ts`.
  - **Drift correction:** every 5 s, each client compares its position with the server's. Above 0.5 s of difference it seeks. Below that, it briefly changes speed by ±5 % to catch up without a visible jump.
  - **Late joiners** receive the current state when they join.
  - **Buffering:** when someone's video stalls (`waiting` event), they are shown as "buffering" and an optional setting pauses everyone until they catch up.
  - **Blocked autoplay:** if `play()` is rejected by the browser's autoplay rules, the page shows a "Click to sync" prompt.
- **How to use:** everyone opens the same video page and joins the room. Then anyone can control playback with the site's normal player controls.
- **How to test:**
  - Unit (with fake video objects): the echo-loop filter, the position calculation, and the drift-correction decision.
  - Integration: two clients exchanging actions; a late joiner receives the right position.
  - E2E: A pauses and B's video is paused within 1 s. A seeks to 30 s and B's position is within 0.5 s. A late joiner C starts at the right position.

## F4. Iframes and choosing the video

- **Goal:** works on sites whose player is inside an embedded frame, and on pages with several videos.
- **How it works:**
  - The content script runs with `allFrames: true` and `matchAboutBlank: true`.
  - Each frame reports the videos it finds (size, duration, whether it's playing) to the background. The background keeps a per-tab list of all videos across frames.
  - **Automatic choice:** the largest video that is playing or has the longest duration.
  - **Manual choice:** the side panel lists the candidates. Choosing one highlights it on the page with an outline in the theme's accent color.
  - The detector is extended to look inside open shadow roots, which some custom video players use.
- **How to use:** if the wrong video is synced, open **Video** in the side panel and pick the right one. The outline confirms which one is selected.
- **How to test:**
  - Unit: the automatic-choice rules.
  - E2E: test pages with a video inside a cross-origin iframe, two videos on one page, and a video inside a shadow root. Check that each is detected and synced.

## F5. Side panel UI

- **Goal:** a persistent room interface next to the video that doesn't depend on the site's layout.
- **How it works:**
  - A WXT `sidepanel` entrypoint, `app/entrypoints/sidepanel/`, built with Vue, plus Pinia for state that mirrors what the background script knows.
  - **Sections:**
    - Connection status
    - Room (code, share, leave)
    - Participants
    - Video (the picker from F4)
    - Plugins (one tab per enabled plugin, see F7)
    - Settings
  - Clicking the toolbar icon opens the panel (`sidePanel.setPanelBehavior({openPanelOnActionClick: true})`).
  - The popup is removed, or reduced to a shortcut that opens the panel.
- **How to use:** click the VideoSync icon in the toolbar to open the panel.
- **How to test:**
  - Component tests with Vitest + `@vue/test-utils` for each section.
  - E2E: open the panel page directly at `chrome-extension://<id>/sidepanel.html` and go through creating a room.

## F6. Themes

- **Goal:** users can change how the interface looks, and the community can share themes.
- **How it works:**
  - All UI colors, fonts, radii and spacing come from CSS variables (design tokens) defined in `app/theme/tokens.ts`. No color is hard-coded in components.
  - A theme is a JSON file `{id, name, author, tokens: {...}}`, validated with zod. Built-in themes (light, dark, high contrast, plus one or two decorative ones) live in `app/theme/themes/`.
  - Users can import or export a theme JSON file and edit tokens live in **Settings → Theme**. The choice is saved in `browser.storage.sync`. The default follows the system light/dark setting.
  - The video highlight outline from F4 also uses the theme's accent color.
- **How to use:** go to **Settings → Theme** and pick a theme, import a `.json` file, or adjust colors and export the result to share it.
- **How to test:**
  - Unit: theme schema validation, rejecting bad imports, and applying tokens.
  - Automated contrast check: text tokens must reach WCAG AA contrast in every built-in theme.
  - Visual: a Playwright screenshot test for each built-in theme.

## F7. Per-room plugin system

- **Goal:** room features beyond sync are optional modules that the room host turns on or off, and developers can write new ones.
- **How it works:**
  - **Structure:** each plugin is a folder `plugins/<id>/` with three parts:
    - `manifest.ts`: id, name, version, description, icon, settings schema, and the permissions it needs (such as `camera`/`microphone`);
    - `client/`: a Vue panel component plus optional content-script hooks;
    - `server/`: an optional handler.
  - **Registration:** a generated registry file (`plugins/index.ts`) imports every plugin. Both the extension and the server build include it. Removing a folder removes the plugin.
  - **API:** plugins get a narrow API and no direct access to the socket:
    - client: `ctx.emit(event, data)`, `ctx.on(event, handler)`, `ctx.room` (read-only), `ctx.me`, `ctx.settings`, `ctx.storage`;
    - server: `ctx.broadcast`, `ctx.sendTo`, `ctx.roomState`.
  - **Event isolation:** plugin events are automatically prefixed `plugin:<id>:` so plugins can't interfere with each other.
  - **Enforcement:** the server only delivers a plugin's events in rooms where the host has turned that plugin on, and checks payloads against the plugin's schemas.
  - **Compatibility:** if the server and the extension have different plugin lists, only plugins both sides have can be turned on. The others are shown as unavailable.
- **How to use:**
  - Hosts: **Room → Plugins**, toggle a plugin on, and its tab appears for everyone.
  - Developers: copy `plugins/_template/`, then rebuild the extension and the server. A plugin guide in `docs/plugins.md` explains the steps.
- **How to test:**
  - Unit: generating the registry, prefixing event names, and rejecting manifests that fail validation.
  - Integration: a test plugin's events are delivered only in rooms where it is enabled, and turning it off mid-session stops delivery.
  - E2E: the host turns on the template plugin and its tab appears for the other user.

## F8. Chat plugin

- **Goal:** text chat inside a room. It is also the reference example for plugin authors.
- **How it works:**
  - Built as `plugins/chat/` using only the public plugin API.
  - Messages contain `{id, authorId, text, sentAt}` and are limited to 1000 characters.
  - The server rate-limits each participant to 5 messages per second and keeps the last 100 messages in memory, so people who join late see recent history.
  - Text is rendered as plain text, never as HTML, to prevent injection.
  - Optional system messages announce joins and leaves and, if the host enables it, sync actions ("Alice paused at 12:34").
  - When the panel is closed, an unread count appears on the toolbar icon (`action.setBadgeText`).
- **How to use:** the host turns on **Chat**, then everyone uses the **Chat** tab to read and send messages.
- **How to test:**
  - Unit: message validation and that HTML is shown as text.
  - Integration: rate limiting, history for late joiners, and no messages delivered when the plugin is off.
  - E2E: A sends a message and B sees it, and an HTML string is displayed literally.

## F9. Video call plugin (peer-to-peer WebRTC)

- **Goal:** voice and video calls between room members while watching.
- **How it works:**
  - Built as `plugins/call/`.
  - **Topology:** every participant connects directly to every other one (mesh). This is recommended for up to 5 people; the UI warns above that.
  - **Connection setup:** offers, answers and ICE candidates are relayed through the server as plugin events. The server never sees the audio or video.
  - **STUN/TURN** addresses come from the server's configuration (F10) and are sent to clients when they join, so self-hosters can add a TURN server such as coturn for restrictive networks.
  - **Where media runs:** the media runs in the side panel page. Chromium doesn't show permission prompts inside a side panel, so the first time a user joins a call, the plugin opens an extension tab (`permissions.html`) that asks for camera and microphone access once. After that, the side panel can use them directly.
  - **Controls:** mute, camera on/off, join or leave the call, and a speaking indicator.
- **How to use:** the host turns on **Call**. Users click **Join call**, grant camera and microphone access the first time, then use the mute and camera buttons.
- **How to test:**
  - Unit: the connection-setup state machine, using a fake `RTCPeerConnection`.
  - E2E: Playwright Chromium with `--use-fake-device-for-media-stream --use-fake-ui-for-media-stream`. A and B join the call, and each side's remote video element receives frames (`videoWidth > 0`).
  - Manual check: two real machines on different networks, with and without TURN.

## F10. Self-hosting

- **Goal:** anyone can run a server reliably on their own computer or a rented server.
- **How it works:**
  - Configuration through environment variables, validated with zod at startup: `PORT`, `ALLOWED_ORIGINS` (extension IDs), `ROOM_IDLE_TIMEOUT`, `MAX_ROOM_SIZE`, `STUN_URLS`, `TURN_URL`/`TURN_USER`/`TURN_SECRET`, `ENABLED_PLUGINS`.
  - `GET /health` reports status, version and plugin list.
  - A `Dockerfile` and a `docker-compose.yml` example: the server, plus optional Caddy for automatic HTTPS and optional coturn for TURN.
  - Server-wide rate limiting and limits on payload size.
- **How to use:** follow `docs/self-hosting.md`: either `docker compose up -d` with a domain name, or `npm start` locally. Then enter the address in the extension options (F1).
- **How to test:**
  - Unit: configuration validation.
  - CI builds the Docker image and runs the end-to-end tests against the container.
  - Manual check: run through the self-hosting guide on a fresh VPS.

## F11. Release and community

- **Goal:** users can install VideoSync without building it, and contributors know how to help.
- **How it works:**
  - Pushing a version tag triggers a GitHub Actions job that builds the extension and the server image and attaches `videosync-chrome.zip` to a GitHub Release.
  - The extension is submitted to the Chrome Web Store, which needs a privacy policy stating that no data is collected beyond the user's own server.
  - New docs: `CONTRIBUTING.md`, `docs/plugins.md`, `docs/themes.md`, issue templates and labels (`good first issue`, `plugin`, `theme`).
  - The README roadmap is kept up to date as milestones are finished.
- **How to use:** install from the Web Store, or download the zip from Releases and load it unpacked.
- **How to test:** do a dry-run release on a pre-release tag, then install the zip on a clean browser profile and run through the v0.1 scenario by hand.

---

## Critical files

- **Existing, to reuse:**
  - `app/utils/videoDetector.ts`: extended for frames and shadow roots;
  - `app/utils/videoActions.ts`: cleaned up and used by `syncEngine`;
  - `app/entrypoints/background.ts`, `app/entrypoints/content.ts`;
  - `app/wxt.config.ts`: side panel, `allFrames`, permissions;
  - `server/index.js`: becomes `server/src/index.ts`.
- **New:**
  - root `package.json` (workspaces) and `packages/protocol/`;
  - `server/src/{rooms,sync,plugins,config}.ts`;
  - `app/utils/{messaging,syncEngine,clock}.ts`;
  - `app/entrypoints/{sidepanel,options}/` and `app/theme/`;
  - `plugins/{_template,chat,call}/`;
  - `e2e/`, `.github/workflows/`, `docs/`.

## End-to-end check per milestone

1. **v0.1:** two Playwright users join a room; pause, play, seek and late joining all stay within 0.5 s. Repeat by hand on YouTube with two real browser profiles.
2. **v0.2:** the iframe and multi-video test pages pass, and the whole flow works from the side panel.
3. **v0.3:** the screenshot and contrast tests pass for all themes.
4. **v0.4:** the plugin is toggled per room, and chat works including history for late joiners.
5. **v0.5:** the fake-device call test passes, and a real call works between two networks using TURN.
6. **v1.0:** a fresh VPS following the self-hosting guide, plus the released zip, completes the v0.1 scenario.
