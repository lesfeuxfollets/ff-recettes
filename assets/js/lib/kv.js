// Petit stockage clé/valeur dans IndexedDB (clés de chiffrement non extractables, brouillons de l'admin).
const open = () => new Promise((resolve, reject) => {
  const r = indexedDB.open('ff-recettes', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => resolve(r.result);
  r.onerror = () => reject(r.error);
});
const run = async (mode, fn) => {
  const db = await open();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv', mode);
    const req = fn(tx.objectStore('kv'));
    tx.oncomplete = () => resolve(req?.result);
    tx.onerror = () => reject(tx.error);
  });
};
export const kvGet = (k) => run('readonly', (s) => s.get(k)).catch(() => undefined);
export const kvSet = (k, v) => run('readwrite', (s) => s.put(v, k)).catch(() => undefined);
export const kvDel = (k) => run('readwrite', (s) => s.delete(k)).catch(() => undefined);
