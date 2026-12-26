// Espace d'administration : connexion, navigation, tableau de bord, Excel, accès & code, publication.
import * as C from '../lib/crypto.js';
import { openAdmin, createBundle, incrementalFiles } from '../lib/bundle.js';
import { createZip } from '../lib/zip.js';
import { exportXlsx, importXlsx } from '../lib/exchange.js';
import { emptyDb, blankRecipe, usedImageIds, DEFAULT_SETTINGS } from '../lib/db.js';
import { download } from '../lib/dom.js';
import { logoLff } from '../lib/icons.js';
import { ctx, h, icon, load, toast, dialog, confirmBox, applyTheme, forgetImageUrls } from './common.js';
import { A, startState, changes, touch, saveDraft, loadDraft, dropDraft, restoreDraft, resetToPublished } from './admin-state.js';
import { field, text, uid, copyText, iconBtn } from './admin-ui.js';
import { recipesListView, recipeEditorView, hasDraftEdits, resetEditors } from './admin-recipes.js';
import { imagesView, listsView, settingsView, imageStatus } from './admin-library.js';

const NAV = [['', 'Tableau de bord', 'dash'], ['recettes', 'Recettes', 'list'], ['images', 'Images', 'image'], ['listes', 'Listes', 'tag'], ['reglages', 'Réglages', 'gear'],
  ['excel', 'Excel', 'sheet'], ['acces', 'Accès et code', 'lock'], ['publier', 'Publier', 'upload']];

