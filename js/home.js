import * as db from './db.js';
import { icon } from './icons.js';
import { h, confirmDialog, setChildren } from './ui.js';

// Chrome/Edge/Android: capture the install prompt so we can offer our own button.
let installPrompt = null;
let rerender = null;
window.addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); installPrompt = e; rerender?.(); });
window.addEventListener('appinstalled', () => { installPrompt = null; rerender?.(); });

const isStandalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
const isIOS = () => /iphone|ipad|ipod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);

export async function renderHome(root, { onOpen, onCreate }) {
  rerender = () => renderHome(root, { onOpen, onCreate });
  const projects = await db.listProjects();

  const installBtn = installPrompt && h('button', { class: 'pill', onclick: async () => {
    installPrompt.prompt();
    await installPrompt.userChoice;
    installPrompt = null;
    rerender();
  } }, icon('download', 'small'), ' Install app');
  const iosHint = !installPrompt && isIOS() && !isStandalone() &&
    h('div', { class: 'ios-hint' }, 'To install: tap Share, then “Add to Home Screen”.');

  const cards = projects.map((p) => h('div', { class: 'card' },
    h('button', { class: 'card-open', onclick: () => onOpen(p.id), 'aria-label': `Open ${p.name}` },
      p.thumb ? h('img', { src: p.thumb, alt: '' }) : h('div', { class: 'thumb-blank' }),
      h('div', { class: 'card-name' }, p.name),
      h('div', { class: 'card-meta' }, `${p.frames.length} frame${p.frames.length === 1 ? '' : 's'}`)),
    h('button', { class: 'card-del', 'aria-label': `Delete ${p.name}`, onclick: async () => {
      if (await confirmDialog(`Delete “${p.name}”?`, 'It will be gone forever!', 'Delete', 'danger')) {
        await db.deleteProject(p.id);
        rerender();
      }
    } }, icon('trash', 'small')),
  ));

  setChildren(root,
    h('header', { class: 'home-header' },
      h('img', { class: 'logo', src: 'icons/icon.svg', alt: '' }),
      h('h1', null, 'Sketch Animator'),
      h('span', { class: 'grow' }),
      installBtn),
    iosHint,
    h('section', { class: 'gallery' },
      h('button', { class: 'new-card', onclick: onCreate, 'aria-label': 'New animation' },
        h('span', { class: 'plus' }, icon('plus')), 'New animation'),
      cards),
    projects.length === 0 && h('p', { class: 'empty-hint' }, 'Tap the big + to make your first animation! ✏️'),
  );
}
