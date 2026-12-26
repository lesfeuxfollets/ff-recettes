// Modèle de données du catalogue (partie « contenu ») et utilitaires associés.
import { randomBytes, toHex } from './crypto.js';

export const SCHEMA = 1;

export const DEFAULT_SETTINGS = {
  title: 'Les recettes hypos des Feux Follets',
  subtitle: 'Des recettes pauvres en protéines, testées et validées par l’association.',
  welcome: 'Bienvenue dans l’espace recettes des adhérents. Choisissez un type de plat, un ingrédient, ou lancez une recherche.',
  footer: 'Association Les Feux Follets — www.phenylcetonurie.org',
  disclaimer: 'Les informations de ces fiches sont données à titre indicatif et ne remplacent pas l’avis de votre équipe médicale et de votre diététicien(ne).',
  accent: '#da8f24',
  logo: null,
  header: 'auto',   // « auto » : en-tête masqué quand l'outil est affiché dans Yapla (iframe) ; « always » / « never »
  siteUrl: 'https://www.phenylcetonurie.org',
  phecileUrl: 'https://phecile.fr/',
  phecileLabel: 'Calculer mes parts de Phé avec Phé-cile',
  features: { fullscreen: true, favorites: true, cookMode: true, scaler: true, print: true, share: true, nutrition: true, validated: true, notes: true, gallery: true },
};

export const DEFAULT_SKILLS = ['Débutant', 'Facile', 'Modéré', 'Avancé'];

export function emptyDb() {
  return {
    schema: SCHEMA,
    settings: structuredClone(DEFAULT_SETTINGS),
    lists: { courses: [], skills: [...DEFAULT_SKILLS], sources: [{ name: DEFAULT_SOURCE, url: DEFAULT_SOURCE_URL, credit: '' }] },
    images: {},
    recipes: [],
  };
}

// Adresse web sûre : seules les adresses http(s) sont acceptées (jamais « javascript: » ni « data: »).
export function safeUrl(u) {
  try {
    const x = new URL(String(u || '').trim());
    return x.protocol === 'https:' || x.protocol === 'http:' ? x.href : '';
  } catch { return ''; }
}

// Provenance d'une recette : { name, url, credit } d'après la liste db.lists.sources (une provenance inconnue de la liste reste affichée, sans lien).
export function sourceOf(r, lists) {
  const name = String(r?.source || '').trim();
  if (!name) return null;
  const s = (lists?.sources || []).find((x) => x.name === name);
  return { name, url: s ? safeUrl(s.url) : '', credit: s?.credit || '' };
}

// Acides aminés (mg par portion) en plus de la phénylalanine, pour les valeurs nutritionnelles détaillées.
export const AMINOS = [['val_mg', 'Valine'], ['leu_mg', 'Leucine'], ['met_mg', 'Méthionine'], ['arg_mg', 'Arginine'], ['lys_mg', 'Lysine']];
export const NUTRIENT_KEYS = ['phe_mg', 'protein_g', 'kcal', ...AMINOS.map((a) => a[0])];

export const newImageId = () => 'i' + toHex(randomBytes(5));

// Provenance attribuée par défaut aux nouvelles recettes (l'étiquette d'origine est ainsi toujours présente) ; vide si cette provenance n'existe pas dans la liste.
export const DEFAULT_SOURCE = 'Recette des Feux Follets';
export const DEFAULT_SOURCE_URL = 'https://www.phenylcetonurie.org/';
export const defaultSourceFor = (lists) => ((lists?.sources || []).some((x) => x.name === DEFAULT_SOURCE) ? DEFAULT_SOURCE : '');

export function blankRecipe(db) {
  const now = new Date().toISOString();
  return {
    id: nextRecipeId(db), title: '', intro: '', course: '', skill: '', prep_time: null, cook_time: null, other_time: null,
    servings: null, yield: null, tags: [], validated_by: '', note: '', art: '', source: defaultSourceFor(db?.lists), source_ref: '',
    nutrition: { phe_mg: null, protein_g: null, kcal: null },
    cover: null, gallery: [], ingredients: [{ amount: '', measurement: '', ingredient: '', notes: '' }],
    steps: [{ description: '', image: null }], published: true, date: now, updated: now,
  };
}

