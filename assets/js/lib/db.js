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
  siteUrl: 'https://www.phenylcetonurie.org',
  phecileUrl: 'https://phécile.fr',
  phecileLabel: 'Calculer mes parts de Phé avec Phécile',
  features: { favorites: true, cookMode: true, scaler: true, print: true, share: true, nutrition: true, validated: true, notes: true, gallery: true },
};

export const DEFAULT_SKILLS = ['Débutant', 'Facile', 'Modéré', 'Avancé'];

export function emptyDb() {
  return {
    schema: SCHEMA,
    settings: structuredClone(DEFAULT_SETTINGS),
    lists: { courses: [], skills: [...DEFAULT_SKILLS] },
    images: {},
    recipes: [],
  };
}

export const newImageId = () => 'i' + toHex(randomBytes(5));

export function blankRecipe(db) {
  const now = new Date().toISOString();
  return {
    id: nextRecipeId(db), title: '', intro: '', course: '', skill: '', prep_time: null, cook_time: null, other_time: null,
    servings: null, yield: null, tags: [], validated_by: '', note: '',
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
  db.lists = { courses: [], skills: [...DEFAULT_SKILLS], ...(db.lists || {}) };
  db.images = db.images || {};
  db.recipes = (db.recipes || []).map((r) => ({ ...blankRecipe({ recipes: [] }), ...r, nutrition: { phe_mg: null, protein_g: null, kcal: null, ...(r.nutrition || {}) } }));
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

// Icône par défaut d'un type de plat, d'après son nom.
export function iconForCourse(name, lists) {
  const hit = (lists?.courses || []).find((c) => c.name === name && c.icon);
  if (hit) return hit.icon;
  const n = String(name || '').toLowerCase();
  const rules = [
    [/gâteau|gateau|biscuit|tarte|crumble|crêpe|crepe|gaufre|beignet|friandise|dessert|crème|creme|flan|mousse|fruit|glace|petit d/, 'dessert'],
    [/pain|pâte|pate\b|pizza|casse|brioche/, 'pain'],
    [/soupe|potage|bouillon/, 'soupe'],
    [/salade|entrée|entree|apéritif|aperitif|légume|legume|garniture/, 'salade'],
    [/boisson|jus|lait/, 'boisson'],
    [/sauce|fromage/, 'sauce'],
    [/plat|viande|poisson/, 'plat'],
  ];
  for (const [re, icon] of rules) if (re.test(n)) return icon;
  return 'couverts';
}

// Représentation canonique d'une recette (clés triées, lignes vides retirées, sans date de modification) pour détecter les vrais changements.
export function recipeSignature(r) {
  const c = { ...r, updated: 0 };
  c.ingredients = (r.ingredients || []).filter((i) => i.ingredient || i.amount || i.notes);
  c.steps = (r.steps || []).filter((s) => s.description || s.image);
  return JSON.stringify(c, (k, v) => (v && typeof v === 'object' && !Array.isArray(v)
    ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => (a < b ? -1 : 1))) : v));
}

// Image de couverture : celle choisie, sinon la première image d'étape, sinon la première photo de la galerie.
export function coverOf(r, images) {
  const ok = (id) => id && (!images || images[id]);
  if (ok(r.cover)) return r.cover;
  const st = (r.steps || []).map((s) => s.image).find(ok);
  if (st) return st;
  return (r.gallery || []).find(ok) || null;
}
