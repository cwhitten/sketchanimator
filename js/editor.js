import { W, H, uid } from './config.js';
import * as db from './db.js';
import { icon } from './icons.js';
import { BRUSHES, createStroke } from './brushes.js';
import { PRESETS, renderBackground } from './backgrounds.js';
import { floodFill } from './fill.js';
import { recordVideo, shareOrDownload, videoSupported } from './exporter.js';
import { h, openDialog, showDialog, confirmDialog, toast, setChildren } from './ui.js';

const COLORS = ['#1b1b1f', '#ffffff', '#868e96', '#8d5a2b', '#ff3b30', '#ff8a00', '#ffd60a', '#34c759',
  '#00b8a9', '#0a84ff', '#5e5ce6', '#bf5af2', '#ff6ec7', '#ffc4a3'];
const SIZES = [{ v: 4, dot: 8 }, { v: 10, dot: 14 }, { v: 22, dot: 22 }, { v: 44, dot: 32 }];
const SPEEDS = [
  { fps: 4, emoji: '🐢', name: 'Slow' },
  { fps: 8, emoji: '🐇', name: 'Medium' },
  { fps: 12, emoji: '🐆', name: 'Fast' },
  { fps: 20, emoji: '🚀', name: 'Super fast' },
];
const UNDO_LIMIT = 30;

function makeCanvas(cls, w = W, hgt = H) {
  const c = document.createElement('canvas');
  if (cls) c.className = cls;
  c.width = w; c.height = hgt;
  return c;
}
const toBlob = (canvas, type = 'image/png', q) => new Promise((r) => canvas.toBlob(r, type, q));

export class Editor {
  constructor(root, { onHome }) {
    this.root = root;
    this.onHome = onHome;
    this.brush = 'pen';
    this.color = COLORS[0];
    this.size = SIZES[1].v;
    this.penSeen = false;
    this.active = null;
    this.loadToken = 0;
    this.build();
  }

