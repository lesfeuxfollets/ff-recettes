// Fiche recette et mode cuisine.
import { ctx, h, icon, media, imageUrl, session, toast, dialog, sourceTag } from './common.js';
import { favs } from './favs.js';
import { coverOf, sourceOf, AMINOS } from '../lib/db.js';
import { artKey } from '../lib/art.js';
import { totalTime, fmtMin, parseServings, scaleIngredient, pheParts, plural, formatQty, isIngredientHeading } from '../lib/text.js';

const servingsKey = (r) => 'serv.' + r.id;
const getServings = (r) => session.get(servingsKey(r), parseServings(r.servings));

function ingredientList(r, servings, checkedKey) {
  const base = parseServings(r.servings);
  const factor = base && servings ? servings / base : 1;
  const checked = new Set(session.get(checkedKey, []));
  const ul = h('ul', { class: 'ingredients' });
  r.ingredients.forEach((ing, i) => {
    if (isIngredientHeading(ing)) { ul.append(h('li', { class: 'ing-head' }, h('h4', {}, ing.ingredient.replace(/\s*:\s*$/, '')))); return; }
    const sc = scaleIngredient(ing, factor);
    const qty = [sc.amount, sc.measurement].filter(Boolean).join(' ');
    const id = `ing-${r.id}-${i}-${checkedKey.length}`;
    const cb = h('input', { type: 'checkbox', id, checked: checked.has(i), onChange: () => {
      const c = new Set(session.get(checkedKey, []));
      cb.checked ? c.add(i) : c.delete(i);
      session.set(checkedKey, [...c]);
    } });
    ul.append(h('li', {}, h('label', { for: id }, cb, h('span', {},
      qty ? h('span', { class: 'qty' }, qty + ' ') : null, ing.ingredient,
      ing.notes ? h('span', { class: 'hint' }, ' (' + ing.notes.replace(/^\(|\)$/g, '') + ')') : null))));
  });
  return ul;
}

async function lightbox(id, caption) {
  const url = await imageUrl(id, 'full');
  if (!url) return;
  const img = h('img', { src: url, alt: caption });
  await dialog({ cls: 'lightbox', label: caption, body: h('div', {}, img, h('p', { class: 'hint', style: { textAlign: 'center' } }, caption)), actions: [{ label: 'Fermer', value: true, cls: 'btn-primary' }] });
}

function imageButton(id, caption) {
  const im = ctx.db.images[id];
  return h('button', { type: 'button', class: 'step-img', 'aria-label': 'Agrandir la photo : ' + caption, onClick: () => lightbox(id, im?.alt || caption) },
    media(id, { kind: 'full', alt: im?.alt || caption }));
}

const nutHeading = (n) => (n.per && !/portion/i.test(n.per) ? 'Valeurs ' + (/^(pour|par)\b/i.test(n.per) ? n.per : 'pour ' + n.per) : 'Valeurs par portion');
const val = (v, unit) => (v == null ? '—' : `${formatQty(v)} ${unit}`);

function nutritionPanel(n) {
  const sec = h('section', { class: 'panel nutrition', 'aria-labelledby': 'h-nut' }, h('h3', { id: 'h-nut' }, nutHeading(n)));
  const aminosOf = (o) => AMINOS.filter(([k]) => o[k] != null);
  const variants = (n.variants || []).filter((v) => v && (v.phe_mg != null || v.protein_g != null || v.kcal != null));
  if (variants.length > 1) {
    // plusieurs tableaux dans le livre (avec / sans crème fraîche, parfums…) : un tableau comparatif
    const cols = [['phe_mg', 'Phé (mg)'], ['protein_g', 'Protéines (g)'], ['kcal', 'Énergie (kcal)'], ...AMINOS.filter(([k]) => variants.some((v) => v[k] != null)).map(([k, l]) => [k, l + ' (mg)'])];
    sec.append(h('div', { class: 'tbl-scroll', tabindex: '0', role: 'region', 'aria-label': 'Valeurs nutritionnelles selon la variante (défilement horizontal)' },
      h('table', { class: 'nut-table' }, h('caption', { class: 'visually-hidden' }, 'Valeurs nutritionnelles selon la variante'),
        h('thead', {}, h('tr', {}, h('th', { scope: 'col' }, 'Variante'), cols.map(([, l]) => h('th', { scope: 'col' }, l)))),
        h('tbody', {}, variants.map((v) => h('tr', {}, h('th', { scope: 'row' }, String(v.label || '').replace(/^pour\s+(1\s+)?/i, '') || '—'),
          cols.map(([k]) => h('td', {}, v[k] == null ? '—' : formatQty(v[k])))))))));
  } else {
    const parts = pheParts(n.phe_mg);
    sec.append(h('dl', {},
      n.phe_mg != null ? [h('dt', {}, 'Phénylalanine'), h('dd', {}, `${formatQty(n.phe_mg)} mg`, parts != null ? h('span', { class: 'hint' }, ` (≈ ${formatQty(Math.round(parts * 10) / 10)} ${plural(parts, 'part', 'parts')})`) : null)] : null,
      n.protein_g != null ? [h('dt', {}, 'Protéines'), h('dd', {}, `${formatQty(n.protein_g)} g`)] : null,
      n.kcal != null ? [h('dt', {}, 'Énergie'), h('dd', {}, `${formatQty(n.kcal)} kcal`)] : null));
    const am = aminosOf(n);
    if (am.length) sec.append(h('details', { class: 'aminos' }, h('summary', {}, 'Autres acides aminés'),
      h('dl', {}, am.map(([k, l]) => [h('dt', {}, l), h('dd', {}, val(n[k], 'mg'))]))));
  }
  sec.append(h('p', { class: 'hint' }, 'Valeurs indicatives. 1 part de phénylalanine = 20 mg. À valider avec votre diététicien(ne).'));
  return sec;
}

