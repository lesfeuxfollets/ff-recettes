// Calculs de contraste (WCAG 2.1) et dérivation d'une palette accessible à partir d'une couleur de marque.
export const hexToRgb = (h) => {
  const m = /^#?([0-9a-f]{6})$/i.exec(h || '');
  if (!m) return null;
  const n = parseInt(m[1], 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};
export const rgbToHex = (rgb) => '#' + rgb.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
const lin = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4); };
export const luminance = (hex) => { const [r, g, b] = hexToRgb(hex); return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b); };
export function contrast(a, b) {
  const la = luminance(a), lb = luminance(b);
  return (Math.max(la, lb) + 0.05) / (Math.min(la, lb) + 0.05);
}
const mix = (a, b, t) => rgbToHex(hexToRgb(a).map((v, i) => v + (hexToRgb(b)[i] - v) * t));

// Couleur de texte lisible sur le fond de marque (noir brun ou blanc, selon le meilleur contraste).
export const inkOn = (bg) => (contrast(bg, '#2b1a00') >= contrast(bg, '#ffffff') ? '#2b1a00' : '#ffffff');

// Variante de la couleur de marque utilisable comme COULEUR DE TEXTE sur un fond donné (contraste ≥ 4,5).
export function strongOn(brand, bg, target = 4.6) {
  const toward = luminance(bg) > 0.5 ? '#000000' : '#ffffff';
  let c = brand;
  for (let t = 0; t <= 1.0001 && contrast(c, bg) < target; t += 0.02) c = mix(brand, toward, t);
  return c;
}

export function paletteFor(brand) {
  const light = { bg: '#fffaf2', surface: '#ffffff' };
  const dark = { bg: '#1b150d', surface: '#271e12' };
  return {
    accent: brand,
    accentInk: inkOn(brand),
    accentStrongLight: strongOn(brand, light.surface),
    accentStrongDark: strongOn(brand, dark.surface),
    accentSoftLight: mix(brand, '#ffffff', 0.86),
    accentSoftDark: mix(brand, '#1b150d', 0.78),
  };
}
