// Intégration dans une page tierce (comme Yapla) via <iframe> + utilisation hors connexion (service worker).
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
import http from 'node:http';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright');
const APP = path.resolve(new URL('..', import.meta.url).pathname);
const CODE = process.env.FF_CODE;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png' };
let failed = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC') + ' ' + m); if (!c) failed++; };
const app = http.createServer((req, res) => {
  let p = decodeURIComponent(req.url.split('?')[0]); if (p.endsWith('/')) p += 'index.html';
  const f = path.join(APP, p);
  if (!fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end(); return; }
  res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(res);
});
const parent = http.createServer((req, res) => {
  res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(`<!doctype html><meta charset=utf-8><title>Page Yapla simulée</title><h1>Espace adhérent</h1><p>Texte de la page Yapla.</p>
<iframe src="http://127.0.0.1:8781/#k=${encodeURIComponent(CODE)}" title="Recettes hypoprotidiques des Feux Follets" width="100%" height="900" style="width:100%;height:90vh;min-height:640px;border:0" allow="fullscreen; clipboard-write; web-share"></iframe>`);
});
await new Promise((r) => app.listen(8781, '127.0.0.1', r));
await new Promise((r) => parent.listen(8782, '127.0.0.1', r));
const browser = await chromium.launch();
const errors = [];

// ---- iframe ----
const ctx1 = await browser.newContext({ viewport: { width: 420, height: 900 }, isMobile: true, hasTouch: true });
const pg = await ctx1.newPage();
pg.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
await pg.goto('http://127.0.0.1:8782/');
const fr = pg.frameLocator('iframe');
await fr.locator('.grid .card').first().waitFor({ timeout: 20000 });
ok(true, 'iframe : le catalogue se déverrouille avec le code passé dans l’adresse (#k=…)');
ok(await fr.locator('.top').count() === 0 && (await fr.locator('h1.visually-hidden, .visually-hidden h1').count()) === 1, 'iframe : en-tête masqué (titre conservé pour les lecteurs d’écran)');
ok(await fr.locator('button:has-text("Plein écran")').isVisible(), 'iframe : bouton « Plein écran » affiché');
ok(await fr.locator('a:has-text("Administration")').count() === 0 && await fr.locator('button:has-text("hors connexion")').count() === 0, 'iframe : pas de lien d’administration ni de mode hors connexion');
const [tab] = await Promise.all([ctx1.waitForEvent('page'), fr.locator('button:has-text("Plein écran")').click()]);
await tab.waitForLoadState();
await tab.waitForSelector('.grid .card', { timeout: 20000 });
ok(await tab.locator('#code').count() === 0, 'plein écran : le nouvel onglet s’ouvre déjà débloqué (code transmis, aucun mot de passe demandé)');
ok(!(await tab.evaluate(() => location.hash)).includes('k=') && !tab.url().includes('k='), 'plein écran : code retiré de l’adresse du nouvel onglet');
ok(await tab.locator('header.top').count() === 1, 'plein écran : en-tête (logo) affiché dans l’onglet autonome');
await tab.close();
ok(!(await pg.frames()[1].evaluate(() => location.hash)).includes('k='), 'iframe : code retiré de l’adresse après lecture');
await fr.locator('button.fav').first().click();
ok((await fr.locator('button.fav').first().getAttribute('aria-pressed')) === 'true', 'iframe : favoris fonctionnent (stockage partitionné)');
await fr.locator('.card-title a').first().click();
await fr.locator('#recipe-title').waitFor();
ok(await fr.locator('button:has-text("Partager")').count() === 0, 'iframe : bouton « Partager » masqué (inutile hors site)');
ok(pg.url() === 'http://127.0.0.1:8782/', 'iframe : l’adresse de la page parente ne change pas');
await pg.screenshot({ path: '/home/claude/shot-embed.png' });

// ---- hors connexion ----
const ctx2 = await browser.newContext({ viewport: { width: 420, height: 900 } });
const p2 = await ctx2.newPage();
p2.on('pageerror', (e) => errors.push('pageerror(offline): ' + e.message));
await p2.goto('http://127.0.0.1:8781/#k=' + encodeURIComponent(CODE));
await p2.waitForSelector('.grid .card');
await p2.evaluate(() => navigator.serviceWorker.ready);
await p2.click('button:has-text("Utiliser hors connexion")');
await p2.waitForSelector('.toast:has-text("hors connexion")', { timeout: 20000 });
const cached = await p2.evaluate(async () => { const n = (await caches.keys()).find((k) => /^ff-/.test(k)); const c = await caches.open(n); return (await c.keys()).map((r) => new URL(r.url).pathname); });
ok(cached.some((u) => u.endsWith('/content/data.enc')) && cached.some((u) => u.endsWith('/content/manifest.json')), 'service worker : catalogue chiffré et manifeste en cache');
ok(!cached.some((u) => u.endsWith('admin.enc')), 'service worker : admin.enc jamais mis en cache');
await ctx2.setOffline(true);
await p2.reload();
await p2.waitForSelector('.grid .card', { timeout: 20000 });
ok(true, 'hors connexion : l’application se recharge et le catalogue s’affiche');
ok(await p2.locator('.offline-banner').isVisible(), 'hors connexion : bandeau d’information affiché');
await p2.fill('#q', 'dahl');
await p2.waitForSelector('.card-title a:has-text("Dahl")');
await p2.click('.card-title a');
await p2.waitForSelector('#recipe-title');
ok(await p2.locator('.ingredients li').count() === 13, 'hors connexion : fiche recette complète');
console.log(errors.length ? 'ERREURS JS :\n' + errors.join('\n') : 'Aucune erreur JavaScript');
if (errors.length) failed++;
await browser.close(); app.close(); parent.close();
process.exit(failed ? 1 : 0);
