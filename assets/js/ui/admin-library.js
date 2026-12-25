// Administration : bibliothèque d'images, listes (types de plat, niveaux, étiquettes) et réglages.
import { ctx, h, icon, media, toast, dialog, confirmBox, forgetImageUrls, applyTheme } from './common.js';
import { A, touch } from './admin-state.js';
import { field, text, textarea, select, bindText, bindCheck, checkField, iconBtn, promptBox, uid } from './admin-ui.js';
import { processImage } from '../lib/imgproc.js';
import { newImageId, usedImageIds, cleanTags, DEFAULT_SETTINGS, safeUrl } from '../lib/db.js';
import { placeholderArt } from '../lib/icons.js';
import { ART_KEYS, ART_LABELS } from '../lib/art.js';
import { describeComposed, COMPOSED_PREFIX } from '../lib/compose.js';
import { contrast, paletteFor, hexToRgb } from '../lib/color.js';
import { normalize } from '../lib/text.js';
import { debounce } from '../lib/dom.js';

// ---------- images ----------
export async function addImageFromFile(file, { replaceId = null, name = null } = {}) {
  const { full, thumb } = await processImage(file);
  const id = replaceId || newImageId();
  const prev = A.db.images[id] || {};
  A.db.images[id] = { ...prev, id, name: prev.name || name || file.name, alt: prev.alt || '', file: prev.file || null, thumb: prev.thumb || null,
    legacy: prev.legacy || null, legacyThumb: prev.legacyThumb || null, w: full.w, h: full.h, mime: full.mime, missing: false };
  ctx.pending.set(id, { full, thumb });
  forgetImageUrls();
  touch();
  return id;
}

export const imageStatus = (id) => {
  const im = A.db.images[id];
  if (ctx.pending.has(id)) return 'nouvelle';
  if (im.file) return 'chiffrée';
  if (im.legacy) return 'externe';
  return 'manquante';
};

// Sélecteur d'image : bibliothèque + téléversement. Renvoie un id, null (« aucune image ») ou undefined (annulé).
export function pickImage({ current = null, title = 'Choisir une image' } = {}) {
  return new Promise((resolve) => {
    const dlg = h('dialog', { 'aria-label': title, style: { width: 'min(96vw, 760px)', maxWidth: '96vw' } });
    const q = text({ placeholder: 'Rechercher par nom…', 'aria-label': 'Rechercher une image', id: uid() });
    const grid = h('div', { class: 'pick-grid' });
    const status = h('p', { role: 'status', class: 'hint' });
    let limit = 36;
    const done = (v) => { dlg.close(); resolve(v); };
    const draw = () => {
      const t = normalize(q.value);
      const ids = Object.keys(A.db.images).filter((id) => !t || normalize(A.db.images[id].name).includes(t));
      grid.replaceChildren(...ids.slice(0, limit).map((id) => h('button', { type: 'button', class: 'pick', 'aria-label': A.db.images[id].name || id, 'aria-pressed': String(id === current), onClick: () => done(id) },
        media(id, { kind: 'thumb', alt: '' }), h('span', {}, A.db.images[id].name || id))));
      if (ids.length > limit) grid.append(h('button', { type: 'button', class: 'btn', onClick: () => { limit += 36; draw(); } }, `Afficher plus (${ids.length - limit})`));
      if (!ids.length) grid.append(h('p', { class: 'hint' }, 'Aucune image. Téléversez-en une ci-dessus.'));
    };
    q.addEventListener('input', debounce(draw, 150));
    const file = h('input', { type: 'file', accept: 'image/*', id: uid(), onChange: async () => {
      const f = file.files[0];
      if (!f) return;
      status.textContent = 'Traitement de l’image…';
      try { done(await addImageFromFile(f)); } catch (e) { status.textContent = e.message; }
    } });
    dlg.append(h('h2', { style: { fontSize: '1.2rem' } }, title),
      field('Téléverser une nouvelle image', file, 'PNG, JPEG, WebP ou GIF. L’image est automatiquement réduite et compressée.'), status,
      h('div', { class: 'field' }, h('label', { for: q.id }, 'Ou choisir dans la bibliothèque'), q), grid,
      h('div', { class: 'dlg-actions' }, h('button', { type: 'button', class: 'btn', onClick: () => done(undefined) }, 'Annuler'), h('button', { type: 'button', class: 'btn btn-danger', onClick: () => done(null) }, 'Aucune image')));
    dlg.addEventListener('close', () => { dlg.remove(); resolve(undefined); });
    document.body.append(dlg);
    draw();
    dlg.showModal();
  });
}

