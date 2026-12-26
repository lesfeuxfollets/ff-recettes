// Audit d'accessibilité automatisé (sans dépendance externe) : noms accessibles, titres, ids, alternatives, contrastes WCAG, focus visible.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright');
const APP = path.resolve(new URL('..', import.meta.url).pathname);
const READER = process.env.FF_CODE, ADMIN = process.env.FF_ADMIN;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
const srv = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  if (p === '/parent.html') { res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' }); res.end(`<!doctype html><meta charset=utf-8><title>Yapla</title><iframe src="/#k=${process.env.FF_CODE}" title="Recettes" style="width:100%;height:900px;border:0"></iframe>`); return; }
  const f = path.join(APP, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
await new Promise((r) => srv.listen(8774, '127.0.0.1', r));
const U = 'http://127.0.0.1:8774/';
let failed = 0;

// exécuté dans la page
function audit() {
  const out = [];
  const vis = (el) => { const r = el.getBoundingClientRect(); const cs = getComputedStyle(el); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const name = (el) => {
    const lb = el.getAttribute('aria-labelledby');
    if (lb) return lb.split(' ').map((i) => document.getElementById(i)?.textContent || '').join(' ').trim();
    if (el.getAttribute('aria-label')) return el.getAttribute('aria-label').trim();
    if (el.labels && el.labels.length) return [...el.labels].map((l) => l.textContent).join(' ').trim();
    const img = el.querySelector('img[alt]:not([alt=""]), svg[aria-label]');
    const t = el.textContent.trim() || (img && (img.getAttribute('alt') || img.getAttribute('aria-label'))) || el.getAttribute('title') || '';
    return t.trim();
  };
  if (!document.documentElement.lang) out.push('html sans attribut lang');
  const ids = {}; document.querySelectorAll('[id]').forEach((e) => { ids[e.id] = (ids[e.id] || 0) + 1; });
  for (const [i, n] of Object.entries(ids)) if (n > 1) out.push(`id dupliqué : ${i} (×${n})`);
  document.querySelectorAll('img').forEach((i) => { if (!i.hasAttribute('alt')) out.push('img sans alt : ' + i.src.slice(0, 40)); });
  document.querySelectorAll('input:not([type=hidden]), select, textarea').forEach((e) => {
    if (!vis(e) && !e.classList.contains('visually-hidden')) return;
    if (!name(e)) out.push(`champ sans nom accessible : <${e.tagName.toLowerCase()} ${e.type || ''} ${e.className}>`);
  });
  document.querySelectorAll('button, a[href], [role=button]').forEach((e) => {
    if (!vis(e)) return;
    if (!name(e)) out.push(`bouton/lien sans nom : <${e.tagName.toLowerCase()} class="${e.className}">`);
    const r = e.getBoundingClientRect();
    const inline = e.tagName === 'A' && e.parentElement && e.parentElement.textContent.trim().length > e.textContent.trim().length + 3 && !e.parentElement.matches('nav, .tools, .crumbs, .actions, .row-actions, .brand');
    if (e.matches('.card-title a') || inline) return;
    if (r.width < 24 || r.height < 24) out.push(`cible tactile < 24 px : ${name(e).slice(0, 30)} (${Math.round(r.width)}×${Math.round(r.height)})`);
  });
  const hs = [...document.querySelectorAll('h1,h2,h3,h4')].filter(vis).map((h) => +h.tagName[1]);
  if (!hs.length || hs[0] !== 1) out.push('premier titre visible ≠ h1 : ' + hs.slice(0, 4).join(','));
  for (let i = 1; i < hs.length; i++) if (hs[i] - hs[i - 1] > 1) out.push(`saut de niveau de titre : h${hs[i - 1]} → h${hs[i]}`);
  if (!document.querySelector('main')) out.push('pas de <main>');
  // contrastes
  const parse = (c) => { const m = c.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m[3] ?? 1 }; };
  const lum = ({ r, g, b }) => { const f = (v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }; return 0.2126 * f(r) + 0.7152 * f(g) + 0.0722 * f(b); };
  const over = (top, bot) => { const a = top.a + bot.a * (1 - top.a); return { r: (top.r * top.a + bot.r * bot.a * (1 - top.a)) / a, g: (top.g * top.a + bot.g * bot.a * (1 - top.a)) / a, b: (top.b * top.a + bot.b * bot.a * (1 - top.a)) / a, a }; };
  const bgOf = (el) => {
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e);
      if (cs.backgroundImage !== 'none') return null;
      const c = parse(cs.backgroundColor);
      if (c.a > 0) layers.push(c);
      if (c.a >= 1) break;
    }
    let base = { r: 255, g: 255, b: 255, a: 1 };
    for (let i = layers.length - 1; i >= 0; i--) base = over(layers[i], base);
    return base;
  };
  const seen = new Set();
  const walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  for (let n = walker.nextNode(); n; n = walker.nextNode()) {
    const el = n.parentElement;
    if (!n.textContent.trim() || seen.has(el) || !vis(el) || el.closest('dialog:not([open]), [hidden], script, style, noscript, svg')) continue;
    seen.add(el);
    const cs = getComputedStyle(el);
    const bg = bgOf(el);
    if (!bg) continue;
    const fg = over(parse(cs.color), bg);
    const L1 = lum(fg), L2 = lum(bg);
    const ratio = (Math.max(L1, L2) + 0.05) / (Math.min(L1, L2) + 0.05);
    const size = parseFloat(cs.fontSize), bold = parseInt(cs.fontWeight, 10) >= 700;
    const need = size >= 24 || (bold && size >= 18.66) ? 3 : 4.5;
    if (ratio < need) out.push(`contraste ${ratio.toFixed(2)}:1 < ${need} : « ${n.textContent.trim().slice(0, 40)} » (${cs.color} sur rgb(${Math.round(bg.r)},${Math.round(bg.g)},${Math.round(bg.b)}))`);
  }
  return out;
}

