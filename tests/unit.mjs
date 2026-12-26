// Tests unitaires du cœur technique : node --test tests/
import test from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../assets/js/lib/crypto.js';
import { createZip, readZip, crc32 } from '../assets/js/lib/zip.js';
import { writeXlsx, readXlsx } from '../assets/js/lib/xlsx.js';
import { parseQty, formatQty, scaleIngredient, parseServings, normalize, fmtMin, isIngredientHeading } from '../assets/js/lib/text.js';
import { contrast, paletteFor } from '../assets/js/lib/color.js';
import { emptyDb, readerView, blankRecipe, safeUrl, sanitizeDb, sourceOf } from '../assets/js/lib/db.js';
import { initBundle, createBundle, openReader, openAdmin, incrementalFiles } from '../assets/js/lib/bundle.js';
import { exportXlsx, importXlsx } from '../assets/js/lib/exchange.js';

const ITER = 2000; // rapide pour les tests

test('chiffrement : aller-retour, mauvaise clé, compression', async () => {
  const k = await C.newKey();
  const plain = new TextEncoder().encode('Crème pâtissière — é'.repeat(200));
  for (const compress of [false, true]) {
    const sealed = await C.seal(k, plain, { compress });
    assert.deepEqual(await C.open(k, sealed), plain);
    if (compress) assert.ok(sealed.length < plain.length);
    const bad = await C.newKey();
    await assert.rejects(C.open(bad, sealed), { code: 'BAD_KEY' });
    const tampered = sealed.slice(); tampered[tampered.length - 1] ^= 1;
    await assert.rejects(C.open(k, tampered), { code: 'BAD_KEY' });
  }
});

test('enveloppe de clé : bon / mauvais secret, code tolérant', async () => {
  const raw = C.randomBytes(32);
  const w = await C.wrapRaw(C.normalizeCode('abcde-fghjk'), raw, ITER);
  assert.deepEqual(await C.unwrapRaw(C.normalizeCode('ABCDE FGHJK'), w), raw);
  await assert.rejects(C.unwrapRaw(C.normalizeCode('ABCDE-FGHJX'), w), { code: 'BAD_SECRET' });
  assert.match(C.randomCode(), /^([A-Z2-9]{5}-){3}[A-Z2-9]{5}$/);
});

test('zip : aller-retour + compatibilité avec python zipfile', async () => {
  const entries = [
    { name: 'a.txt', data: new TextEncoder().encode('bonjour '.repeat(500)) },
    { name: 'img/b.enc', data: C.randomBytes(1000), compress: false },
    { name: 'é/ü.json', data: new TextEncoder().encode('{}') },
  ];
  const z = await createZip(entries);
  const back = await readZip(z);
  for (const e of entries) assert.deepEqual(back.get(e.name), e.data);
  assert.equal(crc32(new TextEncoder().encode('123456789')), 0xcbf43926);
  const fs = await import('node:fs');
  fs.writeFileSync('/tmp/ff-test.zip', z);
});

test('xlsx : aller-retour (accents, retours à la ligne, nombres, vide)', async () => {
  const rows = [['A', 'B', 'C'], ['é & <x>', 12.5, 'ligne1\nligne2'], [null, null, 'seul'], ['', true, 'z']];
  const x = await writeXlsx([{ name: 'Recettes', rows, widths: [10, 10, 10] }, { name: 'Autre', rows: [['x'], ['y']] }]);
  const book = await readXlsx(x);
  assert.deepEqual(Object.keys(book), ['Recettes', 'Autre']);
  assert.equal(book.Recettes[1][0], 'é & <x>');
  assert.equal(book.Recettes[1][1], 12.5);
  assert.equal(book.Recettes[1][2], 'ligne1\nligne2');
  assert.equal(book.Recettes[2][2], 'seul');
  assert.equal(book.Recettes[3][1], true);
  const fs = await import('node:fs');
  fs.writeFileSync('/tmp/ff-test.xlsx', x);
});

