// Administration : liste des recettes (actions groupées) et éditeur de recette.
import { ctx, h, icon, media, toast, dialog, confirmBox } from './common.js';
import { A, touch } from './admin-state.js';
import { field, text, textarea, select, bindText, bindNum, bindCheck, checkField, iconBtn, uid, parseIngredientLine, parseSteps } from './admin-ui.js';
import { pickImage } from './admin-library.js';
import { blankRecipe, cleanTags, coverOf, nextRecipeId, AMINOS } from '../lib/db.js';
import { artKey, ART_KEYS, ART_LABELS } from '../lib/art.js';
import { placeholderArt } from '../lib/icons.js';
import { renderDetail } from './detail.js';
import { normalize, fmtMin, pheParts, formatQty, parseServings } from '../lib/text.js';
import { debounce } from '../lib/dom.js';

const L = { q: '', filter: 'all', sort: 'title', limit: 40, sel: new Set() };

const hasPhoto = (r) => !!coverOf(r, A.db.images);
const FILTERS = [['all', 'Toutes'], ['published', 'Publiées'], ['hidden', 'Masquées'], ['nophoto', 'Sans photo'], ['noing', 'Sans ingrédient'], ['nosteps', 'Sans étape'], ['nocourse', 'Sans type de plat'], ['nonut', 'Sans valeurs nutritionnelles']];
const passes = (r, f) => f === 'all' || (f === 'published' && r.published !== false) || (f === 'hidden' && r.published === false) || (f === 'nophoto' && !hasPhoto(r))
  || (f === 'noing' && !r.ingredients.some((i) => i.ingredient)) || (f === 'nosteps' && !r.steps.some((s) => s.description)) || (f === 'nocourse' && !r.course)
  || (f === 'nonut' && r.nutrition?.phe_mg == null);

