// Point d'entrée : charge le manifeste, déverrouille le contenu (code de déblocage) puis lance la lecture ou l'administration.
import { openReader, openReaderWithKey } from './lib/bundle.js';
import { kvGet, kvSet, kvDel } from './lib/kv.js';
import { logoLff } from './lib/icons.js';
import { ctx, load, loadManifest, applyTheme, applyScale, session, h, icon } from './ui/common.js';
import { startReader } from './ui/reader.js';

const app = document.getElementById('app');
let mode = null;
let teardown = null;
let readerState = null; // { db, dekR } une fois le contenu déverrouillé

const isAdminHash = () => location.hash.startsWith('#/admin');

function fatal(msg) {
  app.replaceChildren(h('main', {}, h('div', { class: 'unlock', role: 'alert' }, logoLff({ cls: 'logo-big', alt: 'Les Feux Follets' }), h('h1', { style: { fontSize: '1.3rem' } }, 'Recettes indisponibles'), h('p', {}, msg),
    h('button', { type: 'button', class: 'btn btn-primary', onClick: () => location.reload() }, 'Réessayer'))));
}

function unlockView(error, busy) {
  const input = h('input', { id: 'code', type: 'password', autocomplete: 'off', autocapitalize: 'characters', spellcheck: 'false', required: true, 'aria-describedby': 'code-help code-err', enterkeyhint: 'go' });
  const eye = h('button', { type: 'button', class: 'btn btn-icon btn-small', 'aria-label': 'Afficher le code', 'aria-pressed': 'false', onClick: () => {
    const show = input.type === 'password';
    input.type = show ? 'text' : 'password';
    eye.setAttribute('aria-pressed', String(show));
    eye.setAttribute('aria-label', show ? 'Masquer le code' : 'Afficher le code');
  } }, icon('eye'));
  const remember = h('input', { id: 'remember', type: 'checkbox' });
  const form = h('form', { class: 'unlock', 'aria-busy': String(!!busy), onSubmit: async (e) => {
    e.preventDefault();
    const code = input.value;
    if (!code.trim()) return;
    app.replaceChildren(unlockView(null, true));
    try { await unlock(code, remember.checked); } catch (err) { app.replaceChildren(unlockView(err.code === 'BAD_SECRET' || err.code === 'BAD_KEY' ? 'Code incorrect. Vérifiez-le dans votre espace adhérent.' : 'Impossible de charger le contenu : ' + err.message)); document.getElementById('code')?.focus(); }
  } },
    logoLff({ cls: 'logo-big', alt: 'Les Feux Follets' }),
    h('h1', { style: { fontSize: '1.4rem' } }, 'Recettes hypoprotidiques'),
    h('p', { id: 'code-help' }, 'Espace réservé aux adhérents. Saisissez le code de déblocage indiqué dans votre espace adhérent.'),
    h('div', { class: 'field' }, h('label', { for: 'code' }, 'Code de déblocage'), h('div', { class: 'pwd' }, input, eye)),
    h('label', { class: 'check', for: 'remember' }, remember, h('span', {}, 'Mémoriser sur cet appareil')),
    h('p', { id: 'code-err', class: 'error', role: 'alert' }, error || ''),
    h('button', { type: 'submit', class: 'btn btn-primary', disabled: !!busy }, busy ? 'Déblocage en cours…' : 'Débloquer'),
    h('p', { class: 'hint', style: { marginTop: '.5rem' } }, ctx.embedded ? null : h('a', { class: 'bigtarget', href: '#/admin' }, 'Administration')));
  return h('main', {}, form);
}

async function unlock(code, remember = false) {
  const { dekR, data } = await openReader(ctx.manifest, code, load);
  session.set('k', code);
  if (remember) { await kvSet('dekR', dekR); await kvSet('dekRev', ctx.manifest.revision); }
  enterReader(dekR, data);
}

function enterReader(dekR, data) {
  ctx.dekR = dekR;
  ctx.db = data;
  readerState = { dekR, data };
  applyTheme(data.settings);
  // une fois le service worker actif, on relit le catalogue chiffré pour qu'il soit conservé (utilisation hors connexion)
  navigator.serviceWorker?.ready.then(() => Promise.all([load('manifest.json'), load('data.enc')])).catch(() => {});
  mode = 'reader';
  teardown = startReader(app);
}

async function startReaderMode() {
  teardown?.(); teardown = null;
  if (readerState) { enterReader(readerState.dekR, readerState.data); return; }
  const code = session.get('k');
  if (code) {
    app.replaceChildren(unlockView(null, true));
    try { await unlock(code); return; } catch { session.del('k'); }
  }
  const key = await kvGet('dekR');
  if (key) {
    try { const r = await openReaderWithKey(ctx.manifest, key, load); enterReader(r.dekR, r.data); return; } catch { await kvDel('dekR'); }
  }
  mode = 'unlock';
  app.replaceChildren(unlockView());
  document.getElementById('code')?.focus();
}

async function startAdminMode() {
  teardown?.(); teardown = null;
  mode = 'admin';
  const { startAdmin } = await import('./ui/admin.js');
  teardown = await startAdmin(app, { readerState, onReaderCode: (code) => session.set('k', code) });
}

async function boot() {
  applyScale();
  if (!window.crypto?.subtle || typeof DecompressionStream === 'undefined') {
    fatal('Ce navigateur est trop ancien, ou la page n’est pas servie en HTTPS (chiffrement indisponible). Utilisez une version récente de Chrome, Safari (16.4 ou plus), Firefox ou Edge.');
    return;
  }
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  try { await loadManifest(); } catch { fatal('Le contenu n’a pas pu être chargé. Vérifiez votre connexion internet.'); return; }
  const m = /^#k=([^&]+)/.exec(location.hash);
  if (m) { session.set('k', decodeURIComponent(m[1])); history.replaceState(null, '', location.pathname + location.search + '#/'); }
  window.addEventListener('hashchange', () => {
    const want = isAdminHash() ? 'admin' : 'reader';
    if ((want === 'admin') !== (mode === 'admin')) (want === 'admin' ? startAdminMode() : startReaderMode());
  });
  await (isAdminHash() ? startAdminMode() : startReaderMode());
}

boot().catch((e) => fatal('Erreur inattendue : ' + e.message));
