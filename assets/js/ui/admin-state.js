// État partagé de l'espace d'administration : catalogue de travail, détection des changements, brouillon automatique.
import { ctx } from './common.js';
import { kvGet, kvSet, kvDel } from '../lib/kv.js';
import { recipeSignature } from '../lib/db.js';

export const A = {
  s: null,              // session : rawDekA, rawDekR, readerCode, revision, wraps, images, password
  db: null,             // catalogue en cours de modification
  baseDb: null,         // catalogue tel que publié (pour repérer les changements)
  encCache: new Map(),  // images déjà publiées (octets chiffrés), pour les réutiliser telles quelles
  pendingMap: new Map(), // images en clair pas encore publiées (même objet que ctx.pending pendant l'administration)
  publishedRevision: 0,
  listeners: new Set(),
};

export function startState(session, db) {
  A.s = session;
  A.db = db;
  A.baseDb = structuredClone(db);
  A.encCache.clear();
  A.publishedRevision = 0;
  A.pendingMap = new Map();
  ctx.db = A.db;
  ctx.pending = A.pendingMap;
}

export function changes() {
  const sig = (db) => new Map(db.recipes.map((r) => [r.id, recipeSignature(r)]));
  const a = sig(A.baseDb), b = sig(A.db);
  const added = [], modified = [], removed = [];
  for (const [id, s] of b) { if (!a.has(id)) added.push(id); else if (a.get(id) !== s) modified.push(id); }
  for (const id of a.keys()) if (!b.has(id)) removed.push(id);
  const settings = JSON.stringify(A.db.settings) !== JSON.stringify(A.baseDb.settings);
  const lists = JSON.stringify(A.db.lists) !== JSON.stringify(A.baseDb.lists);
  const newImages = A.pendingMap.size;
  const imageMeta = JSON.stringify(A.db.images) !== JSON.stringify(A.baseDb.images);
  const secrets = !!A.s.secretsDirty;
  const total = added.length + modified.length + removed.length + (settings ? 1 : 0) + (lists ? 1 : 0) + newImages + (secrets ? 1 : 0) + (imageMeta && !newImages ? 1 : 0);
  return { added, modified, removed, settings, lists, newImages, imageMeta, secrets, total };
}

let timer = null;
export function touch() {
  for (const fn of A.listeners) fn();
  clearTimeout(timer);
  timer = setTimeout(saveDraft, 700);
}

export async function saveDraft() {
  if (!A.s) return;
  await kvSet('draft', {
    baseRevision: A.s.revision, publishedRevision: A.publishedRevision, savedAt: Date.now(),
    db: A.db, pending: [...A.pendingMap.entries()],
  });
}
export const loadDraft = () => kvGet('draft');
export const dropDraft = () => kvDel('draft');

export function restoreDraft(d) {
  A.db = d.db;
  ctx.db = A.db;
  A.pendingMap.clear();
  for (const [id, p] of d.pending || []) A.pendingMap.set(id, p);
  A.publishedRevision = d.publishedRevision || 0;
}

export function resetToPublished() {
  A.db = structuredClone(A.baseDb);
  ctx.db = A.db;
  A.pendingMap.clear();
  touch();
}