export function recipesListView() {
  const root = h('div');
  const q = text({ id: uid(), value: L.q, placeholder: 'Titre, ingrédient…', 'aria-label': 'Rechercher une recette' });
  const filter = select(FILTERS, L.filter, { id: uid(), 'aria-label': 'Filtrer' });
  const sort = select([['title', 'Titre (A→Z)'], ['updated', 'Modifiées récemment'], ['id', 'Numéro']], L.sort, { id: uid(), 'aria-label': 'Trier' });
  const bulk = h('div', { class: 'bulk', role: 'region', 'aria-label': 'Actions groupées', hidden: true });
  const body = h('tbody');
  const count = h('p', { class: 'count', 'aria-live': 'polite' });
  const more = h('div', { class: 'more' });
  let shown = [];

  const apply = () => {
    const t = normalize(L.q);
    shown = A.db.recipes.filter((r) => passes(r, L.filter) && (!t || normalize(r.title + ' ' + (r.tags || []).join(' ')).includes(t)));
    shown.sort(L.sort === 'updated' ? (a, b) => String(b.updated || '').localeCompare(String(a.updated || ''))
      : L.sort === 'id' ? (a, b) => a.id - b.id : (a, b) => a.title.localeCompare(b.title, 'fr'));
  };
  const drawBulk = () => {
    const n = L.sel.size;
    bulk.hidden = !n;
    if (!n) return;
    const course = select([['', '— Changer le type de plat —'], ...A.db.lists.courses.map((c) => c.name), ['__none', '(Non classé)']], '', { id: uid(), 'aria-label': 'Nouveau type de plat pour la sélection' });
    course.addEventListener('change', () => {
      if (!course.value) return;
      const v = course.value === '__none' ? '' : course.value;
      for (const r of A.db.recipes) if (L.sel.has(r.id)) { r.course = v; r.updated = new Date().toISOString(); }
      touch(); toast('Type de plat modifié'); draw();
    });
    const setPub = (v) => { for (const r of A.db.recipes) if (L.sel.has(r.id)) { r.published = v; r.updated = new Date().toISOString(); } touch(); draw(); };
    bulk.replaceChildren(h('strong', {}, `${n} recette(s) sélectionnée(s)`),
      h('button', { type: 'button', class: 'btn btn-small', onClick: () => setPub(true) }, icon('eye', { size: 16 }), 'Publier'),
      h('button', { type: 'button', class: 'btn btn-small', onClick: () => setPub(false) }, icon('eyeOff', { size: 16 }), 'Masquer'),
      course,
      h('button', { type: 'button', class: 'btn btn-small btn-danger', onClick: async () => {
        if (!(await confirmBox(`Supprimer définitivement ${n} recette(s) ? (Elles disparaîtront à la prochaine publication.)`, { ok: 'Supprimer', danger: true }))) return;
        A.db.recipes = A.db.recipes.filter((r) => !L.sel.has(r.id)); L.sel.clear(); touch(); draw();
      } }, icon('trash', { size: 16 }), 'Supprimer'),
      h('button', { type: 'button', class: 'btn btn-small', onClick: () => { L.sel.clear(); draw(); } }, 'Tout désélectionner'));
  };
  function draw() {
    apply();
    const page = shown.slice(0, L.limit);
    body.replaceChildren(...page.map((r) => {
      const cb = h('input', { type: 'checkbox', checked: L.sel.has(r.id), 'aria-label': 'Sélectionner ' + r.title, onChange: () => { cb.checked ? L.sel.add(r.id) : L.sel.delete(r.id); drawBulk(); } });
      return h('tr', { class: r.published === false ? 'is-hidden' : '' },
        h('td', {}, cb),
        h('td', { class: 'thumb' }, media(coverOf(r, A.db.images), { kind: 'thumb', alt: '', art: artKey(r, A.db.lists) })),
        h('td', {}, h('a', { href: '#/admin/recette/' + r.id }, r.title || '(sans titre)'), h('div', { class: 'hint' }, '#' + r.id + (r.source ? ' · ' + r.source : ''))),
        h('td', {}, r.course || '—'), h('td', {}, r.skill || '—'),
        h('td', {}, r.published === false ? h('span', { class: 'chip' }, icon('eyeOff', { size: 14 }), 'Masquée') : h('span', { class: 'chip chip-ok' }, 'Publiée')),
        h('td', { class: 'row-actions' },
          h('a', { class: 'btn btn-icon btn-small', href: '#/admin/recette/' + r.id, 'aria-label': 'Modifier ' + r.title, title: 'Modifier' }, icon('edit', { size: 18 })),
          iconBtn('copyplus', 'Dupliquer ' + r.title, () => {
            const c = structuredClone(r);
            Object.assign(c, { id: nextRecipeId(A.db), title: r.title + ' (copie)', published: false, date: new Date().toISOString(), updated: new Date().toISOString() });
            A.db.recipes.push(c); touch(); toast('Recette dupliquée (masquée)'); draw();
          }),
          iconBtn(r.published === false ? 'eye' : 'eyeOff', (r.published === false ? 'Publier ' : 'Masquer ') + r.title, () => { r.published = r.published === false; r.updated = new Date().toISOString(); touch(); draw(); }),
          iconBtn('trash', 'Supprimer ' + r.title, async () => {
            if (await confirmBox(`Supprimer « ${r.title} » ? Elle disparaîtra à la prochaine publication.`, { ok: 'Supprimer', danger: true })) { A.db.recipes = A.db.recipes.filter((x) => x !== r); L.sel.delete(r.id); touch(); draw(); }
          }, 'btn-danger')));
    }));
    count.textContent = `${shown.length} recette(s) sur ${A.db.recipes.length}`;
    more.replaceChildren(shown.length > L.limit ? h('button', { type: 'button', class: 'btn', onClick: () => { L.limit += 40; draw(); } }, `Afficher plus (${shown.length - L.limit} restantes)`) : '');
    all.checked = page.length > 0 && page.every((r) => L.sel.has(r.id));
    drawBulk();
  }
  const all = h('input', { type: 'checkbox', 'aria-label': 'Sélectionner toutes les recettes affichées', onChange: () => { for (const r of shown.slice(0, L.limit)) all.checked ? L.sel.add(r.id) : L.sel.delete(r.id); draw(); } });
  q.addEventListener('input', debounce(() => { L.q = q.value; L.limit = 40; draw(); }, 150));
  filter.addEventListener('change', () => { L.filter = filter.value; L.limit = 40; draw(); });
  sort.addEventListener('change', () => { L.sort = sort.value; draw(); });
  root.append(h('div', { class: 'page-head' }, h('h2', {}, 'Recettes'), h('a', { class: 'btn btn-primary', href: '#/admin/recette/new' }, icon('plus', { size: 18 }), 'Nouvelle recette')),
    h('div', { class: 'toolbar' }, field('Rechercher', q), field('Afficher', filter), field('Trier', sort)), count, bulk,
    h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Tableau des recettes (défilement horizontal)' },
      h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, all), ['Photo', 'Titre', 'Type de plat', 'Niveau', 'État', 'Actions'].map((t) => h('th', { scope: 'col' }, t)))), body)), more);
  draw();
  return root;
}

