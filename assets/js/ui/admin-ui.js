// Petits composants de formulaire pour l'administration.
import { h, icon, dialog } from './common.js';

let n = 0;
export const uid = (p = 'f') => p + ++n;

export function field(label, control, hint) {
  const id = control.id || (control.id = uid());
  return h('div', { class: 'field' }, h('label', { for: id }, label), control, hint ? h('p', { class: 'hint', id: id + '-h' }, hint) : null);
}
export const text = (props = {}) => h('input', { type: 'text', autocomplete: 'off', ...props });
export const textarea = (props = {}) => h('textarea', { rows: 3, ...props });
export const select = (options, value, props = {}) =>
  h('select', props, options.map((o) => { const [v, l] = Array.isArray(o) ? o : [o, o]; return h('option', { value: v, selected: v === value }, l); }));

export function bindText(el, obj, key, after) {
  el.value = obj[key] ?? '';
  el.addEventListener('input', () => { obj[key] = el.value; after?.(); });
  return el;
}
export function bindNum(el, obj, key, after, { int = false } = {}) {
  el.value = obj[key] ?? '';
  el.addEventListener('input', () => {
    const v = el.value.trim().replace(',', '.');
    const x = v === '' ? null : Number(v);
    obj[key] = x == null || !Number.isFinite(x) ? null : int ? Math.round(x) : x;
    after?.();
  });
  return el;
}
export function bindCheck(el, obj, key, after) {
  el.checked = !!obj[key];
  el.addEventListener('change', () => { obj[key] = el.checked; after?.(); });
  return el;
}
export const checkField = (label, el) => h('label', { class: 'check', for: el.id || (el.id = uid()) }, el, h('span', {}, label));
export const iconBtn = (name, label, onClick, cls = '') =>
  h('button', { type: 'button', class: 'btn btn-icon btn-small ' + cls, 'aria-label': label, title: label, onClick }, icon(name, { size: 18 }));

export async function promptBox(title, label, value = '', { ok = 'Valider' } = {}) {
  const input = text({ value, id: uid() });
  const form = h('form', { onSubmit: (e) => { e.preventDefault(); form.closest('dialog').close(); res.value = input.value; } }, field(label, input));
  const res = { value: undefined };
  await dialog({ title, body: form, actions: [{ label: 'Annuler', value: false }, { label: ok, value: true, cls: 'btn-primary' }] }).then((v) => { if (v) res.value = input.value; });
  return res.value === undefined ? null : res.value.trim();
}

export function copyText(txt) {
  return navigator.clipboard?.writeText(txt).then(() => true).catch(() => false) ?? Promise.resolve(false);
}

export { parseIngredientLine, parseSteps } from '../lib/paste.js';