test('quantités : analyse, mise à l’échelle et formatage', () => {
  assert.equal(parseQty('1/2'), 0.5); assert.equal(parseQty('1 1/2'), 1.5); assert.equal(parseQty('2,5'), 2.5);
  assert.equal(parseQty('½'), 0.5); assert.equal(parseQty('2-3'), null); assert.equal(parseQty('qs'), null); assert.equal(parseQty(''), null);
  assert.equal(formatQty(0.5), '½'); assert.equal(formatQty(1.5), '1 ½'); assert.equal(formatQty(250), '250'); assert.equal(formatQty(2.25), '¼'.length ? '2 ¼' : '');
  assert.equal(formatQty(12.34), '12,3'); assert.equal(formatQty(0.07), '0,07');
  assert.deepEqual(scaleIngredient({ amount: '200', measurement: 'g' }, 1.5), { amount: '300', measurement: 'g', scaled: true });
  assert.deepEqual(scaleIngredient({ amount: '1', measurement: 'pincée' }, 3), { amount: '3', measurement: 'pincées', scaled: true });
  assert.equal(scaleIngredient({ amount: 'qs', measurement: '' }, 2).scaled, false);
  assert.equal(parseServings('15/20'), 15); assert.equal(parseServings(null), null); assert.equal(parseServings('4'), 4);
  assert.equal(normalize('Crème brûlée à l’œuf'), 'creme brulee a l oeuf'); assert.equal(fmtMin(95), '1 h 35'); assert.equal(fmtMin(60), '1 h');
});

test('couleurs : palette accessible à partir de #da8f24', () => {
  const p = paletteFor('#da8f24');
  assert.ok(contrast(p.accent, p.accentInk) >= 4.5, 'texte sur bouton de marque');
  assert.ok(contrast(p.accentStrong, '#ffffff') >= 4.5, 'accent en texte sur fond clair');
  assert.equal(p.accentStrongDark, undefined, 'plus de palette sombre');
});

function sampleDb() {
  const db = emptyDb();
  db.lists.courses.push({ name: 'Plat', icon: '' });
  db.images.i1 = { id: 'i1', name: 'a.png', file: null, thumb: null, legacy: null };
  const a = { ...blankRecipe(db), id: 1, title: 'Tarte aux pommes', course: 'Plat', skill: 'Facile', tags: ['pomme', 'sucre'], published: true,
    ingredients: [{ amount: '2', measurement: 'pommes', ingredient: 'pommes', notes: '' }], steps: [{ description: 'Cuire.', image: 'i1' }], cover: 'i1' };
  const b = { ...blankRecipe(db), id: 2, title: 'Brouillon secret', published: false, steps: [] };
  db.recipes.push(a, b);
  return db;
}