export function renderDetail(r) {
  const s = ctx.db.settings;
  const F = s.features;
  const total = totalTime(r);
  const cover = coverOf(r, ctx.db.images);
  const root = h('div', { class: 'wrap' });
  root.append(h('div', { class: 'crumbs no-print' }, h('a', { class: 'btn btn-small', href: '#/' }, icon('left', { size: 18 }), 'Toutes les recettes')));

  const title = h('h2', { id: 'recipe-title', tabindex: '-1' }, r.title);
  const badges = h('div', { class: 'badges' },
    r.course ? h('span', { class: 'chip chip-accent' }, r.course) : null,
    r.skill ? h('span', { class: 'chip' }, r.skill) : null,
    F.validated && r.validated_by ? h('span', { class: 'chip chip-ok' }, icon('badge', { size: 16 }), 'Validée par ' + r.validated_by) : null,
    sourceTag(r));
  root.append(h('header', { class: 'recipe-head' }, title, badges));
  root.append(h('p', { class: 'print-only' }, s.title + ' — ' + s.footer));

  root.append(h('div', { class: 'recipe-hero' + (cover ? '' : ' art-only') }, media(cover, { kind: 'full', alt: cover ? ctx.db.images[cover]?.alt || 'Photo : ' + r.title : '', art: artKey(r, ctx.db.lists) })));

  const facts = [
    ['Préparation', fmtMin(r.prep_time), 'clock'], ['Cuisson', fmtMin(r.cook_time), 'clock'], ['Repos / autre', fmtMin(r.other_time), 'clock'],
    ['Temps total', total != null && [r.prep_time, r.cook_time, r.other_time].filter((x) => typeof x === 'number').length > 1 ? fmtMin(total) : '', 'clock'],
    ['Portions', r.servings || '', 'users'], ['Rendement / matériel', r.yield || '', 'list'],
  ].filter((f) => f[1]);
  if (facts.length) root.append(h('ul', { class: 'facts', 'aria-label': 'Informations pratiques' }, facts.map(([k, v, ic]) =>
    h('li', {}, h('span', { class: 'k' }, icon(ic, { size: 14 }), k), h('span', { class: 'v' }, v)))));

  if (r.intro) root.append(h('p', { class: 'pre' }, r.intro));

  // actions
  const actions = h('div', { class: 'actions no-print' });
  if (F.favorites) {
    const fav = h('button', { type: 'button', class: 'btn', 'aria-pressed': String(favs.has(r.id)), onClick: () => {
      const on = favs.toggle(r.id);
      fav.setAttribute('aria-pressed', String(on));
      fav.querySelector('.lbl').textContent = on ? 'Dans mes favoris' : 'Ajouter aux favoris';
      toast(on ? 'Ajoutée à vos favoris' : 'Retirée de vos favoris');
    } }, icon('heart', { size: 18 }), h('span', { class: 'lbl' }, favs.has(r.id) ? 'Dans mes favoris' : 'Ajouter aux favoris'));
    actions.append(fav);
  }
  if (F.cookMode && r.steps.length) actions.append(h('a', { class: 'btn btn-primary', href: '#/cuisine/' + r.id }, icon('pot', { size: 18 }), 'Mode cuisine'));
  if (F.print) actions.append(h('button', { type: 'button', class: 'btn', onClick: () => window.print() }, icon('printer', { size: 18 }), 'Imprimer'));
  if (F.share && !ctx.embedded && (navigator.share || navigator.clipboard)) {
    actions.append(h('button', { type: 'button', class: 'btn', onClick: async () => {
      const url = location.href;
      try {
        if (navigator.share) await navigator.share({ title: r.title, url });
        else { await navigator.clipboard.writeText(url); toast('Lien copié'); }
      } catch { /* annulé */ }
    } }, icon('share', { size: 18 }), 'Partager'));
  }
  root.append(actions);

  const cols = h('div', { class: 'recipe-cols' });
  const side = h('div', { class: 'side' });
  const main = h('div', { class: 'main-col' });

  // ingrédients + portions
  const ingPanel = h('section', { class: 'panel', 'aria-labelledby': 'h-ing' }, h('h3', { id: 'h-ing' }, 'Ingrédients'));
  const base = parseServings(r.servings);
  let servings = getServings(r);
  const holder = h('div');
  const hint = h('p', { class: 'hint', role: 'status' });
  const out = h('output', { 'aria-live': 'polite' });
  const draw = () => {
    session.set(servingsKey(r), servings);
    out.textContent = servings + ' ' + plural(servings, 'portion', 'portions');
    holder.replaceChildren(ingredientList(r, servings, 'chk.' + r.id));
    hint.textContent = base && servings !== base
      ? `Quantités recalculées pour ${servings} ${plural(servings, 'portion', 'portions')} (recette d’origine : ${base}). Les quantités et durées citées dans les étapes ne sont pas recalculées.`
      : '';
  };
  if (F.scaler && base) {
    const step = (d) => { servings = Math.min(99, Math.max(1, servings + d)); draw(); };
    ingPanel.append(h('div', { class: 'scaler no-print', role: 'group', 'aria-label': 'Nombre de portions' },
      h('button', { type: 'button', class: 'btn btn-icon', 'aria-label': 'Une portion de moins', onClick: () => step(-1) }, icon('minus')),
      out,
      h('button', { type: 'button', class: 'btn btn-icon', 'aria-label': 'Une portion de plus', onClick: () => step(1) }, icon('plus')),
      h('button', { type: 'button', class: 'btn btn-small', onClick: () => { servings = base; draw(); } }, icon('undo', { size: 16 }), 'Réinitialiser')));
  } else servings = base || null;
  ingPanel.append(hint, holder);
  if (!r.ingredients.length) holder.append(h('p', { class: 'hint' }, 'Aucun ingrédient renseigné.'));
  else draw();
  side.append(ingPanel);

  // valeurs nutritionnelles (facultatives) : Phé, protéines, énergie, + autres acides aminés et variantes quand le livre les donne
  const n = r.nutrition || {};
  const hasNut = (o) => o && (o.phe_mg != null || o.protein_g != null || o.kcal != null || AMINOS.some(([k]) => o[k] != null));
  if (F.nutrition && hasNut(n)) side.append(nutritionPanel(n));
  if (s.phecileUrl) side.append(h('p', { class: 'phecile no-print' }, h('a', { class: 'btn', href: s.phecileUrl, target: '_blank', rel: 'noopener noreferrer' }, icon('external', { size: 18 }), s.phecileLabel || 'Phécile')));

  // étapes
  const stepsPanel = h('section', { class: 'panel', 'aria-labelledby': 'h-steps' }, h('h3', { id: 'h-steps' }, 'Préparation'));
  if (r.steps.length) {
    const ol = h('ol', { class: 'steps' });
    r.steps.forEach((st, i) => ol.append(h('li', {}, st.description ? h('div', { class: 'pre' }, st.description) : null,
      st.image && ctx.db.images[st.image] ? imageButton(st.image, `${r.title}, étape ${i + 1}`) : null)));
    stepsPanel.append(ol);
  } else stepsPanel.append(h('p', { class: 'hint' }, 'Aucune étape renseignée.'));
  main.append(stepsPanel);

  if (F.notes && r.note) main.append(h('section', { class: 'panel note', 'aria-labelledby': 'h-note' }, h('h3', { id: 'h-note' }, 'Notes et remerciements'), h('div', { class: 'pre' }, r.note)));
  const src = sourceOf(r, ctx.db.lists);
  if (src?.credit) main.append(h('p', { class: 'hint credit' }, icon('book', { size: 14 }), ' ', src.credit));
  if (F.gallery && r.gallery?.length) {
    main.append(h('section', { class: 'panel no-print', 'aria-labelledby': 'h-gal' }, h('h3', { id: 'h-gal' }, 'Photos'),
      h('div', { class: 'gallery' }, r.gallery.filter((g) => ctx.db.images[g]).map((g, i) => imageButton(g, `${r.title}, photo ${i + 1}`)))));
  }
  cols.append(side, main);
  root.append(cols);
  return { el: root, focus: title };
}

