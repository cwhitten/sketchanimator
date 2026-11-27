// Ready-made background "graphics". All drawn procedurally so they scale to any size
// (full canvas, thumbnails) and cost nothing to download.
function rng(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const TAU = Math.PI * 2;

function vgrad(ctx, w, h, stops, y0 = 0, y1 = h) {
  const g = ctx.createLinearGradient(0, y0, 0, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  ctx.fillStyle = g;
  ctx.fillRect(0, y0, w, y1 - y0);
}
function circle(ctx, x, y, r, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); }
function ellipse(ctx, x, y, rx, ry, fill) { ctx.fillStyle = fill; ctx.beginPath(); ctx.ellipse(x, y, rx, ry, 0, 0, TAU); ctx.fill(); }
function cloud(ctx, x, y, s) {
  ctx.fillStyle = 'rgba(255,255,255,.95)';
  ctx.beginPath();
  for (const [dx, dy, r] of [[0, 0, 1], [0.9, -0.4, 0.85], [1.8, 0, 0.95], [0.9, 0.3, 0.85]]) {
    ctx.moveTo(x + dx * s + r * s, y + dy * s);
    ctx.arc(x + dx * s, y + dy * s, r * s, 0, TAU);
  }
  ctx.fill();
}
function starsField(ctx, w, h, n, seed, maxY = h) {
  const r = rng(seed);
  for (let i = 0; i < n; i++) {
    ctx.globalAlpha = 0.4 + r() * 0.6;
    circle(ctx, r() * w, r() * maxY, (0.4 + r() * 1.4) * (h / 768) * 1.6, '#fff');
  }
  ctx.globalAlpha = 1;
}
function sun(ctx, x, y, r, color) {
  ctx.strokeStyle = color; ctx.lineWidth = r * 0.14; ctx.lineCap = 'round';
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU;
    ctx.beginPath();
    ctx.moveTo(x + Math.cos(a) * r * 1.3, y + Math.sin(a) * r * 1.3);
    ctx.lineTo(x + Math.cos(a) * r * 1.65, y + Math.sin(a) * r * 1.65);
    ctx.stroke();
  }
  circle(ctx, x, y, r, color);
}

const solid = (c) => (ctx, w, h) => { ctx.fillStyle = c; ctx.fillRect(0, 0, w, h); };