export const nextRecipeId = (db) => db.recipes.reduce((m, r) => Math.max(m, Number(r.id) || 0), 0) + 1;

// Ensemble des identifiants d'images utilisés (couvertures, galeries, étapes, logo).
export function usedImageIds(db) {
  const used = new Map();
  const mark = (id, who) => { if (id) used.set(id, (used.get(id) || 0) + 1); };
  for (const r of db.recipes) {
    mark(r.cover);
    (r.gallery || []).forEach(mark);
    (r.steps || []).forEach((s) => mark(s.image));
  }
  mark(db.settings.logo);
  return used;
}

export const cleanTags = (arr) => {
  const seen = new Set();
  const out = [];
  for (const t of arr || []) {
    const v = String(t).trim().replace(/\s+/g, ' ');
    const k = v.toLowerCase();
    if (v && !seen.has(k)) { seen.add(k); out.push(v); }
  }
  return out;
};

// Vérifie / complète un catalogue chargé (tolérance aux anciennes versions et aux champs manquants).
export function sanitizeDb(db) {
  const base = emptyDb();
  db.schema = SCHEMA;
  db.settings = { ...base.settings, ...(db.settings || {}), features: { ...base.settings.features, ...((db.settings || {}).features || {}) } };
  // ancienne adresse de Phécile enregistrée dans d'anciens paquets (avec accent) : remplacée par la bonne
  if (/ph(é|e\u0301|%C3%A9)cile/i.test(db.settings.phecileUrl || '') || /xn--phcile/i.test(db.settings.phecileUrl || '')) db.settings.phecileUrl = DEFAULT_SETTINGS.phecileUrl;
  if (/^Calculer mes parts de Phé avec Phécile$/.test(db.settings.phecileLabel || '')) db.settings.phecileLabel = DEFAULT_SETTINGS.phecileLabel;
  db.lists = { courses: [], skills: [...DEFAULT_SKILLS], sources: [], ...(db.lists || {}) };
  db.lists.sources = (db.lists.sources || []).filter((s) => s && String(s.name || '').trim())
    .map((s) => ({ name: String(s.name).trim(), url: safeUrl(s.url), credit: String(s.credit || '').trim() }));
  db.images = db.images || {};
  db.recipes = (db.recipes || []).map((r) => {
    const o = { ...blankRecipe({ recipes: [] }), ...r, nutrition: { phe_mg: null, protein_g: null, kcal: null, ...(r.nutrition || {}) } };
    if (typeof o.servings === 'number') o.servings = String(o.servings);     // les portions sont du texte (« 4 », « 6 à 8 »)
    return o;
  });
  return db;
}

// Vue destinée aux lecteurs : uniquement les recettes publiées et les images qu'elles utilisent.
export function readerView(db) {
  const recipes = db.recipes.filter((r) => r.published !== false).map((r) => {
    const { published, ...rest } = r;
    return rest;
  });
  const view = { schema: db.schema, settings: db.settings, lists: db.lists, images: {}, recipes };
  const used = usedImageIds({ recipes, settings: db.settings });
  for (const id of used.keys()) if (db.images[id]) view.images[id] = db.images[id];
  return view;
}

// Image de couverture : celle choisie, sinon la première image d'étape, sinon la première photo de la galerie.
export function coverOf(r, images) {
  const ok = (id) => id && (!images || images[id]);
  if (ok(r.cover)) return r.cover;
  const st = (r.steps || []).map((s) => s.image).find(ok);
  if (st) return st;
  return (r.gallery || []).find(ok) || null;
}

// Représentation canonique d'une recette (clés triées, lignes vides retirées, sans date de modification) pour détecter les vrais changements.
export function recipeSignature(r) {
  const c = { ...r, updated: 0 };
  c.ingredients = (r.ingredients || []).filter((i) => i.ingredient || i.amount || i.notes);
  c.steps = (r.steps || []).filter((s) => s.description || s.image);
  // champs vides (null, '') ignorés : un champ absent et un champ vide sont équivalents (anciens catalogues, colonnes Excel absentes)
  return JSON.stringify(c, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).filter(([, x]) => x !== null && x !== '' && x !== undefined).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
}