  // ---------- DOM ----------
  build() {
    const cv = this.canvases = {
      preset: makeCanvas('layer layer-preset'),
      bg: makeCanvas('layer layer-bg'),
      onion: makeCanvas('layer layer-onion'),
      frame: makeCanvas('layer layer-frame'),
      stroke: makeCanvas('layer layer-stroke'),
      play: makeCanvas('layer layer-play'),
    };
    this.ctx = {};
    for (const [k, c] of Object.entries(cv)) {
      this.ctx[k] = c.getContext('2d', k === 'bg' || k === 'frame' ? { willReadFrequently: true } : undefined);
    }

    const b = this.btn = {};
    const tbtn = (key, iconName, label, onclick, cls = '') =>
      (b[key] = h('button', { class: 'tbtn ' + cls, 'aria-label': label, title: label, onclick }, icon(iconName)));

    this.titleText = h('span', { class: 't' });
    const topbar = h('header', { class: 'topbar' },
      tbtn('home', 'home', 'Home', () => this.onHome()),
      h('button', { class: 'title-btn', title: 'Rename', onclick: () => this.rename() }, this.titleText, icon('edit', 'small')),
      tbtn('undo', 'undo', 'Undo', () => this.undoAction()),
      tbtn('redo', 'redo', 'Redo', () => this.redoAction()),
      h('span', { class: 'sep' }),
      tbtn('onion', 'layers', 'See previous frame (onion skin)', () => this.toggleOnion()),
      tbtn('graphics', 'image', 'Backgrounds', () => this.openBackgrounds()),
      (b.speed = h('button', { class: 'tbtn speed-btn', 'aria-label': 'Speed', title: 'Speed', onclick: () => this.cycleSpeed() })),
      tbtn('play', 'play', 'Play', () => this.togglePlay(), 'play-btn'),
      tbtn('share', 'share', 'Save video', () => this.exportVideo()),
    );

    this.toolBtns = new Map();
    const tools = h('nav', { class: 'tools', 'aria-label': 'Brushes' },
      BRUSHES.map((br) => {
        const el = h('button', { class: 'tool', title: br.name, 'aria-label': br.name, onclick: () => this.setBrush(br.id) }, icon(br.icon));
        this.toolBtns.set(br.id, el);
        return el;
      }));

    this.sizeBtns = new Map();
    this.colorBtns = new Map();
    this.customColor = h('input', { type: 'color', value: '#ff6600', 'aria-label': 'Pick any color',
      oninput: (e) => this.setColor(e.target.value, true) });
    this.customSwatch = h('label', { class: 'swatch custom', title: 'Any color' }, this.customColor);
    const palette = h('aside', { class: 'palette' },
      h('div', { class: 'sizes' }, SIZES.map((s) => {
        const el = h('button', { class: 'size', 'aria-label': `Size ${s.v}`, onclick: () => this.setSize(s.v) },
          h('i', { style: { width: s.dot + 'px', height: s.dot + 'px' } }));
        this.sizeBtns.set(s.v, el);
        return el;
      })),
      h('div', { class: 'colors' },
        COLORS.map((c) => {
          const el = h('button', { class: 'swatch', style: { background: c }, 'aria-label': `Color ${c}`, onclick: () => this.setColor(c) });
          this.colorBtns.set(c, el);
          return el;
        }),
        this.customSwatch),
    );

    this.wrap = h('div', { class: 'canvas-wrap' },
      cv.preset, cv.bg, cv.onion, cv.frame, cv.stroke, cv.play,
      h('div', { class: 'mode-banner' },
        icon('image', 'small'), h('span', null, 'Drawing the background'),
        h('button', { class: 'banner-done', onclick: () => this.exitBgMode() }, 'Done ✓')));
    this.stage = h('div', { class: 'stage' }, this.wrap);

    this.strip = h('div', { class: 'frames', role: 'list' });
    const fbtn = (key, iconName, label, onclick, cls = '') =>
      (b[key] = h('button', { class: 'fbtn ' + cls, title: label, 'aria-label': label, onclick }, icon(iconName), h('small', null, label.split(' ')[0])));
    const frameActions = h('div', { class: 'frame-actions' },
      fbtn('moveLeft', 'left', 'Move earlier', () => this.moveFrame(-1), 'frame-only'),
      fbtn('moveRight', 'right', 'Move later', () => this.moveFrame(1), 'frame-only'),
      fbtn('dup', 'copy', 'Copy frame', () => this.duplicateFrame(), 'frame-only'),
      fbtn('clear', 'clear', 'Clear drawing', () => this.clearTarget()),
      fbtn('del', 'trash', 'Delete frame', () => this.deleteFrame(), 'danger frame-only'),
    );
    const timeline = h('footer', { class: 'timeline' }, this.strip, frameActions);

    this.el = h('div', { class: 'editor' }, topbar, h('div', { class: 'workspace' }, tools, this.stage, palette), timeline);
    this.root.append(this.el);

    // Fit the 4:3 drawing area into whatever space the stage has.
    new ResizeObserver(() => this.fit()).observe(this.stage);

    this.wrap.addEventListener('pointerdown', (e) => this.onDown(e));
    this.wrap.addEventListener('pointermove', (e) => this.onMove(e));
    this.wrap.addEventListener('pointerup', (e) => this.onUp(e));
    this.wrap.addEventListener('pointercancel', (e) => this.onUp(e));
    this.wrap.addEventListener('contextmenu', (e) => e.preventDefault());
    this.onKey = this.onKey.bind(this);

    this.updateToolUI();
  }

  fit() {
    const cs = getComputedStyle(this.stage);
    const aw = this.stage.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const ah = this.stage.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    if (aw <= 0 || ah <= 0) return;
    const s = Math.min(aw / W, ah / H);
    this.wrap.style.width = Math.floor(W * s) + 'px';
    this.wrap.style.height = Math.floor(H * s) + 'px';
  }