export const PRESETS = [
  { id: 'white', name: 'White', render: solid('#ffffff') },
  { id: 'cream', name: 'Cream', render: solid('#fff3dc') },
  { id: 'skyblue', name: 'Blue', render: solid('#bfe6ff') },
  { id: 'pink', name: 'Pink', render: solid('#ffd6e8') },
  { id: 'mint', name: 'Mint', render: solid('#d3f8e2') },
  { id: 'lemon', name: 'Yellow', render: solid('#fff6a6') },
  { id: 'chalk', name: 'Chalkboard', render: (ctx, w, h) => {
    vgrad(ctx, w, h, [[0, '#2f5d50'], [1, '#234a3f']]);
    ctx.fillStyle = '#8a5a2b'; ctx.fillRect(0, h * 0.95, w, h * 0.05);
  } },
  { id: 'paper', name: 'Lined paper', render: (ctx, w, h) => {
    ctx.fillStyle = '#fffdf6'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#a5d8ff'; ctx.lineWidth = Math.max(1, h / 400);
    for (let y = h * 0.14; y < h; y += h / 16) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    ctx.strokeStyle = '#ff8787'; ctx.beginPath(); ctx.moveTo(w * 0.1, 0); ctx.lineTo(w * 0.1, h); ctx.stroke();
  } },
  { id: 'grid', name: 'Grid', render: (ctx, w, h) => {
    ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = '#d0ebff'; ctx.lineWidth = Math.max(1, h / 500);
    const s = h / 16;
    for (let x = s; x < w; x += s) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = s; y < h; y += s) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
  } },
  { id: 'meadow', name: 'Sunny day', render: (ctx, w, h) => {
    vgrad(ctx, w, h, [[0, '#6cc4ff'], [0.75, '#d9f2ff']]);
    sun(ctx, w * 0.84, h * 0.2, h * 0.08, '#ffd23f');
    cloud(ctx, w * 0.12, h * 0.2, h * 0.05);
    cloud(ctx, w * 0.48, h * 0.12, h * 0.038);
    ellipse(ctx, w * 0.25, h * 1.05, w * 0.6, h * 0.4, '#82d68c');
    ellipse(ctx, w * 0.85, h * 1.1, w * 0.7, h * 0.38, '#4caf50');
    const r = rng(7);
    const cols = ['#ff6b6b', '#ffd43b', '#ffffff', '#f783ac', '#b197fc'];
    for (let i = 0; i < 40; i++) {
      const x = r() * w, y = h * (0.83 + r() * 0.15), s = h * 0.008;
      circle(ctx, x, y, s * 1.6, cols[i % cols.length]);
      circle(ctx, x, y, s * 0.6, '#ffa94d');
    }
  } },
  { id: 'night', name: 'Night sky', render: (ctx, w, h) => {
    vgrad(ctx, w, h, [[0, '#0b1035'], [1, '#3b3f9f']]);
    starsField(ctx, w, h, 160, 3, h * 0.8);
    circle(ctx, w * 0.8, h * 0.2, h * 0.085, '#fff4c2');
    ctx.globalAlpha = 0.12;
    circle(ctx, w * 0.78, h * 0.18, h * 0.02, '#a08a3c');
    circle(ctx, w * 0.82, h * 0.24, h * 0.014, '#a08a3c');
    ctx.globalAlpha = 1;
    ellipse(ctx, w * 0.2, h * 1.08, w * 0.55, h * 0.3, '#1d2257');
    ellipse(ctx, w * 0.85, h * 1.12, w * 0.6, h * 0.3, '#151a47');
  } },
  { id: 'ocean', name: 'Under the sea', render: (ctx, w, h) => {
    vgrad(ctx, w, h, [[0, '#5ad1ff'], [1, '#0b4f8a']]);
    ctx.fillStyle = 'rgba(255,255,255,.08)';
    for (const [a, b] of [[0.1, 0.25], [0.4, 0.5], [0.7, 0.85]]) {
      ctx.beginPath(); ctx.moveTo(w * a, 0); ctx.lineTo(w * b, 0); ctx.lineTo(w * (b + 0.15), h); ctx.lineTo(w * (a + 0.05), h); ctx.fill();
    }
    ctx.fillStyle = '#f2d48f';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 40) ctx.lineTo(x, h * 0.86 + Math.sin(x / w * 9) * h * 0.02);
    ctx.lineTo(w, h); ctx.fill();
    const r = rng(11);
    ctx.lineCap = 'round';
    for (let i = 0; i < 9; i++) {
      const x = r() * w, base = h * 0.88, top = h * (0.5 + r() * 0.25);
      ctx.strokeStyle = i % 2 ? '#2e9e5b' : '#40c057'; ctx.lineWidth = h * 0.016;
      ctx.beginPath(); ctx.moveTo(x, base);
      ctx.bezierCurveTo(x - w * 0.03, base - (base - top) * 0.33, x + w * 0.03, base - (base - top) * 0.66, x, top);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(255,255,255,.6)'; ctx.lineWidth = Math.max(1, h / 300);
    for (let i = 0; i < 18; i++) { ctx.beginPath(); ctx.arc(r() * w, r() * h * 0.8, h * (0.006 + r() * 0.014), 0, TAU); ctx.stroke(); }
  } },
  { id: 'space', name: 'Outer space', render: (ctx, w, h) => {
    ctx.fillStyle = '#070418'; ctx.fillRect(0, 0, w, h);
    for (const [x, y, r, c] of [[0.3, 0.4, 0.45, 'rgba(150,60,255,.35)'], [0.75, 0.75, 0.35, 'rgba(0,170,255,.25)']]) {
      const g = ctx.createRadialGradient(w * x, h * y, 0, w * x, h * y, w * r);
      g.addColorStop(0, c); g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    }
    starsField(ctx, w, h, 220, 5);
    const px = w * 0.78, py = h * 0.3, pr = h * 0.11;
    const g = ctx.createRadialGradient(px - pr * 0.4, py - pr * 0.4, pr * 0.1, px, py, pr);
    g.addColorStop(0, '#ffd8a8'); g.addColorStop(1, '#e8590c');
    circle(ctx, px, py, pr, g);
    ctx.strokeStyle = 'rgba(255,224,170,.85)'; ctx.lineWidth = h * 0.012;
    ctx.beginPath(); ctx.ellipse(px, py, pr * 1.7, pr * 0.45, -0.3, 0, TAU); ctx.stroke();
    circle(ctx, w * 0.15, h * 0.8, h * 0.05, '#adb5bd');
  } },
  { id: 'beach', name: 'Beach', render: (ctx, w, h) => {
    vgrad(ctx, w, h, [[0, '#8fd8ff'], [1, '#e8f8ff']], 0, h * 0.55);
    sun(ctx, w * 0.2, h * 0.18, h * 0.07, '#ffcf33');
    cloud(ctx, w * 0.62, h * 0.16, h * 0.04);
    vgrad(ctx, w, h, [[0, '#29b6f6'], [1, '#0277bd']], h * 0.5, h * 0.74);
    ctx.strokeStyle = 'rgba(255,255,255,.7)'; ctx.lineWidth = h * 0.006; ctx.lineCap = 'round';
    const r = rng(2);
    for (let i = 0; i < 10; i++) { const x = r() * w, y = h * (0.54 + r() * 0.16); ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w * 0.04, y); ctx.stroke(); }
    ctx.fillStyle = '#ffe0a3';
    ctx.beginPath(); ctx.moveTo(0, h);
    for (let x = 0; x <= w; x += w / 40) ctx.lineTo(x, h * 0.72 + Math.sin(x / w * 6 + 1) * h * 0.015);
    ctx.lineTo(w, h); ctx.fill();
  } },
  { id: 'snow', name: 'Snowy day', render: (ctx, w, h) => {
    vgrad(ctx, w, h, [[0, '#9fd3ff'], [1, '#eef7ff']]);
    ellipse(ctx, w * 0.2, h * 1.05, w * 0.6, h * 0.33, '#e3eef9');
    ellipse(ctx, w * 0.85, h * 1.12, w * 0.65, h * 0.38, '#ffffff');
    const r = rng(9);
    for (let i = 0; i < 90; i++) circle(ctx, r() * w, r() * h, h * (0.003 + r() * 0.006), 'rgba(255,255,255,.95)');
  } },
  { id: 'city', name: 'City sunset', render: (ctx, w, h) => {
    vgrad(ctx, w, h, [[0, '#ff8a80'], [0.55, '#ffc3a0'], [1, '#ffe5b4']]);
    circle(ctx, w * 0.5, h * 0.62, h * 0.16, '#fff3b0');
    const r = rng(4);
    let x = -w * 0.02;
    while (x < w) {
      const bw = w * (0.06 + r() * 0.07), bh = h * (0.2 + r() * 0.35);
      ctx.fillStyle = r() > 0.5 ? '#5b4a8a' : '#46396f';
      ctx.fillRect(x, h * 0.9 - bh, bw, bh);
      ctx.fillStyle = '#ffe066';
      for (let wy = h * 0.9 - bh + h * 0.03; wy < h * 0.86; wy += h * 0.05)
        for (let wx = x + bw * 0.15; wx < x + bw * 0.8; wx += bw * 0.3)
          if (r() > 0.45) ctx.fillRect(wx, wy, bw * 0.15, h * 0.022);
      x += bw + w * 0.008;
    }
    ctx.fillStyle = '#3b2f5c'; ctx.fillRect(0, h * 0.9, w, h * 0.1);
  } },
  { id: 'stage', name: 'Theater', render: (ctx, w, h) => {
    ctx.fillStyle = '#2b1630'; ctx.fillRect(0, 0, w, h);
    const g = ctx.createRadialGradient(w / 2, h * 0.6, 0, w / 2, h * 0.6, w * 0.45);
    g.addColorStop(0, 'rgba(255,240,200,.45)'); g.addColorStop(1, 'rgba(255,240,200,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, w, h);
    vgrad(ctx, w, h, [[0, '#d08c4b'], [1, '#9c5f2b']], h * 0.8, h);
    ctx.strokeStyle = 'rgba(80,40,10,.35)'; ctx.lineWidth = Math.max(1, h / 300);
    for (let y = h * 0.85; y < h; y += h * 0.05) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    for (const side of [0, 1]) {
      const x0 = side ? w * 0.84 : 0;
      ctx.fillStyle = '#d62839'; ctx.fillRect(x0, 0, w * 0.16, h * 0.9);
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      for (let i = 0; i < 4; i++) ctx.fillRect(x0 + w * 0.02 + i * w * 0.04, 0, w * 0.012, h * 0.9);
    }
    ctx.fillStyle = '#b81d2e'; ctx.fillRect(0, 0, w, h * 0.09);
    for (let x = 0; x < w; x += w / 12) { ctx.beginPath(); ctx.arc(x + w / 24, h * 0.09, w / 24, 0, Math.PI); ctx.fill(); }
  } },
];

export function renderBackground(ctx, id, w, h, photo) {
  ctx.save();
  ctx.clearRect(0, 0, w, h);
  if (id === 'photo' && photo) {
    const s = Math.max(w / photo.width, h / photo.height);
    const dw = photo.width * s, dh = photo.height * s;
    ctx.drawImage(photo, (w - dw) / 2, (h - dh) / 2, dw, dh);
  } else {
    (PRESETS.find((p) => p.id === id) || PRESETS[0]).render(ctx, w, h);
  }
  ctx.restore();
}
