// Échange avec Excel : export / import du catalogue (feuilles : Recettes, Ingrédients, Étapes, Provenances, Aide).
import { writeXlsx, readXlsx } from './xlsx.js';
import { normalize } from './text.js';
import { cleanTags, nextRecipeId, newImageId, recipeSignature, safeUrl, defaultSourceFor, AMINOS } from './db.js';
import { ART, ART_LABELS } from './art.js';

const RECIPE_COLS = [
  ['id', 'ID', 8, ['id']],
  ['title', 'Titre', 34, ['titre', 'nom']],
  ['published', 'Publiée (oui/non)', 12, ['publiee', 'publie', 'visible']],
  ['course', 'Type de plat', 22, ['type de plat', 'type', 'categorie']],
  ['skill', 'Niveau', 12, ['niveau', 'difficulte']],
  ['prep_time', 'Préparation (min)', 12, ['preparation min', 'preparation', 'prep']],
  ['cook_time', 'Cuisson (min)', 12, ['cuisson min', 'cuisson']],
  ['other_time', 'Repos / autre (min)', 12, ['repos autre min', 'repos', 'autre']],
  ['servings', 'Portions', 10, ['portions', 'personnes']],
  ['yield', 'Rendement / matériel', 22, ['rendement materiel', 'rendement', 'materiel']],
  ['tags', 'Étiquettes (séparées par ;)', 36, ['etiquettes separees par', 'etiquettes', 'ingredients cles', 'tags']],
  ['intro', 'Introduction', 50, ['introduction', 'intro', 'description']],
  ['validated_by', 'Validée par', 28, ['validee par', 'valide par']],
  ['note', 'Notes et remerciements', 50, ['notes et remerciements', 'notes']],
  ['source', 'Provenance', 24, ['provenance', 'source']],
  ['source_ref', 'Référence dans la provenance', 16, ['reference dans la provenance', 'reference provenance', 'ref provenance']],
  ['phe_mg', 'Phé (mg/portion)', 12, ['phe mg portion', 'phe']],
  ['protein_g', 'Protéines (g/portion)', 12, ['proteines g portion', 'proteines']],
  ['kcal', 'Énergie (kcal/portion)', 12, ['energie kcal portion', 'energie', 'kcal']],
  ['val_mg', 'Valine (mg/portion)', 12, ['valine mg portion', 'valine']],
  ['leu_mg', 'Leucine (mg/portion)', 12, ['leucine mg portion', 'leucine']],
  ['met_mg', 'Méthionine (mg/portion)', 12, ['methionine mg portion', 'methionine']],
  ['arg_mg', 'Arginine (mg/portion)', 12, ['arginine mg portion', 'arginine']],
  ['lys_mg', 'Lysine (mg/portion)', 12, ['lysine mg portion', 'lysine']],
  ['cover', 'Image de couverture', 30, ['image de couverture', 'couverture']],
  ['gallery', 'Photos supplémentaires (séparées par ;)', 30, ['photos supplementaires separees par', 'photos supplementaires', 'galerie']],
  ['art', 'Illustration (facultatif)', 18, ['illustration facultatif', 'illustration']],
  ['date', 'Date de création', 14, ['date de creation', 'date']],
];
const ING_COLS = [['rid', 'ID recette (ou titre)', 14, ['id recette ou titre', 'id recette', 'recette']], ['order', 'Ordre', 8, ['ordre']], ['amount', 'Quantité', 10, ['quantite']], ['measurement', 'Unité', 12, ['unite']], ['ingredient', 'Ingrédient', 34, ['ingredient']], ['notes', 'Note', 28, ['note', 'notes']]];
const STEP_COLS = [['rid', 'ID recette (ou titre)', 14, ['id recette ou titre', 'id recette', 'recette']], ['order', 'Ordre', 8, ['ordre']], ['description', 'Description', 90, ['description', 'etape']], ['image', 'Image de l’étape', 30, ['image de l etape', 'image']]];

function imageLabeler(db) {
  const counts = {};
  for (const im of Object.values(db.images)) if (im.name) counts[im.name] = (counts[im.name] || 0) + 1;
  return (id) => {
    if (!id) return '';
    const im = db.images[id];
    return im && im.name && counts[im.name] === 1 ? im.name : id;
  };
}

