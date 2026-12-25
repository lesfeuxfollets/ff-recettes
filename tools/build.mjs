#!/usr/bin/env node
// Génère le dossier content/ (paquet chiffré) à partir d'un catalogue JSON et/ou d'un fichier Excel.
//
//   node tools/build.mjs --from sources/catalogue.json [--xlsx sources/recettes.xlsx] [--images sources/images]
//                        [--out content] [--code "CODE"] [--admin "MOT DE PASSE"] [--revision N]
//
// Sans --code / --admin, des secrets aléatoires sont générés et affichés une seule fois.
import fs from 'node:fs/promises';
import path from 'node:path';
import { initBundle } from '../assets/js/lib/bundle.js';
import { sanitizeDb } from '../assets/js/lib/db.js';
import { importXlsx } from '../assets/js/lib/exchange.js';
import { randomCode } from '../assets/js/lib/crypto.js';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1] && !all[i + 1].startsWith('--') ? all[i + 1] : true]);
  return acc;
}, []));

if (!args.from && !args.xlsx) {
  console.error('Usage : node tools/build.mjs --from catalogue.json [--xlsx recettes.xlsx] [--images dossier] [--out content] [--code ...] [--admin ...]');
  process.exit(1);
}
const MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', gif: 'image/gif', webp: 'image/webp' };
const out = path.resolve(args.out || 'content');

let db = args.from ? JSON.parse(await fs.readFile(args.from, 'utf8')) : { recipes: [], images: {}, lists: {}, settings: {} };
db = sanitizeDb(db);
if (args.xlsx) {
  const res = await importXlsx(db, new Uint8Array(await fs.readFile(args.xlsx)), { mode: args.from ? 'merge' : 'replace' });
  db = res.db;
  console.log(`Excel : ${res.report.added} ajoutée(s), ${res.report.updated} modifiée(s), ${res.report.warnings.length} avertissement(s)`);
  res.report.warnings.slice(0, 10).forEach((w) => console.log('  -', w));
}

// images locales : <id>.<ext> (version complète) et <id>.thumb.<ext> (miniature)
const pending = new Map();
if (args.images) {
  const names = await fs.readdir(args.images);
  for (const id of Object.keys(db.images)) {
    const find = (re) => names.find((n) => re.test(n));
    const esc = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const full = find(new RegExp('^' + esc + '\\.(png|jpe?g|gif|webp)$', 'i'));
    const thumb = find(new RegExp('^' + esc + '\\.thumb\\.(png|jpe?g|gif|webp)$', 'i'));
    if (!full) continue;
    const entry = {};
    const im = db.images[id];
    entry.full = { bytes: new Uint8Array(await fs.readFile(path.join(args.images, full))), mime: MIME[full.split('.').pop().toLowerCase()], w: im.w || null, h: im.h || null };
    if (thumb) entry.thumb = { bytes: new Uint8Array(await fs.readFile(path.join(args.images, thumb))), mime: MIME[thumb.split('.').pop().toLowerCase()], w: null, h: null };
    pending.set(id, entry);
  }
}

const generated = !args.code || !args.admin;
const readerCode = typeof args.code === 'string' ? args.code : randomCode(4, 5);
const adminPassword = typeof args.admin === 'string' ? args.admin : randomCode(3, 5);
const t0 = Date.now();
const bundle = await initBundle({ db, readerCode, adminPassword, pending, iterations: args.iter ? Number(args.iter) : undefined, revision: args.revision ? Number(args.revision) : 1 });

await fs.rm(path.join(out, 'img'), { recursive: true, force: true });
await fs.mkdir(path.join(out, 'img'), { recursive: true });
for (const [rel, bytes] of bundle.files) await fs.writeFile(path.join(out, rel), bytes);

const published = bundle.db.recipes.filter((r) => r.published !== false).length;
console.log(`\nPaquet généré dans ${out} (${((Date.now() - t0) / 1000).toFixed(1)} s)`);
console.log(`  recettes : ${bundle.db.recipes.length} (${published} publiées) · images chiffrées : ${bundle.manifest.images.length} · révision ${bundle.manifest.revision}`);
if (generated) {
  console.log('\n  >>> À NOTER MAINTENANT (non enregistrés ailleurs) <<<');
  if (typeof args.code !== 'string') console.log('  Code de déblocage (adhérents) :', readerCode);
  if (typeof args.admin !== 'string') console.log('  Mot de passe administrateur   :', adminPassword);
}
