#!/usr/bin/env node
// Télécharge sur votre ordinateur les images de l'ancien site WordPress référencées par le catalogue.
//
//   node tools/rapatrier-images.mjs --db sources/catalogue.json --out sources/images
//
// Les fichiers sont nommés <id>.<ext> (version complète) et <id>.thumb.<ext> (miniature).
// Relancez ensuite tools/build.mjs avec --images sources/images pour les chiffrer dans le paquet.
import fs from 'node:fs/promises';
import path from 'node:path';

const args = Object.fromEntries(process.argv.slice(2).reduce((acc, a, i, all) => {
  if (a.startsWith('--')) acc.push([a.slice(2), all[i + 1]]);
  return acc;
}, []));
if (!args.db || !args.out) { console.error('Usage : node tools/rapatrier-images.mjs --db catalogue.json --out dossier'); process.exit(1); }

const db = JSON.parse(await fs.readFile(args.db, 'utf8'));
await fs.mkdir(args.out, { recursive: true });
const jobs = [];
for (const [id, im] of Object.entries(db.images || {})) {
  if (im.file) continue;
  if (im.legacy) jobs.push({ id, url: im.legacy, name: id });
  if (im.legacyThumb) jobs.push({ id, url: im.legacyThumb, name: id + '.thumb' });
}
const exts = /\.(png|jpe?g|gif|webp)(\?.*)?$/i;
let done = 0, skipped = 0;
const failures = [];
async function run(job) {
  const ext = (exts.exec(job.url) || [, 'jpg'])[1].toLowerCase();
  const file = path.join(args.out, `${job.name}.${ext}`);
  try { await fs.access(file); skipped++; return; } catch {}
  try {
    const res = await fetch(encodeURI(decodeURI(job.url)));
    if (!res.ok) throw new Error('HTTP ' + res.status);
    await fs.writeFile(file, new Uint8Array(await res.arrayBuffer()));
    done++;
  } catch (e) { failures.push(`${job.url} → ${e.message}`); }
}
const queue = jobs.slice();
await Promise.all(Array.from({ length: 6 }, async () => { while (queue.length) await run(queue.shift()); }));
console.log(`${done} image(s) téléchargée(s), ${skipped} déjà présente(s), ${failures.length} échec(s) sur ${jobs.length}.`);
failures.forEach((f) => console.log('  ÉCHEC', f));
process.exit(failures.length ? 2 : 0);
