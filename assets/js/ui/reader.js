// Vue « lecteur » : liste filtrable des recettes, routage vers la fiche et le mode cuisine.
import { ctx, h, icon, media, local, session, brand, bumpScale, toast, load, sourceTag } from './common.js';
import { favs } from './favs.js';
import { renderDetail, renderCook } from './detail.js';
import { normalize, totalTime, fmtMin, plural } from '../lib/text.js';
import { coverOf } from '../lib/db.js';
import { artKey } from '../lib/art.js';
import { debounce } from '../lib/dom.js';

const PAGE = 24;
const NO_SOURCE = '\u0000none';   // recettes sans provenance (ne devrait plus arriver : tag d'origine toujours présent)
const S = { q: '', courses: new Set(), skills: new Set(), maxTime: 0, photo: false, validated: false, fav: false, source: '', inc: [], exc: [], phe: null, sort: 'rand', mixed: false, limit: PAGE, scroll: 0 };
let index = new Map();

// Ordre aléatoire : tiré au chargement puis à chaque clic sur « Rafraîchir » ; stable entre-temps (filtres, « Afficher plus », retour d'une fiche).
let ranks = new Map();
function shuffle() {
  const ids = ctx.db.recipes.map((r) => r.id);
  for (let i = ids.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [ids[i], ids[j]] = [ids[j], ids[i]]; }
  ranks = new Map(ids.map((id, i) => [id, i]));
}

function buildIndex() {
  index = new Map();
  for (const r of ctx.db.recipes) {
    index.set(r.id, {
      title: normalize(r.title),
      tags: (r.tags || []).map(normalize),
      ing: (r.ingredients || []).map((i) => normalize(i.ingredient)),
      txt: normalize([r.intro, r.course, r.skill, r.note, r.source].join(' ')),
      total: totalTime(r),
      photo: !!coverOf(r, ctx.db.images),
      phe: r.nutrition?.phe_mg ?? null,
    });
  }
}

function matchesTerm(ix, term) {
  const t = normalize(term);
  return ix.tags.some((x) => x.includes(t)) || ix.ing.some((x) => x.includes(t));
}

function filtered() {
  const tokens = normalize(S.q).split(' ').filter(Boolean);
  const fv = favs.all();
  const out = [];
  for (const r of ctx.db.recipes) {
    const ix = index.get(r.id);
    if (S.courses.size && !S.courses.has(r.course || '')) continue;
    if (S.skills.size && !S.skills.has(r.skill || '')) continue;
    if (S.maxTime && (ix.total == null || ix.total > S.maxTime)) continue;
    if (S.photo && !ix.photo) continue;
    if (S.validated && !r.validated_by) continue;
    if (S.fav && !fv.has(r.id)) continue;
    if (S.source && (S.source === NO_SOURCE ? r.source : r.source !== S.source)) continue;
    if (S.phe != null && (ix.phe == null || ix.phe > S.phe)) continue;
    if (S.inc.length && !S.inc.every((t) => matchesTerm(ix, t))) continue;
    if (S.exc.length && S.exc.some((t) => matchesTerm(ix, t))) continue;
    let score = 0;
    if (tokens.length) {
      let ok = true;
      for (const t of tokens) {
        const s = (ix.title.includes(t) ? 6 : 0) + (ix.tags.some((x) => x.includes(t)) ? 3 : 0) + (ix.ing.some((x) => x.includes(t)) ? 2 : 0) + (ix.txt.includes(t) ? 1 : 0);
        if (!s) { ok = false; break; }
        score += s;
      }
      if (!ok) continue;
      const q = tokens.join(' ');                      // titre identique ou commençant par la recherche : en tête
      if (ix.title === q) score += 12; else if (ix.title.startsWith(q)) score += 4;
    }
    out.push({ r, score, ix });
  }
  const byTitle = (a, b) => a.r.title.localeCompare(b.r.title, 'fr');
  const nullLast = (get) => (a, b) => (get(a) ?? Infinity) - (get(b) ?? Infinity) || byTitle(a, b);
  // une recherche classe par pertinence, sauf si l'on vient de demander un mélange des résultats
  if (tokens.length && (S.sort === 'az' || (S.sort === 'rand' && !S.mixed))) out.sort((a, b) => b.score - a.score || byTitle(a, b));
  else if (S.sort === 'rand') out.sort((a, b) => ranks.get(a.r.id) - ranks.get(b.r.id));
  else if (S.sort === 'new') out.sort((a, b) => String(b.r.date || '').localeCompare(String(a.r.date || '')) || byTitle(a, b));
  else if (S.sort === 'time') out.sort(nullLast((x) => x.ix.total));
  else if (S.sort === 'phe') out.sort(nullLast((x) => x.ix.phe));
  else out.sort(byTitle);
  return out.map((x) => x.r);
}

