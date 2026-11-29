# VideoSync

VideoSync is an open-source extension for Chromium-based browsers (Chrome, Edge, Brave, Opera…) that lets you watch online videos in sync with other people. It detects the video playing on the page you're on, on any website, and keeps playback (play, pause, seek) in sync for everyone in the room.

VideoSync is designed to be **self-hosted** and **customizable**:

- **You run the server.** There is no official public server. You host the sync server yourself, on your own computer or on a server you rent.
- **You shape the interface.** The goal is a themable interface you can restyle to your taste.
- **You choose what each room can do.** Rooms will support plugins, such as text chat or video calls, so each room only includes the features it needs.

> **Project status: early development.** The extension can already detect videos on a page, but syncing between users is not working yet. Themes and plugins are planned, not built. See the [roadmap](#roadmap).

## How it works

```
 Browser A (extension)            Your server             Browser B (extension)
 ┌───────────────────┐      ┌──────────────────────┐      ┌───────────────────┐
 │ detects <video>   │ ───▶ │ room: play / pause / │ ───▶ │ applies the same  │
 │ sends play/pause/ │ ◀─── │ seek events relayed  │ ◀─── │ action to its     │
 │ seek events       │      │ to everyone in room  │      │ <video>           │
 └───────────────────┘      └──────────────────────┘      └───────────────────┘
```

Everyone in a room must connect to the same server. The server only relays sync events between participants. It never sees or streams the video itself, and each person watches the video from the original website.

## Repository layout

| Folder    | What it is                                                                  |
|-----------|-----------------------------------------------------------------------------|
| `app/`    | The browser extension, built with [WXT](https://wxt.dev), Vue 3 and TypeScript |
| `server/` | The sync server, built with Node.js, Express, [Socket.IO](https://socket.io) and TypeScript |
| `packages/protocol/` | The message format shared by the extension and the server |
| `e2e/`    | End-to-end tests that load the built extension into Chromium |

The repo is a single npm workspace: run `npm install` once at the root and it installs everything.

## Requirements

- [Node.js](https://nodejs.org) 24 or later, and npm
- A Chromium-based browser

## Running the server

```bash
npm install
npm start -w server
```

The server listens on `http://localhost:3000` (set the `PORT` environment variable to change it). `http://localhost:3000/health` tells you whether it's running. If other people need to reach it from outside your local network, you'll need to expose it yourself, for example by forwarding the port on your router, running it on a VPS, or putting it behind a reverse proxy with HTTPS.

## Building and loading the extension

```bash
npm install
npm run build
```

Then load it in your browser:

1. Open `chrome://extensions` (or `edge://extensions`, etc.).
2. Turn on **Developer mode**.
3. Click **Load unpacked** and select the `app/.output/chrome-mv3` folder.

For development, `npm run dev:app` opens a browser with the extension loaded and reloads it whenever you change the code, and `npm run dev:server` restarts the server on every change.

## Tests

```bash
npm run typecheck   # type-check every package
npm test            # unit and server tests (Vitest)
npm run test:e2e    # build the extension and run the browser tests (Playwright)
```

The first time you run the browser tests, install Playwright's Chromium with `npx playwright install chromium`.

## Roadmap

The full plan, with how each feature works and how it will be tested, is in [docs/ROADMAP.md](docs/ROADMAP.md).

- [x] Detect videos on any page, including ones added after the page loads
- [ ] Connect the extension to a self-hosted server, with a configurable server address
- [ ] Rooms: create, join and share a room
- [ ] Sync play, pause and seek between everyone in a room
- [ ] Support videos inside embedded frames (iframes)
- [ ] Customizable interface with themes
- [ ] Per-room plugin system
- [ ] Plugins: text chat, video calls, and more

## Contributing

Contributions are welcome. The project is young, so the architecture is still taking shape. If you want to work on something significant, open an issue first to discuss it.

## License

VideoSync is released under the [MIT License](LICENSE).
