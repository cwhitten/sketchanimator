// Brush engines. Each stroke has begin/move/end(point) and draws either to the
// temporary stroke layer (layer: true, composited onto the target at `alpha` when the
// stroke ends, so translucent brushes don't darken where segments overlap) or directly
// onto the target (eraser).
export const BRUSHES = [
  { id: 'pen', name: 'Pencil', icon: 'pencil' },
  { id: 'marker', name: 'Marker', icon: 'marker' },
  { id: 'crayon', name: 'Crayon', icon: 'crayon' },
  { id: 'spray', name: 'Spray paint', icon: 'spray' },
  { id: 'rainbow', name: 'Rainbow', icon: 'rainbow' },
  { id: 'stars', name: 'Stars', icon: 'star' },
  { id: 'fill', name: 'Paint bucket', icon: 'bucket' },
  { id: 'eraser', name: 'Eraser', icon: 'eraser' },
];

const TAU = Math.PI * 2;
const rnd = Math.random;
const dist = (a, b) => Math.hypot(b.x - a.x, b.y - a.y);

// Apple Pencil / stylus pressure makes lines thicker; fingers and mice get a fixed width.
const widthFor = (p, size) => (p.pointerType === 'pen' ? size * (0.35 + p.pressure * 1.3) : size);

function smoothLine(ctx, { size, alpha = 1, colorAt, composite }) {
  let last, mid, w;
  return {
    alpha, layer: !composite,
    begin(p) {
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      if (composite) ctx.globalCompositeOperation = composite;
      w = widthFor(p, size);
      last = mid = p;
      ctx.fillStyle = colorAt(0);
      ctx.beginPath();
      ctx.arc(p.x, p.y, w / 2, 0, TAU);
      ctx.fill();
    },
    move(p) {
      const d = dist(last, p);
      if (d < 0.75) return;
      w += (widthFor(p, size) - w) * 0.35; // ease width changes
      const m = { x: (last.x + p.x) / 2, y: (last.y + p.y) / 2 };
      ctx.strokeStyle = colorAt(d);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(mid.x, mid.y);
      ctx.quadraticCurveTo(last.x, last.y, m.x, m.y);
      ctx.stroke();
      last = p; mid = m;
    },
    end() {
      ctx.strokeStyle = colorAt(0);
      ctx.lineWidth = w;
      ctx.beginPath();
      ctx.moveTo(mid.x, mid.y);
      ctx.lineTo(last.x, last.y);
      ctx.stroke();
      ctx.globalCompositeOperation = 'source-over';
    },
  };
}

function crayon(ctx, { color, size }) {
  const rad = size * 0.6 + 1.5;
  const step = Math.max(1, size / 5);
  const n = Math.ceil(rad * step * 0.6) + 2;
  let last;
  const stamp = (x, y) => {
    for (let i = 0; i < n; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * rad, s = 1 + rnd() * 1.6;
      ctx.globalAlpha = 0.25 + rnd() * 0.6;
      ctx.fillRect(x + Math.cos(a) * d - s / 2, y + Math.sin(a) * d - s / 2, s, s);
    }
    ctx.globalAlpha = 1;
  };
  return {
    alpha: 1, layer: true,
    begin(p) { ctx.fillStyle = color; last = p; stamp(p.x, p.y); },
    move(p) {
      const d = dist(last, p);
      const k = Math.ceil(d / step);
      for (let i = 1; i <= k; i++) stamp(last.x + (p.x - last.x) * i / k, last.y + (p.y - last.y) * i / k);
      last = p;
    },
    end() {},
  };
}

function spray(ctx, { color, size }) {
  const rad = size * 1.6 + 8;
  const density = Math.ceil(rad * 0.7);
  let last, timer;
  const puff = (x, y) => {
    for (let i = 0; i < density; i++) {
      const a = rnd() * TAU, d = Math.sqrt(rnd()) * rad;
      ctx.fillRect(x + Math.cos(a) * d, y + Math.sin(a) * d, 1.7, 1.7);
    }
  };
  return {
    alpha: 1, layer: true,
    begin(p) {
      ctx.fillStyle = color; last = p; puff(p.x, p.y);
      timer = setInterval(() => puff(last.x, last.y), 30); // keeps spraying while held still
    },
    move(p) { last = p; puff(p.x, p.y); },
    end() { clearInterval(timer); },
  };
}

function drawStar(ctx, x, y, r, rot) {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rr = i % 2 ? r * 0.45 : r;
    const a = rot + (i * Math.PI) / 5 - Math.PI / 2;
    ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
  }
  ctx.closePath();
  ctx.fill();
}

function stars(ctx, { size }) {
  const spacing = Math.max(16, size * 1.5);
  let last, acc = 0;
  const star = (x, y) => {
    ctx.fillStyle = `hsl(${Math.floor(rnd() * 360)}, 95%, 58%)`;
    drawStar(ctx, x, y, Math.max(12, size * 0.9) * (0.6 + rnd() * 0.7), rnd() * TAU);
  };
  return {
    alpha: 1, layer: true,
    begin(p) { last = p; acc = 0; star(p.x, p.y); },
    move(p) {
      const dx = p.x - last.x, dy = p.y - last.y, d = Math.hypot(dx, dy);
      if (!d) return;
      let next = spacing - acc;
      while (next <= d) { star(last.x + (dx * next) / d, last.y + (dy * next) / d); next += spacing; }
      acc = d - (next - spacing);
      last = p;
    },
    end() {},
  };
}

export function createStroke(brush, { stroke, target, color, size }) {
  switch (brush) {
    case 'marker': return smoothLine(stroke, { size: size * 1.8, alpha: 0.5, colorAt: () => color });
    case 'crayon': return crayon(stroke, { color, size });
    case 'spray': return spray(stroke, { color, size });
    case 'rainbow': {
      let hue = Math.floor(rnd() * 360);
      return smoothLine(stroke, { size, colorAt: (d) => `hsl(${(hue += d * 0.8) % 360}, 95%, 55%)` });
    }
    case 'stars': return stars(stroke, { size });
    case 'eraser': return smoothLine(target, { size: size * 1.6, colorAt: () => '#000', composite: 'destination-out' });
    case 'pen':
    default: return smoothLine(stroke, { size, colorAt: () => color });
  }
}