  // ---------- lifecycle ----------
  async open(id) {
    const project = await db.getProject(id);
    if (!project) return false;
    this.project = project;
    const recs = await db.getFrames(id);
    this.blobs = new Map(recs.map((r) => [r.id, r.blob]));
    this.pending = new Map();   // id -> Promise<Blob> while a save is encoding
    this.bitmaps = new Map();   // id -> Promise<ImageBitmap|null>
    this.thumbUrls = new Map();
    this.seq = new Map();
    this.current = 0;
    this.target = 'frame';
    this.dirty = false;
    this.playing = false;
    this.undo = []; this.redo = [];
    this.el.classList.remove('bg-mode', 'playing');

    this.photo = null;
    if (project.bg.preset === 'photo' && project.bgPhoto) {
      this.photo = await createImageBitmap(project.bgPhoto).catch(() => null);
    }
    renderBackground(this.ctx.preset, project.bg.preset, W, H, this.photo);
    this.ctx.bg.clearRect(0, 0, W, H);
    const bgBmp = await this.getBitmap(project.bgId);
    if (bgBmp) this.ctx.bg.drawImage(bgBmp, 0, 0);
    this.ctx.frame.clearRect(0, 0, W, H);
    this.ctx.onion.clearRect(0, 0, W, H);

    for (const fid of project.frames) this.refreshThumb(fid);
    this.updateBgThumb();
    this.renderStrip();
    this.updateTopbar();
    document.addEventListener('keydown', this.onKey);
    requestAnimationFrame(() => this.fit());
    await this.loadFrame();
    return true;
  }

  async close() {
    document.removeEventListener('keydown', this.onKey);
    this.stop();
    this.finishStroke();
    if (!this.project) return;
    await this.flush();
    await this.saveMeta();
    for (const url of this.thumbUrls.values()) if (url) URL.revokeObjectURL(url);
    this.thumbUrls.clear();
    this.bitmaps.clear();
    this.project = null;
  }

  /** Called when the app is backgrounded: persist everything now. */
  async persistNow() {
    if (!this.project) return;
    this.finishStroke();
    await this.flush();
    await this.saveMeta();
  }

  // ---------- data ----------
  get frameId() { return this.project.frames[this.current]; }
  targetId() { return this.target === 'bg' ? this.project.bgId : this.frameId; }
  targetCanvas() { return this.target === 'bg' ? this.canvases.bg : this.canvases.frame; }
  targetCtx() { return this.target === 'bg' ? this.ctx.bg : this.ctx.frame; }

  getBlob(id) {
    return this.pending.has(id) ? this.pending.get(id) : Promise.resolve(this.blobs.get(id) ?? null);
  }

  getBitmap(id) {
    let p = this.bitmaps.get(id);
    if (!p) {
      p = this.getBlob(id).then((b) => (b ? createImageBitmap(b) : null)).catch(() => null);
      this.bitmaps.set(id, p);
    }
    return p;
  }

  markDirty() {
    this.dirty = true;
    clearTimeout(this.saveTimer);
    this.saveTimer = setTimeout(() => this.flush(), 800);
  }

  /** Encode the canvas being edited and store it. toBlob snapshots pixels synchronously,
   *  so the canvas can be reused immediately after this call. */
  flush() {
    clearTimeout(this.saveTimer);
    if (!this.dirty || !this.project) return Promise.resolve();
    this.dirty = false;
    return this.saveCanvas(this.targetId(), this.targetCanvas(), this.target === 'bg');
  }

  saveCanvas(id, canvas, isBg) {
    const project = this.project;
    const blobs = this.blobs;
    const seq = (this.seq.get(id) || 0) + 1;
    this.seq.set(id, seq);
    this.bitmaps.delete(id);
    const p = toBlob(canvas).then(async (blob) => {
      if (this.seq.get(id) !== seq) return blob; // superseded by a newer save, or deleted
      blobs.set(id, blob);
      if (this.pending.get(id) === p) this.pending.delete(id);
      if (this.project === project) {
        if (isBg) this.updateBgThumb(); else this.refreshThumb(id);
        this.scheduleMeta();
      }
      await db.putFrame({ id, projectId: project.id, blob });
      return blob;
    });
    this.pending.set(id, p);
    return p;
  }

