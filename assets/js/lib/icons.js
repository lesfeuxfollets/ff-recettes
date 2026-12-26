// Icônes d'interface (traits, 24×24) et illustrations de remplacement par type de plat.
import { svg, h } from './dom.js';
import { ART, ART_KEYS } from './art.js';
import { renderComposed, COMPOSED_PREFIX } from './compose.js';

const P = {
  search: ['circle:11,11,7', 'path:M21 21l-4.35-4.35'],
  close: ['path:M18 6L6 18M6 6l12 12'],
  plus: ['path:M12 5v14M5 12h14'],
  minus: ['path:M5 12h14'],
  check: ['path:M20 6L9 17l-5-5'],
  heart: ['path:M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z'],
  clock: ['circle:12,12,10', 'path:M12 6v6l4 2'],
  users: ['path:M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2', 'circle:9,7,4', 'path:M23 21v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75'],
  printer: ['path:M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2M6 14h12v8H6z'],
  share: ['circle:18,5,3', 'circle:6,12,3', 'circle:18,19,3', 'path:M8.59 13.51l6.83 3.98M15.41 6.51l-6.82 3.98'],
  sliders: ['path:M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6'],
  left: ['path:M15 18l-6-6 6-6'],
  right: ['path:M9 18l6-6-6-6'],
  down: ['path:M6 9l6 6 6-6'],
  up: ['path:M18 15l-6-6-6 6'],
  arrowUp: ['path:M12 19V5M5 12l7-7 7 7'],
  arrowDown: ['path:M12 5v14M19 12l-7 7-7-7'],
  pot: ['path:M4 11h16v7a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3zM2 13h2M20 13h2', 'path:M8 3c0 2 2 2 2 5M14 3c0 2 2 2 2 5'],
  badge: ['path:M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z', 'path:M9 12l2 2 4-4'],
  lock: ['rect:3,11,18,11,2', 'path:M7 11V7a5 5 0 0 1 10 0v4'],
  unlock: ['rect:3,11,18,11,2', 'path:M7 11V7a5 5 0 0 1 9.9-1'],
  image: ['rect:3,3,18,18,2', 'circle:8.5,8.5,1.5', 'path:M21 15l-5-5L5 21'],
  trash: ['path:M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6'],
  edit: ['path:M12 20h9M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4z'],
  eye: ['path:M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z', 'circle:12,12,3'],
  eyeOff: ['path:M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19M1 1l22 22'],
  copy: ['rect:9,9,13,13,2', 'path:M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1'],
  download: ['path:M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M7 10l5 5 5-5M12 15V3'],
  upload: ['path:M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12'],
  book: ['path:M4 19.5A2.5 2.5 0 0 1 6.5 17H20', 'path:M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z'],
  external: ['path:M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3'],
  expand: ['path:M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3'],
  info: ['circle:12,12,10', 'path:M12 16v-4M12 8h.01'],
  list: ['path:M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
  dash: ['rect:3,3,7,9,1', 'rect:14,3,7,5,1', 'rect:14,12,7,9,1', 'rect:3,16,7,5,1'],
  tag: ['path:M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z', 'path:M7 7h.01'],
  gear: ['circle:12,12,3', 'path:M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'],
  sheet: ['path:M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'path:M14 2v6h6M8 13h8M8 17h8M8 9h2'],
  flame: ['path:M12 2s-7 6.5-7 12a7 7 0 0 0 14 0c0-3-2-5-3-7-1 2-2 3-3 3 0-3 0-6-1-8z'],
  shuffle: ['path:M2 18h2.5a5 5 0 0 0 4-2l5-8a5 5 0 0 1 4-2H22', 'path:M2 6h2.5a5 5 0 0 1 4 2l.7 1', 'path:M12.8 15l.7 1a5 5 0 0 0 4 2H22', 'path:M18 2l4 4-4 4', 'path:M18 14l4 4-4 4'],
  undo: ['path:M3 7v6h6', 'path:M21 17a9 9 0 0 0-15-6.7L3 13'],
  copyplus: ['rect:8,8,13,13,2', 'path:M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2M14.5 12.5v6M11.5 15.5h6'],
};

export function icon(name, { size = 20, cls = '', label = null } = {}) {
  const el = svg('svg', { viewBox: '0 0 24 24', width: size, height: size, fill: 'none', stroke: 'currentColor', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round', class: 'icon ' + cls });
  if (label) { el.setAttribute('role', 'img'); el.setAttribute('aria-label', label); } else el.setAttribute('aria-hidden', 'true');
  for (const spec of P[name] || []) {
    const i = spec.indexOf(':');
    const kind = spec.slice(0, i);
    const v = spec.slice(i + 1);
    if (kind === 'path') el.append(svg('path', { d: v }));
    else if (kind === 'circle') { const [cx, cy, r] = v.split(','); el.append(svg('circle', { cx, cy, r })); }
    else if (kind === 'rect') { const [x, y, w, hh, rx] = v.split(','); el.append(svg('rect', { x, y, width: w, height: hh, rx })); }
  }
  return el;
}
export const ICON_NAMES = Object.keys(P);

// Illustrations vectorielles de remplacement (voir art.js) : insérées via DOMParser, jamais par innerHTML.
const tpl = new Map();
export function placeholderArt(key) {
  let t = tpl.get(key);
  if (!t) {
    const inner = key.startsWith(COMPOSED_PREFIX) ? renderComposed(key.slice(COMPOSED_PREFIX.length)) : ART[key] || ART.plat;
    const doc = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150">${inner}</svg>`, 'image/svg+xml');
    t = doc.documentElement;
    if (t.querySelector('parsererror')) t = new DOMParser().parseFromString(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 150">${ART.plat}</svg>`, 'image/svg+xml').documentElement;
    tpl.set(key, t);
  }
  const el = document.importNode(t, true);
  el.setAttribute('class', 'art');
  el.setAttribute('aria-hidden', 'true');
  el.setAttribute('focusable', 'false');
  return el;
}
export { ART_KEYS };

// Logo de l'association (fichier public : il doit pouvoir s'afficher avant le déblocage du contenu).
export const logoLff = ({ cls = '', alt = '' } = {}) =>
  h('img', { class: 'logo-lff ' + cls, src: 'assets/img/logo-lff.png', alt, width: 434, height: 251, decoding: 'async' });
