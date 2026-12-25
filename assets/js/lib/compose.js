// Illustrations « composées » : chaque recette reçoit sa propre illustration vectorielle, dessinée à partir de son type de plat
// (bol de soupe, tarte, gratin, verrine…) et de ses ingrédients principaux (carotte, pomme, chocolat…), avec une variante propre
// à chaque recette (numéro, placement, nuances). Aucune image n'est téléchargée ni chargée : tout est du SVG généré localement.
// Aucun accès au DOM ici (testable dans Node). Les contenants prennent la couleur de la marque (classes .a-ac… de app.css),
// les aliments gardent leurs couleurs naturelles.
import { normalize } from './text.js';

// ---------- utilitaires ----------
const hex = (h) => { if (h.length === 4) h = '#' + h[1] + h[1] + h[2] + h[2] + h[3] + h[3]; return [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16)); };
const toHex = (a) => '#' + a.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const mix = (a, b, t) => { const x = hex(a), y = hex(b); return toHex(x.map((v, i) => v + (y[i] - v) * t)); };
const light = (c, t = 0.35) => mix(c, '#ffffff', t);
const dark = (c, t = 0.3) => mix(c, '#2b1a00', t);
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const f = (n) => Math.round(n * 10) / 10;

const E = (cx, cy, rx, ry, fill, x = '') => `<ellipse cx="${f(cx)}" cy="${f(cy)}" rx="${f(rx)}" ry="${f(ry)}" fill="${fill}" ${x}/>`;
const Ci = (cx, cy, r, fill, x = '') => `<circle cx="${f(cx)}" cy="${f(cy)}" r="${f(r)}" fill="${fill}" ${x}/>`;
const Pa = (d, fill, x = '') => `<path d="${d}" fill="${fill}" ${x}/>`;
const St = (d, stroke, w = 3, x = '') => `<path d="${d}" fill="none" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round" ${x}/>`;
const R = (x, y, w, h, fill, rx = 0, extra = '') => `<rect x="${f(x)}" y="${f(y)}" width="${f(w)}" height="${f(h)}" rx="${rx}" fill="${fill}" ${extra}/>`;
const SH = (rx = 66, cy = 132) => `<ellipse class="a-sh" cx="100" cy="${cy}" rx="${rx}" ry="7"/>`;
const STEAM = (x = 0, y = 0) => `<path class="a-steam" d="M${84 + x} ${46 + y}c-6-8 6-12 0-22M${104 + x} ${44 + y}c-6-8 6-12 0-22M${124 + x} ${46 + y}c-6-8 6-12 0-22"/>`;
const g = (x, y, s = 1, rot = 0, inner = '') => `<g transform="translate(${f(x)} ${f(y)}) rotate(${f(rot)}) scale(${f(s)})">${inner}</g>`;