export async function exportXlsx(db) {
  const label = imageLabeler(db);
  const rows = [RECIPE_COLS.map((c) => c[1])];
  const ing = [ING_COLS.map((c) => c[1])];
  const steps = [STEP_COLS.map((c) => c[1])];
  for (const r of db.recipes) {
    const n = r.nutrition || {};
    const v = {
      id: r.id, title: r.title, published: r.published === false ? 'non' : 'oui', course: r.course, skill: r.skill,
      prep_time: r.prep_time, cook_time: r.cook_time, other_time: r.other_time, servings: r.servings, yield: r.yield,
      tags: (r.tags || []).join(' ; '), intro: r.intro, validated_by: r.validated_by, note: r.note, source: r.source, source_ref: r.source_ref,
      phe_mg: n.phe_mg, protein_g: n.protein_g, kcal: n.kcal, val_mg: n.val_mg, leu_mg: n.leu_mg, met_mg: n.met_mg, arg_mg: n.arg_mg, lys_mg: n.lys_mg, cover: label(r.cover), gallery: (r.gallery || []).map(label).join(' ; '), art: r.art ? (ART_LABELS[r.art] || r.art) : '',
      date: r.date ? String(r.date).slice(0, 10) : '',
    };
    rows.push(RECIPE_COLS.map((c) => v[c[0]] ?? ''));
    (r.ingredients || []).forEach((i, k) => ing.push([r.id, k + 1, i.amount, i.measurement, i.ingredient, i.notes]));
    (r.steps || []).forEach((s, k) => steps.push([r.id, k + 1, s.description, label(s.image)]));
  }
  const help = [['Mode d’emploi'],
    ['Feuille « Recettes » : une ligne par recette. Laissez l’ID vide pour ajouter une nouvelle recette.'],
    ['Feuilles « Ingrédients » et « Étapes » : une ligne par ingrédient / étape, rattachée à la recette par son ID (ou par son titre exact pour une nouvelle recette).'],
    ['Provenance : nom d’une provenance de la feuille « Provenances » (ex. un livre) ; l’étiquette de la recette renvoie vers l’adresse indiquée dans cette feuille. Une provenance inconnue est ajoutée à la liste.'],
    ['Valeurs nutritionnelles : Phé, protéines, énergie et autres acides aminés, par portion. Les variantes détaillées issues d’un livre ne figurent pas dans Excel mais sont conservées.'],
    ['Intertitre dans les ingrédients : une ligne dont seul « Ingrédient » est rempli et se termine par deux-points (ex. « Pour la pâte : »).'],
    ['Étiquettes : séparez-les par un point-virgule ( ; ). Publiée : oui ou non (une recette « non » n’est pas visible des adhérents).'],
    ['Images : indiquez le nom de fichier (ou l’identifiant) d’une image de la bibliothèque. Ajoutez ensuite les nouvelles images dans l’espace admin > Images.'],
    ['À l’import, choisissez « Remplacer tout le catalogue » (les recettes absentes du fichier sont retirées) ou « Fusionner » (ajout et mise à jour par ID).']];
  return writeXlsx([
    { name: 'Recettes', rows, widths: RECIPE_COLS.map((c) => c[2]) },
    { name: 'Ingrédients', rows: ing, widths: ING_COLS.map((c) => c[2]) },
    { name: 'Étapes', rows: steps, widths: STEP_COLS.map((c) => c[2]) },
    { name: 'Provenances', rows: [['Nom', 'Adresse de la page', 'Mention affichée sous la recette'], ...(db.lists.sources || []).map((s) => [s.name, s.url, s.credit])], widths: [30, 50, 80] },
    { name: 'Aide', rows: help, widths: [120] },
  ]);
}

const sheetByName = (book, name) => {
  const key = Object.keys(book).find((k) => normalize(k) === normalize(name));
  return key ? book[key] : null;
};

