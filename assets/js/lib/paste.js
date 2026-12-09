// Analyse du texte collé (ingrédients, étapes) : sans accès au DOM, donc testable dans Node.
// Analyse « intelligente » d'une ligne d'ingrédient collée : « 250 g de farine (tamisée) »
const UNITS = ['cuillères à soupe', 'cuillère à soupe', 'cuillères à café', 'cuillère à café', 'càs', 'càc', 'kg', 'mg', 'g', 'dl', 'cl', 'ml', 'l', 'pincées', 'pincée', 'tranches', 'tranche', 'verres', 'verre', 'tasses', 'tasse', 'sachets', 'sachet', 'gousses', 'gousse', 'unités', 'unité', 'boîtes', 'boîte', 'feuilles', 'feuille', 'bouquets', 'bouquet', 'morceaux', 'morceau', 'noix', 'cm']
  .sort((a, b) => b.length - a.length);
const UNIT_RE = new RegExp('^(' + UNITS.map((u) => u.replace(/\s/g, '\\s')).join('|') + ')(?![\\p{L}])\\.?\\s*(?:de\\s+|d[\'’]\\s*)?', 'iu');
const QTY_RE = /^((?:\d+\s+\d+\/\d+|\d+[.,]\d+|\d+\/\d+|\d+|[½¼¾⅓⅔])(?:\s*(?:-|–|à)\s*\d+(?:[.,]\d+)?)?)\s*(.*)$/u;
export function parseIngredientLine(line) {
  const s = line.trim().replace(/^[-•*–·]\s*/, '');
  if (!s) return null;
  const m = QTY_RE.exec(s);
  let amount = '', unit = '', rest = s;
  if (m) {
    amount = m[1]; rest = m[2];
    const um = UNIT_RE.exec(rest);
    if (um) { unit = um[1]; rest = rest.slice(um[0].length); } else rest = rest.replace(/^(?:de\s+|d['’]\s*)/i, '');
  }
  let notes = '';
  const nm = /\(([^)]*)\)\s*$/.exec(rest);
  if (nm) { notes = nm[1]; rest = rest.slice(0, nm.index); }
  return { amount, measurement: unit, ingredient: rest.trim(), notes };
}
export function parseSteps(txt) {
  const t = txt.replace(/\r/g, '').trim();
  if (!t) return [];
  const lines = t.split('\n');
  if (lines.filter((l) => /^\s*\d+\s*[.)]\s+/.test(l)).length >= 2) {
    const out = [];
    for (const l of lines) { if (/^\s*\d+\s*[.)]\s+/.test(l)) out.push(l.replace(/^\s*\d+\s*[.)]\s+/, '').trim()); else if (out.length && l.trim()) out[out.length - 1] += '\n' + l.trim(); }
    return out;
  }
  if (/\n\s*\n/.test(t)) return t.split(/\n\s*\n/).map((x) => x.trim()).filter(Boolean);
  return lines.map((l) => l.trim()).filter(Boolean);
}