  scheduleMeta() {
    clearTimeout(this.metaTimer);
    this.metaTimer = setTimeout(() => this.saveMeta(), 800);
  }

  async saveMeta() {
    clearTimeout(this.metaTimer);
    const project = this.project;
    if (!project) return;
    project.updatedAt = Date.now();
    project.thumb = await this.makeThumb();
    await db.putProject(project);
  }

  async makeThumb() {
    const c = makeCanvas(null, 320, 240);
    const ctx = c.getContext('2d');
    ctx.drawImage(this.canvases.preset, 0, 0, 320, 240);
    ctx.drawImage(this.canvases.bg, 0, 0, 320, 240);
    const first = this.current === 0 ? this.canvases.frame : await this.getBitmap(this.project.frames[0]);
    if (first) ctx.drawImage(first, 0, 0, 320, 240);
    return c.toDataURL('image/jpeg', 0.8);
  }

  refreshThumb(id) {
    const old = this.thumbUrls.get(id);
    if (old) URL.revokeObjectURL(old);
    const blob = this.blobs.get(id);
    const url = blob ? URL.createObjectURL(blob) : null;
    this.thumbUrls.set(id, url);
    const tile = this.strip.querySelector(`[data-id="${id}"]`);
    if (tile) {
      tile.querySelector('img')?.remove();
      if (url) tile.prepend(h('img', { src: url, alt: '' }));
    }
  }

  updateBgThumb() {
    const c = makeCanvas(null, 160, 120);
    const ctx = c.getContext('2d');
    ctx.drawImage(this.canvases.preset, 0, 0, 160, 120);
    ctx.drawImage(this.canvases.bg, 0, 0, 160, 120);
    this.strip.style.setProperty('--bg-thumb', `url("${c.toDataURL('image/jpeg', 0.75)}")`);
  }

  // ---------- frames ----------
  async loadFrame() {
    const token = ++this.loadToken;
    this.loading = true;
    const [bmp] = await Promise.all([this.getBitmap(this.frameId), this.renderOnion()]);
    if (token !== this.loadToken) return;
    this.ctx.frame.clearRect(0, 0, W, H);
    if (bmp) this.ctx.frame.drawImage(bmp, 0, 0);
    this.loading = false;
  }

  async renderOnion() {
    const prevId = this.current > 0 ? this.project.frames[this.current - 1] : null;
    const bmp = prevId && this.project.onion ? await this.getBitmap(prevId) : null;
    this.ctx.onion.clearRect(0, 0, W, H);
    if (bmp) this.ctx.onion.drawImage(bmp, 0, 0);
  }

  renderStrip() {
    const s = this.strip;
    const frameMode = this.target === 'frame';
    setChildren(s,
      h('button', { class: 'tile bg-tile' + (frameMode ? '' : ' active'), title: 'Draw the background',
        'aria-label': 'Background', onclick: () => this.enterBgMode() },
        h('span', { class: 'tile-label' }, icon('image', 'small'), 'Background')),
      h('span', { class: 'strip-sep', 'aria-hidden': 'true' }),
      this.project.frames.map((id, i) => {
        const url = this.thumbUrls.get(id);
        return h('button', {
          class: 'tile frame-tile' + (frameMode && i === this.current ? ' active' : ''),
          'data-id': id, 'aria-label': `Frame ${i + 1}`, onclick: () => this.selectFrame(i),
        }, url && h('img', { src: url, alt: '' }), h('span', { class: 'tile-num' }, String(i + 1)));
      }),
      h('button', { class: 'tile add-tile', title: 'Add a frame', 'aria-label': 'Add a frame', onclick: () => this.addFrame() }, icon('plus')),
    );
    this.updateFrameButtons();
  }

  scrollToCurrent() {
    // On the last frame, reveal the + tile too so kids can always keep adding frames.
    const last = this.current === this.project.frames.length - 1;
    const tile = last ? this.strip.querySelector('.add-tile') : this.strip.querySelectorAll('.frame-tile')[this.current];
    tile?.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
  }