function mapRows(rows, cols) {
  if (!rows || !rows.length) return [];
  const header = rows[0].map((h) => normalize(h));
  const idx = {};
  for (const [key, , , aliases] of cols) {
    const names = aliases.map(normalize);
    let at = header.findIndex((h) => names.includes(h));
    if (at < 0) at = header.findIndex((h) => names.some((a) => h && (h.startsWith(a) || a.startsWith(h))));
    idx[key] = at;
  }
  const out = rows.slice(1).map((r, i) => {
    const o = { _row: i + 2 };
    for (const key of Object.keys(idx)) o[key] = idx[key] >= 0 ? r[idx[key]] ?? null : null;
    return o;
  }).filter((o) => Object.keys(o).some((k) => k !== '_row' && o[k] !== null && o[k] !== ''));
  out.has = new Set(Object.keys(idx).filter((k) => idx[k] >= 0));   // colonnes réellement présentes dans le fichier
  return out;
}

const artFrom = (v) => { const t = normalize(String(v ?? '')); if (!t) return ''; return Object.keys(ART).find((k) => k === t || normalize(ART_LABELS[k]) === t) || ''; };
const str = (v) => (v == null ? '' : String(v).trim());
const int = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? Math.round(n) : null; };
const dec = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : null; };
const yes = (v) => !/^(non|no|n|0|faux|false|masquee?|brouillon)$/i.test(str(v)) ;
const list = (v) => str(v).split(/[;\n]+/).map((x) => x.trim()).filter(Boolean);