// ---------- éditeur ----------
const editing = new Map(); // id → { draft, isNew, dirty } : les modifications en cours survivent à la navigation

function cleanDraft(d) {
  const c = structuredClone(d);
  c.title = c.title.trim();
  c.tags = cleanTags(c.tags);
  c.ingredients = c.ingredients.map((i) => ({ amount: i.amount.trim(), measurement: i.measurement.trim(), ingredient: i.ingredient.trim(), notes: i.notes.trim() })).filter((i) => i.ingredient || i.amount || i.notes);
  c.steps = c.steps.map((s) => ({ description: s.description.trim(), image: s.image || null })).filter((s) => s.description || s.image);
  c.servings = c.servings && String(c.servings).trim() ? String(c.servings).trim() : null;
  c.yield = c.yield && String(c.yield).trim() ? String(c.yield).trim() : null;
  c.source = String(c.source || '').trim(); c.source_ref = String(c.source_ref || '').trim();
  c.gallery = (c.gallery || []).filter((g) => A.db.images[g]);
  if (c.cover && !A.db.images[c.cover]) c.cover = null;
  return c;
}

export function recipeEditorView(idStr) {
  const isNew = idStr === 'new';
  const key = isNew ? 'new' : Number(idStr);
  let st = editing.get(key);
  if (!st) {
    const src = isNew ? blankRecipe(A.db) : A.db.recipes.find((r) => r.id === Number(idStr));
    if (!src) return h('div', {}, h('p', { class: 'error' }, 'Recette introuvable.'), h('a', { class: 'btn', href: '#/admin/recettes' }, 'Retour à la liste'));
    st = { draft: structuredClone(src), isNew, dirty: false };
    if (!st.draft.ingredients.length) st.draft.ingredients.push({ amount: '', measurement: '', ingredient: '', notes: '' });
    if (!st.draft.steps.length) st.draft.steps.push({ description: '', image: null });
    st.draft.nutrition = { phe_mg: null, protein_g: null, kcal: null, ...(st.draft.nutrition || {}) };
    editing.set(key, st);
  } else toast('Modifications en cours reprises');
  const d = st.draft;
  const dirty = () => { st.dirty = true; };
  const root = h('form', { class: 'editor', onSubmit: (e) => { e.preventDefault(); save(); }, noValidate: true });
  const errBox = h('div', { class: 'error', role: 'alert' });

  const course = select([['', '(Non classé)'], ...A.db.lists.courses.map((c) => c.name)], d.course, { id: uid() });
  course.addEventListener('change', () => { d.course = course.value; dirty(); });
  const addCourse = h('button', { type: 'button', class: 'btn btn-small', onClick: async () => {
    const { promptBox } = await import('./admin-ui.js');
    const v = await promptBox('Nouveau type de plat', 'Nom du type de plat');
    if (!v) return;
    if (!A.db.lists.courses.some((c) => c.name === v)) { A.db.lists.courses.push({ name: v, icon: '' }); touch(); }
    course.append(h('option', { value: v }, v)); course.value = v; d.course = v; dirty();
  } }, icon('plus', { size: 16 }), 'Nouveau type');
  const skill = select([['', '(Non renseigné)'], ...A.db.lists.skills], d.skill, { id: uid() });
  skill.addEventListener('change', () => { d.skill = skill.value; dirty(); });
  const sources = A.db.lists.sources || [];
  const srcSel = select([['', '(Aucune : recette des Feux Follets)'], ...sources.map((s) => s.name), ...(d.source && !sources.some((s) => s.name === d.source) ? [d.source] : [])], d.source || '', { id: uid() });
  srcSel.addEventListener('change', () => { d.source = srcSel.value; dirty(); });
  const validatedList = h('datalist', { id: 'validated-list' }, [...new Set(A.db.recipes.map((r) => r.validated_by).filter(Boolean))].map((v) => h('option', { value: v })));

  // étiquettes
  const tagsBox = h('div', { class: 'tag-editor' });
  const tagList = h('ul', { class: 'chips' });
  const tagIn = text({ id: uid(), list: 'all-tags', 'aria-label': 'Ajouter une étiquette (ingrédient clé)', placeholder: 'Ajouter un ingrédient clé (Entrée pour valider)' });
  const allTags = h('datalist', { id: 'all-tags' }, [...new Set(A.db.recipes.flatMap((r) => r.tags || []))].sort((a, b) => a.localeCompare(b, 'fr')).map((t) => h('option', { value: t })));
  const drawTags = () => tagList.replaceChildren(...d.tags.map((t) => h('li', { class: 'chip' }, t, h('button', { type: 'button', 'aria-label': 'Retirer l’étiquette ' + t, onClick: () => { d.tags = d.tags.filter((x) => x !== t); dirty(); drawTags(); } }, icon('close', { size: 14 })))));
  const addTag = () => { const v = tagIn.value.replace(/,$/, '').trim(); if (v) { d.tags = cleanTags([...d.tags, v]); dirty(); drawTags(); } tagIn.value = ''; };
  tagIn.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } });
  tagIn.addEventListener('change', addTag);
  tagsBox.append(tagList, tagIn, allTags);
  drawTags();

  // photos
  const coverBox = h('div', { class: 'cover-box' });
  const galBox = h('div', { class: 'gallery' });
  const drawPhotos = () => {
    coverBox.replaceChildren(d.cover && A.db.images[d.cover] ? media(d.cover, { kind: 'thumb', alt: 'Couverture actuelle', cls: 'cover-prev' }) : h('div', { class: 'cover-prev media' }, h('span', { class: 'hint' }, 'Aucune photo : une illustration est affichée.')),
      h('div', { class: 'row-actions' },
        h('button', { type: 'button', class: 'btn btn-small', onClick: async () => { const id = await pickImage({ current: d.cover, title: 'Photo de couverture' }); if (id !== undefined) { d.cover = id; dirty(); drawPhotos(); } } }, icon('image', { size: 16 }), d.cover ? 'Changer la photo' : 'Choisir une photo'),
        d.cover ? h('button', { type: 'button', class: 'btn btn-small', onClick: () => { d.cover = null; dirty(); drawPhotos(); } }, 'Retirer') : null));
    galBox.replaceChildren(...d.gallery.filter((g) => A.db.images[g]).map((g, i) => h('div', { class: 'gal-item' }, media(g, { kind: 'thumb', alt: '' }),
      iconBtn('close', 'Retirer la photo ' + (i + 1), () => { d.gallery = d.gallery.filter((x) => x !== g); dirty(); drawPhotos(); }))),
      h('button', { type: 'button', class: 'btn btn-small', onClick: async () => { const id = await pickImage({ title: 'Ajouter une photo' }); if (id) { d.gallery = [...new Set([...d.gallery, id])]; dirty(); drawPhotos(); } } }, icon('plus', { size: 16 }), 'Ajouter une photo'));
  };
  drawPhotos();

  // illustration affichée quand il n'y a pas de photo (automatique, d'après le titre et le type de plat)
  const artSel = select([['', 'Automatique (adaptée à la recette)'], ...ART_KEYS.map((k) => [k, ART_LABELS[k]])], d.art || '', { id: uid() });
  const artPrev = h('div', { class: 'art-prev-box', 'aria-hidden': 'true' });
  const drawArt = () => { artPrev.replaceChildren(placeholderArt(d.art || artKey(d, A.db.lists))); };
  artSel.addEventListener('change', () => { d.art = artSel.value; dirty(); drawArt(); });
  course.addEventListener('change', drawArt);
  const artField = h('div', { class: 'field art-field' }, h('label', { for: artSel.id }, 'Illustration de remplacement (affichée sans photo)'), h('div', { class: 'row-actions' }, artSel, artPrev),
    h('p', { class: 'hint' }, '« Automatique » compose une illustration propre à la recette : le contenant (bol, assiette, verre, tarte, muffins…) est choisi d’après le titre et le type de plat, avec les ingrédients principaux. Elle se met à jour si vous modifiez le titre ou les ingrédients. Les autres choix sont des illustrations génériques.'));
  drawArt();

  // ingrédients
  const ingList = h('div', { class: 'rows' });
  ingList.addEventListener('change', drawArt); // l'illustration automatique suit les ingrédients
  const swap = (arr, i, dlt) => { const j = i + dlt; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; };
  const drawIng = (focus) => {
    ingList.replaceChildren(...d.ingredients.map((ing, i) => {
      const mk = (k, label, props = {}) => bindText(text({ 'aria-label': `${label} — ligne ${i + 1}`, ...props }), ing, k, dirty);
      return h('div', { class: 'row ing-row', dataset: { i } },
        mk('amount', 'Quantité', { placeholder: 'Qté', inputMode: 'decimal' }), mk('measurement', 'Unité', { placeholder: 'Unité', list: 'units-list' }),
        mk('ingredient', 'Ingrédient', { placeholder: 'Ingrédient' }), mk('notes', 'Note', { placeholder: 'Note (facultatif)' }),
        h('div', { class: 'row-actions' },
          iconBtn('arrowUp', `Monter la ligne ${i + 1}`, () => { if (swap(d.ingredients, i, -1)) { dirty(); drawIng(`[data-i="${i - 1}"] .up`); } }, 'up'),
          iconBtn('arrowDown', `Descendre la ligne ${i + 1}`, () => { if (swap(d.ingredients, i, 1)) { dirty(); drawIng(`[data-i="${i + 1}"] .down`); } }, 'down'),
          iconBtn('trash', `Supprimer la ligne ${i + 1}`, () => { d.ingredients.splice(i, 1); if (!d.ingredients.length) d.ingredients.push({ amount: '', measurement: '', ingredient: '', notes: '' }); dirty(); drawIng(); }, 'btn-danger')));
    }));
    if (focus) ingList.querySelector(focus)?.focus();
  };
  drawIng();
  const units = h('datalist', { id: 'units-list' }, ['g', 'kg', 'mg', 'ml', 'cl', 'dl', 'l', 'càc', 'càs', 'pincée', 'tranche', 'unité', 'verre', 'gousse', 'sachet', 'cm'].map((u) => h('option', { value: u })));
  const pasteIng = h('button', { type: 'button', class: 'btn btn-small', onClick: async () => {
    const ta = textarea({ rows: 8, id: uid(), placeholder: '250 g de farine\n1 pincée de sel\n3 pommes de terre (allongées)' });
    const ok = await dialog({ title: 'Coller une liste d’ingrédients', body: field('Un ingrédient par ligne', ta, 'Quantité, unité et note entre parenthèses sont reconnues automatiquement. Vous pourrez corriger ensuite.'), actions: [{ label: 'Annuler', value: false }, { label: 'Ajouter', value: true, cls: 'btn-primary' }] });
    if (!ok) return;
    const rows = ta.value.split('\n').map(parseIngredientLine).filter(Boolean);
    d.ingredients = [...d.ingredients.filter((i) => i.ingredient || i.amount || i.notes), ...rows];
    if (!d.ingredients.length) d.ingredients.push({ amount: '', measurement: '', ingredient: '', notes: '' });
    dirty(); drawIng();
  } }, icon('list', { size: 16 }), 'Coller une liste');

  // étapes
  const stepList = h('div', { class: 'rows' });
  const drawSteps = (focus) => {
    stepList.replaceChildren(...d.steps.map((s, i) => {
      const ta = bindText(textarea({ rows: 3, 'aria-label': `Étape ${i + 1}` }), s, 'description', dirty);
      const img = h('div', { class: 'step-pic' }, s.image && A.db.images[s.image] ? media(s.image, { kind: 'thumb', alt: '', cls: 'mini' }) : null,
        h('button', { type: 'button', class: 'btn btn-small', onClick: async () => { const id = await pickImage({ current: s.image, title: `Photo de l’étape ${i + 1}` }); if (id !== undefined) { s.image = id; dirty(); drawSteps(); } } }, icon('image', { size: 16 }), s.image ? 'Changer' : 'Photo'),
        s.image ? h('button', { type: 'button', class: 'btn btn-small', onClick: () => { s.image = null; dirty(); drawSteps(); } }, 'Retirer') : null);
      return h('div', { class: 'row step-row', dataset: { i } }, h('span', { class: 'num', 'aria-hidden': 'true' }, i + 1), h('div', { class: 'grow' }, ta, img),
        h('div', { class: 'row-actions col' },
          iconBtn('arrowUp', `Monter l’étape ${i + 1}`, () => { if (swap(d.steps, i, -1)) { dirty(); drawSteps(`[data-i="${i - 1}"] .up`); } }, 'up'),
          iconBtn('arrowDown', `Descendre l’étape ${i + 1}`, () => { if (swap(d.steps, i, 1)) { dirty(); drawSteps(`[data-i="${i + 1}"] .down`); } }, 'down'),
          iconBtn('trash', `Supprimer l’étape ${i + 1}`, () => { d.steps.splice(i, 1); if (!d.steps.length) d.steps.push({ description: '', image: null }); dirty(); drawSteps(); }, 'btn-danger')));
    }));
    if (focus) stepList.querySelector(focus)?.focus();
  };
  drawSteps();
  const pasteSteps = h('button', { type: 'button', class: 'btn btn-small', onClick: async () => {
    const ta = textarea({ rows: 10, id: uid() });
    const ok = await dialog({ title: 'Coller les étapes', body: field('Collez le texte de la préparation', ta, 'Les étapes sont séparées par une ligne vide, ou par une numérotation (1. 2. 3.), ou à défaut une par ligne.'), actions: [{ label: 'Annuler', value: false }, { label: 'Ajouter', value: true, cls: 'btn-primary' }] });
    if (!ok) return;
    const rows = parseSteps(ta.value).map((description) => ({ description, image: null }));
    d.steps = [...d.steps.filter((s) => s.description || s.image), ...rows];
    if (!d.steps.length) d.steps.push({ description: '', image: null });
    dirty(); drawSteps();
  } }, icon('list', { size: 16 }), 'Coller les étapes');

  const nutInfo = h('p', { class: 'hint', 'aria-live': 'polite' });
  const nutText = () => { const p = pheParts(d.nutrition.phe_mg); nutInfo.textContent = p != null ? `≈ ${formatQty(Math.round(p * 10) / 10)} part(s) de phénylalanine (1 part = 20 mg).` : ''; };
  const nutUpd = () => { nutText(); dirty(); };
  nutText();

  const title = bindText(text({ id: uid(), required: true, 'aria-required': 'true', autocomplete: 'off' }), d, 'title', dirty);
  title.addEventListener('input', drawArt);
  const section = (t, ...kids) => h('fieldset', { class: 'panel' }, h('legend', {}, t), ...kids);
  root.append(
    h('div', { class: 'page-head' }, h('h2', {}, isNew ? 'Nouvelle recette' : 'Modifier la recette'), h('p', { class: 'hint' }, isNew ? '' : `Numéro ${d.id}`)),
    errBox,
    section('Informations générales', field('Titre *', title), checkField('Publiée (visible des adhérents)', bindCheck(h('input', { type: 'checkbox', id: uid() }), d, 'published', dirty)),
      h('div', { class: 'cols2' }, h('div', {}, field('Type de plat', course), addCourse), field('Niveau', skill)),
      field('Introduction', bindText(textarea({ id: uid(), rows: 3 }), d, 'intro', dirty)),
      h('div', { class: 'cols2' }, field('Provenance', srcSel, 'Affichée sous forme d’étiquette cliquable (lien vers la page de la source). Les provenances se gèrent dans Listes.'),
        field('Référence dans la source', bindText(text({ id: uid(), placeholder: 'ex. p. 76' }), d, 'source_ref', dirty))),
      field('Validée par', bindText(text({ id: uid(), list: 'validated-list' }), d, 'validated_by', dirty), 'Ex. « Annick Perrier diététicienne conseil Feux Follets ». Laissez vide si la recette n’est pas validée.'), validatedList,
      field('Notes et remerciements', bindText(textarea({ id: uid(), rows: 3 }), d, 'note', dirty), 'Astuces, origine de la recette, remerciements… Attention : ce texte est visible des adhérents.')),
    section('Temps et portions', h('div', { class: 'cols4' },
      field('Préparation (min)', bindNum(text({ id: uid(), inputMode: 'numeric' }), d, 'prep_time', dirty, { int: true })),
      field('Cuisson (min)', bindNum(text({ id: uid(), inputMode: 'numeric' }), d, 'cook_time', dirty, { int: true })),
      field('Repos / autre (min)', bindNum(text({ id: uid(), inputMode: 'numeric' }), d, 'other_time', dirty, { int: true })),
      field('Portions', bindText(text({ id: uid(), inputMode: 'numeric' }), d, 'servings', dirty), 'Un nombre (ex. 4) : active l’ajustement des portions.')),
      field('Rendement / matériel', bindText(text({ id: uid() }), d, 'yield', dirty), 'Ex. « 1 cercle à pâtisserie de 20 cm »')),
    section('Étiquettes (ingrédients clés)', tagsBox),
    section('Valeurs nutritionnelles par portion (facultatif)', h('div', { class: 'cols4' },
      field('Phénylalanine (mg)', bindNum(text({ id: uid(), inputMode: 'decimal' }), d.nutrition, 'phe_mg', nutUpd)),
      field('Protéines (g)', bindNum(text({ id: uid(), inputMode: 'decimal' }), d.nutrition, 'protein_g', nutUpd)),
      field('Énergie (kcal)', bindNum(text({ id: uid(), inputMode: 'decimal' }), d.nutrition, 'kcal', nutUpd))),
      h('details', { class: 'aminos-edit', open: AMINOS.some(([k]) => d.nutrition[k] != null) }, h('summary', {}, 'Autres acides aminés (mg par portion)'),
        h('div', { class: 'cols4' }, AMINOS.map(([k, l]) => field(l + ' (mg)', bindNum(text({ id: uid(), inputMode: 'decimal' }), d.nutrition, k, dirty))))),
      d.nutrition.variants?.length ? h('p', { class: 'hint' }, `Cette recette comporte ${d.nutrition.variants.length} tableaux de valeurs (variantes issues du livre) : ils sont conservés tels quels ; les champs ci-dessus correspondent au premier.`) : null, nutInfo),
    section('Photos et illustration', h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Photo de couverture'), coverBox), h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Photos supplémentaires'), galBox), artField),
    section('Ingrédients', units, ingList, h('div', { class: 'row-actions' }, h('button', { type: 'button', class: 'btn btn-small', onClick: () => { d.ingredients.push({ amount: '', measurement: '', ingredient: '', notes: '' }); dirty(); drawIng(); ingList.lastChild.querySelector('input')?.focus(); } }, icon('plus', { size: 16 }), 'Ajouter un ingrédient'), pasteIng)),
    section('Préparation', stepList, h('div', { class: 'row-actions' }, h('button', { type: 'button', class: 'btn btn-small', onClick: () => { d.steps.push({ description: '', image: null }); dirty(); drawSteps(); stepList.lastChild.querySelector('textarea')?.focus(); } }, icon('plus', { size: 16 }), 'Ajouter une étape'), pasteSteps)),
    h('div', { class: 'sticky-bar' },
      h('button', { type: 'submit', class: 'btn btn-primary' }, icon('check', { size: 18 }), 'Enregistrer'),
      h('button', { type: 'button', class: 'btn', onClick: () => preview() }, icon('eye', { size: 18 }), 'Aperçu'),
      h('button', { type: 'button', class: 'btn', onClick: async () => { if (st.dirty && !(await confirmBox('Abandonner les modifications de cette recette ?', { ok: 'Abandonner', danger: true }))) return; editing.delete(key); location.hash = '#/admin/recettes'; } }, 'Annuler')));

  function validate() {
    const errs = [];
    if (!d.title.trim()) errs.push('Le titre est obligatoire.');
    if (!d.ingredients.some((i) => i.ingredient.trim())) errs.push('Ajoutez au moins un ingrédient.');
    if (!d.steps.some((s) => s.description.trim())) errs.push('Ajoutez au moins une étape.');
    return errs;
  }
  function save() {
    const errs = validate();
    errBox.replaceChildren(...errs.map((e) => h('p', {}, e)));
    if (errs.length) { title.focus(); errBox.scrollIntoView({ block: 'center' }); return; }
    const c = cleanDraft(d);
    c.updated = new Date().toISOString();
    if (c.course && !A.db.lists.courses.some((x) => x.name === c.course)) A.db.lists.courses.push({ name: c.course, icon: '' });
    if (isNew) { c.id = nextRecipeId(A.db); A.db.recipes.push(c); }
    else A.db.recipes[A.db.recipes.findIndex((r) => r.id === c.id)] = c;
    editing.delete(key);
    touch();
    toast('Recette enregistrée');
    location.hash = '#/admin/recettes';
  }
  function preview() {
    const c = cleanDraft(d);
    const { el } = renderDetail(c);
    dialog({ title: 'Aperçu tel que vu par les adhérents', cls: 'preview', body: el, actions: [{ label: 'Fermer', value: true, cls: 'btn-primary' }] });
  }
  return root;
}

export const hasDraftEdits = () => [...editing.values()].some((s) => s.dirty);
export const resetEditors = () => editing.clear();