  updateFrameButtons() {
    const n = this.project.frames.length;
    const b = this.btn;
    b.moveLeft.disabled = this.current === 0;
    b.moveRight.disabled = this.current >= n - 1;
  }

  async selectFrame(i) {
    if (this.playing) this.stop();
    this.finishStroke();
    i = Math.max(0, Math.min(this.project.frames.length - 1, i));
    if (this.target === 'bg') this.exitBgMode();
    else if (i === this.current) return;
    this.flush();
    this.current = i;
    this.clearHistory();
    this.renderStrip();
    this.scrollToCurrent();
    await this.loadFrame();
  }

  async addFrame() {
    if (this.playing) this.stop();
    this.finishStroke();
    if (this.target === 'bg') this.exitBgMode();
    this.flush();
    this.project.frames.splice(this.current + 1, 0, uid());
    this.current++;
    this.clearHistory();
    this.renderStrip();
    this.scrollToCurrent();
    this.scheduleMeta();
    await this.loadFrame();
  }

  async duplicateFrame() {
    if (this.playing) this.stop();
    await this.flush();
    const blob = await this.getBlob(this.frameId);
    const id = uid();
    if (blob) {
      this.blobs.set(id, blob);
      await db.putFrame({ id, projectId: this.project.id, blob });
    }
    this.project.frames.splice(this.current + 1, 0, id);
    this.current++;
    this.refreshThumb(id);
    this.clearHistory();
    this.renderStrip();
    this.scrollToCurrent();
    this.scheduleMeta();
    await this.loadFrame();
    toast('Copied! ✨');
  }

  async deleteFrame() {
    if (this.playing) this.stop();
    if (this.project.frames.length === 1) return this.clearTarget();
    const empty = !this.dirty && !this.blobs.get(this.frameId) && !this.pending.has(this.frameId);
    if (!empty && !(await confirmDialog(`Delete frame ${this.current + 1}?`, null, 'Delete', 'danger'))) return;
    clearTimeout(this.saveTimer);
    this.dirty = false;
    const id = this.frameId;
    this.seq.set(id, -1); // cancels any in-flight save of this frame
    this.project.frames.splice(this.current, 1);
    this.blobs.delete(id);
    this.pending.delete(id);
    this.bitmaps.delete(id);
    const url = this.thumbUrls.get(id);
    if (url) URL.revokeObjectURL(url);
    this.thumbUrls.delete(id);
    db.deleteFrame(id);
    this.current = Math.min(this.current, this.project.frames.length - 1);
    this.clearHistory();
    this.renderStrip();
    this.scheduleMeta();
    await this.loadFrame();
  }

  moveFrame(dir) {
    if (this.playing) this.stop();
    const f = this.project.frames, j = this.current + dir;
    if (this.target !== 'frame' || j < 0 || j >= f.length) return;
    [f[this.current], f[j]] = [f[j], f[this.current]];
    this.current = j;
    this.renderStrip();
    this.scrollToCurrent();
    this.renderOnion();
    this.scheduleMeta();
  }

  async clearTarget() {
    const what = this.target === 'bg' ? 'the background drawing' : 'this frame';
    if (!(await confirmDialog(`Clear ${what}?`, 'You can undo this.', 'Clear', 'danger'))) return;
    this.pushUndo();
    this.targetCtx().clearRect(0, 0, W, H);
    this.markDirty();
  }

  // ---------- background mode ----------
  enterBgMode() {
    if (this.playing) this.stop();
    if (this.target === 'bg') return;
    this.finishStroke();
    this.flush();
    this.target = 'bg';
    this.clearHistory();
    this.el.classList.add('bg-mode');
    this.renderStrip();
  }

  exitBgMode() {
    if (this.target !== 'bg') return;
    this.finishStroke();
    this.flush();
    this.target = 'frame';
    this.clearHistory();
    this.el.classList.remove('bg-mode');
    this.renderStrip();
  }