export async function startAdmin(app, { readerState, onReaderCode }) {
  let alive = true;
  let status = null;
  const savedReader = { db: readerState?.data || null, dekR: readerState?.dekR || null };
  const onChange = () => { if (status) drawStatus(); };
  const beforeUnload = (e) => { if (hasDraftEdits()) { e.preventDefault(); e.returnValue = ''; } };
  window.addEventListener('beforeunload', beforeUnload);

  function teardown() {
    alive = false;
    window.removeEventListener('hashchange', route);
    window.removeEventListener('beforeunload', beforeUnload);
    A.listeners.delete(onChange);
    ctx.pending = new Map();
    ctx.db = savedReader.db;
    ctx.dekR = savedReader.dekR;
    forgetImageUrls();
    applyTheme(savedReader.db?.settings || DEFAULT_SETTINGS);
    document.body.classList.remove('admin-mode');
  }

  // ---------- connexion ----------
  function loginView(error, busy) {
    const input = h('input', { id: 'apw', type: 'password', autocomplete: 'current-password', required: true, 'aria-describedby': 'apw-err' });
    const eye = h('button', { type: 'button', class: 'btn btn-icon btn-small', 'aria-label': 'Afficher le mot de passe', 'aria-pressed': 'false', onClick: () => {
      const show = input.type === 'password'; input.type = show ? 'text' : 'password'; eye.setAttribute('aria-pressed', String(show));
    } }, icon('eye'));
    const form = h('form', { class: 'unlock', 'aria-busy': String(!!busy), onSubmit: async (e) => {
      e.preventDefault();
      if (!input.value) return;
      app.replaceChildren(loginView(null, true));
      try { await login(input.value); } catch (err) {
        app.replaceChildren(loginView(err.code === 'BAD_SECRET' ? 'Mot de passe incorrect.' : 'Connexion impossible : ' + err.message));
        document.getElementById('apw')?.focus();
      }
    } }, logoLff({ cls: 'logo-big', alt: 'Les Feux Follets' }), h('h1', { style: { fontSize: '1.4rem' } }, 'Administration'),
      h('p', {}, 'Espace réservé aux administrateurs des recettes.'),
      h('div', { class: 'field' }, h('label', { for: 'apw' }, 'Mot de passe administrateur'), h('div', { class: 'pwd' }, input, eye)),
      h('p', { id: 'apw-err', class: 'error', role: 'alert' }, error || ''),
      h('button', { type: 'submit', class: 'btn btn-primary', disabled: !!busy }, busy ? 'Connexion…' : 'Se connecter'),
      h('p', { class: 'hint', style: { marginTop: '.5rem' } }, h('a', { class: 'bigtarget', href: '#/' }, 'Retour aux recettes')));
    return h('main', {}, form);
  }

  async function login(password) {
    const adm = await openAdmin(ctx.manifest, password, load);
    startState({ rawDekA: adm.rawDekA, rawDekR: adm.rawDekR, readerCode: adm.readerCode, revision: adm.revision, wraps: adm.wraps, images: adm.images, secretsDirty: false, revoked: false }, adm.db);
    ctx.dekR = await C.importKey(adm.rawDekR);
    forgetImageUrls();
    onReaderCode?.(adm.readerCode);
    const d = await loadDraft();
    if (d) {
      if (d.publishedRevision && adm.revision >= d.publishedRevision) await dropDraft();
      else {
        const same = d.baseRevision === adm.revision;
        const choice = await dialog({ title: 'Brouillon retrouvé', body: h('p', {}, same
          ? `Des modifications non publiées (enregistrées le ${new Date(d.savedAt).toLocaleString('fr-FR')}) ont été retrouvées sur cet appareil. Voulez-vous les reprendre ?`
          : `Un brouillon plus ancien (version ${d.baseRevision}) existe, alors que la version publiée est maintenant la ${adm.revision}. Le reprendre peut écraser des modifications plus récentes.`),
        actions: [{ label: 'Repartir de la version publiée', value: false }, { label: 'Reprendre mon brouillon', value: true, cls: 'btn-primary' }] });
        if (choice !== false) restoreDraft(d); else await dropDraft();
      }
    }
    resetEditors();
    shell();
  }

  // ---------- coque ----------
  const main = h('main', { id: 'main', tabindex: '-1', class: 'wrap admin' });
  const nav = h('nav', { class: 'admin-nav', 'aria-label': 'Administration' });
  function drawStatus() {
    const c = changes();
    status.replaceChildren(c.total ? h('a', { href: '#/admin/publier', class: 'chip chip-accent' }, `${c.total} modification(s) non publiée(s)`) : h('span', { class: 'chip' }, icon('check', { size: 14 }), 'Tout est publié'));
    const pub = nav.querySelector('[data-k="publier"]');
    if (pub) pub.classList.toggle('has-changes', c.total > 0);
  }
  function shell() {
    document.body.classList.add('admin-mode');
    applyTheme(A.db.settings);
    status = h('div', { class: 'status', role: 'status', 'aria-live': 'polite' });
    A.listeners.add(onChange);
    app.replaceChildren(
      h('a', { class: 'skip', href: '#main', onClick: (e) => { e.preventDefault(); main.focus(); } }, 'Aller au contenu'),
      h('header', { class: 'top' }, h('div', { class: 'wrap' }, h('a', { class: 'brand', href: '#/admin' }, logoLff(), h('div', {}, h('h1', {}, 'Administration'), h('small', {}, A.db.settings.title))), status,
        h('div', { class: 'tools' }, h('a', { class: 'btn btn-small', href: '#/' }, icon('eye', { size: 16 }), 'Voir l’application'),
          h('button', { type: 'button', class: 'btn btn-small', onClick: async () => {
            if (changes().total && !(await confirmBox('Des modifications ne sont pas publiées. Elles restent enregistrées dans un brouillon sur cet appareil. Se déconnecter ?', { ok: 'Se déconnecter' }))) return;
            await saveDraft(); A.s = null; location.hash = '#/'; location.reload();
          } }, 'Se déconnecter')))),
      nav, main);
    window.addEventListener('hashchange', route);
    route();
  }

  function route() {
    if (!alive || !location.hash.startsWith('#/admin')) return;
    const parts = location.hash.replace(/^#\/admin\/?/, '').split('/');
    const k = parts[0] || '';
    nav.replaceChildren(...NAV.map(([key, label, ic]) => h('a', { href: '#/admin' + (key ? '/' + key : ''), 'data-k': key, 'aria-current': (key === k || (k === 'recette' && key === 'recettes')) ? 'page' : null }, icon(ic, { size: 18 }), label)));
    let view;
    if (k === 'recettes') view = recipesListView();
    else if (k === 'recette') view = recipeEditorView(parts[1] || 'new');
    else if (k === 'images') view = imagesView();
    else if (k === 'listes') view = listsView();
    else if (k === 'reglages') view = settingsView();
    else if (k === 'excel') view = excelView();
    else if (k === 'acces') view = accessView();
    else if (k === 'publier') view = publishView();
    else view = dashboardView();
    main.replaceChildren(view);
    drawStatus();
    window.scrollTo(0, 0);
    document.title = 'Administration — ' + A.db.settings.title;
  }

  // ---------- tableau de bord ----------
  function dashboardView() {
    const R = A.db.recipes;
    const pub = R.filter((r) => r.published !== false);
    const ids = Object.keys(A.db.images);
    const ext = ids.filter((i) => imageStatus(i) === 'externe').length;
    const miss = ids.filter((i) => imageStatus(i) === 'manquante').length;
    const stat = (n, label, href, warn) => h('a', { class: 'stat' + (warn ? ' warn' : ''), href }, h('strong', {}, String(n)), h('span', {}, label));
    const noPhoto = pub.filter((r) => !(r.cover || r.steps.some((s) => s.image) || r.gallery?.length)).length;
    return h('div', {}, h('h2', {}, 'Tableau de bord'),
      h('div', { class: 'stats' }, stat(R.length, 'recettes', '#/admin/recettes'), stat(pub.length, 'publiées', '#/admin/recettes'), stat(R.length - pub.length, 'masquées', '#/admin/recettes'),
        stat(noPhoto, 'publiées sans photo', '#/admin/recettes', noPhoto > 0), stat(ext, 'images à rapatrier', '#/admin/images', ext > 0), stat(miss, 'images manquantes', '#/admin/images', miss > 0)),
      h('section', { class: 'panel' }, h('h3', {}, 'Par où commencer ?'), h('ul', { class: 'todo' },
        h('li', {}, h('a', { href: '#/admin/recette/new' }, 'Ajouter une recette'), ' — formulaire complet, avec collage rapide des ingrédients et des étapes.'),
        h('li', {}, h('a', { href: '#/admin/excel' }, 'Importer / exporter en Excel'), ' — pour ajouter ou corriger beaucoup de recettes d’un coup.'),
        h('li', {}, h('a', { href: '#/admin/images' }, 'Rapatrier les images'), ext ? ` — ${ext} image(s) sont encore lues depuis l’ancien site.` : ' — toutes les images sont dans l’outil.'),
        h('li', {}, h('a', { href: '#/admin/acces' }, 'Code de déblocage et intégration Yapla'), ' — copier le code à placer dans le contenu personnalisé.'),
        h('li', {}, h('a', { href: '#/admin/publier' }, 'Publier'), ' — télécharger le paquet à déposer sur votre hébergement après vos modifications.'))),
      h('p', { class: 'hint' }, `Version publiée : n° ${A.s.revision}.`),
      photoCheck());
  }

  // Contrôle des photos réellement présentes sur l'hébergement (dossier content/img) : un fichier absent = illustration affichée à la place de la photo.
  function photoCheck() {
    const out = h('div', { 'aria-live': 'polite' });
    const btn = h('button', { type: 'button', class: 'btn', onClick: async () => {
      const files = [];
      for (const [id, im] of Object.entries(A.db.images)) for (const f of [im.file, im.thumb]) if (f && !A.pendingMap.has(id)) files.push([id, f]);
      if (!files.length) { out.replaceChildren(h('p', {}, 'Aucune photo stockée dans l’outil à contrôler.')); return; }
      btn.disabled = true;
      const lost = new Map(); let done = 0, i = 0, err = 0;
      const one = async ([id, f]) => {
        try {
          const url = ctx.base + 'img/' + f + '?c=' + Date.now();
          let r = await fetch(url, { method: 'HEAD', cache: 'no-store' });
          if (r.status === 405 || r.status === 501) r = await fetch(url, { cache: 'no-store' });
          if (!r.ok) lost.set(id, (lost.get(id) || 0) + 1);
        } catch { err++; }
        done++; if (done % 25 === 0 || done === files.length) out.replaceChildren(h('p', {}, `Contrôle en cours : ${done} / ${files.length} fichiers…`));
      };
      await Promise.all(Array.from({ length: 6 }, async () => { while (i < files.length) await one(files[i++]); }));
      btn.disabled = false;
      const titles = A.db.recipes.filter((r) => [r.cover, ...(r.steps || []).map((s) => s.image), ...(r.gallery || [])].some((x) => lost.has(x))).map((r) => r.title);
      out.replaceChildren(err > files.length / 2
        ? h('p', { class: 'error', role: 'alert' }, 'Le contrôle n’a pas pu joindre l’hébergement (réseau coupé ?). Réessayez en ligne.')
        : lost.size
          ? h('div', { class: 'panel warn' }, h('p', { role: 'alert' }, `${lost.size} photo(s) sur ${new Set(files.map((x) => x[0])).size} ne sont pas en ligne : les recettes concernées affichent une illustration à la place (${titles.length} recette(s)). Vérifiez que le dossier « content/img » a été déposé en entier sur l’hébergement (il contient ${files.length} fichiers) et que son contenu est celui du dernier paquet.`),
            h('p', { class: 'hint' }, 'Exemples : ' + titles.slice(0, 8).join(' · ') + (titles.length > 8 ? ' …' : '')))
          : h('p', {}, `✔ Les ${files.length} fichiers de photos (${new Set(files.map((x) => x[0])).size} photos) sont bien en ligne.`));
    } }, 'Contrôler les photos en ligne');
    return h('section', { class: 'panel' }, h('h3', {}, 'Photos en ligne'), h('p', {}, 'Vérifie que toutes les photos stockées dans l’outil sont bien présentes sur votre hébergement (dossier content/img). Une photo absente est remplacée par une illustration.'), btn, out);
  }

  // ---------- Excel ----------
  function excelView() {
    const out = h('div', { 'aria-live': 'polite' });
    const file = h('input', { type: 'file', id: uid(), accept: '.xlsx' });
    const mode = (v, l, checked) => h('label', { class: 'check' }, h('input', { type: 'radio', name: 'xmode', value: v, checked }), h('span', {}, l));
    const stamp = () => new Date().toISOString().slice(0, 10);
    return h('div', {}, h('h2', {}, 'Excel'),
      h('p', { class: 'hint' }, 'Modifiez le catalogue dans Excel (ou LibreOffice, Google Sheets) puis réimportez-le. Trois feuilles : Recettes, Ingrédients, Étapes.'),
      h('section', { class: 'panel' }, h('h3', {}, 'Exporter'), h('p', {}, 'Télécharge toutes les recettes (publiées et masquées) dans un classeur Excel. Conservez-le comme sauvegarde lisible : il contient tout le contenu, en clair.'),
        h('div', { class: 'row-actions' },
          h('button', { type: 'button', class: 'btn btn-primary', onClick: async () => { download(`recettes-feux-follets-${stamp()}.xlsx`, await exportXlsx(A.db), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'); } }, icon('download', { size: 18 }), 'Exporter le catalogue (.xlsx)'),
          h('button', { type: 'button', class: 'btn', onClick: async () => {
            const db = emptyDb(); db.lists.courses.push({ name: 'Plat', icon: '' });
            db.recipes.push({ ...blankRecipe(db), id: 1, title: 'Exemple : soupe de carottes', course: 'Plat', skill: 'Facile', prep_time: 10, cook_time: 20, servings: '4', tags: ['carotte', 'oignon'], intro: 'Une soupe simple et réconfortante.',
              ingredients: [{ amount: '500', measurement: 'g', ingredient: 'carottes', notes: 'épluchées' }, { amount: '1', measurement: 'unité', ingredient: 'oignon', notes: '' }], steps: [{ description: 'Couper les légumes.', image: null }, { description: 'Cuire 20 minutes puis mixer.', image: null }] });
            download('modele-recettes.xlsx', await exportXlsx(db), 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
          } }, icon('sheet', { size: 18 }), 'Télécharger un modèle exemple'))),
      h('section', { class: 'panel' }, h('h3', {}, 'Importer'),
        field('Fichier Excel (.xlsx)', file),
        h('fieldset', { class: 'plain' }, h('legend', {}, 'Que faire des recettes existantes ?'),
          mode('merge', 'Fusionner : ajouter les nouvelles recettes et mettre à jour celles dont l’ID est dans le fichier (les autres sont conservées)', true),
          mode('replace', 'Remplacer tout le catalogue : les recettes absentes du fichier sont retirées', false)),
        h('p', {}, h('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
          if (!file.files[0]) { toast('Choisissez d’abord un fichier .xlsx', { error: true }); return; }
          out.replaceChildren(h('p', { class: 'hint' }, 'Analyse du fichier…'));
          try {
            const m = document.querySelector('input[name=xmode]:checked').value;
            const res = await importXlsx(A.db, new Uint8Array(await file.files[0].arrayBuffer()), { mode: m });
            const r = res.report;
            out.replaceChildren(h('div', { class: 'panel' }, h('h3', {}, 'Résultat de l’analyse'),
              h('ul', {}, h('li', {}, `${r.added} recette(s) ajoutée(s)`), h('li', {}, `${r.updated} recette(s) modifiée(s)`), h('li', {}, `${r.removed} recette(s) retirée(s)`), h('li', {}, `${r.skipped} ligne(s) ignorée(s)`),
                r.newImages.length ? h('li', {}, `${r.newImages.length} image(s) citée(s) mais absentes de la bibliothèque (à ajouter dans « Images ») : ${r.newImages.slice(0, 8).join(', ')}${r.newImages.length > 8 ? '…' : ''}`) : null),
              r.warnings.length ? h('details', {}, h('summary', {}, `${r.warnings.length} avertissement(s)`), h('ul', {}, r.warnings.slice(0, 50).map((w) => h('li', {}, w)))) : null,
              h('div', { class: 'row-actions' },
                h('button', { type: 'button', class: 'btn btn-primary', onClick: async () => {
                  if (r.removed && !(await confirmBox(`${r.removed} recette(s) seront retirées du catalogue. Continuer ?`, { ok: 'Appliquer', danger: true }))) return;
                  A.db = res.db; ctx.db = A.db; touch(); resetEditors(); out.replaceChildren(h('p', { class: 'chip chip-ok' }, 'Import appliqué. Pensez à publier.')); toast('Import appliqué');
                } }, 'Appliquer l’import'),
                h('button', { type: 'button', class: 'btn', onClick: () => out.replaceChildren() }, 'Annuler'))));
          } catch (e) { out.replaceChildren(h('p', { class: 'error', role: 'alert' }, e.message)); }
        } }, icon('upload', { size: 18 }), 'Analyser le fichier')), out));
  }

  // ---------- accès et code ----------
  function accessView() {
    const root = h('div', {});
    const codeOut = h('output', { class: 'code-out', 'aria-live': 'polite' }, '••••• ••••• ••••• •••••');
    let shown = false;
    const iframeUrl = text({ id: uid(), value: location.origin + location.pathname, 'aria-describedby': 'ifr-h' });
    const snippet = h('textarea', { id: uid(), rows: 6, readOnly: true, class: 'code-block' });
    const drawSnippet = () => {
      const url = iframeUrl.value.trim() + '#k=' + encodeURIComponent(A.s.readerCode);
      snippet.value = `<iframe src="${url}" title="Recettes hypoprotidiques des Feux Follets" width="100%" height="900" style="width:100%;height:90vh;min-height:640px;border:0" allow="fullscreen; clipboard-write; web-share"></iframe>`;
    };
    const linkSnippet = h('textarea', { id: uid(), rows: 3, readOnly: true, class: 'code-block' });
    const drawLink = () => { linkSnippet.value = `<p><a href="${iframeUrl.value.trim()}#k=${encodeURIComponent(A.s.readerCode)}" target="_blank" rel="noopener">Ouvrir les recettes hypoprotidiques</a></p>`; };
    iframeUrl.addEventListener('input', () => { drawSnippet(); drawLink(); });
    drawSnippet(); drawLink();

    const changeCode = async () => {
      const input = text({ id: uid(), value: C.randomCode(), spellcheck: false });
      const revoke = h('input', { type: 'checkbox', id: uid() });
      const ok = await dialog({ title: 'Nouveau code de déblocage', body: h('div', {},
        field('Code (modifiable)', input, 'Au moins 12 caractères. Un code aléatoire est bien plus sûr qu’un mot courant.'),
        h('label', { class: 'check', for: revoke.id }, revoke, h('span', {}, 'Révoquer aussi les accès mémorisés (à cocher si l’ancien code a circulé) — l’opération re-chiffre toutes les images et peut prendre un moment.')),
        h('p', { class: 'hint' }, 'Après le changement, mettez à jour le code dans le contenu personnalisé Yapla (voir ci-dessous), puis publiez.')),
      actions: [{ label: 'Annuler', value: false }, { label: 'Changer le code', value: true, cls: 'btn-primary' }] });
      if (!ok) return;
      const code = input.value.trim();
      if (C.normalizeCode(code).length < 12) { toast('Code trop court (12 caractères minimum).', { error: true }); return; }
      try {
        if (revoke.checked) await revokeAccess();
        A.s.readerCode = code;
        A.s.wraps = { ...A.s.wraps, reader: await C.wrapRaw(C.normalizeCode(code), A.s.rawDekR) };
        A.s.secretsDirty = true;
        onReaderCode?.(code);
        touch(); toast('Code modifié : à publier'); route();
      } catch (e) { toast('Échec : ' + e.message, { error: true }); }
    };

    async function revokeAccess() {
      const old = await C.importKey(A.s.rawDekR);
      const names = Object.values(A.db.images);
      let i = 0;
      for (const im of names) {
        toast(`Re-chiffrement des images ${++i}/${names.length}…`, { ms: 800 });
        if (A.pendingMap.has(im.id) && !im.file && !im.thumb) continue;
        const entry = A.pendingMap.get(im.id) || {};
        if (im.file && !entry.full) entry.full = { bytes: await C.open(old, A.encCache.get(im.file) || await load('img/' + im.file)), mime: im.mime || 'image/jpeg', w: im.w, h: im.h };
        if (im.thumb && !entry.thumb) entry.thumb = { bytes: await C.open(old, A.encCache.get(im.thumb) || await load('img/' + im.thumb)), mime: im.tmime || 'image/jpeg', w: im.tw, h: im.th };
        if (entry.full || entry.thumb) A.pendingMap.set(im.id, entry);
      }
      A.s.rawDekR = C.randomBytes(32);
      ctx.dekR = await C.importKey(A.s.rawDekR);
      A.s.revoked = true;
      forgetImageUrls();
    }

    const pw1 = h('input', { type: 'password', id: uid(), autocomplete: 'new-password' });
    const pw2 = h('input', { type: 'password', id: uid(), autocomplete: 'new-password' });
    const pwMsg = h('p', { role: 'alert', class: 'error' });
    root.append(h('h2', {}, 'Accès et code'),
      h('section', { class: 'panel', 'aria-labelledby': 'a-code' }, h('h3', { id: 'a-code' }, 'Code de déblocage des adhérents'),
        h('p', {}, 'Ce code ouvre le catalogue. Il est placé dans le contenu personnalisé de la page Yapla réservée aux adhérents : les adhérents n’ont rien à saisir.'),
        h('p', {}, codeOut), h('div', { class: 'row-actions' },
          h('button', { type: 'button', class: 'btn btn-small', 'aria-pressed': 'false', onClick: (e) => { shown = !shown; codeOut.textContent = shown ? A.s.readerCode : '••••• ••••• ••••• •••••'; e.currentTarget.setAttribute('aria-pressed', String(shown)); e.currentTarget.lastChild.textContent = shown ? 'Masquer' : 'Afficher'; } }, icon('eye', { size: 16 }), h('span', {}, 'Afficher')),
          h('button', { type: 'button', class: 'btn btn-small', onClick: async () => toast((await copyText(A.s.readerCode)) ? 'Code copié' : 'Copie impossible : affichez le code puis copiez-le à la main.') }, icon('copy', { size: 16 }), 'Copier'),
          h('button', { type: 'button', class: 'btn btn-small btn-primary', onClick: changeCode }, icon('lock', { size: 16 }), 'Changer le code'))),
      h('section', { class: 'panel', 'aria-labelledby': 'a-yapla' }, h('h3', { id: 'a-yapla' }, 'Intégration dans Yapla (contenu personnalisé)'),
        h('ol', {}, h('li', {}, 'Dans Yapla, ouvrez la page réservée aux adhérents connectés, puis le module « Contenu personnalisé ».'), h('li', {}, 'Cliquez sur « Source » dans la barre d’outils de l’éditeur.'), h('li', {}, 'Collez le code ci-dessous, enregistrez, puis testez avec un compte adhérent.')),
        field('Adresse de l’outil (où il est hébergé)', iframeUrl, 'Ex. https://www.phenylcetonurie.org/recettes/ — adresse du dossier contenant index.html.'),
        h('div', { class: 'field' }, h('label', { for: snippet.id }, 'Code à coller dans Yapla'), snippet),
        h('p', {}, h('button', { type: 'button', class: 'btn btn-small', onClick: async () => toast((await copyText(snippet.value)) ? 'Code copié' : 'Sélectionnez le texte puis copiez-le.') }, icon('copy', { size: 16 }), 'Copier le code d’intégration')),
        h('div', { class: 'field' }, h('label', { for: linkSnippet.id }, 'Variante : simple lien (si Yapla refuse les iframes)'), linkSnippet),
        h('p', { class: 'hint' }, 'Le code de déblocage figure dans cette adresse : seule la page Yapla réservée aux adhérents doit la contenir. Si vous changez le code, mettez ce bloc à jour dans Yapla.')),
      h('section', { class: 'panel', 'aria-labelledby': 'a-pw' }, h('h3', { id: 'a-pw' }, 'Mot de passe administrateur'),
        field('Nouveau mot de passe (12 caractères minimum)', pw1), field('Confirmer le nouveau mot de passe', pw2), pwMsg,
        h('p', { class: 'hint' }, 'Les fichiers chiffrés étant publics, la solidité du mot de passe est votre protection : préférez un mot de passe généré ou une longue phrase.'),
        h('p', {}, h('button', { type: 'button', class: 'btn btn-small', onClick: () => { const g = C.randomCode(4, 4); pw1.type = pw2.type = 'text'; pw1.value = pw2.value = g; pwMsg.textContent = 'Mot de passe proposé : ' + g + ' — notez-le avant d’enregistrer.'; } }, icon('lock', { size: 16 }), 'Proposer un mot de passe solide')),
        h('button', { type: 'button', class: 'btn btn-small', onClick: async () => {
          pwMsg.textContent = '';
          if (pw1.value.length < 12) { pwMsg.textContent = 'Au moins 12 caractères.'; return; }
          if (pw1.value !== pw2.value) { pwMsg.textContent = 'Les deux saisies sont différentes.'; return; }
          A.s.wraps = { ...A.s.wraps, admin: await C.wrapRaw(C.normalizePassword(pw1.value), A.s.rawDekA) };
          A.s.secretsDirty = true; touch(); pw1.value = pw2.value = ''; toast('Mot de passe modifié : à publier');
        } }, 'Changer le mot de passe')),
      h('section', { class: 'panel' }, h('h3', {}, 'À savoir sur la sécurité'),
        h('ul', {}, h('li', {}, 'Le contenu est chiffré (AES-256) : les fichiers déposés sur votre site sont illisibles sans le code.'),
          h('li', {}, 'Toute personne qui connaît le code peut lire le catalogue : changez-le si vous pensez qu’il a circulé, et cochez la révocation.'),
          h('li', {}, 'Les recettes masquées et le brouillon ne sont lisibles qu’avec le mot de passe administrateur.'))));
    return root;
  }

  // ---------- publication ----------
  function publishView() {
    const c = changes();
    const out = h('div', { 'aria-live': 'polite' });
    const list = (label, ids) => ids.length ? h('li', {}, `${label} : `, ids.slice(0, 8).map((id) => A.db.recipes.find((r) => r.id === id)?.title || A.baseDb.recipes.find((r) => r.id === id)?.title || '#' + id).join(', '), ids.length > 8 ? ` et ${ids.length - 8} autre(s)` : '') : null;
    const used = usedImageIds(A.db);
    const issues = [];
    const pub = A.db.recipes.filter((r) => r.published !== false);
    const bad = pub.filter((r) => !r.ingredients.some((i) => i.ingredient) || !r.steps.some((s) => s.description));
    if (bad.length) issues.push(`${bad.length} recette(s) publiée(s) sans ingrédient ou sans étape : ${bad.slice(0, 5).map((r) => r.title).join(', ')}${bad.length > 5 ? '…' : ''}`);
    const ext = [...used.keys()].filter((i) => imageStatus(i) === 'externe').length;
    if (ext) issues.push(`${ext} image(s) utilisée(s) sont encore lues depuis l’ancien site (elles disparaîtront s’il ferme). Voir « Images ».`);
    const missing = [...used.keys()].filter((i) => imageStatus(i) === 'manquante').length;
    if (missing) issues.push(`${missing} image(s) utilisée(s) n’ont aucun fichier : un visuel de remplacement sera affiché.`);

    async function build(incremental) {
      out.replaceChildren(h('p', { class: 'hint', role: 'status' }, 'Préparation du paquet…'));
      try {
        let man = null;
        try { man = JSON.parse(new TextDecoder().decode(await load('manifest.json'))); } catch { /* hors ligne ou premier dépôt */ }
        if (man && man.revision !== A.s.revision && !(await confirmBox(`Le contenu publié est maintenant en version ${man.revision} (vous avez commencé à la version ${A.s.revision}). Quelqu’un d’autre a probablement publié entre-temps : continuer écrasera ses changements.`, { ok: 'Continuer quand même', danger: true }))) { out.replaceChildren(); return; }
        const need = [];
        for (const im of Object.values(A.db.images)) {
          const p = A.pendingMap.get(im.id) || {};
          if (im.file && !p.full) need.push(im.file);
          if (im.thumb && !p.thumb) need.push(im.thumb);
        }
        let n = 0;
        for (const name of need) {
          if (A.encCache.has(name)) continue;
          out.replaceChildren(h('p', { class: 'hint', role: 'status' }, `Lecture des images publiées ${++n}/${need.length}…`));
          A.encCache.set(name, await load('img/' + name));
        }
        const res = await createBundle({ db: A.db, readerCode: A.s.readerCode, rawDekR: A.s.rawDekR, rawDekA: A.s.rawDekA, wraps: A.s.wraps, pending: A.pendingMap, encCache: A.encCache, previousRevision: A.s.revision });
        const files = incremental && !A.s.revoked ? incrementalFiles(res.files, A.s.images) : res.files;
        const entries = [...files].map(([path, data]) => ({ name: 'content/' + path, data, compress: path.endsWith('.json') }));
        const zip = await createZip(entries);
        const name = `contenu-feux-follets-v${res.manifest.revision}${incremental && !A.s.revoked ? '-nouveautes' : ''}.zip`;
        download(name, zip, 'application/zip');
        A.publishedRevision = res.manifest.revision;
        await saveDraft();
        out.replaceChildren(h('div', { class: 'panel' }, h('h3', {}, 'Paquet téléchargé : ' + name),
          h('p', {}, `${files.size} fichier(s) · ${(zip.length / 1048576).toFixed(1)} Mo · version ${res.manifest.revision}.`),
          h('ol', {}, h('li', {}, 'Décompressez l’archive : elle contient un dossier « content ».'),
            h('li', {}, incremental && !A.s.revoked ? 'Déposez son contenu dans le dossier « content » de votre hébergement, SANS supprimer les anciens fichiers (seules les nouveautés sont dans ce paquet).' : 'Remplacez le dossier « content » de votre hébergement (ou du dépôt GitHub) par celui-ci.'),
            h('li', {}, 'Rechargez l’application : les adhérents voient les modifications dès leur prochaine visite.'),
            ...(A.s.secretsDirty ? [h('li', {}, 'Le code ou le mot de passe a changé : mettez à jour le bloc d’intégration dans Yapla (Accès et code).')] : [])),
          h('p', { class: 'hint' }, 'Conservez cet onglet ouvert jusqu’au dépôt : si vous perdez le fichier, vous pouvez relancer le téléchargement.')));
      } catch (e) { out.replaceChildren(h('p', { class: 'error', role: 'alert' }, 'Échec de la préparation : ' + e.message)); }
    }

    return h('div', {}, h('h2', {}, 'Publier'),
      h('section', { class: 'panel' }, h('h3', {}, c.total ? `${c.total} modification(s) à publier` : 'Aucune modification en attente'),
        h('ul', {}, list('Recettes ajoutées', c.added), list('Recettes modifiées', c.modified), list('Recettes retirées', c.removed),
          c.settings ? h('li', {}, 'Réglages modifiés') : null, c.lists ? h('li', {}, 'Listes (types de plat, niveaux) modifiées') : null,
          c.newImages ? h('li', {}, `${c.newImages} image(s) nouvelle(s) ou remplacée(s)`) : null, c.imageMeta && !c.newImages ? h('li', {}, 'Descriptions d’images modifiées') : null,
          c.secrets ? h('li', {}, 'Code de déblocage ou mot de passe modifié') : null),
        issues.length ? h('div', { class: 'notice' }, h('strong', {}, 'À vérifier avant de publier'), h('ul', {}, issues.map((i) => h('li', {}, i)))) : null,
        h('p', {}, `La publication crée la version ${A.s.revision + 1} du contenu : un fichier à déposer sur votre hébergement (ce site ne peut pas écrire sur le serveur lui-même).`),
        h('div', { class: 'row-actions' },
          h('button', { type: 'button', class: 'btn btn-primary', onClick: () => build(false) }, icon('download', { size: 18 }), 'Télécharger le paquet complet (.zip)'),
          h('button', { type: 'button', class: 'btn', disabled: A.s.revoked, title: A.s.revoked ? 'Indisponible après une révocation : toutes les images sont re-chiffrées' : '', onClick: () => build(true) }, icon('download', { size: 18 }), 'Seulement les nouveautés (.zip)')), out),
      c.total ? h('section', { class: 'panel' }, h('h3', {}, 'Annuler mes modifications'), h('p', { class: 'hint' }, 'Revenir à la version actuellement publiée et abandonner toutes les modifications non publiées.'),
        h('button', { type: 'button', class: 'btn btn-danger btn-small', onClick: async () => { if (await confirmBox('Abandonner toutes les modifications non publiées ?', { ok: 'Abandonner', danger: true })) { resetToPublished(); resetEditors(); A.s.secretsDirty = false; await dropDraft(); toast('Modifications abandonnées'); route(); } } }, icon('undo', { size: 16 }), 'Abandonner mes modifications')) : null);
  }

  // ---------- démarrage ----------
  if (A.s) { ctx.db = A.db; ctx.pending = A.pendingMap; ctx.dekR = await C.importKey(A.s.rawDekR); forgetImageUrls(); shell(); }
  else { app.replaceChildren(loginView()); setTimeout(() => document.getElementById('apw')?.focus(), 0); }
  return teardown;
}
