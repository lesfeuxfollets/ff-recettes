// Contrôle du contenu publié (content/) : exécution  FF_CODE=… node tests/content-check.mjs
// Vérifie que chaque recette a une provenance connue, un type de plat et un niveau de la liste, et que les adresses des provenances sont sûres.
import fs from 'node:fs';
import { openReader } from '../assets/js/lib/bundle.js';
import { safeUrl } from '../assets/js/lib/db.js';

const code = process.env.FF_CODE;
if (!code) { console.error('FF_CODE manquant'); process.exit(2); }
const dir = new URL('../content/', import.meta.url).pathname;
const man = JSON.parse(fs.readFileSync(dir + 'manifest.json', 'utf8'));
const { data } = await openReader(man, code, async (p) => new Uint8Array(fs.readFileSync(dir + p)));
let fail = 0;
const ok = (c, m) => { console.log((c ? 'OK    ' : 'ÉCHEC ') + m); if (!c) fail++; };
const R = data.recipes, L = data.lists;
const srcs = new Map(L.sources.map((s) => [s.name, s]));
ok(R.every((r) => srcs.has(r.source)), 'chaque recette a une provenance connue (' + R.filter((r) => !srcs.has(r.source)).map((r) => r.title).slice(0, 5).join(', ') + ')');
ok(R.every((r) => L.courses.some((c) => c.name === r.course)), 'chaque recette a un type de plat de la liste');
ok(R.every((r) => L.skills.includes(r.skill)), 'chaque recette a un niveau de la liste (' + R.filter((r) => !L.skills.includes(r.skill)).map((r) => r.title).slice(0, 5).join(', ') + ')');
ok(L.sources.every((s) => s.url && safeUrl(s.url) === s.url), 'adresses des provenances sûres (http/https) et renseignées');
const ff = srcs.get('Recette des Feux Follets');
ok(ff && ff.url === 'https://www.phenylcetonurie.org/', 'provenance « Recette des Feux Follets » → https://www.phenylcetonurie.org/');
ok(srcs.get('Je mange, je me soigne')?.url === 'https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/', 'provenance « Je mange, je me soigne » → page des recettes hypo des Feux Follets');
const book = R.filter((r) => r.source === 'Je mange, je me soigne'), site = R.filter((r) => r.source === 'Recette des Feux Follets');
ok(book.length === 242 && site.length === 669 && R.length === 911, `effectifs : ${site.length} recettes des Feux Follets + ${book.length} du livre = ${R.length}`);
ok(book.every((r) => r.skill), 'les 242 recettes du livre ont un niveau de difficulté');
ok(book.every((r) => r.cover && data.images[r.cover]?.file), 'les 242 recettes du livre ont leur photo');
const cnt = (a, k) => Object.fromEntries([...a.reduce((m, r) => m.set(r[k], (m.get(r[k]) || 0) + 1), new Map())].sort());
console.log('niveaux (livre) :', JSON.stringify(cnt(book, 'skill')), '· niveaux (site) :', JSON.stringify(cnt(site, 'skill')));
process.exit(fail ? 1 : 0);