// ---------- aliments (dessinés autour de 0,0 dans une boîte d'environ 28 × 28) ----------
// col : couleur dominante (sert à teinter soupes, tartes, gâteaux…) ; draw(variante) : dessin
const HL = (d) => St(d, '#fff', 2, 'stroke-opacity=".55"');
const LEAF = (c, c2 = dark(c, .25)) => Pa('M-13 9C-15-5-5-14 13-12 14 5 5 15-13 9z', c) + St('M-12 8C-4 2 3-3 11-10', c2, 1.6);
export const FOODS = {
  carotte: { col: '#f08a24', draw: () => Pa('M-5-11h10l-5 25z', '#f08a24') + Pa('M-3-11C-6-17-3-21 0-20c3-1 6 3 3 9z', '#4f9d3a') + St('M-3-4h4M-2 2h3M-1 8h2', '#d9731a', 1.6) },
  tomate: { col: '#e2483a', draw: () => Ci(0, 1, 12, '#e2483a') + HL('M-8 0c1-5 4-8 8-9') + Pa('M0-10l2.5 4 4-2-1 4.5 4 2-4.5 1 0 4.5-3-3-3 3 0-4.5-4.5-1 4-2-1-4.5 4 2z', '#3f8a3a', 'transform="translate(0 -1) scale(.55)"') },
  courgette: { col: '#4f9d3a', draw: () => R(-14, -5.5, 28, 11, '#3f8a3a', 5.5) + St('M-9-2h18M-9 2h18', '#7fc058', 1.6, 'stroke-opacity=".7"') + R(10, -4, 6, 8, '#8cc063', 3) },
  aubergine: { col: '#6b3a7a', draw: () => Pa('M-13 3C-13-6-4-10 5-8 9-7 12-4 11 0 9 8-2 12-9 10-12 9-13 6-13 3z', '#6b3a7a') + HL('M-9 0c1-3 4-5 7-5') + Pa('M7-9c3-1 7 1 8 4-3 0-7-1-8-4z', '#4f9d3a') },
  poivron: { col: '#d8352a', draw: () => Pa('M-11-3c0-7 6-9 11-7 5-2 11 0 11 7 0 9-4 15-11 15S-11 6-11-3z', '#d8352a') + HL('M-7-2c0-3 2-5 5-6') + St('M0-10c-1-3 0-5 3-6', '#4f9d3a', 2.4) },
  'poivron-jaune': { col: '#f2b705', draw: () => Pa('M-11-3c0-7 6-9 11-7 5-2 11 0 11 7 0 9-4 15-11 15S-11 6-11-3z', '#f2b705') + HL('M-7-2c0-3 2-5 5-6') + St('M0-10c-1-3 0-5 3-6', '#4f9d3a', 2.4) },
  'poivron-vert': { col: '#5aa63b', draw: () => Pa('M-11-3c0-7 6-9 11-7 5-2 11 0 11 7 0 9-4 15-11 15S-11 6-11-3z', '#5aa63b') + HL('M-7-2c0-3 2-5 5-6') + St('M0-10c-1-3 0-5 3-6', '#3f8a3a', 2.4) },
  champignon: { col: '#c9a27a', draw: () => Pa('M-4 3h8l-1.5 10h-5z', '#f3e4cd') + Pa('M-13 3c0-10 6-15 13-15s13 5 13 15c0 2-5 3-13 3S-13 5-13 3z', '#c9a27a') + Ci(-4, -6, 1.6, '#e6cfae') + Ci(5, -3, 1.4, '#e6cfae') },
  epinard: { col: '#3f8a3a', draw: () => LEAF('#4f9d3a') },
  salade: { col: '#7fc058', draw: () => LEAF('#8cc063') + Pa('M-13 9C-15 2-12-4-6-8', '#b6dd8c') },
  basilic: { col: '#4f9d3a', draw: () => g(-4, 3, .8, -20, LEAF('#5aa63b')) + g(6, -3, .7, 30, LEAF('#4f9d3a')) },
  brocoli: { col: '#3f8a3a', draw: () => Pa('M-3 3h6l1.5 11h-9z', '#8cc063') + Ci(-7, -2, 7, '#3f8a3a') + Ci(7, -2, 7, '#4f9d3a') + Ci(0, -8, 7.5, '#4f9d3a') + Ci(-2, -3, 6, '#5aa63b') },
  chou_fleur: { col: '#efe3bf', draw: () => Pa('M-3 4h6l1.5 10h-9z', '#a7d37a') + Ci(-7, -1, 7, '#f3ead0') + Ci(7, -1, 7, '#efe3bf') + Ci(0, -7, 7.5, '#f6efd9') + Ci(0, -2, 6, '#f3ead0') },
  haricot: { col: '#5aa63b', draw: () => St('M-13-6c8-3 18 1 26-3', '#4f9d3a', 4.2) + St('M-13 2c8-3 18 1 26-3', '#5aa63b', 4.2) + St('M-12 10c8-3 17 1 25-3', '#4f9d3a', 4.2) },
  petits_pois: { col: '#8cc063', draw: () => Pa('M-14 0c4-9 24-9 28 0-4 9-24 9-28 0z', '#6fae48') + [-8, 0, 8].map((x) => Ci(x, 0, 3.6, '#b6dd8c')).join('') },
  pomme_de_terre: { col: '#d8b97a', draw: () => E(0, 0, 13, 9.5, '#c9a066') + Ci(-5, -2, 1.1, '#8a6a3a') + Ci(4, 3, 1.1, '#8a6a3a') + Ci(5, -4, 1, '#8a6a3a') + HL('M-9-3c2-3 5-5 8-5') },
  oignon: { col: '#e8c07a', draw: () => Pa('M0-14c1 4 3 6 5 9 6 7 3 16-5 16s-11-9-5-16c2-3 4-5 5-9z', '#e8c07a') + St('M-2-6c-3 6-3 12 0 16M3-5c3 6 3 11 0 15', '#d3a24e', 1.4) },
  oignon_rouge: { col: '#b05a8a', draw: () => Pa('M0-14c1 4 3 6 5 9 6 7 3 16-5 16s-11-9-5-16c2-3 4-5 5-9z', '#b05a8a') + St('M-2-6c-3 6-3 12 0 16M3-5c3 6 3 11 0 15', '#d68bb4', 1.4) },
  ail: { col: '#f3ead0', draw: () => Pa('M0-12c2 3 3 5 5 8 5 8 2 14-5 14s-10-6-5-14c2-3 3-5 5-8z', '#f3ead0') + St('M-3-4c-2 6-2 10 0 14M3-4c2 6 2 10 0 14', '#d9c9a0', 1.2) },
  avocat: { col: '#9cb84a', draw: () => Pa('M0-14c7 0 12 9 12 16 0 8-5 12-12 12S-12 10-12 2c0-7 5-16 12-16z', '#3f6f2a') + Pa('M0-11c5 0 9 7 9 13 0 6-4 9-9 9s-9-3-9-9c0-6 4-13 9-13z', '#bcd36a') + Ci(0, 3, 4.6, '#8a5a2a') },
  concombre: { col: '#8cc063', draw: () => Ci(-5, -3, 8, '#5aa63b') + Ci(-5, -3, 6.4, '#d7ecb0') + Ci(-5, -3, 2.6, '#b6dd8c') + Ci(6, 5, 8, '#5aa63b') + Ci(6, 5, 6.4, '#d7ecb0') + Ci(6, 5, 2.6, '#b6dd8c') },
  radis: { col: '#d8352a', draw: () => Pa('M-3-8c-4-4-2-9 2-9 3 3 3 6 1 9z', '#4f9d3a') + Ci(0, 0, 9, '#d8352a') + Pa('M-2 8h4l-1 6z', '#f6efd9') },
  betterave: { col: '#8a2a5a', draw: () => Pa('M-3-8c-3-5-1-9 2-9 3 2 3 6 1 9z', '#b03a4a') + Ci(0, 1, 11, '#8a2a5a') + HL('M-7 0c1-4 3-6 6-7') + Pa('M-1 11h2l0 4z', '#6a1f45') },
  potiron: { col: '#f08a24', draw: () => Pa('M-13 9c0-14 7-22 13-22s13 8 13 22z', '#f08a24') + St('M0-13v22M-6-10c-3 6-3 14-1 19M6-10c3 6 3 14 1 19', '#d9731a', 1.5) + R(-1.5, -16, 3, 5, '#4f9d3a', 1.5) },
  mais: { col: '#f2c53d', draw: () => E(0, 0, 14, 7, '#f2c53d') + [-8, -3, 2, 7].map((x) => Ci(x, -2, 1.1, '#d9a21c') + Ci(x, 2, 1.1, '#d9a21c')).join('') + Pa('M-14 4c8 6 20 5 28 0-8 9-20 10-28 0z', '#6fae48') },
  asperge: { col: '#8cc063', draw: () => [-8, 0, 8].map((x, i) => R(x - 2.2, -8 + i * 2, 4.4, 20 - i * 2, '#8cc063', 2) + Pa(`M${x - 2.6} ${-8 + i * 2}c0-4 1-6 2.6-8 1.6 2 2.6 4 2.6 8z`, '#6fae48')).join('') },
  celeri: { col: '#b6dd8c', draw: () => [-6, 0, 6].map((x) => R(x - 2.5, -10, 5, 22, '#b6dd8c', 2.5) + St(`M${x} -8v18`, '#d7ecb0', 1)).join('') + Pa('M-9-10c0-5 4-7 6-4 1-4 6-4 6 0 2-3 6-1 6 4z', '#4f9d3a') },
  poireau: { col: '#a7d37a', draw: () => R(-5, -2, 10, 15, '#f6efd9', 3) + Pa('M-7-3c0-8 4-12 7-12s7 4 7 12z', '#5aa63b') + St('M-2 4v7M2 4v7', '#e0d6b4', 1) },
  chou: { col: '#6fae48', draw: () => Ci(0, 0, 12, '#5aa63b') + St('M0-11v22M-7-8c-4 6-3 13 1 18M7-8c4 6 3 13-1 18', '#a7d37a', 1.5) },
  pomme: { col: '#d8523f', draw: () => Ci(0, 2, 11.5, '#d8523f') + Ci(-4, 1, 3, '#e8705a', 'opacity=".6"') + HL('M-8 0c1-5 4-7 7-8') + St('M0-8c0-3 1-5 2-6', '#6f4a28', 2) + Pa('M2-10c3-3 7-2 8 0-3 2-6 2-8 0z', '#4f9d3a') },
  pomme_verte: { col: '#9cc84a', draw: () => Ci(0, 2, 11.5, '#9cc84a') + HL('M-8 0c1-5 4-7 7-8') + St('M0-8c0-3 1-5 2-6', '#6f4a28', 2) + Pa('M2-10c3-3 7-2 8 0-3 2-6 2-8 0z', '#4f9d3a') },
  poire: { col: '#c8d36a', draw: () => Pa('M0-12c4 0 6 4 6 8 0 3 8 5 8 11 0 6-6 8-14 8S-14 13-14 7c0-6 8-8 8-11 0-4 2-8 6-8z', '#c8d36a') + HL('M-7 8c-1-3 1-5 3-6') + St('M0-12c0-3 1-4 3-5', '#6f4a28', 1.8) },
  banane: { col: '#f6cf4a', draw: () => Pa('M-14-4c3 11 17 17 28 8-2 3-6 5-11 5-11 1-18-5-17-13z', '#f6cf4a') + St('M-13-4c3 10 16 15 26 8', '#d9a21c', 1.4) },
  fraise: { col: '#d8352a', draw: () => Pa('M0 13C-8 8-12 2-12-3c0-5 5-7 12-7s12 2 12 7c0 5-4 11-12 16z', '#d8352a') + [-5, 1, 6, -2, 3].map((x, i) => E(x, -3 + (i % 3) * 4, .8, 1.3, '#f6cf4a')).join('') + Pa('M-8-10c3 1 5 0 8-2 3 2 5 3 8 2-2 3-5 4-8 4s-6-1-8-4z', '#4f9d3a') },
  framboise: { col: '#c2185b', draw: () => [[-5, -4], [3, -5], [8, 1], [-8, 3], [0, 1], [5, 8], [-3, 8]].map(([x, y]) => Ci(x, y, 4.4, '#c2185b') + Ci(x - 1.2, y - 1.2, 1.2, '#e06a97')).join('') + Pa('M-3-10c2-3 6-3 8-1-2 3-6 3-8 1z', '#4f9d3a') },
  cerise: { col: '#b0102a', draw: () => St('M-5 4C-3-4 0-9 3-13M6 6C5-2 4-8 3-13', '#4f7a2a', 1.6) + Ci(-6, 6, 7, '#b0102a') + Ci(7, 8, 7, '#c8142f') + HL('M-9 4c0-2 1-3 3-4') },
  abricot: { col: '#f4a63a', draw: () => Ci(0, 1, 12, '#f4a63a') + St('M0-10c-3 6-3 14 0 20', '#d9822b', 1.4) + HL('M-8 0c1-5 4-8 7-8') + Pa('M1-11c3-2 6-1 7 1-3 2-5 2-7-1z', '#4f9d3a') },
  mirabelle: { col: '#f2c73d', draw: () => Ci(-5, 3, 7, '#f2c73d') + Ci(6, 4, 7, '#efbc2a') + Ci(0, -6, 7, '#f6d45a') + Ci(-2, -7, 1.6, '#fff4b0', 'opacity=".7"') },
  citron: { col: '#f6d84a', draw: () => Pa('M-14 0c0-7 6-10 14-10s14 3 14 10-6 10-14 10S-14 7-14 0z', '#f6d84a') + HL('M-9-2c1-3 4-5 8-5') + Pa('M-15 0h3l-1 3z', '#e6c32a') },
  orange: { col: '#f19a2e', draw: () => Ci(0, 0, 12, '#f19a2e') + Ci(0, 0, 1.4, '#d9822b') + HL('M-8-2c1-5 4-7 8-8') },
  pamplemousse: { col: '#f08a7a', draw: () => Ci(0, 0, 12.5, '#f3c97a') + Ci(0, 0, 10.5, '#f08a7a') + St('M0-10v20M-9-5l18 10M9-5l-18 10', '#fbe7d8', 1.2) },
  kiwi: { col: '#6fae48', draw: () => Ci(0, 0, 12, '#8a6a3a') + Ci(0, 0, 10.5, '#6fae48') + Ci(0, 0, 3.6, '#e9f3c0') + [0, 1, 2, 3, 4, 5, 6, 7].map((k) => Ci(Math.cos(k * 0.785) * 6.2, Math.sin(k * 0.785) * 6.2, .9, '#2b3a1a')).join('') },
  ananas: { col: '#f2b838', draw: () => Pa('M-4-9c-1-6 1-9 4-10 3 1 5 4 4 10z', '#4f9d3a') + E(0, 3, 9.5, 11.5, '#f2b838') + St('M-8 0l16 12M-8 6l12 10M-5-5l15 12M0-8l10 8M8-6l-16 16M5-8l-14 14', '#d9a21c', 1, 'stroke-opacity=".7"') },
  raisin: { col: '#6a3a8a', draw: () => [[-6, -5], [2, -6], [7, -1], [-9, 2], [-1, 1], [5, 6], [-4, 8], [1, 12]].map(([x, y]) => Ci(x, y, 4.3, '#6a3a8a') + Ci(x - 1, y - 1.2, 1, '#9a6ab8')).join('') + St('M-2-6c1-4 3-6 5-7', '#6f4a28', 1.6) },
  coco: { col: '#f6efd9', draw: () => Pa('M-13 0a13 13 0 0 1 26 0z', '#7a5230') + Pa('M-11 0a11 11 0 0 1 22 0z', '#fffdf8') + E(0, 0, 11, 3, '#fffdf8') },
  chocolat: { col: '#6f4a28', draw: () => R(-12, -8, 24, 16, '#6f4a28', 2) + St('M-4-8v16M4-8v16M-12 0h24', '#4a2f19', 1.2) + R(-12, -8, 24, 3, '#8a5a35', 1.5) },
  cafe: { col: '#6f4a28', draw: () => E(0, 0, 9, 12, '#6f4a28', 'transform="rotate(30)"') + St('M-2-9c4 4-4 10 2 17', '#3b2614', 1.8) },
  noisette: { col: '#c28a4a', draw: () => E(0, 1, 8, 9.5, '#c28a4a') + Pa('M-8-3c0-8 16-8 16 0-4-2-12-2-16 0z', '#8a5a2a') + HL('M-4 2c0-3 1-5 3-6') },
  amande: { col: '#d9b27a', draw: () => Pa('M0-12c7 4 9 14 0 24-9-10-7-20 0-24z', '#d9b27a') + St('M0-8v16', '#b98a52', 1) },
  herbes: { col: '#4f9d3a', draw: () => St('M0 12V-8M0 4c-4-2-6-6-6-9M0 0c4-2 6-6 6-9M0-6c-3-1-4-3-4-6', '#4f9d3a', 1.6) + Ci(-6, -10, 2.4, '#5aa63b') + Ci(6, -10, 2.4, '#5aa63b') + Ci(-4, -14, 2, '#5aa63b') },
  piment: { col: '#d8352a', draw: () => Pa('M-12 6c2-10 12-14 22-12-1 4-2 6-4 8-4 4-11 8-18 4z', '#d8352a') + St('M10-6c1-3 3-4 5-4', '#3f8a3a', 2) },
  fromage: { col: '#f6cf4a', draw: () => Pa('M-13 6l26-5v-6L-13-3z', '#f6cf4a') + Pa('M-13-3l26 2-6-6z', '#fbe48c') + Ci(-4, 2, 1.6, '#d9a21c') + Ci(5, 0, 1.2, '#d9a21c') },
  caramel: { col: '#c8821e', draw: () => Pa('M-12 4c0-8 6-12 12-12s12 4 12 12c0 3-6 4-12 4s-12-1-12-4z', '#c8821e') + HL('M-7 0c2-3 5-4 8-4') },
  vanille: { col: '#fbe9c4', draw: () => St('M-13 8C-4 2 4-4 13-9', '#3b2614', 3.4) + Ci(-3, -6, 1.3, '#f6efd9') + Ci(2, -9, 1.3, '#f6efd9') + Ci(6, -4, 1.3, '#f6efd9') },
  menthe: { col: '#4f9d3a', draw: () => g(-4, 3, .75, -25, LEAF('#4f9d3a')) + g(5, -2, .75, 25, LEAF('#5aa63b')) },
};
// libellés d'alias → aliment (mots normalisés : sans accents, minuscules)
const KEY = (words, food, w = 1) => ({ re: new RegExp('\\b(?:' + words + ')\\b'), food, w });
const FOOD_RULES = [
  KEY('carottes?', 'carotte'), KEY('tomates?|coulis de tomates?|ketchup|passata', 'tomate'), KEY('courgettes?|zucchinis?', 'courgette'), KEY('aubergines?', 'aubergine'),
  KEY('poivrons? jaunes?', 'poivron-jaune'), KEY('poivrons? verts?', 'poivron-vert'), KEY('poivrons?(?! (?:jaunes?|verts?))|paprika|poivrade', 'poivron'),
  KEY('champignons?|cepes?|girolles?|pleurotes?|morilles?|forestiere', 'champignon'),
  KEY('epinards?|bettes?|blettes?|cresson|mache|roquette|feuilles de vigne|vigne', 'epinard'), KEY('laitues?|salade verte|endives?|batavia|mesclun|chicoree', 'salade'), KEY('basilic|pistou|pesto', 'basilic'),
  KEY('brocolis?|broccolis?|broccoli', 'brocoli'), KEY('chou fleur|choux fleurs?', 'chou_fleur'), KEY('haricots? verts?|haricots?', 'haricot'), KEY('petits pois|pois', 'petits_pois'),
  KEY('pommes? de terre|patates?|pdt|puree|gnocchis?|rostis?|frites?|dauphinois|parmentier|raclette', 'pomme_de_terre'), KEY('patates? douces?', 'carotte'),
  KEY('oignons? rouges?', 'oignon_rouge'), KEY('oignons?(?! rouges?)|echalotes?|cives?|ciboules?', 'oignon'), KEY('ail', 'ail'),
  KEY('avocats?|guacamole', 'avocat'), KEY('concombres?|cornichons?', 'concombre'), KEY('radis', 'radis'), KEY('betteraves?', 'betterave'),
  KEY('potirons?|citrouilles?|courges?|potimarrons?|butternut|christophines?|chayotes?', 'potiron'), KEY('mais', 'mais'), KEY('asperges?', 'asperge'), KEY('celeri|fenouils?', 'celeri'),
  KEY('poireaux?', 'poireau'), KEY('choux?(?! fleurs?)', 'chou'), KEY('rutabagas?|navets?|panais', 'chou_fleur'),
  KEY('pommes?(?! de terre)|tatin', 'pomme'), KEY('poires?', 'poire'), KEY('bananes?', 'banane'), KEY('fraises?', 'fraise'), KEY('framboises?|mures?|myrtilles?|cassis|fruits rouges|groseilles?', 'framboise'), KEY('cerises?', 'cerise'),
  KEY('abricots?|peches?|nectarines?|mangues?|papayes?|nectarine', 'abricot'), KEY('mirabelles?|prunes?|reines claudes?', 'mirabelle'), KEY('citrons?|citronnees?|citronnade', 'citron'), KEY('oranges?|clementines?|mandarines?|orange', 'orange'),
  KEY('pamplemousses?|pomelos?', 'pamplemousse'), KEY('kiwis?', 'kiwi'), KEY('ananas', 'ananas'), KEY('raisins?', 'raisin'), KEY('noix de coco|coco', 'coco'),
  KEY('chocolat|cacao|ganaches?|chocolatees?|chocolatiers?|pepites chocolatees?', 'chocolat'), KEY('cafe|moka|expresso', 'cafe'), KEY('noisettes?|noix|pralines?|pistaches?', 'noisette'), KEY('amandes?|kirsch', 'amande'),
  KEY('persil|ciboulette|cerfeuil|aneth|herbes?|coriandre|thym|fines herbes', 'herbes'), KEY('menthe', 'menthe'), KEY('piments?|cayenne|harissa|tabasco|pimentee?|pimente', 'piment'),
  KEY('fromages?|gruyere|emmental|raclette|parmesan|mozzarella|chevre|comte', 'fromage'), KEY('caramel|cassonade|vergeoise|miel', 'caramel'), KEY('vanille', 'vanille'),
];
// ingrédients sans intérêt visuel (n'entrent pas dans le choix des aliments dessinés)
const BORING = /\b(sel|poivre|eau|huile|farine|sucre|beurre|lait|levure|xanthane|agar|maizena|bicarbonate|bouillon|substitut|creme|margarine|vinaigre|moutarde|boisson|hp|hypoprotidique|epices?|recette de base|colorant|extrait|sachet|vanille|vanillee?|ingredients?)\b/;

