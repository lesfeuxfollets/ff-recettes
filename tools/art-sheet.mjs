#!/usr/bin/env node
// Outil de contrôle visuel : planche contact des illustrations composées pour un échantillon de recettes.
//   node tools/art-sheet.mjs catalogue.json sortie.html [debut] [nombre] [pas] [sans-photo]
import fs from 'node:fs';
import { describeComposed, renderComposed } from '../assets/js/lib/compose.js';
const [, , src, out, start = '0', count = '48', step = '1', onlyNoPhoto = ''] = process.argv;
const db = JSON.parse(fs.readFileSync(src, 'utf8'));
let list = db.recipes;
if (onlyNoPhoto) list = list.filter((r) => !r.cover);
const pick = [];
for (let i = Number(start); pick.length < Number(count) && i < list.length; i += Number(step)) pick.push(list[i]);
const cells = pick.map((r) => {
  const d = describeComposed(r);
  return `<figure><div class="art-box"><svg class="art" viewBox="0 0 200 150" xmlns="http://www.w3.org/2000/svg">${renderComposed(d)}</svg></div><figcaption><b>${r.title.replace(/</g, '&lt;')}</b><br><small>${d.split('|').slice(0, 2).join(' · ')}</small></figcaption></figure>`;
}).join('');
fs.writeFileSync(out, `<!doctype html><meta charset="utf-8"><link rel="stylesheet" href="${new URL('../assets/css/app.css', import.meta.url).pathname}"><style>
body{background:#fff;margin:8px;font:12px sans-serif} main{display:grid;grid-template-columns:repeat(6,1fr);gap:8px}
figure{margin:0;border:1px solid #ddd;border-radius:8px;overflow:hidden}.art-box{background:linear-gradient(135deg,var(--accent-soft,#fbe9c4),#fff);height:140px;display:grid;place-items:center}
.art-box .art{width:80%;height:auto}figcaption{padding:3px 6px;line-height:1.2;min-height:34px}small{color:#666}</style><main>${cells}</main>`);
console.log(pick.length, 'illustrations');