test('paquet de contenu : lecteur ≠ admin, brouillons invisibles, révocation de code, incrémental', async () => {
  const db = sampleDb();
  const pending = new Map([['i1', { full: { bytes: C.randomBytes(300), mime: 'image/png', w: 10, h: 10 }, thumb: { bytes: C.randomBytes(100), mime: 'image/png', w: 5, h: 5 } }]]);
  const b = await initBundle({ db, readerCode: 'AAAAA-BBBBB', adminPassword: 'Mot de passe admin ✓', pending, iterations: ITER });
  assert.equal(b.manifest.revision, 1);
  assert.ok([...b.files.keys()].some((k) => k.startsWith('img/') && k.endsWith('.t.enc')));
  const load = async (p) => b.files.get(p);
  const man = JSON.parse(new TextDecoder().decode(b.files.get('manifest.json')));
  // le lecteur ne voit que les recettes publiées
  const r = await openReader(man, 'aaaaa bbbbb', load);
  assert.equal(r.data.recipes.length, 1);
  assert.ok(!JSON.stringify(r.data).includes('Brouillon secret'));
  await assert.rejects(openReader(man, 'AAAAA-BBBBX', load), { code: 'BAD_SECRET' });
  // le code lecteur n'ouvre pas l'admin, l'admin ne s'ouvre qu'avec son mot de passe
  await assert.rejects(openAdmin(man, 'AAAAA-BBBBB', load), { code: 'BAD_SECRET' });
  const a = await openAdmin(man, 'Mot de passe admin ✓', load);
  assert.equal(a.db.recipes.length, 2);
  assert.equal(a.readerCode, 'AAAAA-BBBBB');
  // image : déchiffrable avec la clé lecteur
  const name = a.db.images.i1.file;
  const plain = await C.open(r.dekR, b.files.get('img/' + name));
  assert.equal(plain.length, 300);
  // changement de code (ré-enveloppe seulement) : même clé de contenu, anciens fichiers toujours lisibles
  const encCache = new Map([...b.files].filter(([k]) => k.startsWith('img/')).map(([k, v]) => [k.slice(4), v]));
  const wraps = { ...a.wraps, reader: await C.wrapRaw(C.normalizeCode('NEW11-NEW22'), a.rawDekR, ITER) };
  const b2 = await createBundle({ db: a.db, readerCode: 'NEW11-NEW22', rawDekR: a.rawDekR, rawDekA: a.rawDekA, wraps, encCache, previousRevision: a.revision });
  assert.equal(b2.manifest.revision, 2);
  const man2 = JSON.parse(new TextDecoder().decode(b2.files.get('manifest.json')));
  await assert.rejects(openReader(man2, 'AAAAA-BBBBB', async (p) => b2.files.get(p)), { code: 'BAD_SECRET' });
  assert.equal((await openReader(man2, 'NEW11-NEW22', async (p) => b2.files.get(p))).data.recipes.length, 1);
  // paquet incrémental : les images déjà publiées ne sont pas renvoyées
  const inc = incrementalFiles(b2.files, man2.images);
  assert.ok([...inc.keys()].every((k) => !k.startsWith('img/')));
  assert.ok(inc.has('manifest.json') && inc.has('data.enc') && inc.has('admin.enc'));
});

test('Excel : export puis import (remplacer / fusionner), nouvelle recette liée par son titre', async () => {
  const db = sampleDb();
  const x = await exportXlsx(db);
  const same = await importXlsx(db, x, { mode: 'replace' });
  assert.equal(same.db.recipes.length, 2);
  assert.equal(same.db.recipes[0].title, 'Tarte aux pommes');
  assert.equal(same.db.recipes[0].ingredients[0].ingredient, 'pommes');
  assert.equal(same.db.recipes[0].cover, 'i1');
  assert.equal(same.db.recipes[1].published, false);
  assert.equal(same.report.updated, 0);
  // édition « Excel » : nouvelle recette (ID vide) rattachée par son titre
  const book = await readXlsx(x);
  book['Recettes'].push([null, 'Soupe express', 'oui', 'Soupe', 'Facile', 5, 10, null, '4', null, 'carotte ; sel']);
  book['Ingrédients'].push(['Soupe express', 1, '300', 'g', 'carottes', '']);
  book['Étapes'].push(['Soupe express', 1, 'Mixer.', 'photo-nouvelle.jpg']);
  const x2 = await writeXlsx(Object.entries(book).map(([name, rows]) => ({ name, rows })));
  const merged = await importXlsx(db, x2, { mode: 'merge' });
  const s = merged.db.recipes.find((r) => r.title === 'Soupe express');
  assert.ok(s && s.id === 3 && s.tags.length === 2 && s.ingredients.length === 1 && s.steps.length === 1);
  assert.deepEqual(merged.report.newImages, ['photo-nouvelle.jpg']);
  assert.ok(merged.db.lists.courses.some((c) => c.name === 'Soupe'));
  assert.equal(merged.report.added, 1);
  const replaced = await importXlsx(db, x2, { mode: 'replace' });
  assert.equal(replaced.report.removed, 0);
});