const activeCount = () => (S.courses.size ? 1 : 0) + (S.skills.size ? 1 : 0) + (S.maxTime ? 1 : 0) + (S.photo ? 1 : 0) + (S.validated ? 1 : 0) + (S.fav ? 1 : 0) + (S.source ? 1 : 0) + (S.inc.length ? 1 : 0) + (S.exc.length ? 1 : 0) + (S.phe != null ? 1 : 0);

const metaRow = (...parts) => { const p = parts.filter(Boolean); return h('li', p.length ? {} : { 'aria-hidden': 'true' }, p); };

function card(r) {
  const F = ctx.db.settings.features;
  const total = totalTime(r);
  const cover = coverOf(r, ctx.db.images);
  const li = h('li');
  const art = h('article', { class: 'card' },
    media(cover, { kind: 'thumb', alt: '', art: artKey(r, ctx.db.lists) }),
    h('div', { class: 'card-body' },
      h('h3', { class: 'card-title' }, h('a', { href: '#/r/' + r.id, title: r.title }, h('span', {}, r.title))),
      // trois lignes toujours présentes, même vides : toutes les cartes ont la même hauteur
      h('ul', { class: 'meta' },
        metaRow(r.course ? h('span', { class: 'course', title: r.course }, r.course) : null),
        metaRow(r.skill ? h('span', {}, r.skill) : null, F.validated && r.validated_by ? h('span', { title: 'Validée par ' + r.validated_by }, icon('badge', { size: 14 }), h('span', { class: 'visually-hidden' }, 'Validée par ' + r.validated_by), h('span', { 'aria-hidden': 'true' }, 'Validée')) : null),
        metaRow(total != null ? h('span', {}, icon('clock', { size: 14 }), fmtMin(total)) : null)),
      sourceTag(r)));
  if (F.favorites) {
    const fav = h('button', { type: 'button', class: 'fav', 'aria-pressed': String(favs.has(r.id)), 'aria-label': 'Favori : ' + r.title, onClick: () => {
      const on = favs.toggle(r.id);
      fav.setAttribute('aria-pressed', String(on));
      if (S.fav && !on) update();
    } }, icon('heart'));
    art.append(fav);
  }
  li.append(art);
  return li;
}

