// Éléments partagés par la lecture et l'administration : contexte, stockage local, images chiffrées, boîtes de dialogue.
import * as C from '../lib/crypto.js';
import { h, append } from '../lib/dom.js';
import { icon, placeholderArt, logoLff } from '../lib/icons.js';
import { paletteFor } from '../lib/color.js';
import { sourceOf } from '../lib/db.js';

export const ctx = {
  base: document.querySelector('meta[name="ff-content"]')?.content || 'content/',
  manifest: null,
  revision: 0,
  dekR: null,           // clé de contenu « lecteur » (CryptoKey)
  db: null,             // catalogue (lecteur : recettes publiées ; admin : tout)
  embedded: window.self !== window.top,
  pending: new Map(),   // admin : images en clair pas encore publiées
};

// ---- stockage local tolérant (certains navigateurs le bloquent dans une iframe tierce) ----
const mem = {};
const wrap = (kind) => ({
  get(k, d = null) {
    try { const v = window[kind].getItem('ff.' + k); return v == null ? d : JSON.parse(v); } catch { return k in mem ? mem[k] : d; }
  },
  set(k, v) { try { window[kind].setItem('ff.' + k, JSON.stringify(v)); } catch { mem[k] = v; } },
  del(k) { try { window[kind].removeItem('ff.' + k); } catch { delete mem[k]; } },
});
export const local = wrap('localStorage');
export const session = wrap('sessionStorage');

// ---- chargement des fichiers du paquet ----
export async function load(rel) {
  const url = ctx.base + rel + (rel === 'manifest.json' ? '?t=' + Date.now() : '?v=' + ctx.revision);
  const res = await fetch(url, { cache: rel === 'manifest.json' ? 'no-store' : 'default' });
  if (!res.ok) throw Object.assign(new Error('HTTP ' + res.status), { status: res.status });
  return new Uint8Array(await res.arrayBuffer());
}
export async function loadManifest() {
  const m = JSON.parse(new TextDecoder().decode(await load('manifest.json')));
  ctx.manifest = m;
  ctx.revision = m.revision;
  return m;
}

// ---- thème (couleur de marque modifiable dans l'admin) ----
export function applyTheme(settings) {
  const p = paletteFor(settings.accent || '#da8f24');
  const s = document.documentElement.style;
  s.setProperty('--accent', p.accent);
  s.setProperty('--accent-ink', p.accentInk);
  s.setProperty('--accent-strong', p.accentStrong);
  s.setProperty('--accent-soft', p.accentSoft);
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', p.accent);
}
export function applyScale() {
  document.documentElement.style.setProperty('--scale', String(local.get('scale', 1)));
}
export function bumpScale(dir) {
  const steps = [0.9, 1, 1.15, 1.3, 1.5];
  const i = Math.max(0, steps.indexOf(local.get('scale', 1)));
  local.set('scale', steps[Math.min(steps.length - 1, Math.max(0, i + dir))]);
  applyScale();
}

// ---- images (chiffrées dans le paquet) ----
const urls = new Map();
export async function imageUrl(id, kind = 'thumb') {
  const im = ctx.db?.images?.[id];
  if (!im) return null;
  const key = id + ':' + kind + ':' + (im.file || '') + (im.thumb || '');
  if (urls.has(key)) return urls.get(key);
  const p = ctx.pending.get(id);
  let url = null;
  if (p) {
    const part = kind === 'thumb' && p.thumb ? p.thumb : p.full || p.thumb;
    if (part) url = URL.createObjectURL(new Blob([part.bytes], { type: part.mime }));
  }
  if (!url) {
    const file = kind === 'thumb' ? im.thumb || im.file : im.file;
    const mime = kind === 'thumb' && im.thumb ? im.tmime || 'image/jpeg' : im.mime || 'image/jpeg';
    if (file) {
      const plain = await C.open(ctx.dekR, await load('img/' + file));
      url = URL.createObjectURL(new Blob([plain], { type: mime }));
    } else {
      url = kind === 'thumb' ? im.legacyThumb || im.legacy : im.legacy || null; // image externe (ancien site), en attendant le rapatriement
    }
  }
  urls.set(key, url);
  return url;
}
export const forgetImageUrls = () => urls.clear();

const observer = 'IntersectionObserver' in window
  ? new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { observer.unobserve(e.target); e.target._start?.(); }
    }, { rootMargin: '500px' })
  : null;