export function imagesView() {
  const root = h('div');
  const prog = h('p', { role: 'status', class: 'hint', 'aria-live': 'polite' });
  const q = text({ id: uid(), placeholder: 'Rechercher…', 'aria-label': 'Rechercher une image' });
  const filter = select([['all', 'Toutes'], ['external', 'Externes (à rapatrier)'], ['unused', 'Non utilisées'], ['missing', 'Manquantes'], ['new', 'Nouvelles (non publiées)']], 'all', { id: uid(), 'aria-label': 'Filtrer' });
  const grid = h('div', { class: 'img-grid' });
  const count = h('p', { class: 'count' });
  let limit = 48;

  async function runBatch(items, worker, label) {
    let ok = 0; const errors = [];
    for (let i = 0; i < items.length; i++) {
      prog.textContent = `${label} : ${i + 1} / ${items.length}…`;
      try { await worker(items[i]); ok++; } catch (e) { errors.push(`${items[i].name || items[i]} : ${e.message}`); }
      if (i % 5 === 0) await new Promise((r) => setTimeout(r, 0));
    }
    prog.textContent = `${label} terminé : ${ok} réussie(s), ${errors.length} erreur(s).`;
    if (errors.length) dialog({ title: 'Quelques images posent problème', body: h('ul', {}, errors.slice(0, 30).map((e) => h('li', {}, e))), actions: [{ label: 'Fermer', value: true, cls: 'btn-primary' }] });
    draw();
  }

  async function importFiles(files, addUnknown) {
    const list = [...files].filter((f) => /^image\//.test(f.type) || /\.(png|jpe?g|gif|webp)$/i.test(f.name));
    const byName = new Map();
    const add = (k, id) => { if (k) (byName.get(k.toLowerCase()) || byName.set(k.toLowerCase(), []).get(k.toLowerCase())).push(id); };
    for (const [id, im] of Object.entries(A.db.images)) { add(im.name, id); if (im.legacy) { try { add(decodeURIComponent(im.legacy.split('/').pop()), id); } catch { /* ignoré */ } } add(id, id); }
    let matched = 0, added = 0, skipped = 0;
    await runBatch(list, async (f) => {
      const base = f.name.toLowerCase();
      const noExt = base.replace(/\.[a-z0-9]+$/, '');
      const ids = byName.get(base) || (A.db.images[noExt] ? [noExt] : null);
      if (ids && ids.length === 1) { await addImageFromFile(f, { replaceId: ids[0] }); matched++; return; }
      if (/-\d+x\d+\.[a-z0-9]+$/i.test(base)) { skipped++; return; }   // miniatures générées par WordPress
      if (addUnknown) { await addImageFromFile(f); added++; } else skipped++;
    }, 'Import');
    prog.textContent += ` ${matched} reconnue(s) et associée(s), ${added} ajoutée(s) à la bibliothèque, ${skipped} ignorée(s).`;
  }

  const multi = h('input', { type: 'file', accept: 'image/*', multiple: true, id: uid(), onChange: () => importFiles(multi.files, true) });
  const dir = h('input', { type: 'file', id: uid(), webkitdirectory: true, multiple: true, onChange: () => importFiles(dir.files, addUnknown.checked) });
  dir.setAttribute('webkitdirectory', '');
  const addUnknown = h('input', { type: 'checkbox', id: uid(), checked: false });

  const externals = () => Object.keys(A.db.images).filter((id) => imageStatus(id) === 'externe');
  const auto = h('button', { type: 'button', class: 'btn', onClick: async () => {
    const ids = externals();
    if (!ids.length) { toast('Aucune image externe à rapatrier.'); return; }
    let stop = false;
    await runBatch(ids, async (id) => {
      if (stop) throw new Error('interrompu');
      const im = A.db.images[id];
      let res;
      try { res = await fetch(im.legacy, { mode: 'cors' }); } catch { stop = true; throw new Error('téléchargement bloqué par l’ancien site (CORS)'); }
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const blob = await res.blob();
      await addImageFromFile(new File([blob], im.name || id, { type: blob.type }), { replaceId: id });
    }, 'Rapatriement');
    if (stop) prog.textContent += ' L’ancien site n’autorise pas le téléchargement automatique : utilisez l’import d’un dossier (ci-dessus) ou la commande « npm run images » (voir le guide).';
  } }, icon('download', { size: 18 }), 'Essayer de rapatrier automatiquement');

  root.append(h('h2', {}, 'Images'),
    h('p', { class: 'hint' }, 'Les images sont réduites, compressées puis chiffrées au moment de la publication. Une image « externe » est encore lue depuis l’ancien site : rapatriez-la pour qu’elle soit stockée dans l’outil.'),
    h('div', { class: 'panel' }, h('h3', {}, 'Ajouter ou rapatrier des images'),
      field('Ajouter des images (plusieurs possibles)', multi),
      field('Importer un dossier (ex. le dossier « uploads » de l’ancien site)', dir, 'Les fichiers sont associés automatiquement aux images connues grâce à leur nom ; les miniatures WordPress sont ignorées.'),
      checkField('Ajouter aussi les fichiers non reconnus comme nouvelles images', addUnknown), h('p', {}, auto), prog),
    h('div', { class: 'toolbar' }, field('Rechercher', q), field('Afficher', filter)), count, grid);

  function draw() {
    const used = usedImageIds(A.db);
    const t = normalize(q.value);
    const ids = Object.keys(A.db.images).filter((id) => {
      const im = A.db.images[id];
      if (t && !normalize(im.name).includes(t)) return false;
      const st = imageStatus(id);
      return filter.value === 'all' || (filter.value === 'external' && st === 'externe') || (filter.value === 'unused' && !used.has(id)) || (filter.value === 'missing' && st === 'manquante') || (filter.value === 'new' && st === 'nouvelle');
    });
    count.textContent = `${ids.length} image(s) — dont ${externals().length} externe(s) à rapatrier`;
    grid.replaceChildren(...ids.slice(0, limit).map((id) => {
      const im = A.db.images[id];
      const st = imageStatus(id);
      const alt = text({ value: im.alt || '', id: uid(), 'aria-label': 'Texte alternatif de ' + (im.name || id), placeholder: 'Description (accessibilité)' });
      alt.addEventListener('input', () => { im.alt = alt.value; touch(); });
      const rep = h('input', { type: 'file', accept: 'image/*', class: 'visually-hidden', id: uid(), onChange: async () => { if (!rep.files[0]) return; try { await addImageFromFile(rep.files[0], { replaceId: id }); draw(); } catch (e) { toast(e.message, { error: true }); } } });
      return h('article', { class: 'img-card' }, media(id, { kind: 'thumb', alt: im.alt || '' }),
        h('p', { class: 'name', title: im.name }, im.name || id),
        h('p', { class: 'hint' }, h('span', { class: 'chip' }, st), ' ', used.has(id) ? `utilisée ${used.get(id)} fois` : 'non utilisée'),
        alt,
        h('div', { class: 'row-actions' }, rep, h('label', { class: 'btn btn-small', for: rep.id }, icon('upload', { size: 16 }), 'Remplacer'),
          used.has(id) ? null : h('button', { type: 'button', class: 'btn btn-small btn-danger', onClick: async () => {
            if (await confirmBox(`Supprimer « ${im.name || id} » de la bibliothèque ?`, { ok: 'Supprimer', danger: true })) { delete A.db.images[id]; ctx.pending.delete(id); touch(); draw(); }
          } }, icon('trash', { size: 16 }), 'Supprimer')));
    }));
    if (ids.length > limit) grid.append(h('button', { type: 'button', class: 'btn', onClick: () => { limit += 48; draw(); } }, `Afficher plus (${ids.length - limit})`));
  }
  q.addEventListener('input', debounce(() => { limit = 48; draw(); }, 150));
  filter.addEventListener('change', () => { limit = 48; draw(); });
  draw();
  return root;
}

// ---------- listes ----------
function move(arr, i, d) { const j = i + d; if (j < 0 || j >= arr.length) return false; [arr[i], arr[j]] = [arr[j], arr[i]]; return true; }

export function listsView() {
  const root = h('div');
  const usage = (key, name) => A.db.recipes.filter((r) => (r[key] || '') === name).length;

  function renameIn(key, list, i, newName) {
    const old = list[i].name ?? list[i];
    newName = newName.trim();
    if (!newName || newName === old) return false;
    const exists = list.some((x, k) => k !== i && (x.name ?? x) === newName);
    for (const r of A.db.recipes) if (r[key] === old) r[key] = newName;
    if (exists) list.splice(i, 1); else if (typeof list[i] === 'string') list[i] = newName; else list[i].name = newName;
    return true;
  }

  const coursesBox = h('div'), skillsBox = h('div'), tagsBox = h('div'), sourcesBox = h('div');
  const tq = text({ id: uid(), placeholder: 'Filtrer les étiquettes…', 'aria-label': 'Filtrer les étiquettes' });
  let tagLimit = 60;

  function drawCourses() {
    const list = A.db.lists.courses;
    coursesBox.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Type de plat', 'Illustration', 'Recettes', 'Actions'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, list.map((c, i) => {
        const nameIn = text({ value: c.name, id: uid(), 'aria-label': 'Nom du type de plat' });
        nameIn.addEventListener('change', async () => {
          const old = c.name;
          if (list.some((x, k) => k !== i && x.name === nameIn.value.trim()) && !(await confirmBox(`« ${nameIn.value.trim()} » existe déjà : fusionner les deux types de plat ?`, { ok: 'Fusionner' }))) { nameIn.value = old; return; }
          if (renameIn('course', list, i, nameIn.value)) { touch(); drawCourses(); }
        });
        const ic = select([['', 'Automatique (adaptée à chaque recette)'], ...ART_KEYS.map((k) => [k, ART_LABELS[k]])], c.icon || '', { id: uid(), 'aria-label': 'Illustration de ' + c.name });
        ic.addEventListener('change', () => { c.icon = ic.value; touch(); drawCourses(); });
        const prev = h('span', { class: 'art-prev', 'aria-hidden': 'true' }, placeholderArt(c.icon && ART_KEYS.includes(c.icon) ? c.icon : COMPOSED_PREFIX + describeComposed({ id: 1, title: c.name, course: c.name })));
        return h('tr', {}, h('td', {}, nameIn), h('td', {}, prev, ic), h('td', {}, String(usage('course', c.name))),
          h('td', { class: 'row-actions' },
            iconBtn('arrowUp', 'Monter', () => { if (move(list, i, -1)) { touch(); drawCourses(); } }), iconBtn('arrowDown', 'Descendre', () => { if (move(list, i, 1)) { touch(); drawCourses(); } }),
            iconBtn('trash', 'Supprimer ' + c.name, async () => {
              const n = usage('course', c.name);
              if (!(await confirmBox(n ? `${n} recette(s) seront classées « Non classé ». Supprimer « ${c.name} » ?` : `Supprimer « ${c.name} » ?`, { ok: 'Supprimer', danger: true }))) return;
              for (const r of A.db.recipes) if (r.course === c.name) r.course = '';
              list.splice(i, 1); touch(); drawCourses();
            }, 'btn-danger')));
      }))));
    const nn = text({ id: uid(), 'aria-label': 'Nouveau type de plat', placeholder: 'Nouveau type de plat' });
    coursesBox.append(h('form', { class: 'inline-form', onSubmit: (e) => { e.preventDefault(); const v = nn.value.trim(); if (v && !list.some((c) => c.name === v)) { list.push({ name: v, icon: '' }); touch(); drawCourses(); } } }, nn, h('button', { class: 'btn btn-primary', type: 'submit' }, icon('plus', { size: 18 }), 'Ajouter')));
  }

  function drawSkills() {
    const list = A.db.lists.skills;
    skillsBox.replaceChildren(h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Niveau', 'Recettes', 'Actions'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, list.map((k, i) => {
        const nameIn = text({ value: k, id: uid(), 'aria-label': 'Nom du niveau' });
        nameIn.addEventListener('change', () => { if (renameIn('skill', list, i, nameIn.value)) { touch(); drawSkills(); } });
        return h('tr', {}, h('td', {}, nameIn), h('td', {}, String(usage('skill', k))), h('td', { class: 'row-actions' },
          iconBtn('arrowUp', 'Monter', () => { if (move(list, i, -1)) { touch(); drawSkills(); } }), iconBtn('arrowDown', 'Descendre', () => { if (move(list, i, 1)) { touch(); drawSkills(); } }),
          iconBtn('trash', 'Supprimer ' + k, async () => {
            const n = usage('skill', k);
            if (!(await confirmBox(n ? `${n} recette(s) n’auront plus de niveau. Supprimer « ${k} » ?` : `Supprimer « ${k} » ?`, { ok: 'Supprimer', danger: true }))) return;
            for (const r of A.db.recipes) if (r.skill === k) r.skill = '';
            list.splice(i, 1); touch(); drawSkills();
          }, 'btn-danger')));
      }))));
    const nn = text({ id: uid(), 'aria-label': 'Nouveau niveau', placeholder: 'Nouveau niveau' });
    skillsBox.append(h('form', { class: 'inline-form', onSubmit: (e) => { e.preventDefault(); const v = nn.value.trim(); if (v && !list.includes(v)) { list.push(v); touch(); drawSkills(); } } }, nn, h('button', { class: 'btn btn-primary', type: 'submit' }, icon('plus', { size: 18 }), 'Ajouter')));
  }

  function drawSources() {
    const list = A.db.lists.sources || (A.db.lists.sources = []);
    sourcesBox.replaceChildren(list.length ? h('div', { class: 'tbl-wrap', tabindex: '0', role: 'region', 'aria-label': 'Tableau des provenances (défilement horizontal)' }, h('table', { class: 'tbl' }, h('thead', {}, h('tr', {}, ['Nom de la provenance', 'Adresse de la page (lien de l’étiquette)', 'Mention affichée sous la recette', 'Recettes', 'Actions'].map((t) => h('th', { scope: 'col' }, t)))),
      h('tbody', {}, list.map((s, i) => {
        const nameIn = text({ value: s.name, id: uid(), 'aria-label': 'Nom de la provenance' });
        nameIn.addEventListener('change', () => { if (renameIn('source', list, i, nameIn.value)) { touch(); drawSources(); } });
        const urlIn = text({ value: s.url || '', id: uid(), type: 'url', inputMode: 'url', placeholder: 'https://…', 'aria-label': 'Adresse de la page pour ' + s.name });
        urlIn.addEventListener('change', () => {
          const v = urlIn.value.trim();
          const ok = !v || safeUrl(v);
          if (!ok) { toast('Adresse invalide : elle doit commencer par https://', { error: true }); urlIn.value = s.url || ''; return; }
          s.url = v ? safeUrl(v) : ''; touch(); drawSources();
        });
        const credIn = textarea({ rows: 2, id: uid(), 'aria-label': 'Mention pour ' + s.name }); credIn.value = s.credit || '';
        credIn.addEventListener('change', () => { s.credit = credIn.value.trim(); touch(); });
        return h('tr', {}, h('td', {}, nameIn), h('td', {}, urlIn), h('td', {}, credIn), h('td', {}, String(usage('source', s.name))),
          h('td', { class: 'row-actions' }, iconBtn('trash', 'Supprimer ' + s.name, async () => {
            const n = usage('source', s.name);
            if (!(await confirmBox(n ? `${n} recette(s) n’auront plus de provenance affichée. Supprimer « ${s.name} » ?` : `Supprimer « ${s.name} » ?`, { ok: 'Supprimer', danger: true }))) return;
            for (const r of A.db.recipes) if (r.source === s.name) { r.source = ''; r.source_ref = ''; }
            list.splice(i, 1); touch(); drawSources();
          }, 'btn-danger')));
      })))) : h('p', { class: 'hint' }, 'Aucune provenance pour le moment.'));
    const nn = text({ id: uid(), 'aria-label': 'Nouvelle provenance', placeholder: 'Nouvelle provenance (ex. nom d’un livre)' });
    sourcesBox.append(h('form', { class: 'inline-form', onSubmit: (e) => { e.preventDefault(); const v = nn.value.trim(); if (v && !list.some((s) => s.name === v)) { list.push({ name: v, url: '', credit: '' }); touch(); drawSources(); } } }, nn, h('button', { class: 'btn btn-primary', type: 'submit' }, icon('plus', { size: 18 }), 'Ajouter')));
  }

  function drawTags() {
    const counts = new Map();
    for (const r of A.db.recipes) for (const t of r.tags || []) counts.set(t, (counts.get(t) || 0) + 1);
    const f = normalize(tq.value);
    const all = [...counts.entries()].filter(([t]) => !f || normalize(t).includes(f)).sort((a, b) => a[0].localeCompare(b[0], 'fr'));
    tagsBox.replaceChildren(h('p', { class: 'hint' }, `${counts.size} étiquettes (ingrédients clés).`),
      h('ul', { class: 'taglist' }, all.slice(0, tagLimit).map(([t, n]) => h('li', {}, h('span', {}, t, ' ', h('small', { class: 'hint' }, `(${n})`)),
        iconBtn('edit', 'Renommer ' + t, async () => {
          const v = await promptBox('Renommer l’étiquette', 'Nouveau nom (un nom déjà existant fusionne les deux)', t);
          if (!v || v === t) return;
          for (const r of A.db.recipes) if ((r.tags || []).includes(t)) r.tags = cleanTags(r.tags.map((x) => (x === t ? v : x)));
          touch(); drawTags();
        }),
        iconBtn('trash', 'Supprimer ' + t, async () => {
          if (!(await confirmBox(`Retirer « ${t} » de ${n} recette(s) ?`, { ok: 'Retirer', danger: true }))) return;
          for (const r of A.db.recipes) r.tags = (r.tags || []).filter((x) => x !== t);
          touch(); drawTags();
        }, 'btn-danger')))),
      all.length > tagLimit ? h('button', { type: 'button', class: 'btn', onClick: () => { tagLimit += 60; drawTags(); } }, `Afficher plus (${all.length - tagLimit})`) : null);
  }
  tq.addEventListener('input', debounce(() => { tagLimit = 60; drawTags(); }, 150));
  drawCourses(); drawSkills(); drawSources(); drawTags();
  root.append(h('h2', {}, 'Listes'),
    h('section', { class: 'panel', 'aria-labelledby': 'l-c' }, h('h3', { id: 'l-c' }, 'Types de plat'), h('p', { class: 'hint' }, 'L’ordre ci-dessous est celui des filtres affichés aux adhérents.'), coursesBox),
    h('section', { class: 'panel', 'aria-labelledby': 'l-s' }, h('h3', { id: 'l-s' }, 'Niveaux'), skillsBox),
    h('section', { class: 'panel', 'aria-labelledby': 'l-p' }, h('h3', { id: 'l-p' }, 'Provenances (livres, sites…)'),
      h('p', { class: 'hint' }, 'Chaque recette peut porter une étiquette de provenance : un clic dessus ouvre, dans un nouvel onglet, l’adresse indiquée ici. La mention est affichée sous la recette.'), sourcesBox),
    h('section', { class: 'panel', 'aria-labelledby': 'l-t' }, h('h3', { id: 'l-t' }, 'Étiquettes (ingrédients)'), field('Filtrer', tq), tagsBox));
  return root;
}