export function listView() {
  const F = ctx.db.settings.features;
  const courses = [...ctx.db.lists.courses.map((c) => c.name)];
  const present = new Map();
  for (const r of ctx.db.recipes) present.set(r.course || '', (present.get(r.course || '') || 0) + 1);
  const courseNames = courses.filter((c) => present.has(c));
  for (const c of present.keys()) if (c && !courseNames.includes(c)) courseNames.push(c);
  if (present.has('')) courseNames.push('');
  const skills = ctx.db.lists.skills.filter((k) => ctx.db.recipes.some((r) => r.skill === k));
  const sourceCounts = new Map();
  for (const r of ctx.db.recipes) if (r.source) sourceCounts.set(r.source, (sourceCounts.get(r.source) || 0) + 1);
  const hasNutrition = F.nutrition && ctx.db.recipes.some((r) => r.nutrition?.phe_mg != null);
  const tagCounts = new Map();
  for (const r of ctx.db.recipes) for (const t of r.tags || []) tagCounts.set(t, (tagCounts.get(t) || 0) + 1);

  const root = h('div', { class: 'wrap' });
  const q = h('input', { id: 'q', type: 'search', value: S.q, placeholder: 'Rechercher…', autocomplete: 'off', enterkeyhint: 'search' });
  const toggle = h('button', { type: 'button', class: 'filters-toggle', 'aria-expanded': 'false', 'aria-controls': 'filters' }, icon('sliders', { size: 18 }), h('span', { class: 'lbl' }, 'Filtres'), icon('down', { size: 18 }));
  root.append(h('form', { class: 'searchbar', role: 'search', onSubmit: (e) => e.preventDefault() },
    h('div', { class: 'searchbox' }, h('label', { class: 'visually-hidden', for: 'q' }, 'Rechercher une recette'), icon('search'), q)));

  const panel = h('form', { id: 'filters', class: 'filters', 'aria-label': 'Filtres', onSubmit: (e) => e.preventDefault() });
  const results = h('section', { 'aria-label': 'Résultats' });
  // bandeau dépliable : la barre « Filtres » et son panneau, juste sous la recherche ; la liste occupe toute la largeur
  root.append(h('div', { class: 'filterband' }, toggle, panel), results);

  // ---- panneau de filtres ----
  const checks = [];
  let srcRef = null;
  const mkCheck = (set, value, label, count) => {
    const id = 'f-' + Math.random().toString(36).slice(2, 8);
    const cb = h('input', { type: 'checkbox', id, checked: set.has(value), onChange: () => { cb.checked ? set.add(value) : set.delete(value); S.limit = PAGE; update(); } });
    checks.push([cb, set, value]);
    return h('label', { class: 'check', for: id }, cb, h('span', {}, label), count != null ? h('small', {}, count) : null);
  };
  const flag = (key, label) => {
    const id = 'f-' + key;
    const cb = h('input', { type: 'checkbox', id, checked: S[key], onChange: () => { S[key] = cb.checked; S.limit = PAGE; update(); } });
    checks.push([cb, null, key]);
    return h('label', { class: 'check', for: id }, cb, h('span', {}, label));
  };
  panel.append(h('fieldset', { class: 'wide' }, h('legend', {}, 'Type de plat'), h('div', { class: 'scroll', tabindex: '0', role: 'group', 'aria-label': 'Liste des types de plat (défilement)' }, courseNames.map((c) => mkCheck(S.courses, c, c || 'Non classé', present.get(c))))));
  if (skills.length) panel.append(h('fieldset', {}, h('legend', {}, 'Niveau'), skills.map((k) => mkCheck(S.skills, k, k))));
  const timeSel = h('select', { id: 'f-time', 'aria-label': 'Temps total maximum', onChange: () => { S.maxTime = Number(timeSel.value); S.limit = PAGE; update(); } },
    [[0, 'Peu importe'], [15, '15 min maximum'], [30, '30 min maximum'], [60, '1 h maximum'], [120, '2 h maximum']].map(([v, l]) => h('option', { value: v, selected: S.maxTime === v }, l)));
  panel.append(h('fieldset', {}, h('legend', {}, 'Temps total'), timeSel));
  if (sourceCounts.size) {
    const noneCount = ctx.db.recipes.length - [...sourceCounts.values()].reduce((a, b) => a + b, 0);
    const srcSel = h('select', { id: 'f-source', 'aria-label': 'Provenance de la recette', onChange: () => { S.source = srcSel.value; S.limit = PAGE; update(); } },
      [['', 'Toutes les provenances'], ...[...sourceCounts].map(([n, c]) => [n, `${n} (${c})`]), ...(noneCount ? [[NO_SOURCE, `Sans provenance (${noneCount})`]] : [])]
        .map(([v, l]) => h('option', { value: v, selected: S.source === v }, l)));
    srcRef = srcSel;
    panel.append(h('fieldset', {}, h('legend', {}, 'Provenance'), srcSel));
  }
  const flags = [flag('photo', 'Avec photo')];
  if (F.validated) flags.push(flag('validated', 'Validées par la diététicienne'));
  if (F.favorites) flags.push(flag('fav', 'Mes favoris'));
  panel.append(h('fieldset', {}, h('legend', {}, 'Afficher seulement'), flags));

  const datalist = h('datalist', { id: 'tags-list' }, [...tagCounts.keys()].sort((a, b) => a.localeCompare(b, 'fr')).map((t) => h('option', { value: t })));
  const tagBox = (key, legend, ph) => {
    const input = h('input', { type: 'text', list: 'tags-list', placeholder: ph, 'aria-label': legend, autocomplete: 'off' });
    const add = () => { const v = input.value.trim(); if (v && !S[key].includes(v)) { S[key].push(v); S.limit = PAGE; update(); } input.value = ''; };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); add(); } });
    input.addEventListener('change', add);
    return h('fieldset', {}, h('legend', {}, legend), input);
  };
  panel.append(datalist, tagBox('inc', 'Avec les ingrédients…', 'ex. pomme de terre'), tagBox('exc', 'Sans les ingrédients…', 'ex. œuf'));
  let pheIn = null;
  if (hasNutrition) {
    pheIn = h('input', { type: 'number', min: 0, step: 5, inputMode: 'numeric', placeholder: 'ex. 40', 'aria-label': 'Phénylalanine maximum par portion, en mg', value: S.phe ?? '' });
    pheIn.addEventListener('input', () => { S.phe = pheIn.value === '' ? null : Number(pheIn.value); S.limit = PAGE; update(); });
    panel.append(h('fieldset', {}, h('legend', {}, 'Phé max par portion (mg)'), pheIn));
  }
  panel.append(h('div', { class: 'wide' }, h('button', { type: 'button', class: 'btn btn-small', onClick: () => { reset(); } }, icon('undo', { size: 16 }), 'Tout effacer')));
  toggle.addEventListener('click', () => {
    const open = panel.classList.toggle('open');
    toggle.setAttribute('aria-expanded', String(open));
  });

  // ---- résultats ----
  const count = h('p', { class: 'count', 'aria-live': 'polite' });
  const sortSel = h('select', { id: 'sort', 'aria-label': 'Trier par', onChange: () => { S.sort = sortSel.value; S.mixed = false; S.limit = PAGE; update(); } },
    [['rand', 'Ordre aléatoire'], ['az', 'Ordre alphabétique'], ['new', 'Les plus récentes'], ['time', 'Temps le plus court']].concat(hasNutrition ? [['phe', 'Moins de Phé']] : []).map(([v, l]) => h('option', { value: v, selected: S.sort === v }, l)));
  const mix = h('button', { type: 'button', class: 'btn btn-small', onClick: () => { shuffle(); S.sort = sortSel.value = 'rand'; S.mixed = true; S.limit = PAGE; update(); } }, icon('shuffle', { size: 16 }), 'Rafraîchir de façon aléatoire');
  const chips = h('ul', { class: 'chips', 'aria-label': 'Filtres actifs' });
  const grid = h('ul', { class: 'grid' });
  const more = h('div', { class: 'more' });
  results.append(h('h2', { class: 'visually-hidden' }, 'Liste des recettes'), h('div', { class: 'resultbar' }, count, h('div', { class: 'resulttools' }, mix, h('label', { class: 'hint' }, 'Trier : ', sortSel))), chips, grid, more);

  function reset() {
    Object.assign(S, { q: '', maxTime: 0, photo: false, validated: false, fav: false, source: '', inc: [], exc: [], phe: null, limit: PAGE });
    if (srcRef) srcRef.value = '';
    S.courses.clear(); S.skills.clear();
    q.value = ''; timeSel.value = '0'; if (pheIn) pheIn.value = '';
    for (const [cb, set, v] of checks) cb.checked = set ? set.has(v) : !!S[v];
    update();
  }

  let shown = 0;
  let list = [];
  const chip = (label, onRemove, cls = '') => h('li', { class: 'chip ' + cls }, label, h('button', { type: 'button', 'aria-label': 'Retirer le filtre : ' + label, onClick: onRemove }, icon('close', { size: 14 })));
  function syncChecks() { for (const [cb, set, v] of checks) cb.checked = set ? set.has(v) : !!S[v]; }
  function update() {
    list = filtered();
    shown = Math.min(S.limit, list.length);
    grid.replaceChildren(...list.slice(0, shown).map(card));
    chips.replaceChildren();
    for (const c of S.courses) chips.append(chip(c || 'Non classé', () => { S.courses.delete(c); syncChecks(); update(); }));
    for (const k of S.skills) chips.append(chip(k, () => { S.skills.delete(k); syncChecks(); update(); }));
    if (S.maxTime) chips.append(chip(`≤ ${fmtMin(S.maxTime)}`, () => { S.maxTime = 0; timeSel.value = '0'; update(); }));
    if (S.photo) chips.append(chip('Avec photo', () => { S.photo = false; syncChecks(); update(); }));
    if (S.validated) chips.append(chip('Validées', () => { S.validated = false; syncChecks(); update(); }));
    if (S.fav) chips.append(chip('Favoris', () => { S.fav = false; syncChecks(); update(); }));
    if (S.source) chips.append(chip(S.source === NO_SOURCE ? 'Sans provenance' : S.source, () => { S.source = ''; if (srcRef) srcRef.value = ''; update(); }));
    for (const t of S.inc) chips.append(chip('avec ' + t, () => { S.inc = S.inc.filter((x) => x !== t); update(); }));
    for (const t of S.exc) chips.append(chip('sans ' + t, () => { S.exc = S.exc.filter((x) => x !== t); update(); }, 'exclude'));
    if (S.phe != null) chips.append(chip(`Phé ≤ ${S.phe} mg`, () => { S.phe = null; if (pheIn) pheIn.value = ''; update(); }));
    count.textContent = `${list.length} ${plural(list.length, 'recette', 'recettes')}` + (S.q.trim() ? ` pour « ${S.q.trim()} »` : '');
    const n = activeCount();
    toggle.querySelector('.lbl').textContent = n ? `Filtres (${n})` : 'Filtres';
    more.replaceChildren();
    if (!list.length) {
      grid.replaceChildren();
      more.append(h('div', { class: 'empty' }, h('p', {}, 'Aucune recette ne correspond à votre recherche.'), h('button', { type: 'button', class: 'btn', onClick: reset }, 'Effacer la recherche et les filtres')));
    } else if (shown < list.length) {
      more.append(h('button', { type: 'button', class: 'btn', onClick: () => {
        S.limit += PAGE;
        const from = shown;
        shown = Math.min(S.limit, list.length);
        const fresh = list.slice(from, shown).map(card);
        grid.append(...fresh);
        fresh[0]?.querySelector('a')?.focus({ preventScroll: false });
        if (shown >= list.length) more.replaceChildren(); else more.firstChild.textContent = `Afficher plus (${list.length - shown} restantes)`;
      } }, `Afficher plus (${list.length - shown} restantes)`));
    }
  }
  q.addEventListener('input', debounce(() => { S.q = q.value; S.mixed = false; S.limit = PAGE; update(); }));
  update();
  return root;
}

