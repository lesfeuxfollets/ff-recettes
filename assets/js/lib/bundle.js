// Format du « paquet de contenu » (dossier content/) : tout est chiffré, sauf manifest.json.
//
//  content/manifest.json   enveloppes de clés (code de déblocage + mot de passe admin), numéro de révision
//  content/data.enc        catalogue destiné aux lecteurs (recettes publiées) — clé « lecteur »
//  content/admin.enc       catalogue complet + brouillons + code de déblocage — clé « admin »
//  content/img/*.enc       images (miniature .t.enc et version complète) — clé « lecteur »
//
// Deux clés de contenu aléatoires (lecteur / admin) ; chacune est « enveloppée » par un secret :
// changer le code de déblocage = ré-envelopper la clé lecteur (rapide, rien à re-chiffrer).
import * as C from './crypto.js';
import { readerView, sanitizeDb } from './db.js';

export const FORMAT = 1;

export class BundleError extends Error {
  constructor(code, detail) { super(code + (detail ? ' : ' + detail : '')); this.code = code; }
}

export async function openReader(manifest, code, load) {
  const raw = await C.unwrapRaw(C.normalizeCode(code), manifest.wraps.reader);
  const dekR = await C.importKey(raw, false);
  return openReaderWithKey(manifest, dekR, load);
}

export async function openReaderWithKey(manifest, dekR, load) {
  const data = await C.openJSON(dekR, await load(manifest.files.data));
  return { dekR, data: sanitizeDb(data), revision: manifest.revision };
}

export async function openAdmin(manifest, password, load) {
  const rawA = await C.unwrapRaw(C.normalizePassword(password), manifest.wraps.admin);
  const dekA = await C.importKey(rawA, false);
  const adm = await C.openJSON(dekA, await load(manifest.files.admin));
  return {
    rawDekA: rawA, rawDekR: C.b64.dec(adm.dekR), readerCode: adm.readerCode,
    db: sanitizeDb(adm.db), revision: manifest.revision, wraps: manifest.wraps, images: manifest.images || [],
  };
}

export async function makeWraps({ readerCode, adminPassword, rawDekR, rawDekA, iterations = C.KDF_ITERATIONS }) {
  return {
    reader: await C.wrapRaw(C.normalizeCode(readerCode), rawDekR, iterations),
    admin: await C.wrapRaw(C.normalizePassword(adminPassword), rawDekA, iterations),
  };
}

// pending : Map<idImage, { full?: {bytes, mime, w, h}, thumb?: {bytes, mime, w, h} }>  (images en clair à chiffrer)
// encCache : Map<nomFichier, octets chiffrés> pour les images déjà publiées (réutilisées telles quelles)
export async function createBundle({ db, readerCode, rawDekR, rawDekA, wraps, pending = new Map(), encCache = new Map(), previousRevision = 0 }) {
  const dekR = await C.importKey(rawDekR);
  const dekA = await C.importKey(rawDekA);
  const out = sanitizeDb(structuredClone(db));
  const files = new Map();
  const te = new TextEncoder();

  for (const im of Object.values(out.images)) {
    const p = pending.get(im.id);
    for (const [kind, field] of [['full', 'file'], ['thumb', 'thumb']]) {
      if (p && p[kind]) {
        const { bytes, mime, w, h } = p[kind];
        const name = C.toHex((await C.sha256(bytes)).subarray(0, 10)) + (kind === 'thumb' ? '.t' : '') + '.enc';
        if (!files.has('img/' + name)) files.set('img/' + name, await C.seal(dekR, bytes));
        im[field] = name;
        if (kind === 'full') Object.assign(im, { mime, w, h }); else Object.assign(im, { tmime: mime, tw: w, th: h });
        im.missing = false;
      } else if (im[field]) {
        const bytes = encCache.get(im[field]);
        if (!bytes) throw new BundleError('IMAGE_INTROUVABLE', im[field]);
        files.set('img/' + im[field], bytes);
      }
    }
  }

  const revision = previousRevision + 1;
  files.set('data.enc', await C.sealJSON(dekR, readerView(out), { compress: true }));
  files.set('admin.enc', await C.sealJSON(dekA, { db: out, readerCode, dekR: C.b64.enc(rawDekR) }, { compress: true }));
  const imageNames = [...files.keys()].filter((k) => k.startsWith('img/')).map((k) => k.slice(4)).sort();
  const manifest = {
    format: FORMAT, revision, generated: new Date().toISOString(), wraps,
    files: { data: 'data.enc', admin: 'admin.enc' }, images: imageNames,
  };
  files.set('manifest.json', te.encode(JSON.stringify(manifest, null, 2) + '\n'));
  return { manifest, files, db: out };
}

// Création d'un paquet neuf (nouvelles clés) : utilisé par l'outil en ligne de commande.
export async function initBundle({ db, readerCode, adminPassword, pending, iterations, revision = 1 }) {
  const rawDekR = C.randomBytes(32);
  const rawDekA = C.randomBytes(32);
  const wraps = await makeWraps({ readerCode, adminPassword, rawDekR, rawDekA, iterations });
  return { ...(await createBundle({ db, readerCode, rawDekR, rawDekA, wraps, pending, previousRevision: Math.max(0, revision - 1) })), rawDekR, rawDekA };
}

// Fichiers à (re)téléverser quand seules des modifications ont eu lieu depuis la version déjà publiée.
export function incrementalFiles(files, previousImages = []) {
  const known = new Set(previousImages);
  return new Map([...files].filter(([path]) => !path.startsWith('img/') || !known.has(path.slice(4))));
}
