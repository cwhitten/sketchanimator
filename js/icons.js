// Inline SVG icons (24x24, stroke-based) so they render identically on every device.
const P = {
  home: '<path d="M3 11.5 12 4l9 7.5"/><path d="M5.5 10v10h13V10"/><path d="M10 20v-5h4v5"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  undo: '<path d="M9 14 4 9l5-5"/><path d="M4 9h10.5a5.5 5.5 0 0 1 0 11H11"/>',
  redo: '<path d="m15 14 5-5-5-5"/><path d="M20 9H9.5a5.5 5.5 0 0 0 0 11H13"/>',
  play: '<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>',
  stop: '<rect x="6" y="6" width="12" height="12" rx="2.5" fill="currentColor"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  trash: '<path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/>',
  copy: '<rect x="8" y="8" width="12" height="12" rx="2.5"/><path d="M16 8V5.5A1.5 1.5 0 0 0 14.5 4h-9A1.5 1.5 0 0 0 4 5.5v9A1.5 1.5 0 0 0 5.5 16H8"/>',
  layers: '<path d="m12 3 9 5-9 5-9-5z"/><path d="m3 12.5 9 5 9-5"/><path d="m3 17 9 5 9-5" opacity=".5"/>',
  image: '<rect x="3" y="4" width="18" height="16" rx="2.5"/><circle cx="9" cy="10" r="2"/><path d="m21 16-5-5-9 9"/>',
  share: '<path d="M12 3v12"/><path d="m7 8 5-5 5 5"/><path d="M5 13v6.5A1.5 1.5 0 0 0 6.5 21h11a1.5 1.5 0 0 0 1.5-1.5V13"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="m13.5 6.5 4 4"/>',
  left: '<path d="m14 6-6 6 6 6"/>',
  right: '<path d="m10 6 6 6-6 6"/>',
  clear: '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="m9 9 6 6M15 9l-6 6"/>',
  camera: '<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
  download: '<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 20h14"/>',
  // brushes
  pencil: '<path d="M4 20l1-4.5L16 4.5l3.5 3.5-11 11z" fill="#ffd166"/><path d="M4 20l1-4.5 3.5 3.5z" fill="#3a3046"/><path d="m14 7 3.5 3.5"/>',
  marker: '<path d="m9.5 14.5 7.5-7.5 3 3-7.5 7.5z" fill="#4dabf7"/><path d="m9.5 14.5-1.5 4.5 4.5-1.5" fill="#1864ab"/><path d="M4 21h6" stroke="#1864ab" stroke-width="3"/>',
  crayon: '<path d="m7 17 9.5-9.5 3 3L10 20z" fill="#ff6b6b"/><path d="M7 17 4 20l6 0" fill="#c92a2a"/><path d="m14 10 3 3" stroke="#fff" stroke-width="1.6"/>',
  spray: '<rect x="5" y="10" width="9" height="11" rx="2" fill="#63e6be"/><path d="M7.5 10V7h4v3"/><path d="M11.5 7h2" /><circle cx="17" cy="5" r=".9" fill="currentColor"/><circle cx="20" cy="7" r=".9" fill="currentColor"/><circle cx="18" cy="9.5" r=".9" fill="currentColor"/><circle cx="20.5" cy="3.5" r=".9" fill="currentColor"/>',
  rainbow: '<path d="M2.5 18a9.5 9.5 0 0 1 19 0" stroke="#ff4d4d"/><path d="M5.5 18a6.5 6.5 0 0 1 13 0" stroke="#ffc53d"/><path d="M8.5 18a3.5 3.5 0 0 1 7 0" stroke="#3bc9db"/>',
  star: '<path d="m12 3 2.7 5.6 6.1.8-4.5 4.2 1.1 6.1L12 16.8l-5.4 2.9 1.1-6.1-4.5-4.2 6.1-.8z" fill="#ffd43b"/>',
  bucket: '<path d="m4.5 11 7-7 7.5 7.5-7 7z" fill="#b197fc"/><path d="M4.5 11h14.5"/><path d="M20 15s-2 2.4-2 3.9a2 2 0 0 0 4 0c0-1.5-2-3.9-2-3.9z" fill="#7048e8"/>',
  eraser: '<path d="M8 20h12"/><path d="M4.5 14.5 13.5 5.5a2 2 0 0 1 2.8 0l3.2 3.2a2 2 0 0 1 0 2.8L11 20H8.5z" fill="#ffc9de"/><path d="m9 10 6 6"/>',
};

export function icon(name, cls = '') {
  const span = document.createElement('span');
  span.className = 'icon ' + cls;
  span.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${P[name] || ''}</svg>`;
  return span;
}