// ---------- réglages ----------
const FEATURES = [['fullscreen', 'Bouton « Plein écran » dans Yapla (ouvre l’outil dans un nouvel onglet, code transmis)'], ['favorites', 'Favoris (enregistrés sur l’appareil)'], ['cookMode', 'Mode cuisine (étape par étape)'], ['scaler', 'Ajustement du nombre de portions'], ['print', 'Impression'],
  ['share', 'Partage du lien (hors Yapla)'], ['nutrition', 'Valeurs nutritionnelles (Phé, protéines, énergie)'], ['validated', 'Badge « Validée par … »'], ['notes', 'Notes et remerciements'], ['gallery', 'Photos supplémentaires']];

export function settingsView() {
  const s = A.db.settings;
  const root = h('div');
  const ch = () => { touch(); };
  const hex = text({ id: uid(), value: s.accent, maxLength: 7, 'aria-describedby': 'acc-info' });
  const color = h('input', { type: 'color', id: uid(), value: s.accent, 'aria-label': 'Choisir la couleur' });
  const info = h('p', { id: 'acc-info', class: 'hint', role: 'status' });
  const sync = (v) => {
    if (!hexToRgb(v)) { info.textContent = 'Saisissez une couleur au format #rrggbb.'; return; }
    s.accent = v.toLowerCase(); hex.value = s.accent; color.value = s.accent; applyTheme(s); ch();
    const p = paletteFor(s.accent);
    info.textContent = `Texte sur boutons : contraste ${contrast(p.accent, p.accentInk).toFixed(1)}:1 · Texte coloré : ${contrast(p.accentStrong, '#ffffff').toFixed(1)}:1 (minimum conseillé 4,5:1). Les nuances sont ajustées automatiquement pour rester lisibles.`;
  };
  hex.addEventListener('change', () => sync(hex.value.startsWith('#') ? hex.value : '#' + hex.value));
  color.addEventListener('input', () => sync(color.value));
  sync(s.accent);

  const logoBox = h('div', { class: 'logo-box' });
  const drawLogo = () => logoBox.replaceChildren(
    s.logo && A.db.images[s.logo] ? media(s.logo, { kind: 'full', alt: 'Logo actuel', cls: 'logo-prev' }) : h('p', { class: 'hint' }, 'Logo par défaut (flamme).'),
    h('button', { type: 'button', class: 'btn btn-small', onClick: async () => { const id = await pickImage({ current: s.logo, title: 'Choisir le logo' }); if (id !== undefined) { s.logo = id; ch(); drawLogo(); } } }, icon('image', { size: 16 }), 'Choisir le logo'),
    s.logo ? h('button', { type: 'button', class: 'btn btn-small', onClick: () => { s.logo = null; ch(); drawLogo(); } }, 'Revenir au logo par défaut') : null);
  drawLogo();

  root.append(h('h2', {}, 'Réglages'),
    h('section', { class: 'panel' }, h('h3', {}, 'Textes'),
      field('Titre de l’application', bindText(text({ id: uid() }), s, 'title', ch)),
      field('Sous-titre', bindText(text({ id: uid() }), s, 'subtitle', ch)),
      field('Message d’accueil', bindText(textarea({ id: uid(), rows: 3 }), s, 'welcome', ch)),
      field('Bas de page', bindText(text({ id: uid() }), s, 'footer', ch)),
      field('Avertissement (bas de page)', bindText(textarea({ id: uid(), rows: 3 }), s, 'disclaimer', ch))),
    h('section', { class: 'panel' }, h('h3', {}, 'Apparence'),
      (() => { const sel = select([['auto', 'Automatique : masqué dans Yapla, affiché sur la page de l’outil'], ['always', 'Toujours affiché'], ['never', 'Toujours masqué']], s.header || 'auto', { id: uid() }); sel.addEventListener('change', () => { s.header = sel.value; ch(); }); return field('En-tête (logo et titre)', sel, 'Dans Yapla, la page a déjà son propre en-tête : le mode automatique le masque.'); })(),
      h('div', { class: 'color-row' }, field('Couleur de marque', hex), h('div', { class: 'field' }, h('label', { for: color.id }, 'Sélecteur'), color)), info,
      h('div', { class: 'field' }, h('span', { class: 'lbl' }, 'Logo'), logoBox)),
    h('section', { class: 'panel' }, h('h3', {}, 'Liens'),
      field('Site de l’association', bindText(text({ id: uid(), type: 'url' }), s, 'siteUrl', ch)),
      field('Adresse de Phécile', bindText(text({ id: uid(), type: 'url' }), s, 'phecileUrl', ch), 'Laissez vide pour masquer le bouton dans les fiches.'),
      field('Texte du bouton Phécile', bindText(text({ id: uid() }), s, 'phecileLabel', ch))),
    h('section', { class: 'panel' }, h('h3', {}, 'Fonctionnalités affichées aux adhérents'),
      h('div', { class: 'checks' }, FEATURES.map(([k, l]) => checkField(l, bindCheck(h('input', { type: 'checkbox', id: uid() }), s.features, k, ch)))),
      h('p', {}, h('button', { type: 'button', class: 'btn btn-small', onClick: async () => { if (await confirmBox('Rétablir tous les réglages par défaut (textes, couleur, fonctionnalités) ?', { ok: 'Rétablir' })) { Object.assign(s, structuredClone(DEFAULT_SETTINGS), { logo: s.logo }); applyTheme(s); ch(); root.replaceWith(settingsView()); } } }, icon('undo', { size: 16 }), 'Rétablir les réglages par défaut'))));
  return root;
}
