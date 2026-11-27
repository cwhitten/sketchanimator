# Sketch Animator

A kid-friendly flip-book animation app, installable as a PWA. Kids tap **+** to start an
animation, draw a picture on each frame, and press **Play** to watch it move.

## Features

- **Home screen:** a big **+** to start a new animation (each one gets a random fun name like
  "Bouncy Dragon"), a thumbnail gallery of saved animations, and delete with confirmation.
- **Frames:** add, copy, reorder, clear, and delete frames. A **ghost frame** (onion skin) shows
  the previous frame faintly so kids can line up the next drawing.
- **Play:** loops the animation. Speed button cycles 🐢 4 / 🐇 8 / 🐆 12 / 🚀 20 fps.
- **Brushes:** pencil (pressure-sensitive with a stylus), marker (translucent), crayon (textured),
  spray paint, rainbow, stars, paint bucket (flood fill), and eraser. 4 sizes, 14 colors, and a
  custom color picker.
- **Backgrounds / graphics:** the **Background** tile at the start of the timeline is its own layer
  that sits under every frame. Pick a ready-made scene (sunny day, night sky, under the sea, outer
  space, beach, snow, city, theater, paper, grid, solid colors), use a photo, and/or draw on it.
- **Undo/redo** (30 steps), **rename**, **save as video** (MP4 or WebM through the share sheet or a download).
- **Offline and installable.** Everything is stored on the device in IndexedDB. Nothing is uploaded.
- Palm rejection after a stylus is first used. Keyboard shortcuts: ⌘/Ctrl+Z, ⇧⌘Z / Ctrl+Y, Space
  (play), ←/→ (frames), N (new frame).

## Run locally

```sh
npm start          # http://localhost:5173 (zero-dependency static server)
```

Service workers need a secure context. `localhost` counts, but testing on a real tablet requires
HTTPS (e.g. a tunnel or any static host).

## Deploy

It's a static site with no build step. Upload the repo root, excluding `node_modules/` and
`scripts/`, to any HTTPS static host (GitHub Pages, Azure Static Web Apps, Netlify…). All paths
are relative, so a sub-path such as `/sketchanimator/` works.

**When you change any app file, bump `VERSION` in `sw.js`.** Otherwise installed clients keep
serving the cached copy. If you add a new file, also add it to `ASSETS` in `sw.js`.

## Development scripts

```sh
npm install        # dev-only: playwright
npm test           # end-to-end smoke test (37 checks: drawing, fill, frames, backgrounds,
                   # persistence across reload, video export, service worker, offline, phone layout)
npm run icons      # regenerate PNG icons from icons/icon.svg
```

Scripts use Playwright's Chromium if installed, otherwise the system Edge/Chrome.

## Project layout

```
index.html, manifest.webmanifest, sw.js
css/app.css
js/main.js         routing (#/ home, #/p/<id> editor), SW registration
js/home.js         gallery, + button, install prompt
js/editor.js       canvas layers, frames, playback, undo, backgrounds, export
js/brushes.js      brush engines
js/fill.js         paint-bucket flood fill
js/backgrounds.js  procedural background scenes
js/exporter.js     MediaRecorder video export + share
js/db.js           IndexedDB (projects store + per-frame store)
```

## Design notes / known limits

- Canvas is 1024×768 (4:3). Frames are stored as PNG blobs, one IndexedDB record each, so saving
  a frame never rewrites the others. Playback decodes all frames to bitmaps, so very long
  animations (hundreds of frames) use a lot of memory on low-end tablets.
- Undo history is per frame and resets when you switch frames. Deleting a frame cannot be undone,
  so the app asks first.
- No pinch-to-zoom on the canvas yet. Frame reordering uses ◀ ▶ buttons, not drag-and-drop.
- Video export needs `MediaRecorder` + `canvas.captureStream` (Chrome/Edge, Safari 14.5+, Firefox).
  Animated GIF export isn't implemented.
