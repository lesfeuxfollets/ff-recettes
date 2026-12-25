// Utilitaires de texte, de quantités et de durées (sans accès au DOM : utilisable dans Node).
export const normalize = (s) => String(s ?? '')
  .toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
  .replace(/œ/g, 'oe').replace(/æ/g, 'ae')
  .replace(/[^a-z0-9]+/g, ' ').trim();

export const slugify = (s) => normalize(s).replace(/ /g, '-');

const FRAC = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': 0.125 };

// "250" → 250 · "1/2" → 0,5 · "1 1/2" → 1,5 · "2,5" → 2,5 · "½" → 0,5 · "2-3", "qs", "1\2" → null (non mis à l'échelle)
export function parseQty(str) {
  let s = String(str ?? '').trim().replace(/,/g, '.');
  if (!s) return null;
  s = s.replace(/(\d*)\s*([½¼¾⅓⅔⅛])/, (m, a, f) => String((a ? +a : 0) + FRAC[f]));
  let m;
  if ((m = /^(\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s))) return +m[3] ? +m[1] + m[2] / m[3] : null;
  if ((m = /^(\d+)\s*\/\s*(\d+)$/.exec(s))) return +m[2] ? m[1] / m[2] : null;
  if ((m = /^(\d+(?:\.\d+)?)$/.exec(s))) return +m[1];
  return null;
}

export function formatQty(n) {
  if (!Number.isFinite(n)) return '';
  const whole = Math.floor(n + 1e-9);
  const frac = n - whole;
  if (n < 10) {
    for (const [v, sym] of [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']]) {
      if (Math.abs(frac - v) < 0.03) return (whole ? whole + ' ' : '') + sym;
    }
  }
  const d = n >= 100 ? 0 : n >= 10 ? 1 : 2;
  return Number(n.toFixed(d)).toString().replace('.', ',');
}

export function scaleIngredient(ing, factor) {
  const q = parseQty(ing.amount);
  if (factor === 1 || q == null) return { amount: ing.amount || '', measurement: ing.measurement || '', scaled: false };
  const nq = q * factor;
  let unit = ing.measurement || '';
  if (nq > 1.0001 && /^[a-zàâäéèêëîïôöùûüç]{4,}$/i.test(unit) && !/[sxz]$/i.test(unit)) unit += 's';
  return { amount: formatQty(nq), measurement: unit, scaled: true };
}

// Intertitre dans une liste d'ingrédients (ex. « Pour la pâte : ») : ligne sans quantité, sans unité ni note, dont le texte se termine par deux-points.
export const isIngredientHeading = (ing) => !!ing && !String(ing.amount || '').trim() && !String(ing.measurement || '').trim() && !String(ing.notes || '').trim() && /\S\s*:\s*$/.test(String(ing.ingredient || ''));

export function parseServings(s) {
  const m = /\d+/.exec(String(s ?? ''));
  const n = m ? parseInt(m[0], 10) : NaN;
  return n >= 1 && n <= 999 ? n : null;
}

export const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
export function totalTime(r) {
  const parts = [num(r.prep_time), num(r.cook_time), num(r.other_time)].filter((v) => v != null);
  return parts.length ? parts.reduce((a, b) => a + b, 0) : null;
}
export function fmtMin(m) {
  if (typeof m !== 'number' || !Number.isFinite(m)) return '';
  if (m < 60) return m + ' min';
  const h = Math.floor(m / 60), r = m % 60;
  return r ? `${h} h ${String(r).padStart(2, '0')}` : `${h} h`;
}
export const plural = (n, one, many) => (n > 1 ? many : one);
export const pheParts = (mg) => (Number.isFinite(mg) ? mg / 20 : null); // 1 part = 20 mg de phénylalanine

export function fmtDate(iso) {
  const d = new Date(iso);
  return Number.isNaN(+d) ? '' : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' });
}