// Boîte visuelle : illustration de remplacement, remplacée par la photo dès qu'elle est prête (jamais d'image cassée).
// Une photo publiée qui ne se charge pas (fichier absent de l'hébergement) : l'illustration reste affichée, mais on prévient (une fois) au lieu d'échouer en silence.
let photoWarned = false;
function photoFailed(id, err) {
  if (typeof console !== 'undefined') console.warn('[photos] image introuvable :', id, err?.message || err);
  if (photoWarned || !(err?.status >= 400)) return;
  photoWarned = true;
  toast('Certaines photos ne se chargent pas (fichiers absents de l’hébergement). Une illustration les remplace pour l’instant : prévenez l’association si cela persiste.', { error: true, ms: 10000 });
}
export function media(id, { kind = 'thumb', alt = '', art = 'plat', cls = '' } = {}) {
  const box = h('div', { class: 'media ' + cls }, placeholderArt(art));
  const im = id && ctx.db.images[id];
  if (!im) return box;
  if (kind === 'full' && im.w && im.h) box.style.aspectRatio = `${im.w} / ${im.h}`;
  const start = async () => {
    try {
      const url = await imageUrl(id, kind);
      if (!url) return;
      const img = new Image();
      img.alt = alt;
      img.decoding = 'async';
      img.onload = () => { box.replaceChildren(img); box.classList.add('has-img'); };
      img.src = url;
    } catch (e) { photoFailed(id, e); /* on garde l'illustration */ }
  };
  if (observer) { box._start = start; observer.observe(box); } else start();
  return box;
}

// ---- étiquette de provenance (ex. livre « Je mange, je me soigne ») : lien vers la page de la source, dans un nouvel onglet ----
export function sourceTag(r, { cls = '' } = {}) {
  const src = sourceOf(r, ctx.db.lists);
  if (!src) return null;
  const label = src.name + (r.source_ref ? ' · ' + r.source_ref : '');
  if (!src.url) return h('span', { class: 'chip chip-source ' + cls, title: 'Provenance : ' + label }, icon('tag', { size: 14 }), label);
  return h('a', { class: 'chip chip-source ' + cls, href: src.url, target: '_blank', rel: 'noopener noreferrer', title: 'Provenance : ' + label + ' — ouvre la page des recettes dans un nouvel onglet' },
    icon('tag', { size: 14 }), label, icon('external', { size: 12 }), h('span', { class: 'visually-hidden' }, ' (s’ouvre dans un nouvel onglet)'));
}

// ---- boîtes de dialogue (éléments <dialog> natifs : focus piégé, Échap, lecteurs d'écran) ----
export function dialog({ title, body, actions = [], cls = '', label }) {
  return new Promise((resolve) => {
    const dlg = h('dialog', { class: cls, 'aria-label': label || title || 'Fenêtre' });
    if (title) dlg.append(h('h2', { style: { fontSize: '1.2rem' } }, title));
    append(dlg, [body]);
    const bar = h('div', { class: 'dlg-actions' });
    for (const a of actions) {
      bar.append(h('button', { type: 'button', class: 'btn ' + (a.cls || ''), onClick: () => { dlg.close(); resolve(a.value); } }, a.label));
    }
    if (actions.length) dlg.append(bar);
    dlg.addEventListener('close', () => { dlg.remove(); resolve(undefined); });
    document.body.append(dlg);
    dlg.showModal();
  });
}
export const confirmBox = (message, { ok = 'Confirmer', danger = false, title = 'Confirmation' } = {}) =>
  dialog({ title, body: h('p', {}, message), actions: [{ label: 'Annuler', value: false }, { label: ok, value: true, cls: danger ? 'btn-danger' : 'btn-primary' }] }).then(Boolean);

export function toast(msg, { error = false, ms = 3500 } = {}) {
  let box = document.querySelector('.toasts');
  if (!box) { box = h('div', { class: 'toasts', role: 'status', 'aria-live': 'polite' }); document.body.append(box); }
  const t = h('div', { class: 'toast' + (error ? ' err' : '') }, msg);
  box.append(t);
  setTimeout(() => t.remove(), ms);
}

// ---- brique d'en-tête commune ----
export function brand(settings, { href = '#/' } = {}) {
  const logoId = settings.logo && ctx.db.images[settings.logo] ? settings.logo : null;
  const mark = logoId ? h('img', { class: 'logo-lff', alt: '', src: '' }) : logoLff();
  if (logoId) imageUrl(logoId, 'full').then((u) => { if (u) mark.src = u; });
  return h('a', { class: 'brand', href }, mark, h('div', {}, h('h1', {}, settings.title), settings.subtitle ? h('small', {}, settings.subtitle) : null));
}

export { icon, h, append };