import { parseIngredientLine, parseSteps } from '../assets/js/lib/paste.js';
test('collage rapide : lignes d’ingrédients et étapes', () => {
  assert.deepEqual(parseIngredientLine('250 g de farine'), { amount: '250', measurement: 'g', ingredient: 'farine', notes: '' });
  assert.deepEqual(parseIngredientLine('- 1 pincée de sel'), { amount: '1', measurement: 'pincée', ingredient: 'sel', notes: '' });
  assert.deepEqual(parseIngredientLine('3 pommes de terre (allongées)'), { amount: '3', measurement: '', ingredient: 'pommes de terre', notes: 'allongées' });
  assert.deepEqual(parseIngredientLine('1/2 cuillère à soupe d’huile'), { amount: '1/2', measurement: 'cuillère à soupe', ingredient: 'huile', notes: '' });
  assert.deepEqual(parseIngredientLine('1 1/2 càc de curcuma'), { amount: '1 1/2', measurement: 'càc', ingredient: 'curcuma', notes: '' });
  assert.deepEqual(parseIngredientLine('sel, poivre'), { amount: '', measurement: '', ingredient: 'sel, poivre', notes: '' });
  assert.equal(parseIngredientLine('   '), null);
  assert.deepEqual(parseSteps('1. Couper.\n2. Cuire\nà feu doux.\n3. Servir.'), ['Couper.', 'Cuire\nà feu doux.', 'Servir.']);
  assert.deepEqual(parseSteps('Couper.\n\nCuire.'), ['Couper.', 'Cuire.']);
  assert.deepEqual(parseSteps('Couper\nCuire'), ['Couper', 'Cuire']);
});

import { artKey, legacyArtKey, ART, ART_LABELS, ART_KEYS, artKeyForCourse } from '../assets/js/lib/art.js';
import { describeComposed, renderComposed, parseComposed, vesselOf, VESSELS, FOODS } from '../assets/js/lib/compose.js';
test('illustrations génériques : toutes décrites, et choix de repli cohérent', () => {
  assert.ok(ART_KEYS.length >= 30);
  for (const k of ART_KEYS) assert.ok(ART_LABELS[k], 'libellé manquant : ' + k);
  const lists = { courses: [{ name: 'Soupe', icon: '' }, { name: 'Plat', icon: '' }, { name: 'Boisson', icon: '' }, { name: 'Pâte et Pain', icon: '' }, { name: 'Purs fruits', icon: '' }, { name: 'Légumes', icon: '' }, { name: 'Glace', icon: '' }, { name: 'Biscuits, bouchées', icon: '' }, { name: 'Sauce', icon: '' }] };
  const k = (title, course = '', extra = {}) => legacyArtKey({ title, course, tags: [], ...extra }, lists);
  assert.equal(k('Soupe de carottes', 'Soupe'), 'soupe');
  assert.equal(k('Gratin de pommes de terre', 'Plat'), 'gratin');
  assert.equal(k('Spaguettis frites', 'Plat'), 'pates');
  assert.equal(k('Recette mystère', ''), 'plat');
  assert.equal(k('Soupe', 'Soupe', { art: 'glace' }), 'glace');     // choix manuel
  assert.equal(artKey({ title: 'Soupe', course: 'Soupe' }, { courses: [{ name: 'Soupe', icon: 'pain' }] }), 'pain'); // illustration imposée au type de plat
  assert.equal(artKey({ title: 'Soupe', course: 'Soupe', art: 'glace' }, lists), 'glace');
  assert.equal(artKeyForCourse('Gâteau d\'anniversaire', lists), 'gateau');
});

