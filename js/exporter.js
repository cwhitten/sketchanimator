// Records the animation (background + frames) to a video file with MediaRecorder.
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export function videoSupported() {
  return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && !!pickMime();
}

function pickMime() {
  if (typeof MediaRecorder === 'undefined') return null;
  return ['video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
    .find((t) => MediaRecorder.isTypeSupported(t)) || null;
}

/** frames: Array<ImageBitmap|null>; background: canvas already composited. */
export async function recordVideo({ frames, background, fps, width, height, onProgress }) {
  const mime = pickMime();
  if (!mime) throw new Error('Video recording not supported');
  const canvas = document.createElement('canvas');
  canvas.width = width; canvas.height = height;
  const ctx = canvas.getContext('2d');
  const draw = (i) => {
    ctx.drawImage(background, 0, 0);
    if (frames[i]) ctx.drawImage(frames[i], 0, 0);
  };
  draw(0);
  const stream = canvas.captureStream(fps);
  const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 5_000_000 });
  const chunks = [];
  rec.ondataavailable = (e) => { if (e.data.size) chunks.push(e.data); };
  const stopped = new Promise((r) => { rec.onstop = r; });
  rec.start(250);
  // Loop short animations so the video lasts at least ~3 seconds.
  const loops = Math.max(1, Math.ceil((3 * fps) / frames.length));
  const total = frames.length * loops;
  const start = performance.now();
  for (let n = 0; n < total; n++) {
    draw(n % frames.length);
    onProgress?.((n + 1) / total);
    const wait = start + ((n + 1) * 1000) / fps - performance.now();
    await sleep(Math.max(0, wait));
  }
  rec.stop();
  await stopped;
  stream.getTracks().forEach((t) => t.stop());
  return new Blob(chunks, { type: mime.split(';')[0] });
}

export async function shareOrDownload(blob, baseName) {
  const ext = blob.type.includes('mp4') ? 'mp4' : 'webm';
  const name = `${baseName.replace(/[^\w\- ]+/g, '').trim() || 'animation'}.${ext}`;
  const file = new File([blob], name, { type: blob.type });
  if (navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: baseName }); return 'shared'; }
    catch (e) { if (e.name === 'AbortError') return 'cancelled'; }
  }
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
  return 'downloaded';
}
