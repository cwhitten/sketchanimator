import * as db from './db.js';
import { newProject } from './config.js';
import { renderHome } from './home.js';
import { Editor } from './editor.js';

const homeEl = document.getElementById('home');
const editorEl = document.getElementById('editor');
let editor = null;
let openId = null;

// Hash routing: #/ = home, #/p/<id> = editor. Makes Android's back button work.
async function route() {
  const m = location.hash.match(/^#\/p\/(.+)$/);
  if (m) {
    const id = decodeURIComponent(m[1]);
    if (openId === id) return;
    if (openId) await editor.close();
    editor ??= new Editor(editorEl, { onHome: () => { location.hash = '#/'; } });
    homeEl.hidden = true;
    editorEl.hidden = false;
    openId = id;
    if (!(await editor.open(id))) { openId = null; location.replace('#/'); }
  } else {
    if (openId) { await editor.close(); openId = null; }
    editorEl.hidden = true;
    homeEl.hidden = false;
    await renderHome(homeEl, {
      onOpen: (id) => { location.hash = '#/p/' + encodeURIComponent(id); },
      onCreate: async () => {
        const p = newProject();
        await db.putProject(p);
        navigator.storage?.persist?.(); // ask the browser not to evict the kids' work
        location.hash = '#/p/' + encodeURIComponent(p.id);
      },
    });
  }
}

let chain = Promise.resolve();
const queueRoute = () => { chain = chain.then(route).catch((e) => console.error(e)); };
window.addEventListener('hashchange', queueRoute);
queueRoute();

// Save immediately whenever the app is hidden (home button, app switcher, tab close).
document.addEventListener('visibilitychange', () => {
  if (document.visibilityState === 'hidden' && openId) editor.persistNow();
});

// Stop iOS Safari pinch-zooming the whole UI.
document.addEventListener('gesturestart', (e) => e.preventDefault());

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').catch(console.error));
}