  openBackgrounds() {
    if (this.playing) this.stop();
    const cur = this.project.bg.preset;
    const preview = (id) => {
      const c = makeCanvas(null, 160, 120);
      renderBackground(c.getContext('2d'), id, 160, 120, this.photo);
      return c;
    };
    openDialog({
      title: 'Backgrounds',
      wide: true,
      content: (close) => {
        const file = h('input', { type: 'file', accept: 'image/*', hidden: true,
          onchange: async () => { const f = file.files[0]; if (f) { close(); await this.setPhoto(f); } } });
        return h('div', null,
          h('div', { class: 'bg-grid' },
            PRESETS.map((p) => h('button', { class: 'bg-option' + (cur === p.id ? ' active' : ''),
              onclick: () => { close(); this.setPreset(p.id); } }, preview(p.id), h('span', { class: 'label' }, p.name))),
            this.photo && h('button', { class: 'bg-option' + (cur === 'photo' ? ' active' : ''),
              onclick: () => { close(); this.setPreset('photo'); } }, preview('photo'), h('span', { class: 'label' }, 'My photo')),
            h('button', { class: 'bg-option photo-option', onclick: () => file.click() },
              icon('camera'), h('span', { class: 'label' }, 'Use a photo')),
            file),
          h('div', { class: 'bg-actions' },
            h('button', { class: 'btn primary', onclick: () => { close(); this.enterBgMode(); } },
              icon('edit', 'small'), ' Draw on the background'),
            h('button', { class: 'btn', onclick: () => { close(); this.clearBgDrawing(); } }, 'Erase background drawing')));
      },
      actions: [{ label: 'Close', value: null }],
    });
  }

  setPreset(id) {
    this.project.bg = { preset: id };
    if (id !== 'photo') { this.project.bgPhoto = null; this.photo = null; }
    renderBackground(this.ctx.preset, id, W, H, this.photo);
    this.updateBgThumb();
    this.scheduleMeta();
  }

  async setPhoto(file) {
    try {
      const src = await createImageBitmap(file);
      const c = makeCanvas();
      renderBackground(c.getContext('2d'), 'photo', W, H, src);
      const blob = await toBlob(c, 'image/jpeg', 0.85);
      this.project.bgPhoto = blob;
      this.photo = await createImageBitmap(blob);
      this.setPreset('photo');
    } catch {
      toast("Oops, that picture didn't work 😕");
    }
  }

  async clearBgDrawing() {
    if (!(await confirmDialog('Erase the background drawing?', null, 'Erase', 'danger'))) return;
    if (this.target === 'bg') { this.pushUndo(); this.ctx.bg.clearRect(0, 0, W, H); this.markDirty(); return; }
    this.ctx.bg.clearRect(0, 0, W, H);
    this.saveCanvas(this.project.bgId, this.canvases.bg, true);
  }

  // ---------- drawing ----------
  pt(e) {
    const r = this.rect;
    return { x: ((e.clientX - r.left) * W) / r.width, y: ((e.clientY - r.top) * H) / r.height,
      pressure: e.pressure || 0.5, pointerType: e.pointerType };
  }

  onDown(e) {
    if (e.button > 0 || this.playing || this.loading || this.active != null) return;
    if (e.target.closest('.mode-banner')) return; // let the "Done" button receive its click
    if (e.pointerType === 'pen') this.penSeen = true;
    else if (e.pointerType === 'touch' && this.penSeen) return; // palm rejection once a stylus is used
    e.preventDefault();
    this.rect = this.wrap.getBoundingClientRect();
    const p = this.pt(e);
    const ctx = this.targetCtx();
    if (this.brush === 'fill') {
      this.pushUndo();
      if (floodFill(ctx, p.x, p.y, this.color)) this.markDirty();
      else { this.undo.pop(); this.updateTopbar(); }
      return;
    }
    this.active = e.pointerId;
    this.wrap.setPointerCapture?.(e.pointerId);
    this.pushUndo();
    this.ctx.stroke.clearRect(0, 0, W, H);
    this.stroke = createStroke(this.brush, { stroke: this.ctx.stroke, target: ctx, color: this.color, size: this.size });
    this.canvases.stroke.style.opacity = this.stroke.alpha;
    this.stroke.begin(p);
  }

