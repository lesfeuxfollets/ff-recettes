// Icônes d'interface (traits, 24×24) et illustrations de remplacement par type de plat.
import { svg } from './dom.js';
import { iconForCourse } from './db.js';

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
  external: ['path:M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6M15 3h6v6M10 14L21 3'],
  expand: ['path:M8 3H5a2 2 0 0 0-2 2v3M21 8V5a2 2 0 0 0-2-2h-3M3 16v3a2 2 0 0 0 2 2h3M16 21h3a2 2 0 0 0 2-2v-3'],
  info: ['circle:12,12,10', 'path:M12 16v-4M12 8h.01'],
  list: ['path:M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01'],
  dash: ['rect:3,3,7,9,1', 'rect:14,3,7,5,1', 'rect:14,12,7,9,1', 'rect:3,16,7,5,1'],
  tag: ['path:M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z', 'path:M7 7h.01'],
  gear: ['circle:12,12,3', 'path:M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 1 1-4 0v-.09a1.65 1.65 0 0 0-1-1.51 1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 1 1 0-4h.09a1.65 1.65 0 0 0 1.51-1 1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33h.01a1.65 1.65 0 0 0 1-1.51V3a2 2 0 1 1 4 0v.09a1.65 1.65 0 0 0 1 1.51h.01a1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82v.01a1.65 1.65 0 0 0 1.51 1H21a2 2 0 1 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z'],
  sheet: ['path:M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z', 'path:M14 2v6h6M8 13h8M8 17h8M8 9h2'],
  flame: ['path:M12 2s-7 6.5-7 12a7 7 0 0 0 14 0c0-3-2-5-3-7-1 2-2 3-3 3 0-3 0-6-1-8z'],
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

// Illustrations simples (120×90) affichées quand une recette n'a pas de photo.
const ART = {
  dessert: ['path:M30 52h60l-6 26a6 6 0 0 1-6 4H42a6 6 0 0 1-6-4z|fill', 'path:M26 52c0-14 10-20 20-20 4-8 22-8 26 0 10 0 22 6 22 20z|soft', 'circle:60,24,5|fill', 'path:M60 19c0-6 4-9 9-10|line'],
  pain: ['path:M20 62c-8-2-10-18 4-26 10-6 62-6 72 0 14 8 12 24 4 26v10a4 4 0 0 1-4 4H24a4 4 0 0 1-4-4z|soft', 'path:M44 38l6 12M62 36l6 12M80 38l6 12|line'],
  soupe: ['path:M18 46h84c0 24-16 36-42 36S18 70 18 46z|soft', 'path:M12 46h96|line', 'path:M44 14c-4 6 4 10 0 16M64 12c-4 6 4 10 0 16M84 14c-4 6 4 10 0 16|line'],
  salade: ['path:M16 48h88c0 22-16 34-44 34S16 70 16 48z|soft', 'path:M36 48c-4-14 6-24 18-22 2-8 18-10 22 0 12-2 18 10 10 22|fill', 'path:M60 28v20|line'],
  boisson: ['path:M38 18h44l-6 58a6 6 0 0 1-6 5H50a6 6 0 0 1-6-5z|soft', 'path:M40 36h40|line', 'path:M70 8l-8 30|line'],
  sauce: ['path:M40 30h40v8a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6z|fill', 'path:M44 44h32l4 34a6 6 0 0 1-6 6H46a6 6 0 0 1-6-6z|soft', 'path:M52 58h16|line'],
  plat: ['circle:60,48,30|soft', 'circle:60,48,18|line', 'path:M14 24v50M10 24v14a4 4 0 0 0 8 0V24|line', 'path:M106 24c-6 6-6 22 0 30v20|line'],
  couverts: ['path:M40 14v62M32 14v16a8 8 0 0 0 16 0V14|line', 'path:M82 14c-8 8-8 28 0 36v26|line', 'circle:60,46,26|soft'],
};
export function placeholderArt(course, lists) {
  const key = iconForCourse(course, lists);
  const el = svg('svg', { viewBox: '0 0 120 90', class: 'art', 'aria-hidden': 'true', focusable: 'false' });
  for (const spec of ART[key] || ART.couverts) {
    const [shape, mode] = spec.split('|');
    const i = shape.indexOf(':');
    const kind = shape.slice(0, i);
    const v = shape.slice(i + 1);
    const cls = 'art-' + (mode || 'line');
    if (kind === 'path') el.append(svg('path', { d: v, class: cls }));
    else if (kind === 'circle') { const [cx, cy, r] = v.split(','); el.append(svg('circle', { cx, cy, r, class: cls })); }
  }
  return el;
}
export const COURSE_ICON_KEYS = Object.keys(ART);

// Logo par défaut : une petite flamme (clin d'œil aux « feux follets »).
export function logoMark(size = 36) {
  const el = svg('svg', { viewBox: '0 0 48 48', width: size, height: size, 'aria-hidden': 'true', focusable: 'false', class: 'logo-mark' });
  el.append(svg('circle', { cx: 24, cy: 24, r: 23, class: 'logo-bg' }));
  el.append(svg('path', { d: 'M24 8c1 6 9 9 9 19a9 9 0 0 1-18 0c0-4 2-6 4-8 0 4 2 5 3 5-1-6-1-11 2-16z', class: 'logo-flame' }));
  el.append(svg('circle', { cx: 24, cy: 32, r: 3, class: 'logo-core' }));
  return el;
}