// Télécharge tout le contenu chiffré (catalogue + photos) pour le garder sur l'appareil : cuisine sans réseau.
async function prepareOffline() {
  try {
    await navigator.serviceWorker.ready;
    await Promise.all([load('manifest.json'), load('data.enc')]);
    const files = Object.values(ctx.db.images).flatMap((im) => [im.file, im.thumb]).filter(Boolean);
    for (let i = 0; i < files.length; i++) {
      if (i % 10 === 0) toast(`Téléchargement des photos : ${i} / ${files.length}…`, { ms: 1200 });
      await load('img/' + files[i]);
    }
    toast('Recettes disponibles hors connexion sur cet appareil.');
  } catch { toast('Impossible de préparer le mode hors connexion pour le moment.', { error: true }); }
}

// ---- coquille de l'application et routage ----
export function startReader(app) {
  buildIndex();
  shuffle();
  const s = ctx.db.settings;
  const main = h('main', { id: 'main', tabindex: '-1' });
  const showHeader = s.header === 'always' || (s.header !== 'never' && !ctx.embedded);
  const sizeBtn = (label, dir, txt) => h('button', { type: 'button', class: 'btn btn-small', 'aria-label': label, onClick: () => bumpScale(dir) }, txt);
  const sizeBtns = [sizeBtn('Réduire la taille du texte', -1, 'A−'), sizeBtn('Augmenter la taille du texte', 1, 'A+')];
  // « Plein écran » (dans Yapla) : ouvre l'outil dans un nouvel onglet en lui transmettant le code de déblocage (dans la partie # de l'adresse :
  // elle n'est jamais envoyée au serveur, et l'outil la retire de la barre d'adresse dès qu'il l'a lue).
  const openFull = () => {
    const code = session.get('k');
    window.open(location.origin + location.pathname + location.search + (code ? '#k=' + encodeURIComponent(code) : ''), '_blank', 'noopener');
  };
  if (ctx.embedded && s.features.fullscreen !== false) {
    sizeBtns.push(h('button', { type: 'button', class: 'btn btn-small', 'aria-label': 'Plein écran (s’ouvre dans un nouvel onglet)', onClick: openFull }, icon('expand', { size: 16 }), 'Plein écran'));
  }
  const banner = h('div', { class: 'offline-banner no-print', role: 'status', hidden: navigator.onLine !== false }, 'Vous êtes hors connexion : les recettes déjà consultées restent disponibles.');
  window.addEventListener('online', () => { banner.hidden = true; });
  window.addEventListener('offline', () => { banner.hidden = false; });
  // dans l'iframe Yapla : ni lien d'administration, ni mode hors connexion (inutiles et sans effet dans ce contexte)
  const links = [s.siteUrl ? h('a', { href: s.siteUrl, target: '_blank', rel: 'noopener noreferrer' }, 'Site de l’association') : null,
    !ctx.embedded && 'serviceWorker' in navigator ? h('button', { type: 'button', class: 'linklike', onClick: prepareOffline }, 'Utiliser hors connexion') : null,
    !ctx.embedded ? h('a', { href: '#/admin' }, 'Administration') : null].filter(Boolean);
  const foot = h('footer', { class: 'foot wrap' },
    s.footer ? h('p', {}, s.footer) : null,
    s.disclaimer ? h('p', {}, s.disclaimer) : null,
    links.length ? h('nav', { 'aria-label': 'Liens' }, links.flatMap((l, i) => (i ? [' · ', l] : [l]))) : null);
  // en-tête : logo + titre (hors Yapla) ; sinon un titre masqué visuellement (pour les lecteurs d'écran) et une barre discrète de taille du texte
  const head = showHeader
    ? [h('header', { class: 'top' }, h('div', { class: 'wrap' }, brand(s), h('div', { class: 'tools no-print' }, sizeBtns)))]
    : [h('header', { class: 'visually-hidden' }, h('h1', {}, s.title)),
       h('div', { class: 'wrap minibar no-print' }, h('span', { class: 'hint', id: 'txtsize' }, 'Taille du texte'), h('span', { role: 'group', 'aria-labelledby': 'txtsize', class: 'tools' }, sizeBtns))];
  app.replaceChildren(h('a', { class: 'skip', href: '#main', onClick: (e) => { e.preventDefault(); main.focus(); } }, 'Aller au contenu'), ...head, banner, main, foot);
  document.body.classList.toggle('no-header', !showHeader);
  document.body.classList.toggle('embedded', ctx.embedded);
  document.title = s.title;

  let cleanup = null;
  let lastWasList = false;
  const route = () => {
    if (location.hash.startsWith('#/admin')) return;
    cleanup?.(); cleanup = null;
    if (lastWasList) S.scroll = window.scrollY;
    const m = /^#\/(r|cuisine)\/(\d+)/.exec(location.hash);
    const r = m && ctx.db.recipes.find((x) => x.id === Number(m[2]));
    if (m && r) {
      const view = m[1] === 'r' ? renderDetail(r) : renderCook(r);
      cleanup = view.cleanup || null;
      main.replaceChildren(view.el);
      document.title = r.title + ' — ' + s.title;
      lastWasList = false;
      window.scrollTo(0, 0);
      view.focus?.focus({ preventScroll: true });
    } else {
      if (m && !r) toast('Cette recette n’existe plus.', { error: true });
      main.replaceChildren(listView());
      document.title = s.title;
      window.scrollTo(0, lastWasList ? 0 : S.scroll);
      lastWasList = true;
    }
  };
  window.addEventListener('hashchange', route);
  route();
  return () => { window.removeEventListener('hashchange', route); cleanup?.(); document.body.classList.remove('cooking'); };
}