async function focusRing(page, n = 12) {
  const bad = [];
  await page.evaluate(() => document.activeElement?.blur());
  for (let i = 0; i < n; i++) {
    await page.keyboard.press('Tab');
    const r = await page.evaluate(() => { const e = document.activeElement; if (!e || e === document.body) return null; const cs = getComputedStyle(e); const card = e.closest('.card'); const cc = card && getComputedStyle(card); return { tag: e.tagName, txt: (e.getAttribute('aria-label') || e.textContent || '').trim().slice(0, 25), outline: cs.outlineStyle !== 'none' && parseFloat(cs.outlineWidth) >= 2, card: !!cc && cc.outlineStyle !== 'none' }; });
    if (r && !r.outline && !r.card) bad.push(`${r.tag} « ${r.txt} » sans anneau de focus visible`);
  }
  return bad;
}

const browser = await chromium.launch();
async function check(label, ctxOpts, steps, { focus = true, frame = false } = {}) {
  const context = await browser.newContext(ctxOpts);
  const page = await context.newPage();
  await steps(page);
  const target = frame ? page.frames()[1] : page;
  const issues = await target.evaluate(audit);
  const ring = focus && !frame ? await focusRing(page) : [];
  const all = [...new Set([...issues, ...ring])];
  console.log((all.length ? 'ÉCHEC' : 'OK   ') + ' ' + label + (all.length ? ` — ${all.length} problème(s)` : ''));
  all.slice(0, 12).forEach((m) => console.log('       · ' + m));
  if (all.length) failed++;
  await context.close();
}
const mob = { viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true };
for (const scheme of ['light']) {
  const opts = (o) => ({ ...o, colorScheme: scheme });
  await check(`déblocage (${scheme})`, opts(mob), async (p) => { await p.goto(U); await p.waitForSelector('#code'); });
  await check(`liste mobile (${scheme})`, opts(mob), async (p) => { await p.goto(U + '#k=' + READER); await p.waitForSelector('.grid .card'); });
  await check(`liste + filtres bureau (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await p.goto(U + '#k=' + READER); await p.waitForSelector('.grid .card'); await p.click('.filters-toggle'); await p.waitForSelector('#filters.open'); });
  await check(`dans Yapla (iframe, sans en-tête) (${scheme})`, opts(mob), async (p) => { await p.goto(U + 'parent.html'); await p.frameLocator('iframe').locator('.grid .card').first().waitFor(); }, { frame: true });
  await check(`fiche Dahl (${scheme})`, opts(mob), async (p) => { await p.goto(U + '#k=' + READER); await p.waitForSelector('.grid .card'); await p.goto(U + '#/r/17597'); await p.waitForSelector('#recipe-title'); });
  await check(`fiche du livre : provenance, intertitre, tableau de variantes (${scheme})`, opts(mob), async (p) => { await p.goto(U + '#k=' + READER); await p.waitForSelector('.grid .card'); await p.goto(U + '#/r/30320'); await p.waitForSelector('#recipe-title'); await p.waitForSelector('.nut-table'); });
  await check(`liste filtrée par provenance (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await p.goto(U + '#k=' + READER); await p.waitForSelector('.grid .card'); const t = p.locator('.filters-toggle'); if (await t.isVisible() && (await t.getAttribute('aria-expanded')) !== 'true') await t.click(); await p.selectOption('#f-source', { index: 1 }); await p.waitForSelector('.card .chip-source'); });
  await check(`mode cuisine (${scheme})`, opts(mob), async (p) => { await p.goto(U + '#k=' + READER); await p.waitForSelector('.grid .card'); await p.goto(U + '#/cuisine/17597'); await p.waitForSelector('.cook'); });
  const admin = async (p, hash) => { await p.goto(U + '#/admin'); await p.fill('#apw', ADMIN); await p.click('button[type=submit]'); await p.waitForSelector('.stats'); if (hash) { await p.goto(U + hash); await p.waitForTimeout(500); } };
  await check(`admin : tableau de bord (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), (p) => admin(p));
  await check(`admin : recettes (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await admin(p, '#/admin/recettes'); await p.waitForSelector('.tbl tbody tr'); });
  await check(`admin : éditeur (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await admin(p, '#/admin/recette/17597'); await p.waitForSelector('.editor'); });
  await check(`admin : images (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await admin(p, '#/admin/images'); await p.waitForSelector('.img-card'); });
  await check(`admin : listes (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await admin(p, '#/admin/listes'); await p.waitForSelector('.tbl'); });
  await check(`admin : réglages (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await admin(p, '#/admin/reglages'); await p.waitForSelector('.panel'); });
  await check(`admin : accès (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await admin(p, '#/admin/acces'); await p.waitForSelector('.panel'); });
  await check(`admin : publier (${scheme})`, opts({ viewport: { width: 1280, height: 900 } }), async (p) => { await admin(p, '#/admin/publier'); await p.waitForSelector('.panel'); });
}
await browser.close(); srv.close();
process.exit(failed ? 1 : 0);