// Retourne { db, report }. mode : 'replace' | 'merge'
export async function importXlsx(db, bytes, { mode = 'merge' } = {}) {
  const book = await readXlsx(bytes);
  const recRows = mapRows(sheetByName(book, 'Recettes'), RECIPE_COLS);
  if (!recRows.length) throw new Error('Aucune recette trouvée : la feuille « Recettes » est vide ou absente.');
  const SRC_COLS = [['name', 'Nom', 30, ['nom']], ['url', 'Adresse de la page', 50, ['adresse de la page', 'adresse', 'url', 'lien']], ['credit', 'Mention', 80, ['mention affichee sous la recette', 'mention', 'credit']]];
  const srcRows = sheetByName(book, 'Provenances') ? mapRows(sheetByName(book, 'Provenances'), SRC_COLS) : [];
  const ingRows = mapRows(sheetByName(book, 'Ingrédients'), ING_COLS);
  const stepRows = mapRows(sheetByName(book, 'Étapes'), STEP_COLS);
  const out = structuredClone(db);
  const report = { added: 0, updated: 0, removed: 0, skipped: 0, warnings: [], newImages: [] };

  // résolution d'une référence d'image (identifiant ou nom de fichier)
  const byName = {};
  for (const [id, im] of Object.entries(out.images)) if (im.name) (byName[normalize(im.name)] ||= []).push(id);
  const imageRef = (v) => {
    const s = str(v);
    if (!s) return null;
    if (out.images[s]) return s;
    const hit = byName[normalize(s)];
    if (hit && hit.length === 1) return hit[0];
    const id = newImageId();
    out.images[id] = { id, name: s, file: null, thumb: null, legacy: null, legacyThumb: null, missing: true, alt: '' };
    (byName[normalize(s)] ||= []).push(id);
    report.newImages.push(s);
    return id;
  };

  const key = (rid) => (typeof rid === 'number' ? String(rid) : normalize(rid));
  const ingBy = new Map();
  const stepBy = new Map();
  for (const r of ingRows) { const k = key(r.rid); if (k) (ingBy.get(k) || ingBy.set(k, []).get(k)).push(r); }
  for (const r of stepRows) { const k = key(r.rid); if (k) (stepBy.get(k) || stepBy.set(k, []).get(k)).push(r); }
  const sortRows = (a) => a.slice().sort((x, y) => (int(x.order) ?? x._row) - (int(y.order) ?? y._row));

  const existing = new Map(out.recipes.map((r) => [String(r.id), r]));
  const seen = new Set();
  const result = [];
  let next = nextRecipeId(out);
  for (const row of recRows) {
    const title = str(row.title);
    if (!title) { report.skipped++; report.warnings.push(`Ligne ${row._row} : titre manquant, ignorée.`); continue; }
    let id = int(row.id);
    const isNew = !id || !existing.has(String(id));
    if (!id) id = next++;
    else if (id >= next) next = id + 1;
    if (seen.has(id)) { report.skipped++; report.warnings.push(`Ligne ${row._row} : ID ${id} en double, ignorée.`); continue; }
    seen.add(id);
    const prev = existing.get(String(id));
    const now = new Date().toISOString();
    const ings = sortRows([...(ingBy.get(String(id)) || []), ...(ingBy.get(normalize(title)) || [])])
      .map((r) => ({ amount: str(r.amount), measurement: str(r.measurement), ingredient: str(r.ingredient), notes: str(r.notes) }))
      .filter((i) => i.ingredient || i.amount || i.notes);
    const stps = sortRows([...(stepBy.get(String(id)) || []), ...(stepBy.get(normalize(title)) || [])])
      .map((r) => ({ description: str(r.description), image: imageRef(r.image) }))
      .filter((s) => s.description || s.image);
    if (!ings.length) report.warnings.push(`« ${title} » : aucun ingrédient.`);
    if (!stps.length) report.warnings.push(`« ${title} » : aucune étape.`);
    const has = recRows.has;
    const keepOld = (col, fresh, old) => (has.has(col) || !prev ? fresh : old);   // colonne absente du fichier : on garde la valeur existante
    const nutOld = prev?.nutrition || {};
    const rec = {
      id, title, published: yes(row.published ?? 'oui'),
      course: str(row.course), skill: str(row.skill),
      prep_time: int(row.prep_time), cook_time: int(row.cook_time), other_time: int(row.other_time),
      servings: str(row.servings) || null, yield: str(row.yield) || null,
      tags: cleanTags(list(row.tags)), intro: str(row.intro), validated_by: str(row.validated_by), note: str(row.note),
      source: keepOld('source', str(row.source), prev?.source || '') || (prev ? '' : defaultSourceFor(db.lists)), source_ref: keepOld('source_ref', str(row.source_ref), prev?.source_ref || ''),
      nutrition: {
        ...nutOld, phe_mg: dec(row.phe_mg), protein_g: dec(row.protein_g), kcal: dec(row.kcal),
        ...Object.fromEntries(AMINOS.map(([k]) => [k, keepOld(k, dec(row[k]), nutOld[k] ?? null)])),
      },
      cover: imageRef(row.cover), gallery: list(row.gallery).map(imageRef).filter(Boolean), art: artFrom(row.art),
      ingredients: ings, steps: stps,
      date: prev?.date || (str(row.date) ? new Date(str(row.date)).toISOString() : now), updated: now,
    };
    if (prev && recipeSignature(prev) === recipeSignature(rec)) rec.updated = prev.updated;
    else if (prev) report.updated++;
    if (isNew) report.added++;
    result.push(rec);
  }
  if (mode === 'replace') {
    report.removed = out.recipes.filter((r) => !seen.has(Number(r.id))).length;
    out.recipes = result;
  } else {
    const keep = out.recipes.filter((r) => !seen.has(Number(r.id)));
    out.recipes = [...keep, ...result].sort((a, b) => a.id - b.id);
  }
  // provenances : feuille « Provenances » (ajout / mise à jour par nom) puis ajout automatique des noms cités par les recettes
  out.lists.sources = out.lists.sources || [];
  for (const s of srcRows) {
    const name = str(s.name);
    if (!name) continue;
    const url = str(s.url);
    if (url && !safeUrl(url)) report.warnings.push(`Provenance « ${name} » : adresse invalide (« ${url} »), ignorée.`);
    const cur = out.lists.sources.find((x) => x.name === name);
    const data = { name, url: safeUrl(url), credit: str(s.credit) };
    if (cur) Object.assign(cur, data); else out.lists.sources.push(data);
  }
  for (const r of result) if (r.source && !out.lists.sources.some((s) => s.name === r.source)) out.lists.sources.push({ name: r.source, url: '', credit: '' });
  // listes : ajout automatique des nouveaux types de plat / niveaux
  const courses = new Set(out.lists.courses.map((c) => c.name));
  for (const r of result) if (r.course && !courses.has(r.course)) { out.lists.courses.push({ name: r.course, icon: '' }); courses.add(r.course); }
  for (const r of result) if (r.skill && !out.lists.skills.includes(r.skill)) out.lists.skills.push(r.skill);
  return { db: out, report };
}