test('illustrations composées : contenant et ingrédients propres à chaque recette', () => {
  const R = (title, course, ings = [], id = 1) => ({ id, title, course, ingredients: ings.map((i) => ({ amount: '', measurement: '', ingredient: i, notes: '' })) });
  const lists = { courses: [] };
  assert.match(artKey(R('Crème de carottes', 'Soupe', ['carottes', 'oignon']), lists), /^c:soupe\|carotte,oignon\|/);
  assert.equal(vesselOf(R('Spaguettis frites', 'Plat')), 'pates');
  assert.equal(vesselOf(R('Tarte tatin aux pommes', 'Tartes, crumble')), 'tarte');
  assert.equal(vesselOf(R('Gratin dauphinois', 'Plat')), 'gratin');
  assert.equal(vesselOf(R('Milk-shake fraise/banane', 'Boisson')), 'verre');
  assert.equal(vesselOf(R('Mini flans 4 saveurs', 'Entrée')), 'ramequin');
  assert.equal(vesselOf(R('Courgettes farcies', 'Plat')), 'farci');
  assert.equal(vesselOf(R('Pâte à tartiner à l’avocat', 'Sauce')), 'tartinade');
  assert.equal(vesselOf(R('Sauce moutarde', 'Sauce')), 'sauce');
  assert.equal(vesselOf(R('Muffins salés', 'Apéritif')), 'muffin');
  assert.equal(vesselOf(R('Croissants au beurre', 'Pâte et Pain')), 'viennoiserie');
  assert.equal(vesselOf(R('Recette mystère', '')), 'assiette');
  // le choix manuel reste prioritaire
  assert.equal(artKey({ ...R('Crème de carottes', 'Soupe'), art: 'pain' }, lists), 'pain');
  // ingrédients : l'ordre de la liste et le titre comptent, le sel / l'huile / la farine sont ignorés
  const d = parseComposed(describeComposed(R('Gâteau aux pommes', 'Gâteaux et galettes', ['farine', 'sucre', 'pommes', 'beurre', 'cannelle'])));
  assert.deepEqual(d.foods, ['pomme']);
  // une pomme de terre n'est pas une pomme
  assert.deepEqual(parseComposed(describeComposed(R('Gratin', 'Plat', ['pommes de terre', 'crème']))).foods, ['pomme_de_terre']);
  // deux recettes de même type n'ont pas la même illustration (graine propre à chaque recette)
  const a = describeComposed(R('Soupe de carottes', 'Soupe', ['carottes'], 11)), b = describeComposed(R('Soupe de carottes', 'Soupe', ['carottes'], 12));
  assert.notEqual(a, b);
  assert.notEqual(renderComposed(a), renderComposed(b));
  assert.equal(renderComposed(a), renderComposed(a));              // déterministe
});

