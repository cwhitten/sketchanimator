// Tiny IndexedDB wrapper.
// "projects": project metadata (small). "frames": one record per frame / background drawing,
// so editing one frame never rewrites every other frame's pixels.
const DB_NAME = 'sketchanimator';
const VERSION = 1;
let dbPromise;

function open() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, VERSION);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains('projects')) db.createObjectStore('projects', { keyPath: 'id' });
        if (!db.objectStoreNames.contains('frames')) {
          const s = db.createObjectStore('frames', { keyPath: 'id' });
          s.createIndex('projectId', 'projectId');
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

async function run(stores, mode, fn) {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, mode);
    let result;
    const req = fn(tx);
    if (req) req.onsuccess = () => { result = req.result; };
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error);
  });
}

export async function listProjects() {
  const all = await run('projects', 'readonly', (tx) => tx.objectStore('projects').getAll());
  return all.sort((a, b) => b.updatedAt - a.updatedAt);
}
export const getProject = (id) => run('projects', 'readonly', (tx) => tx.objectStore('projects').get(id));
export const putProject = (p) => run('projects', 'readwrite', (tx) => tx.objectStore('projects').put(p));
export const getFrames = (projectId) =>
  run('frames', 'readonly', (tx) => tx.objectStore('frames').index('projectId').getAll(projectId));
export const putFrame = (rec) => run('frames', 'readwrite', (tx) => tx.objectStore('frames').put(rec));
export const deleteFrame = (id) => run('frames', 'readwrite', (tx) => tx.objectStore('frames').delete(id));

export function deleteProject(id) {
  return run(['projects', 'frames'], 'readwrite', (tx) => {
    tx.objectStore('projects').delete(id);
    const idx = tx.objectStore('frames').index('projectId');
    idx.openKeyCursor(IDBKeyRange.only(id)).onsuccess = (e) => {
      const cur = e.target.result;
      if (cur) { tx.objectStore('frames').delete(cur.primaryKey); cur.continue(); }
    };
  });
}
