// Scanline flood fill ("paint bucket") on a canvas context.
// Fills the connected region matching the tapped pixel, then grows the fill by one pixel
// *underneath* anti-aliased edge pixels so no white halo is left along lines.
function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function floodFill(ctx, x, y, hex, tolerance = 48) {
  const { width: w, height: h } = ctx.canvas;
  x = Math.floor(x); y = Math.floor(y);
  if (x < 0 || y < 0 || x >= w || y >= h) return false;

  const img = ctx.getImageData(0, 0, w, h);
  const px = img.data;
  const [fr, fg, fb] = hexToRgb(hex);
  const s = (y * w + x) * 4;
  const sr = px[s], sg = px[s + 1], sb = px[s + 2], sa = px[s + 3];
  if (sa === 255 && sr === fr && sg === fg && sb === fb) return false;

  const match = (i) => {
    const o = i * 4, a = px[o + 3];
    if (sa < 8) return a <= tolerance; // tapped empty space: fill all near-transparent pixels
    return Math.abs(a - sa) <= tolerance && Math.abs(px[o] - sr) <= tolerance &&
      Math.abs(px[o + 1] - sg) <= tolerance && Math.abs(px[o + 2] - sb) <= tolerance;
  };

  const mask = new Uint8Array(w * h);
  const stack = [x, y];
  while (stack.length) {
    const cy = stack.pop();
    let cx = stack.pop();
    let i = cy * w + cx;
    while (cx > 0 && !mask[i - 1] && match(i - 1)) { cx--; i--; }
    let up = false, down = false;
    while (cx < w && !mask[i] && match(i)) {
      mask[i] = 1;
      if (cy > 0) {
        const ok = !mask[i - w] && match(i - w);
        if (ok && !up) { stack.push(cx, cy - 1); up = true; } else if (!ok) up = false;
      }
      if (cy < h - 1) {
        const ok = !mask[i + w] && match(i + w);
        if (ok && !down) { stack.push(cx, cy + 1); down = true; } else if (!ok) down = false;
      }
      cx++; i++;
    }
  }

  for (let i = 0; i < mask.length; i++) {
    const o = i * 4;
    if (mask[i]) {
      px[o] = fr; px[o + 1] = fg; px[o + 2] = fb; px[o + 3] = 255;
    } else {
      const xx = i % w;
      const edge = (xx > 0 && mask[i - 1] === 1) || (xx < w - 1 && mask[i + 1] === 1) ||
        (i >= w && mask[i - w] === 1) || (i < mask.length - w && mask[i + w] === 1);
      if (edge) { // composite existing pixel over the fill colour
        const a = px[o + 3] / 255;
        px[o] = px[o] * a + fr * (1 - a);
        px[o + 1] = px[o + 1] * a + fg * (1 - a);
        px[o + 2] = px[o + 2] * a + fb * (1 - a);
        px[o + 3] = 255;
      }
    }
  }
  ctx.putImageData(img, 0, 0);
  return true;
}