function foodsOf(r) {
  const title = normalize(r.title || '');
  const score = new Map();
  const add = (food, w) => score.set(food, (score.get(food) || 0) + w);
  for (const rule of FOOD_RULES) if (rule.re.test(title)) add(rule.food, 6 * rule.w);
  const ings = (r.ingredients || []).filter((i) => i && i.ingredient && !/:\s*$/.test(i.ingredient));
  ings.forEach((i, k) => {
    const t = normalize(i.ingredient + ' ' + (i.notes || ''));
    if (BORING.test(t) && !/\b(chocolat|cafe|coco|cacao)\b/.test(t)) return;
    const wpos = 1 / (1 + k * 0.28);
    for (const rule of FOOD_RULES) if (rule.re.test(t)) add(rule.food, 2.4 * wpos * rule.w);
  });
  // les variantes d'une même famille ne se cumulent pas (poivron jaune / poivron…)
  return [...score.entries()].sort((a, b) => b[1] - a[1] || (a[0] < b[0] ? -1 : 1)).map(([k]) => k);
}

// ---------- type de plat → contenant ----------
const W = (words) => new RegExp('\\b(?:' + words + ')\\b');
const VESSEL_RULES = [
  ['verre', W('milk ?shakes?|smoothies?|boissons?|limonades?|citronnades?|cocktails?|jus de (?:fruits?|pommes?|oranges?|raisins?|carottes?|citrons?)|the glace|sirops?')],
  ['soupe', W('soupes?|potages?|veloutes?|consommes?|bouillons?|gaspachos?|calalou|minestrone')],
  ['pizza', W('pizzas?|pissaladieres?|tartes? flambees?|calzones?')],
  ['toasts', W('toasts?|croutes?|croque monsieur|croques?|tartines?|canapes?|bruschettas?|sandwichs?|burgers?')],
  ['viennoiserie', W('croissants?|pains? au chocolat|chaussons? aux pommes|brioches? (?:au|en)|pains? aux raisins|viennoiseries?')],
  ['tarte', W('tartes?|tartelettes?|quiches?|tourtes?|crumbles?|clafoutis|flamiches?|galettes? des rois|pies?|tatin|croustillantes?|millefeuilles?|chaussons?|feuilletes?|friands?')],
  ['gratin', W('gratins?|gratinees?|lasagnes?|moussakas?|hachis|parmentier|tians?|timbales?|raclettes?|croziflette|ragouts?')],
  ['muffin', W('muffins?|cupcakes?|madeleines?|financiers?')],
  ['cake', W('cakes?|marbres?|pains? d epices|brownies?|quatre quarts|pound cake|kouglof|brioches?|moelleux|fondants?')],
  ['buche', W('buches?')],
  ['gateau', W('gateaux?|charlottes?|tiramisu|forets? noires?|genoises?|entremets|bavarois|savarins?|biscuits? roules?|biscuits? moelleux')],
  ['crepes', W('crepes?|pancakes?|blinis?|galettes?')],
  ['gaufres', W('gaufres?')],
  ['beignets', W('beignets?|acras?|chichis?|churros|croquettes?|boulettes?|nuggets?|falafels?')],
  ['samossas', W('samossas?|nems?|bricks?')],
  ['meringues', W('meringues?|macarons?|ile flottante')],
  ['tartinade', W('pates? a tartiner|tartiner|tartinables?|rillettes?|houmous|tapenades?|caviar d|guacamole|pates? de (?:noisettes?|speculoos)')],
  ['ramequin', W('flans?|cremes? (?:renversees?|caramel|brulees?|pa[tî]issieres?|anglaises?|au|de tapioca)|puddings?|cremeux|semoule au|riz au lait|tapioca|mousses? au chocolat')],
  ['biscuits', W('biscuits?|sables?|cookies?|bouchees?|petits? fours?|tuiles?|bredele|speculoos|croquants?|palets?|craquelins?|navettes?|saint nicolas|cannele?s?')],
  ['bonbons', W('lingots?|roses? des sables|truffes?|bonbons?|confiseries?|friandises?|caramels?|mendiants?|pates? de fruits?|nougats?')],
  ['brochettes', W('brochettes?|croq fruits?|kebabs?')],
  ['verrines', W('verrines?|cuillers?|gourmandines?|mises? en bouche|panna cotta|mousses?|crumble en verrine')],
  ['terrine', W('terrines?|aspics?|gelees?|pains? de legumes')],
  ['roule', W('roules?|rouleaux?')],
  ['pates', W('pates|spa[gu]+etti?s?|pennes?|nouilles?|macaronis?|tagliatelles?|ravioles?|raviolis?|vermicelles?|coquillettes?|conchigli|coquilles?|cannelloni|pasta')],
  ['riz', W('riz|risottos?|paellas?|semoules?|couscous|polentas?|boulgours?|quinoa|pilafs?|taboules?|dolmas?')],
  ['puree', W('purees?|ecrases?|mousselines?')],
  ['omelette', W('omelettes?|oeufs?|brouillades?')],
  ['farci', W('farcis?|farcies?|puits')],
  ['sauce', W('sauces?|vinaigrettes?|mayonnaises?|bechamel|coulis|pestos?|ketchup|chutneys?|confitures?|beurres? (?:blanc|de|au|d)|hollandaise|salsa')],
  ['salade', W('salades?|crudites?|carpaccios?|coleslaw|duo de|trio de|marocaine')],
  ['pain', W('pains?|baguettes?|focaccias?|fougasses?|petits? pains?|ciabattas?|bagels?|pitas?')],
  ['pate', W('pates? (?:brisee|feuilletee|sablee|levee|a (?:pizza|tarte|pain|crepes?|beignets?|gaufres?|cake|brioche|choux|sucree|salee))|brisee|feuilletee')],
  ['fruits', W('fruits?|compotes?|poches?|poelees?|caramelises?|terrines? de fruits|pamplemousse')],
];
const COURSE_VESSEL = [
  [/soupe|potage/, 'soupe'], [/salade de fruit|pur.* fruit/, 'fruits'], [/salade/, 'salade'], [/sauce/, 'sauce'], [/aperitif/, 'toasts'], [/boisson/, 'verre'], [/glace/, 'ramequin'],
  [/gateau|anniversaire/, 'gateau'], [/tarte|crumble/, 'tarte'], [/biscuit|bouchee/, 'biscuits'], [/crepe|gaufre|beignet/, 'crepes'], [/creme|flan|mousse|gelee/, 'ramequin'],
  [/friandise/, 'bonbons'], [/petit dej/, 'biscuits'], [/casse.?croute/, 'toasts'], [/pate|pain/, 'pain'], [/garniture/, 'puree'], [/legume/, 'assiette'], [/entree/, 'salade'], [/plat/, 'assiette'],
];
export const VESSELS = ['tartinade', 'viennoiserie', 'verre', 'soupe', 'pizza', 'toasts', 'tarte', 'gratin', 'muffin', 'cake', 'buche', 'gateau', 'crepes', 'gaufres', 'beignets', 'samossas', 'meringues', 'biscuits', 'bonbons', 'brochettes', 'verrines', 'ramequin', 'terrine', 'roule', 'pates', 'riz', 'puree', 'omelette', 'farci', 'sauce', 'salade', 'pain', 'pate', 'fruits', 'assiette'];
const SWEET_COURSE = /dessert|gateau|anniversaire|tarte|crumble|biscuit|bouchee|crepe|gaufre|beignet|creme|flan|mousse|gelee|friandise|petit dej|fruit|glace/;
const SAVORY_COURSE = /plat|legume|garniture|entree|soupe|salade|aperitif|sauce|casse|fromage/;