  onMove(e) {
    if (e.pointerId !== this.active || !this.stroke) return;
    const evs = e.getCoalescedEvents?.() || [];
    for (const ev of evs.length ? evs : [e]) this.stroke.move(this.pt(ev));
  }

  onUp(e) {
    if (e.pointerId !== this.active) return;
    this.finishStroke();
  }

  finishStroke() {
    if (!this.stroke) { this.active = null; return; }
    const s = this.stroke;
    this.stroke = null;
    this.active = null;
    s.end();
    if (s.layer) {
      const t = this.targetCtx();
      t.globalAlpha = s.alpha;
      t.drawImage(this.canvases.stroke, 0, 0);
      t.globalAlpha = 1;
      this.ctx.stroke.clearRect(0, 0, W, H);
    }
    this.markDirty();
  }

  pushUndo() {
    this.undo.push(this.targetCtx().getImageData(0, 0, W, H));
    if (this.undo.length > UNDO_LIMIT) this.undo.shift();
    this.redo = [];
    this.updateTopbar();
  }

  clearHistory() { this.undo = []; this.redo = []; this.updateTopbar(); }

  undoAction() {
    if (!this.undo.length || this.playing) return;
    const ctx = this.targetCtx();
    this.redo.push(ctx.getImageData(0, 0, W, H));
    ctx.putImageData(this.undo.pop(), 0, 0);
    this.markDirty();
    this.updateTopbar();
  }

  redoAction() {
    if (!this.redo.length || this.playing) return;
    const ctx = this.targetCtx();
    this.undo.push(ctx.getImageData(0, 0, W, H));
    ctx.putImageData(this.redo.pop(), 0, 0);
    this.markDirty();
    this.updateTopbar();
  }

  setBrush(id) { this.brush = id; this.updateToolUI(); }
  setSize(v) { this.size = v; this.updateToolUI(); }
  setColor(c, custom = false) {
    this.color = c;
    if (custom) this.customSwatch.style.background = c;
    if (this.brush === 'eraser' || this.brush === 'rainbow' || this.brush === 'stars') this.brush = 'pen';
    this.updateToolUI();
  }

  updateToolUI() {
    for (const [id, el] of this.toolBtns) el.classList.toggle('active', id === this.brush);
    for (const [v, el] of this.sizeBtns) el.classList.toggle('active', v === this.size);
    let found = false;
    for (const [c, el] of this.colorBtns) { const on = c === this.color; found ||= on; el.classList.toggle('active', on); }
    this.customSwatch.classList.toggle('active', !found);
    this.el.style.setProperty('--brush-color', this.color);
  }

  updateTopbar() {
    if (!this.project) return;
    this.titleText.textContent = this.project.name;
    this.btn.undo.disabled = !this.undo.length;
    this.btn.redo.disabled = !this.redo.length;
    this.btn.onion.classList.toggle('on', !!this.project.onion);
    const sp = SPEEDS.find((s) => s.fps === this.project.fps) || SPEEDS[1];
    this.btn.speed.textContent = sp.emoji;
    this.btn.speed.title = `Speed: ${sp.name}`;
  }

  toggleOnion() {
    this.project.onion = !this.project.onion;
    this.renderOnion();
    this.updateTopbar();
    this.scheduleMeta();
    toast(this.project.onion ? 'Ghost frame on 👻' : 'Ghost frame off');
  }

  cycleSpeed() {
    const i = SPEEDS.findIndex((s) => s.fps === this.project.fps);
    const next = SPEEDS[(i + 1) % SPEEDS.length];
    this.project.fps = next.fps;
    this.updateTopbar();
    this.scheduleMeta();
    toast(`${next.emoji} ${next.name}`);
  }

  async rename() {
    const input = h('input', { class: 'text-input', value: this.project.name, maxlength: 40, 'aria-label': 'Name' });
    const { result, close } = openDialog({
      title: 'Name your animation',
      content: input,
      actions: [{ label: 'Cancel', value: null }, { label: 'Save', value: () => input.value, kind: 'primary' }],
    });
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') close(input.value); });
    const name = (await result)?.trim();
    if (name) { this.project.name = name; this.updateTopbar(); this.scheduleMeta(); }
  }

