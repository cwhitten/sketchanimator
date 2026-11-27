// Small DOM helpers: element builder, dialogs, toasts.
export function h(tag, props, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v == null || v === false) continue;
    if (k === 'class') el.className = v;
    else if (k === 'style' && typeof v === 'object') Object.assign(el.style, v);
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2).toLowerCase(), v);
    else if (v === true) el.setAttribute(k, '');
    else el.setAttribute(k, v);
  }
  for (const c of children.flat(Infinity)) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  }
  return el;
}

/**
 * Opens a modal. `content` may be a Node or a function (close) => Node.
 * Returns { result: Promise, close(value) }.
 */
export function openDialog({ title, message, content, actions = [], dismissible = true, wide = false }) {
  let resolve;
  const result = new Promise((r) => { resolve = r; });
  let closed = false;
  const overlay = h('div', { class: 'overlay' });
  const close = (value = null) => {
    if (closed) return;
    closed = true;
    document.removeEventListener('keydown', onKey, true);
    overlay.classList.add('closing');
    setTimeout(() => overlay.remove(), 140);
    resolve(value);
  };
  const onKey = (e) => {
    if (e.key === 'Escape' && dismissible) { e.preventDefault(); close(null); }
  };
  const body = typeof content === 'function' ? content(close) : content;
  const box = h('div', { class: 'dialog' + (wide ? ' wide' : ''), role: 'dialog', 'aria-modal': 'true' },
    title && h('h2', null, title),
    message && h('p', { class: 'dialog-msg' }, message),
    body,
    actions.length > 0 && h('div', { class: 'dialog-actions' },
      actions.map((a) => h('button', {
        class: 'btn ' + (a.kind || ''),
        onclick: () => close(typeof a.value === 'function' ? a.value() : a.value),
      }, a.label))),
  );
  overlay.append(box);
  overlay.addEventListener('pointerdown', (e) => { if (e.target === overlay && dismissible) close(null); });
  document.addEventListener('keydown', onKey, true);
  document.body.append(overlay);
  const focusable = box.querySelector('input, .btn.primary, .btn');
  if (focusable) setTimeout(() => focusable.focus(), 30);
  return { result, close };
}

export const showDialog = (opts) => openDialog(opts).result;

export const confirmDialog = (title, message, yesLabel = 'Yes', kind = 'primary') =>
  showDialog({
    title, message,
    actions: [{ label: 'No', value: false }, { label: yesLabel, value: true, kind }],
  }).then(Boolean);

export function toast(text, ms = 1600) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = h('div', { class: 'toast', role: 'status' }, text);
  document.body.append(t);
  setTimeout(() => t.classList.add('closing'), ms);
  setTimeout(() => t.remove(), ms + 200);
}

/** Like el.replaceChildren but flattens arrays and skips null/false (same rules as h()). */
export function setChildren(el, ...children) {
  el.replaceChildren(...children.flat(Infinity).filter((c) => c != null && c !== false));
}