export function vesselOf(r) {
  const title = normalize(r.title || '');
  const course = normalize(r.course || '');
  const sweet = SWEET_COURSE.test(course) && !/salade|entree/.test(course);
  const savory = SAVORY_COURSE.test(course);
  if (/soupe|potage/.test(course)) return 'soupe';
  if (/boisson/.test(course)) return 'verre';
  for (const [v, re] of VESSEL_RULES) {
    if (!re.test(title)) continue;
    if (savory && !sweet && ['biscuits', 'bonbons', 'meringues', 'gateau', 'buche', 'muffin', 'viennoiserie'].includes(v) && !(v === 'muffin' && /muffins?|cupcakes?/.test(title))) continue;
    if (sweet && ['soupe', 'pates', 'riz', 'omelette', 'farci', 'puree', 'gratin', 'pizza', 'terrine'].includes(v) && !/terrines? de fruits|aspic/.test(title)) continue;
    if (v === 'gratin' && /gratinee? de pommes|pommes?/.test(title) && sweet) return 'fruits';
    if (v === 'verrines' && savory && /mousses?/.test(title) && !/verrine/.test(title)) return 'ramequin';
    return v;
  }
  for (const [re, v] of COURSE_VESSEL) if (re.test(course)) return v;
  return 'assiette';
}

// ---------- descripteur compact : « vessel|aliment,aliment,aliment|graine » ----------
const hashStr = (s) => { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; };
const FLAG_RULES = [
  ['cream', /\b(creme|veloute)\b/], ['taboule', /\b(taboule|couscous|semoule)\b/], ['white', /\b(bechamel|beurre blanc|mayonnaise)\b/], ['yellow', /\bhollandaise\b/], ['green', /\b(pesto|pistou|herbes|mache)\b/],
  ['crumble', /\b(crumble|croustillante?)\b/], ['tatin', /\btatin\b/], ['puff', /\b(millefeuilles?|chaussons?|feuilletes?)\b/],
  ['savoryfood', /\b(acras?|croquettes?|boulettes?|nuggets?|falafels?|aubergines?|potiron|courgettes?|legumes?)\b/], ['rose', /\broses? des sables\b/], ['choc', /\b(lingots?|truffes?|roses? des sables)\b/],
  ['caramel', /\b(caramel|flan|tatin)\b/], ['poached', /\b(poches?|compotes?|poelees?|caramelises?)\b/],
];
function flagsOf(r, vessel) {
  const title = normalize(r.title || '');
  const course = normalize(r.course || '');
  const out = FLAG_RULES.filter(([, re]) => re.test(title)).map(([k]) => k);
  if (SWEET_COURSE.test(course) && !/salade|entree/.test(course)) out.push('sweet');
  if (vessel === 'tarte') {
    const veg = /quiche|tourte|legume|courgette|tomate|poireau|oignon|aubergine|epinard|champignon|asperge|chevre|fromage|feuillete|chausson aux epinards/.test(title) && !/pomme|poire|abricot|fruit|citron|mirabelle|framboise|fraise|cerise|chocolat|prune/.test(title);
    if (veg || (SAVORY_COURSE.test(course) && !SWEET_COURSE.test(course))) out.push('savory');
  }
  return [...new Set(out)];
}
export function describeComposed(r) {
  const vessel = vesselOf(r);
  let foods = foodsOf(r);
  // les contenants « gâteau / biscuit… » ne montrent que des saveurs (fruits, chocolat, café…), les contenants salés que des légumes, etc.
  foods = foods.slice(0, 3);
  const seed = hashStr(String(r.id ?? '') + '|' + (r.title || '')).toString(16).padStart(8, '0');
  return `${vessel}|${foods.join(',')}|${seed}|${flagsOf(r, vessel).join(',')}`;
}
export const parseComposed = (d) => { const [vessel, foods, seed, flags] = String(d).split('|'); return { vessel, foods: foods ? foods.split(',').filter((x) => FOODS[x]) : [], seed: parseInt(seed || '0', 16) >>> 0, flags: flags ? flags.split(',') : [] }; };

// ---------- dessin des contenants ----------
const CREAM = '#fff6e2', GOLD = '#d9a566', GOLD_D = '#a8703a', DOUGH = '#e9c27a';
function ctxFor(vessel, foods, rnd, flags = []) {
  const col = (i, d) => (foods[i] && FOODS[foods[i]] ? FOODS[foods[i]].col : d);
  const c = { vessel, foods, rnd, c1: col(0, '#e9b66a'), c2: col(1, '#f3d9a0'), c3: col(2, '#8cc063') };
  c.has = (k) => foods.includes(k);
  c.flag = (k) => flags.includes(k);
  c.draw = (i) => (foods[i % Math.max(1, foods.length)] && FOODS[foods[i % foods.length]] ? FOODS[foods[i % foods.length]].draw() : '');
  c.any = foods.length > 0;
  c.put = (i, x, y, s = 1, rot = 0) => (c.any ? g(x, y, s, rot, c.draw(i)) : '');
  c.j = (a = 1) => (rnd() - .5) * 2 * a;                         // petit décalage aléatoire (déterministe)
  c.pick = (arr) => arr[Math.floor(rnd() * arr.length)];
  c.sponge = c.has('chocolat') && foods[0] === 'chocolat' ? '#7a4a2a' : c.has('cafe') && foods[0] === 'cafe' ? '#a87a52' : DOUGH;
  c.sweetTint = (t = .45) => (c.any ? mix(c.c1, '#ffffff', t) : '#f6d9c8');
  return c;
}
// aliments posés à côté du contenant (nature morte) : les 1 ou 2 ingrédients principaux
function aside(c, { left = true, right = true, y = 112, s = 1 } = {}) {
  if (!c.any) return '';
  const flip = c.rnd() > .5;
  const L = flip ? 172 : 28, Rr = flip ? 28 : 172;
  let out = '';
  if (left) out += c.put(0, L, y + c.j(2), 1.15 * s, c.j(20));
  if (right && c.foods.length > 1) out += c.put(1, Rr, y + 3 + c.j(2), 1.0 * s, c.j(20));
  if (right && c.foods.length > 2) out += c.put(2, Rr + (flip ? 24 : -24), y + 14, .8 * s, c.j(25));
  return out;
}
const accent = (cls, d, x = '') => `<path class="${cls}" d="${d}" ${x}/>`;
const bowlShape = (rimY = 72, w = 72) => accent('a-ac', `M${100 - w - 0} ${rimY}h${w * 2}c0 34-28 54-${w * 2 - 72 + 0 > 0 ? 0 : 0}72 54S${100 - w} ${rimY + 34} ${100 - w} ${rimY}z`);
const BOWL = `<path class="a-ac" d="M28 72h144c0 34-28 54-72 54S28 106 28 72z"/><path class="a-hl" d="M42 84c6 16 18 26 34 32"/><rect class="a-acd" x="76" y="120" width="48" height="9" rx="4.5"/>`;
const RIM = (rx = 72) => `<ellipse class="a-acl" cx="100" cy="72" rx="${rx}" ry="13"/>`;
const PLATE = (c, rx = 84, ry = 32) => `<ellipse class="a-sh" cx="100" cy="134" rx="80" ry="7"/><ellipse class="a-ac" cx="100" cy="98" rx="${rx}" ry="${ry}"/><ellipse fill="#fffdf8" cx="100" cy="96" rx="${rx - 10}" ry="${ry - 6}"/>`;
const sprinkle = (c, n, cx, cy, rx, ry, colors, r = 1.6) => Array.from({ length: n }, () => {
  const a = c.rnd() * 6.283, d = Math.sqrt(c.rnd());
  return Ci(cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, r * (.7 + c.rnd() * .7), colors[Math.floor(c.rnd() * colors.length)]);
}).join('');