  // ---------- playback ----------
  async togglePlay() { this.playing ? this.stop() : await this.play(); }

  async play() {
    this.finishStroke();
    if (this.target === 'bg') this.exitBgMode();
    await this.flush();
    const bmps = await Promise.all(this.project.frames.map((id) => this.getBitmap(id)));
    if (!this.project) return;
    this.playing = true;
    this.el.classList.add('playing');
    this.btn.play.replaceChildren(icon('stop'));
    this.btn.play.setAttribute('aria-label', 'Stop');
    const tiles = this.strip.querySelectorAll('.frame-tile');
    const ctx = this.ctx.play;
    let i = 0, last = performance.now(), acc = 0;
    const show = (k) => {
      ctx.clearRect(0, 0, W, H);
      if (bmps[k]) ctx.drawImage(bmps[k], 0, 0);
      tiles.forEach((t, n) => t.classList.toggle('now', n === k));
    };
    show(0);
    const tick = (now) => {
      if (!this.playing) return;
      acc += now - last; last = now;
      const dur = 1000 / this.project.fps;
      if (acc >= dur) {
        acc %= dur;
        i = (i + 1) % bmps.length;
        show(i);
      }
      this.raf = requestAnimationFrame(tick);
    };
    this.raf = requestAnimationFrame(tick);
  }

  stop() {
    if (!this.playing) return;
    this.playing = false;
    cancelAnimationFrame(this.raf);
    this.el.classList.remove('playing');
    this.btn.play.replaceChildren(icon('play'));
    this.btn.play.setAttribute('aria-label', 'Play');
    this.strip.querySelectorAll('.now').forEach((t) => t.classList.remove('now'));
  }

  // ---------- export ----------
  async exportVideo() {
    this.stop();
    if (!videoSupported()) { toast("This device can't make videos 😕"); return; }
    if (this.target === 'bg') this.exitBgMode();
    await this.flush();
    const frames = await Promise.all(this.project.frames.map((id) => this.getBitmap(id)));
    const background = makeCanvas();
    const bctx = background.getContext('2d');
    bctx.drawImage(this.canvases.preset, 0, 0);
    bctx.drawImage(this.canvases.bg, 0, 0);
    const bar = h('div', { class: 'progress' }, h('i'));
    const dlg = openDialog({ title: 'Making your movie… 🎬', content: bar, dismissible: false });
    try {
      const blob = await recordVideo({ frames, background, fps: this.project.fps, width: W, height: H,
        onProgress: (f) => { bar.firstChild.style.width = Math.round(f * 100) + '%'; } });
      dlg.close();
      const how = await showDialog({
        title: 'Your movie is ready! 🎉',
        actions: [{ label: 'Not now', value: false }, { label: 'Save / Share', value: true, kind: 'primary' }],
      });
      // Sharing must happen inside a user gesture, hence the second button press.
      if (how) {
        const r = await shareOrDownload(blob, this.project.name);
        if (r === 'downloaded') toast('Saved to downloads 📥');
      }
    } catch (err) {
      console.error(err);
      dlg.close();
      toast('Sorry, the movie could not be made 😕');
    }
  }

  // ---------- keyboard ----------
  onKey(e) {
    if (document.querySelector('.overlay') || e.target.closest?.('input')) return;
    const mod = e.metaKey || e.ctrlKey;
    const k = e.key.toLowerCase();
    if (mod && k === 'z') { e.preventDefault(); e.shiftKey ? this.redoAction() : this.undoAction(); }
    else if (mod && k === 'y') { e.preventDefault(); this.redoAction(); }
    else if (k === ' ') { e.preventDefault(); this.togglePlay(); }
    else if (k === 'arrowleft') this.selectFrame(this.current - 1);
    else if (k === 'arrowright') this.selectFrame(this.current + 1);
    else if (k === 'n') this.addFrame();
  }
}