test('illustrations composées : tous les contenants et tous les aliments produisent un SVG bien formé', () => {
  const ok = (m) => { assert.ok(m.length > 100); assert.ok(!/NaN|undefined|\[object/.test(m), 'valeur invalide dans le dessin : ' + m.match(/.{20}(NaN|undefined|\[object).{20}/)); const open = (m.match(/<(?!\/|!)[a-zA-Z]+/g) || []).length, close = (m.match(/<\/[a-zA-Z]+>/g) || []).length, self = (m.match(/\/>/g) || []).length; assert.equal(open, close + self, 'balises déséquilibrées'); };
  for (const v of VESSELS) for (const foods of [[], ['carotte'], ['pomme', 'fraise', 'chocolat'], Object.keys(FOODS).slice(0, 3)]) ok(renderComposed(`${v}|${foods.join(',')}|1a2b3c4d|sweet,savory,cream,taboule,poached`));
  for (const f of Object.keys(FOODS)) ok(renderComposed(`salade|${f}|00000001|`));
});

test('provenance : adresses sûres, intertitres d’ingrédients, aller-retour Excel (provenance, acides aminés, variantes)', async () => {
  assert.equal(safeUrl('https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/'), 'https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/');
  assert.equal(safeUrl('javascript:alert(1)'), '');
  assert.equal(safeUrl('data:text/html,<b>x</b>'), '');
  assert.equal(safeUrl('  '), '');
  assert.ok(isIngredientHeading({ amount: '', measurement: '', notes: '', ingredient: 'Recette de base : Meringues :' }));
  assert.ok(!isIngredientHeading({ amount: '2', measurement: '', notes: '', ingredient: 'oeufs :' }));
  assert.ok(!isIngredientHeading({ amount: '', measurement: '', notes: '', ingredient: 'sel, poivre' }));

  const db = sampleDb();
  db.lists.sources.push({ name: 'Je mange, je me soigne', url: 'https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/', credit: 'Recette extraite du guide.' }, { name: 'Autre livre', url: '', credit: '' });
  Object.assign(db.recipes[0], { source: 'Je mange, je me soigne', source_ref: 'p. 76', servings: '4',
    nutrition: { phe_mg: 60, protein_g: 1.5, kcal: 110, val_mg: 80, leu_mg: 95, met_mg: 25, arg_mg: 95, lys_mg: 100, per: 'portion',
      variants: [{ label: 'avec crème fraîche', phe_mg: 60, protein_g: 1.5, kcal: 110 }, { label: 'sans crème fraîche', phe_mg: 45, protein_g: 1.5, kcal: 85 }] } });
  const x = await exportXlsx(db);
  const back = await importXlsx(db, x, { mode: 'replace' });
  const r = back.db.recipes[0];
  assert.equal(back.report.updated, 0);
  assert.equal(r.source, 'Je mange, je me soigne');
  assert.equal(r.source_ref, 'p. 76');
  assert.equal(r.nutrition.val_mg, 80);
  assert.equal(r.nutrition.lys_mg, 100);
  assert.equal(r.nutrition.variants.length, 2);
  assert.equal(r.nutrition.variants[1].label, 'sans crème fraîche');
  assert.equal(back.db.lists.sources.length, 3);
  assert.equal(back.db.lists.sources[1].url, 'https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/');
  assert.equal(back.db.lists.sources[1].credit, 'Recette extraite du guide.');
  // l'étiquette d'origine est toujours présente : « Recette des Feux Follets » (www.phenylcetonurie.org) par défaut pour toute nouvelle recette
  assert.equal(back.db.lists.sources[0].name, 'Recette des Feux Follets');
  assert.equal(back.db.lists.sources[0].url, 'https://www.phenylcetonurie.org/');
  assert.equal(blankRecipe(db).source, 'Recette des Feux Follets');
  assert.equal(blankRecipe({ recipes: [] }).source, '');
  assert.equal(sourceOf(r, back.db.lists).name, 'Je mange, je me soigne');
  assert.equal(sourceOf({ source: '' }, back.db.lists), null);
  // une nouvelle ligne Excel sans provenance reçoit l'étiquette d'origine ; une recette existante n'est pas modifiée
  const withNew = await readXlsx(x);
  const hdr = withNew['Recettes'][0], row = withNew['Recettes'][1].slice();
  row[hdr.indexOf('ID')] = ''; row[hdr.indexOf('Titre')] = 'Recette ajoutée dans Excel'; row[hdr.indexOf('Provenance')] = ''; row[hdr.indexOf('Référence dans la provenance')] = '';
  withNew['Recettes'].push(row);
  const added = await importXlsx(db, await writeXlsx(Object.entries(withNew).map(([name, rows]) => ({ name, rows }))), { mode: 'replace' });
  assert.equal(added.db.recipes.find((r) => r.title === 'Recette ajoutée dans Excel')?.source, 'Recette des Feux Follets');
  // une provenance inconnue du fichier Excel est ajoutée à la liste ; une adresse non sûre est supprimée
  const book = await readXlsx(x);
  book['Recettes'][1][book['Recettes'][0].indexOf('Provenance')] = 'Nouveau livre';
  book['Provenances'].push(['Site piégé', 'javascript:alert(1)', '']);
  const back2 = await importXlsx(db, await writeXlsx(Object.entries(book).map(([name, rows]) => ({ name, rows }))), { mode: 'replace' });
  assert.ok(back2.db.lists.sources.some((s) => s.name === 'Nouveau livre'));
  assert.equal(back2.db.lists.sources.find((s) => s.name === 'Site piégé')?.url ?? '', '');
  // portions numériques (anciens catalogues) ramenées à du texte
  assert.equal(sanitizeDb({ recipes: [{ id: 9, title: 'x', servings: 6 }] }).recipes[0].servings, '6');
});