const RENDER = {
  soupe(c) {
    const soup = c.any ? mix(c.c1, '#fff1d0', .22) : '#eab35c';
    return SH(68) + BOWL + RIM() + E(100, 72, 63, 9.5, soup) + E(84, 70.5, 14, 3, light(soup, .5), 'opacity=".7"')
      + (c.rnd() > .35 ? St(`M${70 + c.j(6)} 73c10 5 22 5 34 0s22-4 30 1`, '#fffaf0', 2.6, 'opacity=".85"') : '')
      + sprinkle(c, 5, 100, 72, 48, 5, [dark(soup, .25), '#5aa63b', light(soup, .5)], 1.7)
      + (c.any ? g(100 + c.j(14), 72, .5, c.j(40), c.draw(1)) : '')
      + STEAM() + aside(c);
  },
  salade(c) {
    const greens = ['#5aa63b', '#7fc058', '#a7d37a', '#3f8a3a'];
    let leaves = '';
    for (let i = 0; i < 9; i++) leaves += g(46 + i * 13 + c.j(4), 58 + Math.sin(i * 1.4) * 8 + c.j(3), .95 + c.rnd() * .4, -60 + i * 17 + c.j(15), LEAF(c.pick(greens)));
    const tops = [[72, 62], [118, 58], [98, 52], [138, 68], [58, 70]];
    const items = (c.foods.length ? c.foods : []).filter((k) => !['herbes', 'basilic', 'epinard', 'salade', 'menthe'].includes(k));
    let top = '';
    items.forEach((k, i) => { top += g(tops[i][0] + c.j(3), tops[i][1] + c.j(2), .9, c.j(30), FOODS[k].draw()); if (i < 2) top += g(tops[i + 3][0], tops[i + 3][1], .75, c.j(40), FOODS[k].draw()); });
    return SH(68) + leaves + top + `<path class="a-ac" d="M32 78h136c0 30-28 50-68 50S32 108 32 78z"/><rect class="a-acl" x="28" y="73" width="144" height="9" rx="4.5"/><path class="a-hl" d="M44 92c6 14 18 22 32 26"/>` + aside(c, { left: items.length > 0 });
  },
  riz(c) {
    const taboule = c.flag('taboule');
    const grain = taboule ? '#f0d58a' : '#fbf6e6';
    let m = `<path class="a-w" d="M46 82c0-30 24-46 54-46s54 16 54 46z" fill="${grain}"/>`.replace('class="a-w"', `fill="${grain}"`).replace(` fill="${grain}"/>`, '/>');
    m = Pa('M46 82c0-30 24-46 54-46s54 16 54 46z', grain);
    const flecks = taboule ? ['#4f9d3a', '#e2483a', '#f08a24'] : ['#f2c14e', '#c9a066', '#e2483a', '#4f9d3a'];
    return SH(66) + `<path class="a-ac" d="M38 84h124c0 28-24 46-62 46s-62-18-62-46z"/><path class="a-hl" d="M50 94c6 12 14 20 26 24"/>` + m
      + sprinkle(c, taboule ? 22 : 12, 100, 62, 46, 18, flecks, 2.4) + `<rect class="a-acl" x="34" y="79" width="132" height="9" rx="4.5"/>` + (c.any ? g(100 + c.j(10), 44, .7, c.j(30), c.draw(0)) : '') + aside(c, { left: true, right: true });
  },
  pates(c) {
    const sauce = c.any ? c.c1 : '#e2483a';
    const pasta = '#f2c14e';
    return PLATE(c) + St('M52 92c6-28 40-34 60-26s36 10 38 22c2 14-24 22-48 20s-48-4-50-16z', pasta, 6) + St('M66 84c10-18 34-20 52-10 14 8 22 16 8 24', pasta, 6) + St('M78 94c14 8 32 8 44-2M72 76c12-8 30-10 44-4', pasta, 6)
      + E(102, 77, 22, 9, sauce) + E(96, 75, 8, 3, light(sauce, .4), 'opacity=".7"') + (c.foods[1] ? g(100, 72, .6, c.j(30), c.draw(1)) : '') + g(128 + c.j(4), 70, .55, 30, LEAF('#5aa63b')) + aside(c, { y: 118 });
  },
  puree(c) {
    const col = c.any ? mix(c.c1, '#fff6e2', .35) : '#f3d9a0';
    return PLATE(c) + E(100, 94, 46, 20, col) + Pa('M60 90c10-18 70-18 80 0-10-8-70-8-80 0z', light(col, .45)) + St('M70 96c10 4 50 4 60 0M76 102c10 3 38 3 48 0', dark(col, .12), 2, 'opacity=".7"') + g(100, 80, .8, 0, `<g>${Pa('M-3 4c0-8 6-12 8-8-2 4-3 8-5 8z', '#4f9d3a')}</g>`) + (c.any ? g(150, 112, .9, c.j(20), c.draw(0)) : '') + (c.foods[1] ? g(50, 112, .8, c.j(20), c.draw(1)) : '');
  },
  omelette(c) {
    return SH(74) + `<ellipse cx="92" cy="92" rx="66" ry="34" fill="#3b3128"/><rect x="148" y="86" width="46" height="10" rx="5" fill="#3b3128"/><ellipse cx="92" cy="88" rx="58" ry="28" fill="#5b5148"/>`
      + Pa('M44 90c-6-20 14-30 40-27 28-3 50 8 46 26-4 16-24 20-46 18-22 1-36-6-40-17z', '#f6cf4a') + Pa('M52 88c4-12 20-16 38-14 16 0 30 6 34 16-12-8-26-8-40-8-14 0-26 2-32 6z', '#fbe48c')
      + sprinkle(c, 9, 90, 88, 30, 12, ['#4f9d3a', '#d8352a', '#f08a24'], 2.6) + (c.any ? g(98, 82, .55, c.j(40), c.draw(0)) : '') + aside(c, { left: false });
  },
  farci(c) {
    const main = c.foods.find((k) => ['courgette', 'tomate', 'poivron', 'poivron-jaune', 'poivron-vert', 'champignon', 'pomme_de_terre', 'aubergine', 'oignon', 'chou'].includes(k)) || 'courgette';
    const fill = '#efe3bf';
    const half = (x, y, rot) => g(x, y, 2.2, rot, FOODS[main].draw() + E(0, 0, 6.5, 3.6, fill) + Ci(-2, -.6, .9, '#4f9d3a') + Ci(2, .8, .9, '#d8352a') + Ci(0, 1, .8, '#8a5a2a'));
    return PLATE(c) + half(72, 94, -8) + half(128, 98, 8) + g(100, 112, .7, 0, FOODS.herbes.draw());
  },
  assiette(c) {
    return PLATE(c) + (c.any ? c.put(0, 66, 92, 1.9, c.j(15)) + c.put(0, 92, 102, 1.5, c.j(20)) + c.put(1, 136, 90, 1.5, c.j(20)) + c.put(c.foods.length > 2 ? 2 : 0, 120, 106, 1.1, c.j(30)) : Ci(70, 92, 20, '#c9a066') + Ci(118, 94, 16, '#8cc063'))
      + g(104, 78, .7, 0, FOODS.herbes.draw()) + `<path class="a-steam" d="M84 60c-6-8 6-12 0-22M104 58c-6-8 6-12 0-22M124 60c-6-8 6-12 0-22"/>`;
  },
  tartinade(c) {
    const choc = c.has('chocolat') || c.flag('caramel');
    const col = choc ? '#6b4026' : c.any ? mix(c.c1, '#fff', .1) : '#b9d07a';
    const toast = (x, y, rot) => `<g transform="translate(${x} ${y}) rotate(${rot})">` + R(-24, -20, 48, 40, '#c8923f', 11) + R(-21, -17, 42, 34, '#f0d08a', 9) + `<path d="M-14-6c8-5 20-5 28 0-6 6-20 8-28 2z" fill="${col}"/>` + `</g>`;
    return SH(72) + toast(142, 96, c.j(12) - 8) + toast(150, 112, c.j(12) + 8) + `<path class="a-ac" d="M30 78h82c0 30-16 46-41 46S30 108 30 78z"/><ellipse class="a-acl" cx="71" cy="78" rx="41" ry="8"/>` + E(71, 78, 36, 5.5, col) + E(62, 77, 12, 2.2, light(col, .45), 'opacity=".7"') + `<path class="a-hl" d="M38 90c3 10 9 17 17 21"/><rect class="a-acd" x="52" y="122" width="38" height="7" rx="3.5"/>` + `<g transform="rotate(-24 108 66)">` + R(104, 36, 6, 46, '#d9dde2', 3) + R(104, 72, 6, 22, '#b9731a', 3) + `</g>` + (c.any ? c.put(0, 40, 54, .9, c.j(20)) + (c.foods[1] ? c.put(1, 100, 50, .7, c.j(20)) : '') : '');
  },
  sauce(c) {
    const col = c.flag('white') ? '#f6e8b8' : c.flag('yellow') ? '#f6d870' : c.flag('green') ? '#6fae48' : c.any ? mix(c.c1, '#fff', .12) : '#e2a94a';
    return SH(62) + `<path class="a-hd" d="M48 82c-22-2-26 24-6 30"/><path class="a-ac" d="M44 76h96c0 32-22 50-48 50S44 108 44 76z"/><path class="a-ac" d="M136 78l32-16c5-2 8 2 6 6l-18 20z"/><path class="a-hl" d="M54 90c4 12 12 20 22 24"/><rect class="a-acd" x="72" y="122" width="40" height="8" rx="4"/><ellipse class="a-acl" cx="92" cy="76" rx="50" ry="9"/>`
      + E(92, 76, 44, 6.5, col) + E(82, 75, 14, 2.4, light(col, .5), 'opacity=".6"') + g(96, 70, .5, 0, FOODS.herbes.draw()) + aside(c, { left: false, y: 112 }) + (c.any ? c.put(0, 164, 112, 1.1, 10) : '');
  },
  tarte(c) {
    const savory = c.flag('savory'), crumble = c.flag('crumble'), tatin = c.flag('tatin');
    const fill = savory ? '#f6d98a' : tatin ? '#b9651e' : c.any ? mix(c.c1, '#ffffff', c.has('citron') ? .1 : .05) : '#e9a24a';
    let m = SH(78) + E(100, 102, 76, 34, GOLD_D) + E(100, 92, 76, 34, GOLD) + E(100, 91, 62, 26, fill);
    if (crumble) m += sprinkle(c, 38, 100, 90, 56, 22, [GOLD, '#c8923f', '#e9c27a', '#b87a35'], 3.2);
    else if (savory) m += sprinkle(c, 5, 100, 91, 44, 17, ['#fbe48c'], 5) + [0, 1, 2, 3, 4, 5].map((k) => g(100 + Math.cos(k * 1.047 + .3) * 38, 91 + Math.sin(k * 1.047 + .3) * 14.5, .62, c.j(30), c.draw(k % Math.max(1, c.foods.length)))).join('') + (c.any ? '' : sprinkle(c, 6, 100, 91, 40, 14, ['#d8352a', '#4f9d3a'], 3.5));
    else if (tatin) m += [0, 1, 2, 3, 4, 5, 6, 7].map((k) => E(100 + Math.cos(k * .785) * 36, 91 + Math.sin(k * .785) * 14, 11, 4.6, '#e8a43a', `transform="rotate(${f(k * 45)} ${f(100 + Math.cos(k * .785) * 36)} ${f(91 + Math.sin(k * .785) * 14)})" opacity=".92"`)).join('');
    else {
      // fruits disposés en couronne (puis au centre)
      const n = 8;
      m += Array.from({ length: n }, (_, k) => g(100 + Math.cos(k * 6.283 / n) * 40, 91 + Math.sin(k * 6.283 / n) * 15.5, .62, c.j(25), c.draw(k % Math.max(1, c.foods.length)))).join('')
        + (c.any ? c.put(0, 100, 91, .8, c.j(30)) : '');
      if (c.rnd() > .6) m += St('M52 80l96 22M70 72l78 38M52 100l60-34M80 114l66-40', '#e9c27a', 3, 'opacity=".55"');
    }
    return m + (c.flag('puff') ? St('M60 84h80M64 94h72M70 102h60', '#b87a35', 1.6, 'opacity=".5"') : '');
  },
  gratin(c) {
    const base = c.any ? c.c1 : '#e9b66a';
    return SH(72) + `<rect class="a-acd" x="12" y="80" width="20" height="9" rx="4.5"/><rect class="a-acd" x="168" y="80" width="20" height="9" rx="4.5"/><path class="a-ac" d="M26 78h148l-10 36c-3 10-9 14-20 14H56c-11 0-17-4-20-14z"/><path class="a-hl" d="M40 96l6 14"/><ellipse class="a-acl" cx="100" cy="78" rx="76" ry="9"/>`
      + Pa('M30 78c4-12 24-16 36-20s28-6 44-2 34 6 44 22z', '#f6cf4a') + [0, 1, 2, 3, 4].map((k) => E(52 + k * 24 + c.j(4), 70 + Math.sin(k * 2) * 3, 11, 4, dark(base, .15), 'opacity=".85"')).join('') + sprinkle(c, 10, 100, 70, 62, 7, ['#f08a2e', '#d98a2b', '#b87a35'], 2.4)
      + g(100 + c.j(30), 66, .6, c.j(40), c.draw(0)) + STEAM() + aside(c, { left: true, right: true, y: 114, s: .9 });
  },
  pizza(c) {
    const toppings = c.foods.length ? c.foods : ['tomate'];
    let t = '';
    for (let k = 0; k < 7; k++) t += g(100 + Math.cos(k * 0.9 + .5) * 38 * (k % 2 ? .6 : 1), 88 + Math.sin(k * 0.9 + .5) * 17 * (k % 2 ? .6 : 1), .52, c.j(40), FOODS[toppings[k % toppings.length]].draw());
    return SH(78) + E(100, 96, 76, 38, GOLD_D) + E(100, 88, 76, 38, GOLD) + E(100, 88, 64, 31, '#d8523f') + E(100, 88, 58, 28, '#f6cf4a') + t + g(100, 88, .5, 0, FOODS.basilic.draw());
  },
  toasts(c) {
    const pos = [[58, 92], [102, 80], [146, 94]];
    return SH(76) + pos.map(([x, y], k) => R(x - 28, y - 18, 56, 40, '#c8923f', 8) + R(x - 25, y - 21, 50, 38, '#f1d29a', 7) + R(x - 20, y - 16, 40, 28, mix(k === 1 ? c.c2 : c.c1, '#ffffff', .25), 5)
      + g(x - 6, y - 5, .55, c.j(40), c.draw(k)) + g(x + 8, y, .45, c.j(40), c.draw(k + 1)) + g(x, y + 8, .4, 0, FOODS.herbes.draw())).join('') + aside(c, { left: true, right: false, y: 118, s: .8 });
  },
  muffin(c) {
    const top = (x, y, s) => g(x, y, s, 0, `<path d="M-30 6c-6-18 8-34 30-34s36 16 30 34z" fill="${c.sponge === DOUGH ? '#d9a566' : c.sponge}"/><path d="M-22-6c6-8 22-10 36-4" fill="none" stroke="${light(GOLD, .4)}" stroke-width="3" stroke-linecap="round" opacity=".7"/>${sprinkle(c, 6, 0, -10, 16, 8, [c.c1, dark(c.c1, .3)], 2.4)}`)
      + g(x, y + 8, s, 0, `<path d="M-26 0h52l-7 34c-1 4-4 6-8 6h-22c-4 0-7-2-8-6z" class="a-ac" fill="none"/>`).replace('fill="none"', '');
    const cup = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path class="a-ac" d="M-26 -2h52l-7 34c-1 4-4 6-8 6h-22c-4 0-7-2-8-6z"/><path d="M-12 0l3 36M0 0v38M12 0l-3 36" stroke="#fff" stroke-opacity=".5" stroke-width="2" fill="none"/></g>`;
    const dome = (x, y, s) => `<g transform="translate(${x} ${y}) scale(${s})"><path d="M-32 2c-4-22 10-36 32-36s36 14 32 36z" fill="${c.sponge}"/><path d="M-22-14c6-8 22-10 36-4" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" opacity=".35"/>${Ci(-10, -16, 2.6, dark(c.sponge, .35)) + Ci(6, -22, 2.6, dark(c.sponge, .35)) + Ci(14, -10, 2.6, dark(c.sponge, .35)) + Ci(-2, -8, 2.6, dark(c.sponge, .35))}</g>`;
    return SH(70) + `<g>${dome(70, 80, .85)}${cup(70, 78, .85)}</g>` + `<g>${dome(124, 92, 1)}${cup(124, 90, 1)}</g>` + g(124, 56, .8, c.j(20), c.draw(0)) + g(70, 48, .6, c.j(20), c.draw(1));
  },
  cake(c) {
    const crust = c.sponge === DOUGH ? GOLD : dark(c.sponge, .15);
    const inc = (c.foods.length ? c.foods : ['noisette']).map((k) => FOODS[k].col);
    return SH(78) + Pa('M24 112c0 10 8 16 20 16h112c12 0 20-6 20-16V84H24z', crust) + Pa('M22 88c0-22 30-32 78-32s78 10 78 32z', crust) + Pa('M26 90c0-16 26-26 74-26s74 8 74 26z', light(crust, .18))
      + St('M52 74c20-8 70-10 96-2', light(crust, .5), 3, 'opacity=".6"')
      + R(112, 66, 42, 52, light(c.sponge, .35), 6, 'transform="rotate(-6 133 92)"') + sprinkle(c, 16, 133, 92, 17, 22, inc.concat([dark(c.sponge, .2)]), 2.6)
      + (c.has('chocolat') ? '' : '') + g(60, 58, .85, c.j(20), c.draw(0)) + (c.foods[1] ? g(92, 54, .7, c.j(20), c.draw(1)) : '');
  },
  buche(c) {
    return SH(78) + R(24, 70, 152, 50, '#7a4a2a', 22) + R(28, 66, 144, 48, '#9a6238', 22) + St('M44 78c10 4 20-2 30 2M90 76c10 4 20-2 30 2M130 80c8 3 14-1 22 1', '#6f4a28', 2.2) + E(176, 92, 12, 25, '#e9c27a') + E(176, 92, 8, 17, '#7a4a2a') + E(176, 92, 4, 8, '#e9c27a')
      + g(70, 62, .8, 0, `${LEAF('#3f8a3a')}`) + g(86, 64, .7, 40, LEAF('#4f9d3a')) + Ci(82, 66, 3.4, '#d8352a') + Ci(88, 68, 3.4, '#d8352a') + Ci(78, 68, 3.4, '#d8352a') + sprinkle(c, 6, 120, 66, 26, 3, ['#fff'], 2) + (c.any ? g(130, 60, .8, c.j(20), c.draw(0)) : '');
  },
  gateau(c) {
    const frost = c.any ? mix(c.c1, '#fff', .5) : '#f4a9b6';
    return `<ellipse class="a-sh" cx="100" cy="134" rx="74" ry="7"/><ellipse class="a-ac" cx="100" cy="126" rx="78" ry="13"/><ellipse fill="#fffdf8" cx="100" cy="124" rx="70" ry="10"/>`
      + R(56, 94, 88, 26, dark(c.sponge, .1), 6) + R(56, 84, 88, 11, CREAM) + R(56, 68, 88, 17, c.sponge) + R(52, 56, 96, 14, frost, 7) + Pa('M62 68v10c0 4 6 4 6 0V68zM90 68v14c0 4 6 4 6 0V68zM124 68v8c0 4 6 4 6 0V68z', frost)
      + (c.any ? g(100, 42, 1.15, c.j(20), c.draw(0)) : Ci(100, 46, 8, '#d8352a')) + (c.foods[1] ? g(70, 52, .6, c.j(30), c.draw(1)) + g(130, 52, .6, c.j(30), c.draw(1)) : '') + Ci(72, 63, 1.8, '#fff') + Ci(108, 62, 1.8, '#fff') + Ci(130, 64, 1.8, '#fff');
  },
  crepes(c) {
    return `<ellipse class="a-sh" cx="100" cy="134" rx="76" ry="7"/><ellipse class="a-ac" cx="100" cy="116" rx="80" ry="15"/><ellipse fill="#fffdf8" cx="100" cy="114" rx="72" ry="12"/>` + R(48, 92, 104, 18, '#c8923f', 9) + R(48, 82, 104, 14, '#e0b060', 7) + R(48, 72, 104, 14, '#c8923f', 7) + R(48, 62, 104, 14, '#e0b060', 7) + E(100, 62, 52, 10, '#f0c872')
      + Pa('M56 62c14-5 62-7 88 0-1 7-4 8-6 14-2 6-6 6-6 0 0-6-10-6-10 2 0 8-6 10-10 4-4-6-12-4-12 4 0 6-8 6-10 0-2-6-10-6-12 2-2 6-8 4-8-2 0-6-6-12-14-20z', c.any ? c.c1 : '#c8821e', 'opacity=".95"')
      + (c.any ? g(100, 50, 1, c.j(20), c.draw(0)) + g(80, 56, .6, c.j(30), c.draw(1)) : Ci(100, 50, 9, '#d8352a')) + sprinkle(c, 6, 100, 62, 40, 4, ['#fff'], 1.8);
  },
  gaufres(c) {
    return SH(70) + `<g transform="rotate(-8 100 90)">` + R(40, 60, 120, 60, '#c8923f', 14) + R(44, 58, 112, 56, '#e0b060', 12) + St('M72 58v56M100 58v56M128 58v56M44 77h112M44 96h112', '#c8923f', 3) + `</g>` + sprinkle(c, 10, 100, 80, 42, 14, ['#fff'], 2) + (c.any ? g(128, 70, .9, c.j(20), c.draw(0)) + g(80, 92, .7, c.j(20), c.draw(1)) : '');
  },
  beignets(c) {
    const savory = c.flag('savoryfood');
    const b = (x, y, r) => Ci(x, y, r, '#a8641e') + Ci(x - 2, y - 3, r - 3, '#c8822e') + HL(`M${x - r + 5} ${y - 2}c1-4 3-6 6-7`) + (savory ? sprinkle(c, 3, x, y, r * .6, r * .5, ['#4f9d3a'], 1.6) : sprinkle(c, 6, x, y - 2, r * .6, r * .4, ['#fff'], 1.6));
    return PLATE(c) + b(70, 96, 21) + b(118, 90, 23) + b(98, 110, 19) + b(142, 106, 17) + aside(c, { left: true, right: false, y: 100 }) + (c.any ? '' : '');
  },
  samossas(c) {
    const tri = (x, y, rot) => g(x, y, 1, rot, Pa('M-22 14L0-20l22 34z', '#d9a54a') + Pa('M-22 14L0-20l5 8-17 26z', '#f0c872') + St('M-14 8h28', '#b87a35', 1.6, 'opacity=".6"') + HL('M-6-6l-8 14'));
    return PLATE(c) + tri(64, 96, -10) + tri(112, 92, 12) + tri(90, 108, 4) + aside(c, { left: false, right: true, y: 106 }) + (c.any ? c.put(0, 148, 90, .9, 15) : '');
  },
  meringues(c) {
    const tints = ['#fbd5df', '#fffdf8', c.any ? mix(c.c1, '#fff', .6) : '#cfeee0'];
    const mer = (x, y, s, col) => g(x, y, s, 0, `<path d="M-22 18c-4-12 4-18 10-20-6-4-4-12 4-14-4-6 2-14 8-14s12 8 8 14c8 2 10 10 4 14 6 2 14 8 10 20z" fill="${col}"/><path d="M-12 8c4 3 20 3 24 0M-10 0c4 2 16 2 20 0M-6-8c3 2 9 2 12 0" fill="none" stroke="${dark(col, .12)}" stroke-width="1.6" stroke-linecap="round" opacity=".7"/>`);
    return SH(72) + `<ellipse fill="${CREAM}" cx="100" cy="124" rx="78" ry="12"/>` + mer(54, 104, .9, tints[0]) + mer(146, 104, .9, tints[2]) + mer(100, 100, 1.1, tints[1]) + (c.any ? c.put(0, 100, 124, .8, 0) + c.put(1, 52, 124, .7, 20) : '');
  },
  viennoiserie(c) {
    const croissant = (x, y, s, rot) => g(x, y, s, rot, `<path d="M-34 10c-6-10 0-22 10-24 4-8 14-10 20-4 3-6 13-8 18-2 8-2 16 6 14 16-4 8-12 10-18 6-4 6-12 6-16 0-6 4-14 2-20-2-5-1-8-4-8-6z" fill="#c8822e"/><path d="M-26-6c-2 8 0 14 4 18M-12-14c-2 10-1 18 4 24M4-14c2 10 2 18-1 24M18-8c3 8 3 14 0 20" fill="none" stroke="#a8641e" stroke-width="2.4" stroke-linecap="round"/><path d="M-20-12c6-6 18-8 30-6" fill="none" stroke="#f0c872" stroke-width="3" stroke-linecap="round" opacity=".8"/>`);
    const choc = /chocolat/.test((c.foods[0] || '')) || c.has('chocolat');
    return SH(72) + `<ellipse class="a-ac" cx="100" cy="116" rx="80" ry="15"/><ellipse fill="#fffdf8" cx="100" cy="114" rx="72" ry="12"/>` + (choc ? R(58, 70, 84, 38, '#c8822e', 12) + R(62, 66, 76, 32, '#e0a050', 10) + St('M72 68v32M86 68v32M100 68v32M114 68v32M128 68v32', '#a8641e', 2, 'opacity=".6"') + R(66, 76, 68, 6, '#4a2f19', 3) : croissant(100, 92, 1.45, c.j(6))) + (c.any && !choc ? g(160, 112, .85, c.j(20), c.draw(0)) : '');
  },
  biscuits(c) {
    const col = c.has('chocolat') && c.foods[0] === 'chocolat' ? '#8a5a35' : '#e0b060';
    const chips = c.has('chocolat') ? '#4a2f19' : dark(col, .3);
    const kinds = ['chips', 'jam', 'fork', 'sugar', 'finger'];
    const base = Math.floor(c.rnd() * kinds.length);
    const cookie = (x, y, r, k) => {
      const kind = kinds[(base + k) % kinds.length];
      let m;
      if (kind === 'finger') return R(x - r, y - r * .45, r * 2, r * .9, dark(col, .18), r * .4, `transform="rotate(${f(c.j(18))} ${f(x)} ${f(y)})"`) + R(x - r + 2, y - r * .45 - 2, r * 2 - 4, r * .9 - 1, col, r * .35, `transform="rotate(${f(c.j(18))} ${f(x)} ${f(y)})"`);
      m = Ci(x, y, r, dark(col, .18)) + Ci(x, y - 2, r - 3, col);
      if (kind === 'chips') m += sprinkle(c, 6, x, y - 2, r * .65, r * .65, [chips], 2.6);
      else if (kind === 'jam') m += Ci(x, y - 2, r * .38, c.any ? c.c1 : '#d8352a') + HL(`M${f(x - 3)} ${f(y - 4)}c1-2 2-3 4-3`);
      else if (kind === 'fork') m += St(`M${f(x - r * .6)} ${f(y - r * .4)}h${f(r * 1.2)}M${f(x - r * .6)} ${f(y - 2)}h${f(r * 1.2)}M${f(x - r * .6)} ${f(y + r * .35)}h${f(r * 1.2)}`, dark(col, .22), 1.8, 'opacity=".8"');
      else m += sprinkle(c, 14, x, y - 2, r * .7, r * .6, ['#ffffff'], 1.8);
      return m;
    };
    return SH(72) + cookie(64, 86, 31, 0) + cookie(132, 78, 29, 1) + cookie(102, 108, 23, 2) + (c.any ? c.put(0, 168, 118, .9, c.j(20)) + (c.foods[1] ? c.put(1, 30, 122, .75, c.j(20)) : '') : '');
  },
  bonbons(c) {
    const choc = c.has('chocolat') || !c.any || c.flag('choc');
    const cols = choc ? ['#6f4a28', '#8a5a35', '#4a2f19'] : [c.c1, c.c2, dark(c.c1, .2)];
    let m = SH(74) + E(100, 114, 78, 18, CREAM, 'opacity=".95"');
    const pos = [[48, 104], [78, 96], [110, 100], [140, 108], [64, 118], [96, 118], [126, 120], [88, 84], [120, 86]];
    pos.forEach(([x, y], k) => { m += c.flag('rose') ? g(x, y, 1, 0, Pa('M-10 6c-4-8 0-14 6-14 2-6 10-6 12 0 6 0 8 8 4 14z', cols[k % 3]) + sprinkle(c, 3, 0, 0, 6, 3, [light(cols[k % 3], .4)], 1.2)) : R(x - 13, y - 7, 26, 14, cols[k % 3], 4) + R(x - 13, y - 7, 26, 4, light(cols[k % 3], .25), 3) + (k % 3 === 0 ? Ci(x, y + 1, 3, '#f6cf4a') : ''); });
    return m + (c.any && !choc ? c.put(0, 40, 70, 1, 0) : '') + (choc && c.foods[1] ? c.put(1, 40, 72, 1, 0) : '');
  },
  brochettes(c) {
    const seq = c.foods.length ? c.foods : ['tomate', 'champignon', 'oignon'];
    const stick = (y, rot, off) => St(`M26 ${y}L176 ${y + rot}`, '#a8703a', 3) + Array.from({ length: 5 }, (_, k) => g(48 + k * 26, y + k * rot / 5.8, .72, c.j(30), FOODS[seq[(k + off) % seq.length]].draw())).join('');
    return PLATE(c, 86, 33) + stick(86, 8, 0) + stick(108, -6, 1);
  },
  verrines(c) {
    const layers = [c.any ? c.c1 : '#f08a24', c.foods[1] ? c.c2 : '#f3ead0', c.foods[2] ? c.c3 : '#8cc063'];
    const glass = (x, y, s, order) => g(x, y, s, 0, `<path class="a-glass" d="M-26-52h52l-5 62c-.5 6-4 9-10 9h-22c-6 0-9.5-3-10-9z"/>`
      + Pa('M-23-32h46l-1.6 22h-42.8z', order[0]) + Pa('M-21.4-10h42.8l-1.5 17h-39.8z', order[1]) + Pa('M-20 7h40l-.5 3c-.5 5-3 7-8 7h-23c-5 0-7.5-2-8-7z', order[2]) + E(0, -32, 23, 3.5, light(order[0], .35)) + HL('M-18-44l3 50'));
    return SH(66) + glass(70, 102, 1.1, layers) + glass(132, 108, .9, [layers[2], layers[0], layers[1]]) + g(70, 44, .75, c.j(20), c.draw(0)) + g(132, 58, .6, c.j(20), c.draw(1)) + `<rect fill="#cfc8bb" x="103" y="56" width="4.5" height="60" rx="2.2" transform="rotate(16 105 86)"/>`;
  },
  ramequin(c) {
    const col = c.any ? mix(c.c1, '#fff8e6', .45) : '#f6e3a8';
    const sweet = c.flag('sweet');
    return SH(62) + `<path class="a-ac" d="M40 80h120l-10 36c-2 8-8 12-18 12H68c-10 0-16-4-18-12z"/><ellipse class="a-acl" cx="100" cy="80" rx="62" ry="10"/>`
      + Pa('M46 80c0-26 24-40 54-40s54 14 54 40c-10 6-30 8-54 8s-44-2-54-8z', col) + Pa('M62 62c8-10 28-16 50-12', '#fff', 'opacity=".4"').replace('fill="#fff"', 'fill="none" stroke="#fff" stroke-width="4" stroke-linecap="round"')
      + (sweet && (c.has('caramel') || c.flag('caramel')) ? Pa('M60 56c10-10 70-10 80 0-6-4-14 2-18 8-4 6-10 2-14 8-4-6-10-2-14-8-6-4-20-6-34-8z', '#b9651e', 'opacity=".9"') : '')
      + (c.any ? g(100, 36, 1.05, c.j(20), c.draw(0)) + g(128, 44, .6, c.j(30), c.draw(1)) : '') + `<rect fill="#cfc8bb" x="150" y="36" width="5" height="56" rx="2.5" transform="rotate(20 152 64)"/>`;
  },
  terrine(c) {
    const cols = [c.c1, c.foods[1] ? c.c2 : light(c.c1, .5), c.foods[2] ? c.c3 : '#8cc063'];
    return SH(76) + `<ellipse class="a-ac" cx="100" cy="116" rx="84" ry="16"/><ellipse fill="#fffdf8" cx="100" cy="114" rx="74" ry="12"/>` + R(44, 66, 112, 46, '#8cc063', 10) + R(48, 70, 104, 38, cols[0], 8) + R(48, 70, 104, 12, cols[1], 6) + R(48, 94, 104, 14, cols[2], 6)
      + HL('M54 74h60') + g(100, 58, .8, c.j(20), FOODS.herbes.draw()) + aside(c, { left: true, right: true, y: 110, s: .85 });
  },
  roule(c) {
    const roll = (x, y, s) => g(x, y, s, 0, `<ellipse cx="0" cy="0" rx="14" ry="22" fill="#fbf1d8" transform="rotate(8)"/><ellipse cx="0" cy="0" rx="9" ry="16" fill="${c.c2}" transform="rotate(8)"/><ellipse cx="0" cy="0" rx="4.5" ry="9" fill="${c.c1}" transform="rotate(8)"/><path d="M-9-10c-4 8-3 16 2 22" fill="none" stroke="#fff" stroke-width="2" opacity=".5"/>`);
    return PLATE(c) + roll(58, 92, 1.15) + roll(100, 98, 1.25) + roll(142, 92, 1.15) + aside(c, { left: false, right: true, y: 114 });
  },
  pain(c) {
    return SH(76) + `<path class="a-b" d="M26 98c4 10 12 16 24 16h100c12 0 20-6 24-16z" fill="${GOLD_D}"/>`.replace('class="a-b" ', '') + Pa('M24 98c-6-34 22-54 76-54s82 20 76 54z', GOLD) + St('M62 64l14 18M92 56l14 20M122 60l14 18', '#f6e3b8', 6) + HL('M40 84c4-12 12-20 24-26') + St('M162 124c0-18 4-30 12-40', '#3f8a3a', 3) + Pa('M174 84c-6-2-8-8-6-12 6 0 10 6 6 12zM170 98c-6-2-8-8-6-12 6 0 10 6 6 12zM178 98c6-2 8-8 6-12-6 0-10 6-6 12z', '#f2c14e');
  },
  pate(c) {
    return SH(74) + E(100, 106, 66, 20, '#e0b878') + E(100, 100, 66, 20, '#f3dcab') + E(96, 96, 38, 8, '#fff2d0', 'opacity=".6"') + R(30, 74, 140, 16, '#c8923f', 8, 'transform="rotate(-6 100 82)"') + R(24, 79, 10, 8, '#8a5a2a', 3, 'transform="rotate(-6 100 82)"') + R(166, 70, 10, 8, '#8a5a2a', 3, 'transform="rotate(-6 100 82)"') + HL('M44 78l80-6')
      + sprinkle(c, 6, 100, 104, 44, 10, ['#fff'], 2);
  },
  fruits(c) {
    const poached = c.flag('poached');
    const fr = c.any ? c.foods : ['pomme', 'fraise', 'banane'];
    if (poached) return SH(60) + `<path class="a-glass" d="M38 68h124c0 32-22 56-62 56S38 100 38 68z"/><path d="M44 74h112c-2 24-20 42-56 42S46 98 44 74z" fill="${mix(FOODS[fr[0]].col, '#fff', .35)}"/>` + [0, 1, 2, 3].map((k) => g(76 + k * 16 + c.j(3), 88 + (k % 2) * 10, .7, c.j(40), FOODS[fr[k % fr.length]].draw())).join('') + HL('M50 84c4 10 10 18 20 24') + E(100, 74, 56, 8, light(FOODS[fr[0]].col, .4)) + g(100, 66, .6, 0, FOODS.menthe.draw());
    return SH(74) + `<ellipse class="a-ac" cx="100" cy="106" rx="84" ry="26"/><ellipse fill="#fffdf8" cx="100" cy="104" rx="74" ry="21"/>` + g(62, 92, 1.6, c.j(20), FOODS[fr[0]].draw()) + g(138, 94, 1.5, c.j(20), FOODS[fr[1 % fr.length]].draw()) + g(100, 82, 1.7, c.j(20), FOODS[fr[(2) % fr.length]].draw()) + g(100, 110, 1.2, c.j(20), FOODS[fr[0]].draw());
  },
  verre(c) {
    const col = c.any ? mix(c.c1, '#ffffff', .4) : '#f3d9a0';
    return SH(48) + `<path class="a-glass" d="M62 38h76l-8 82c-1 8-6 10-12 10H82c-6 0-11-2-12-10z"/>` + Pa('M67 60h66l-5 58c-1 6-4 8-10 8H82c-6 0-9-2-10-8z', col) + E(100, 60, 33, 5, light(col, .55)) + `<rect class="a-ac" x="108" y="8" width="6" height="76" rx="3" transform="rotate(14 111 46)"/>` + `<path class="a-hl" d="M72 48l4 62"/>` + g(140, 44, 1.15, c.j(20), c.draw(0)) + (c.foods[1] ? g(58, 120, .8, c.j(20), c.draw(1)) : '');
  },
};

// ---------- API publique ----------
export function renderComposed(desc) {
  const { vessel, foods, seed, flags } = parseComposed(desc);
  const c = ctxFor(vessel, foods, rng(seed), flags);
  return (RENDER[vessel] || RENDER.assiette)(c);
}
export const COMPOSED_PREFIX = 'c:';
