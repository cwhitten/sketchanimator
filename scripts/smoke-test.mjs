// End-to-end smoke test: `npm test`. Starts the dev server, drives the app in a browser.
import { spawn } from 'node:child_process';
import { launch } from './browser.mjs';

const PORT = 5199;
const URL_ = `http://localhost:${PORT}/`;
const shots = process.env.SHOTS_DIR;
const server = spawn(process.execPath, ['scripts/serve.mjs'], { env: { ...process.env, PORT: String(PORT) }, stdio: 'ignore' });
await new Promise((r) => setTimeout(r, 400));

const errors = [];
let failed = false;
const check = (cond, msg) => { console.log(`${cond ? '✓' : '✗'} ${msg}`); if (!cond) failed = true; };

const browser = await launch();
try {
  const context = await browser.newContext({ viewport: { width: 1180, height: 820 }, hasTouch: false });
  const page = await context.newPage();
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

  await page.goto(URL_);
  await page.waitForSelector('.new-card');
  if (shots) await page.screenshot({ path: `${shots}/1-home-empty.png` });
  await page.click('.new-card');
  await page.waitForSelector('.canvas-wrap');
  await page.waitForTimeout(300);

  const box = await page.locator('.canvas-wrap').boundingBox();
  const draw = async (pts) => {
    await page.mouse.move(box.x + pts[0][0] * box.width, box.y + pts[0][1] * box.height);
    await page.mouse.down();
    for (const [x, y] of pts.slice(1)) await page.mouse.move(box.x + x * box.width, box.y + y * box.height, { steps: 8 });
    await page.mouse.up();
  };
  const nonEmpty = (sel) => page.$eval(sel, (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++;
    return n;
  });

  // Frame 1: a circle-ish shape with the pencil, then fill it.
  await draw([[0.3, 0.3], [0.45, 0.25], [0.5, 0.45], [0.35, 0.55], [0.25, 0.42], [0.3, 0.3]]);
  check((await nonEmpty('.layer-frame')) > 500, 'pencil draws on frame 1');
  await page.click('.tool[aria-label="Paint bucket"]');
  await page.click('.swatch[aria-label="Color #ffd60a"]');
  await page.mouse.click(box.x + 0.38 * box.width, box.y + 0.4 * box.height);
  const filled = await page.$eval('.layer-frame', (c) => {
    const x = Math.round(c.width * 0.38), y = Math.round(c.height * 0.4);
    return Array.from(c.getContext('2d').getImageData(x, y, 1, 1).data);
  });
  check(filled[0] === 255 && filled[1] === 214 && filled[3] === 255, `paint bucket fills inside the shape (${filled})`);
  check(!(await page.$eval('[aria-label="Undo"]', (b) => b.disabled)), 'undo becomes available');

  // Frame 2 with other brushes.
  await page.click('.add-tile');
  await page.waitForTimeout(200);
  { const n = await page.$$eval('.frame-tile', (t) => t.length); check(n === 2, `add frame creates frame 2 (${n})`); }
  check((await nonEmpty('.layer-onion')) > 500, 'onion skin shows frame 1 while on frame 2');
  check((await nonEmpty('.layer-frame')) === 0, 'frame 2 starts empty');
  for (const brush of ['Marker', 'Crayon', 'Spray paint', 'Rainbow', 'Stars']) {
    await page.click(`.tool[aria-label="${brush}"]`);
    const y = 0.2 + Math.random() * 0.6;
    await draw([[0.1, y], [0.5, y + 0.05], [0.9, y]]);
  }
  check((await nonEmpty('.layer-frame')) > 5000, 'marker/crayon/spray/rainbow/stars draw on frame 2');
  await page.click('.tool[aria-label="Eraser"]');
  const before = await nonEmpty('.layer-frame');
  await draw([[0.1, 0.1], [0.9, 0.9]]);
  check((await nonEmpty('.layer-frame')) < before, 'eraser removes pixels');

  // Undo / redo
  await page.click('[aria-label="Undo"]');
  check((await nonEmpty('.layer-frame')) === before, 'undo restores erased pixels');
  await page.click('[aria-label="Redo"]');
  check((await nonEmpty('.layer-frame')) < before, 'redo re-applies the erase');

  // Background graphics
  await page.click('[aria-label="Backgrounds"]');
  await page.waitForSelector('.bg-grid');
  await page.waitForTimeout(300);
  if (shots) await page.screenshot({ path: `${shots}/3-backgrounds.png` });
  await page.click('.bg-option:has-text("Sunny day")');
  await page.waitForTimeout(200);
  const sky = await page.$eval('.layer-preset', (c) => Array.from(c.getContext('2d').getImageData(10, 10, 1, 1).data));
  check(sky[2] > 200 && sky[0] < 160, `sunny day preset renders blue sky (${sky})`);

  // Draw on the background layer
  await page.click('.bg-tile');
  check(await page.$eval('.editor', (e) => e.classList.contains('bg-mode')), 'background tile enters background drawing mode');
  await page.click('.tool[aria-label="Pencil"]');
  await draw([[0.05, 0.9], [0.95, 0.9]]);
  check((await nonEmpty('.layer-bg')) > 300, 'drawing lands on background layer');
  if (shots) await page.screenshot({ path: `${shots}/4-bg-mode.png` });
  await page.click('.banner-done');
  check(!(await page.$eval('.editor', (e) => e.classList.contains('bg-mode'))), 'Done leaves background mode');

  // Duplicate + playback
  await page.click('[aria-label="Copy frame"]');
  await page.waitForTimeout(300);
  check(await page.$$eval('.frame-tile', (t) => t.length) === 3, 'copy frame creates frame 3');
  await page.click('.play-btn');
  await page.waitForTimeout(700);
  check(await page.$eval('.editor', (e) => e.classList.contains('playing')), 'play starts playback');
  check((await nonEmpty('.layer-play')) > 500, 'playback canvas shows frames');
  if (shots) await page.screenshot({ path: `${shots}/5-playing.png` });
  await page.click('.play-btn');
  check(!(await page.$eval('.editor', (e) => e.classList.contains('playing'))), 'stop ends playback');
  if (shots) await page.screenshot({ path: `${shots}/2-editor.png` });

  // Rename
  await page.click('.title-btn');
  await page.fill('.text-input', 'Test Movie');
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);

  // Persistence: go home, reload, reopen.
  await page.click('[aria-label="Home"]');
  await page.waitForSelector('.card');
  await page.waitForTimeout(300);
  await page.reload();
  await page.waitForSelector('.card');
  check((await page.textContent('.card-name')) === 'Test Movie', 'renamed project listed on home after reload');
  check(await page.$eval('.card-open img', (i) => i.src.startsWith('data:image/jpeg')), 'home card has a thumbnail');
  if (shots) await page.screenshot({ path: `${shots}/6-home.png` });
  await page.click('.card-open');
  await page.waitForSelector('.frame-tile');
  await page.waitForTimeout(400);
  check(await page.$$eval('.frame-tile', (t) => t.length) === 3, 'all 3 frames persisted');
  check(await page.$$eval('.frame-tile img', (t) => t.length) === 3, 'frame thumbnails restored');
  check((await nonEmpty('.layer-frame')) > 500, 'frame 1 pixels restored');
  check((await nonEmpty('.layer-bg')) > 300, 'background drawing restored');

  // Delete a frame
  await page.click('.frame-tile >> nth=2');
  await page.click('[aria-label="Delete frame"]');
  await page.click('.dialog .btn.danger');
  await page.waitForTimeout(200);
  check(await page.$$eval('.frame-tile', (t) => t.length) === 2, 'delete frame removes it');

  // Video export (MediaRecorder)
  const blobSize = await page.evaluate(async () => {
    const { recordVideo } = await import('./js/exporter.js');
    const bg = document.querySelector('.layer-preset');
    const b = await recordVideo({ frames: [null], background: bg, fps: 12, width: 1024, height: 768 });
    return b.size;
  });
  check(blobSize > 1000, `video export produces a file (${blobSize} bytes)`);

  // PWA: service worker + offline
  const sw = await page.evaluate(async () => (await navigator.serviceWorker.ready).active?.state);
  check(sw === 'activated', 'service worker activated');
  const manifest = await page.evaluate(async () => (await fetch('manifest.webmanifest')).json());
  check(manifest.icons.some((i) => i.sizes === '512x512') && manifest.display === 'standalone', 'manifest is installable-shaped');
  await page.click('[aria-label="Home"]');
  await page.waitForSelector('.card');
  await context.setOffline(true);
  await page.reload();
  await page.waitForSelector('.card', { timeout: 5000 });
  check(true, 'app loads offline');
  await context.setOffline(false);

  // Portrait phone layout
  const phone = await browser.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true });
  phone.on('pageerror', (e) => errors.push(e.message));
  await phone.goto(URL_);
  await phone.waitForSelector('.new-card');
  await phone.tap('.new-card');
  await phone.waitForSelector('.frame-tile');
  await phone.waitForTimeout(400);
  const wb = await phone.locator('.canvas-wrap').boundingBox();
  check(wb.width > 300 && wb.height > 220, `canvas fits portrait phone (${Math.round(wb.width)}x${Math.round(wb.height)})`);
  await phone.tap('.tool[aria-label="Stars"]');
  for (let i = 0; i < 5; i++) await phone.touchscreen.tap(wb.x + wb.width * (0.2 + i * 0.15), wb.y + wb.height * 0.5);
  const px = await phone.$eval('.layer-frame', (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let n = 0; for (let i = 3; i < d.length; i += 4) if (d[i]) n++; return n;
  });
  check(px > 200, 'touch taps draw on phone');
  for (const label of ['Play', 'Speed', 'Save video', 'Undo', 'Backgrounds']) {
    const b = await phone.locator(`.topbar [aria-label="${label}"]`).boundingBox();
    check(b && b.x >= 0 && b.x + b.width <= 390, `"${label}" visible on phone top bar`);
  }
  if (shots) await phone.screenshot({ path: `${shots}/7-phone.png` });

  // Regression: many frames must never push controls off-screen (iPad portrait + landscape).
  for (const vp of [{ width: 820, height: 1180 }, { width: 1180, height: 820 }]) {
    const c = await browser.newContext({ viewport: vp, hasTouch: true });
    const t = await c.newPage();
    t.on('pageerror', (e) => errors.push(e.message));
    await t.goto(URL_);
    await t.tap('.new-card');
    await t.waitForSelector('.add-tile');
    for (let i = 0; i < 29; i++) await t.tap('.add-tile'); // tapping works only if + stays reachable
    const n = await t.$$eval('.frame-tile', (x) => x.length);
    await t.waitForTimeout(700); // let the smooth strip scroll settle
    const layout = await t.evaluate(() => {
      const offscreen = [...document.querySelectorAll('.topbar button, .tools button, .frame-actions button')]
        .filter((b) => { const r = b.getBoundingClientRect(); return r.width && (r.left < 0 || r.right > innerWidth + 0.5); })
        .map((b) => b.getAttribute('aria-label'));
      const f = document.querySelector('.frames');
      return { pageW: document.querySelector('.editor').scrollWidth, vw: innerWidth, offscreen,
        stripScrolls: f.scrollWidth > f.clientWidth && f.scrollLeft > 0,
        plusVisible: (() => { const a = document.querySelector('.add-tile').getBoundingClientRect(), r = f.getBoundingClientRect(); return a.right <= r.right + 1 && a.left >= r.left - 1; })() };
    });
    const tag = `${vp.width}x${vp.height}`;
    check(n === 30, `${tag}: 30 frames added by tapping +`);
    check(layout.pageW <= layout.vw, `${tag}: page stays within screen width (${layout.pageW} <= ${layout.vw})`);
    check(layout.offscreen.length === 0, `${tag}: all controls on-screen${layout.offscreen.length ? ' — off: ' + layout.offscreen : ''}`);
    check(layout.plusVisible, `${tag}: + tile stays visible after adding many frames`);
    check(layout.stripScrolls, `${tag}: frame strip scrolls instead of widening the page`);
    await t.tap('.play-btn');
    check(await t.$eval('.editor', (e) => e.classList.contains('playing')), `${tag}: play reachable with 30 frames`);
    if (shots) await t.screenshot({ path: `${shots}/8-many-frames-${tag}.png` });
    await c.close();
  }
} finally {
  check(errors.length === 0, `no console errors${errors.length ? ': ' + errors.join(' | ') : ''}`);
  await browser.close();
  server.kill();
}
process.exit(failed ? 1 : 0);