// ---- mode cuisine : une étape à la fois, grand texte, écran maintenu allumé ----
export function renderCook(r) {
  const steps = r.steps.filter((s) => s.description || s.image);
  const key = 'cook.' + r.id;
  let i = Math.min(Math.max(0, session.get(key, 0)), Math.max(0, steps.length - 1));
  const back = '#/r/' + r.id;
  const root = h('section', { class: 'cook', 'aria-label': 'Mode cuisine : ' + r.title });
  const progress = h('p', { class: 'cook-progress', 'aria-live': 'polite' });
  const bar = h('div', { class: 'cook-bar', 'aria-hidden': 'true' }, h('span'));
  const text = h('div', { class: 'cook-step pre' });
  const imgBox = h('div');
  const body = h('div', { class: 'cook-body', tabindex: '-1' }, progress, bar, text, imgBox);
  const prev = h('button', { type: 'button', class: 'btn' }, icon('left'), 'Précédent');
  const next = h('button', { type: 'button', class: 'btn btn-primary' }, 'Suivant', icon('right'));
  const done = h('a', { class: 'btn btn-primary', href: back, hidden: true }, icon('check'), 'Terminé');

  const show = (focus) => {
    session.set(key, i);
    const st = steps[i];
    progress.textContent = `Étape ${i + 1} sur ${steps.length}`;
    bar.firstChild.style.width = ((i + 1) / steps.length * 100) + '%';
    text.textContent = st.description || '';
    imgBox.replaceChildren(st.image && ctx.db.images[st.image] ? media(st.image, { kind: 'full', alt: ctx.db.images[st.image].alt || `${r.title}, étape ${i + 1}`, cls: 'cook-img' }) : '');
    prev.disabled = i === 0;
    const last = i === steps.length - 1;
    next.hidden = last; done.hidden = !last;
    if (focus) body.focus({ preventScroll: true });
    body.scrollTop = 0;
  };
  const go = (d) => { i = Math.min(steps.length - 1, Math.max(0, i + d)); show(true); };
  prev.addEventListener('click', () => go(-1));
  next.addEventListener('click', () => go(1));

  const ingBtn = h('button', { type: 'button', class: 'btn btn-small', onClick: () => dialog({
    title: 'Ingrédients', label: 'Ingrédients', body: ingredientList(r, getServings(r), 'chk.' + r.id), actions: [{ label: 'Fermer', value: true, cls: 'btn-primary' }] }) }, icon('list', { size: 16 }), 'Ingrédients');
  root.append(
    h('div', { class: 'cook-top' }, h('h1', {}, r.title), ingBtn, h('a', { class: 'btn btn-small', href: back }, icon('close', { size: 16 }), 'Quitter')),
    body, h('div', { class: 'cook-nav' }, prev, next, done));

  if (!steps.length) { body.replaceChildren(h('p', { class: 'cook-step' }, 'Cette recette n’a pas encore d’étapes.')); next.hidden = true; prev.hidden = true; done.hidden = false; }
  else show(false);

  const onKey = (e) => {
    if (e.target.closest?.('dialog') || e.altKey || e.ctrlKey || e.metaKey) return;
    if (e.key === 'ArrowRight') go(1); else if (e.key === 'ArrowLeft') go(-1); else if (e.key === 'Escape') location.hash = back;
  };
  document.addEventListener('keydown', onKey);
  let x0 = null;
  body.addEventListener('touchstart', (e) => { x0 = e.touches[0].clientX; }, { passive: true });
  body.addEventListener('touchend', (e) => { if (x0 != null && Math.abs(e.changedTouches[0].clientX - x0) > 70) go(e.changedTouches[0].clientX < x0 ? 1 : -1); x0 = null; }, { passive: true });

  let lock = null;
  const wake = async () => { try { lock = await navigator.wakeLock?.request('screen'); } catch { /* non disponible */ } };
  const onVis = () => { if (document.visibilityState === 'visible') wake(); };
  wake(); document.addEventListener('visibilitychange', onVis);
  document.body.classList.add('cooking');

  return { el: root, focus: body, cleanup() {
    document.removeEventListener('keydown', onKey);
    document.removeEventListener('visibilitychange', onVis);
    lock?.release?.().catch(() => {});
    document.body.classList.remove('cooking');
  } };
}
