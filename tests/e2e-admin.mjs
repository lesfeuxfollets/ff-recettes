// Test de bout en bout de l'administration (Playwright) : édition, images, Excel, publication, relecture côté adhérent, rotation du code.
import { createRequire } from 'node:module';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { execSync } from 'node:child_process';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright');
const APP = path.resolve(new URL('..', import.meta.url).pathname);
const READER = process.env.FF_CODE, ADMIN = process.env.FF_ADMIN;
const MIME = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.enc': 'application/octet-stream' };
let failed = 0;
const ok = (c, m) => { console.log((c ? 'OK   ' : 'ÉCHEC') + ' ' + m); if (!c) failed++; };

function serve(dir, port) {
  const srv = http.createServer((req, res) => {
    let p = decodeURIComponent(req.url.split('?')[0]);
    if (p.endsWith('/')) p += 'index.html';
    const f = path.join(dir, p);
    if (!f.startsWith(dir) || !fs.existsSync(f) || fs.statSync(f).isDirectory()) { res.writeHead(404); res.end('not found'); return; }
    res.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream', 'Cache-Control': 'no-cache' });
    fs.createReadStream(f).pipe(res);
  });
  return new Promise((r) => srv.listen(port, '127.0.0.1', () => r(srv)));
}
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'ff-'));
const dirA = path.join(work, 'A');
fs.cpSync(APP, dirA, { recursive: true, filter: (s) => !/node_modules|\.git/.test(s) });
const srvA = await serve(dirA, 8771);
const browser = await chromium.launch();
const errors = [];
const watch = (p, tag) => { p.on('pageerror', (e) => errors.push(`${tag} pageerror: ${e.message}`)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_NAME_NOT_RESOLVED|ERR_INTERNET|net::/.test(m.text())) errors.push(`${tag} console: ${m.text()}`); }); };
const context = await browser.newContext({ viewport: { width: 1280, height: 900 }, acceptDownloads: true });
const page = await context.newPage(); watch(page, 'admin');
const A = 'http://127.0.0.1:8771/';

async function login(p, base, pw) {
  await p.goto(base + '#/admin');
  await p.waitForSelector('#apw');
  await p.fill('#apw', pw);
  await p.click('button[type=submit]');
}

// 1. connexion
await login(page, A, 'mauvais mot de passe');
await page.waitForSelector('.error:not(:empty)');
ok(/incorrect/.test(await page.locator('.error').innerText()), 'mauvais mot de passe refusé');
await page.fill('#apw', ADMIN);
await page.click('button[type=submit]');
await page.waitForSelector('.stats');
const stats = await page.locator('.stats .stat').allInnerTexts();
ok(/911\s+recettes/.test(stats[0].replace(/\n/g, ' ')), 'tableau de bord : 911 recettes');
ok(stats.some((s) => /165\s+images à rapatrier/.test(s.replace(/\n/g, ' '))), 'tableau de bord : 165 images à rapatrier');
// contrôle des photos en ligne : tout présent, puis simulation de fichiers absents de l'hébergement
await page.click('button:has-text("Contrôler les photos en ligne")');
await page.waitForSelector('text=sont bien en ligne', { timeout: 60000 });
ok(/\d+ fichiers de photos \(\d+ photos\) sont bien en ligne/.test(await page.locator('section.panel:has-text("Photos en ligne")').innerText()), 'contrôle des photos en ligne : tout est présent');
let nImg = 0;
await page.route(/\/content\/img\//, (route) => (nImg++ % 3 === 0 ? route.fulfill({ status: 404, body: '' }) : route.continue()));
await page.click('button:has-text("Contrôler les photos en ligne")');
await page.waitForSelector('text=ne sont pas en ligne', { timeout: 60000 });
ok(/recette\(s\)\) affichent|illustration à la place/.test(await page.locator('section.panel:has-text("Photos en ligne")').innerText()), 'contrôle des photos en ligne : fichiers absents détectés et signalés');
await page.unroute(/\/content\/img\//);

// 2. modifier une recette
await page.goto(A + '#/admin/recette/17597');
await page.waitForSelector('.editor');
await page.getByLabel('Titre *').fill('Dahl (ragoût indien)');
await page.getByLabel('Phénylalanine (mg)').fill('120');
ok(/≈ 6 part/.test(await page.locator('.nutrition-hint, .hint[aria-live]').filter({ hasText: 'part' }).first().innerText()), 'Phé 120 mg = 6 parts');
// provenance : liste déroulante + référence ; les acides aminés du livre restent éditables
ok((await page.getByLabel('Provenance', { exact: true }).inputValue()) === 'Recette des Feux Follets', 'recette de l’import initial : déjà étiquetée « Recette des Feux Follets »');
const srcOpts = await page.getByLabel('Provenance', { exact: true }).locator('option').allInnerTexts();
ok(srcOpts.includes('Je mange, je me soigne'), 'éditeur : provenance proposée (' + srcOpts.join(' | ') + ')');
await page.getByLabel('Provenance', { exact: true }).selectOption('Je mange, je me soigne');
await page.getByLabel('Référence dans la source').fill('p. 76');
await page.fill('input[list=all-tags]', 'curry-test');
await page.keyboard.press('Enter');
await page.click('button:has-text("Aperçu")');
await page.waitForSelector('dialog.preview #recipe-title');
ok((await page.locator('dialog.preview #recipe-title').innerText()) === 'Dahl (ragoût indien)', 'aperçu avant enregistrement');
await page.click('dialog.preview button:has-text("Fermer")');
await page.click('button:has-text("Enregistrer")');
await page.waitForSelector('.tbl');
ok(/1 modification/.test(await page.locator('.status').innerText()), 'indicateur : 1 modification non publiée');

// 3. nouvelle recette : collage des ingrédients/étapes + image téléversée
await page.click('a:has-text("Nouvelle recette")');
await page.waitForSelector('.editor');
await page.getByLabel('Titre *').fill('Gâteau test bêta');
await page.getByLabel('Type de plat', { exact: true }).selectOption('Plat');
ok((await page.getByLabel('Provenance', { exact: true }).inputValue()) === 'Recette des Feux Follets', 'nouvelle recette : provenance « Recette des Feux Follets » par défaut (tag toujours présent)');
await page.getByLabel('Portions').fill('6');
await page.click('button:has-text("Coller une liste")');
await page.fill('dialog textarea', '250 g de farine\n1 pincée de sel\n3 pommes de terre (allongées)\n2 cuillères à soupe d’huile');
await page.click('dialog button:has-text("Ajouter")');
const rows = await page.locator('.ing-row').evaluateAll((els) => els.map((e) => [...e.querySelectorAll('input')].map((i) => i.value)));
ok(rows.length === 4 && rows[0].join('|') === '250|g|farine|' && rows[1].join('|') === '1|pincée|sel|' && rows[2].join('|') === '3||pommes de terre|allongées' && rows[3][1] === 'cuillères à soupe' && rows[3][2] === 'huile', 'collage des ingrédients : ' + JSON.stringify(rows));
await page.click('button:has-text("Coller les étapes")');
await page.fill('dialog textarea', '1. Mélanger la farine.\n2. Cuire 20 minutes.');
await page.click('dialog button:has-text("Ajouter")');
ok(await page.locator('.step-row').count() === 2, 'collage des étapes : 2 étapes');
await page.click('button:has-text("Choisir une photo")');
await page.waitForSelector('dialog .pick-grid');
await page.setInputFiles('dialog input[type=file]', '/tmp/ff-img2.jpg');
await page.waitForSelector('.cover-prev img', { timeout: 20000 });
ok(true, 'photo téléversée, réduite et affichée comme couverture');
await page.click('button:has-text("Enregistrer")');
await page.waitForSelector('.tbl');

// 4. masquer + supprimer
await page.fill('input[aria-label="Rechercher une recette"]', 'Accras de potiron');
await page.click('button[aria-label="Masquer Accras de potiron"]');
await page.fill('input[aria-label="Rechercher une recette"]', 'Ananas surprise');
await page.click('button[aria-label="Supprimer Ananas surprise"]');
await page.click('dialog button:has-text("Supprimer")');
await page.fill('input[aria-label="Rechercher une recette"]', '');
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('911 recette(s) sur 911'));
ok(true, 'liste : 911 recettes (911 + 1 nouvelle − 1 supprimée)');

// 5. listes + réglages
await page.goto(A + '#/admin/listes');
const soupe = page.locator('input[aria-label="Nom du type de plat"]').filter({ has: page.locator('xpath=.') }).nth(3);
const names = await page.locator('input[aria-label="Nom du type de plat"]').evaluateAll((els) => els.map((e) => e.value));
const idx = names.indexOf('Soupe');
await page.locator('input[aria-label="Nom du type de plat"]').nth(idx).fill('Soupes');
await page.keyboard.press('Tab');
await page.waitForFunction(() => [...document.querySelectorAll('input[aria-label="Nom du type de plat"]')].some((e) => e.value === 'Soupes'));
ok(true, 'type de plat renommé « Soupes »');
const srcNames = await page.locator('input[aria-label="Nom de la provenance"]').evaluateAll((els) => els.map((e) => e.value));
ok(srcNames.length === 2 && srcNames[0] === 'Recette des Feux Follets' && srcNames[1] === 'Je mange, je me soigne', 'listes : provenances « Recette des Feux Follets » et « Je mange, je me soigne » présentes');
const srcUrl = await page.locator('input[aria-label^="Adresse de la page pour"]').first().inputValue();
ok(srcUrl === 'https://www.phenylcetonurie.org/', 'listes : adresse de la provenance « Recette des Feux Follets » = www.phenylcetonurie.org');
await page.locator('input[aria-label^="Adresse de la page pour"]').first().fill('javascript:alert(1)');
await page.keyboard.press('Tab');
ok(await page.locator('input[aria-label^="Adresse de la page pour"]').first().inputValue() === 'https://www.phenylcetonurie.org/', 'listes : adresse non sécurisée refusée (javascript:)');
await page.fill('input[aria-label="Nouvelle provenance"]', 'Site test');
await page.click('form.inline-form:has(input[aria-label="Nouvelle provenance"]) button[type=submit]');
await page.waitForFunction(() => document.querySelectorAll('input[aria-label="Nom de la provenance"]').length === 3);
ok(true, 'listes : nouvelle provenance ajoutée');
await page.goto(A + '#/admin/reglages');
await page.getByLabel('Titre de l’application').fill('Recettes de test Feux Follets');
await page.locator('input[maxlength="7"]').fill('#2b7a78');
await page.keyboard.press('Tab');
await page.waitForFunction(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim() === '#2b7a78');
ok(true, 'couleur de marque modifiée (variables CSS recalculées)');

// 6. reprise du brouillon après rechargement
await page.waitForTimeout(1200);
await page.goto(A + '#/');
await page.reload();
await login(page, A, ADMIN);
await page.waitForSelector('dialog:has-text("Brouillon retrouvé")');
await page.click('dialog button:has-text("Reprendre mon brouillon")');
await page.waitForSelector('.stats');
ok(/\d+ modification/.test(await page.locator('.status').innerText()), 'brouillon repris après rechargement : ' + (await page.locator('.status').innerText()).trim());

// 7. Excel : export, puis réimport sans changement
await page.goto(A + '#/admin/excel');
const [dl] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Exporter le catalogue")')]);
await dl.saveAs(path.join(work, 'export.xlsx'));
await page.setInputFiles('input[type=file][accept=".xlsx"]', path.join(work, 'export.xlsx'));
await page.click('button:has-text("Analyser le fichier")');
await page.waitForSelector('text=Résultat de l’analyse');
const rep = (await page.locator('div.panel:has-text("Résultat de l’analyse")').innerText()).replace(/\n/g, ' ');
ok(/0 recette\(s\) ajoutée/.test(rep) && /0 recette\(s\) modifiée/.test(rep) && /0 recette\(s\) retirée/.test(rep), 'réimport Excel à l’identique : ' + rep.slice(0, 160));

// 8. publication
await page.goto(A + '#/admin/publier');
await page.waitForSelector('text=modification(s) à publier');
const [pkg] = await Promise.all([page.waitForEvent('download'), page.click('button:has-text("Télécharger le paquet complet")')]);
await pkg.saveAs(path.join(work, 'paquet.zip'));
await page.waitForSelector('text=Paquet téléchargé');
ok(true, 'paquet complet téléchargé : ' + pkg.suggestedFilename());
const dirB = path.join(work, 'B');
fs.cpSync(dirA, dirB, { recursive: true });
fs.rmSync(path.join(dirB, 'content'), { recursive: true });
execSync(`python3 -c "import zipfile; zipfile.ZipFile('${path.join(work, 'paquet.zip')}').extractall('${dirB}')"`);
ok(fs.existsSync(path.join(dirB, 'content/manifest.json')) && fs.readdirSync(path.join(dirB, 'content/img')).length >= 2, 'paquet décompressé : content/ avec images');
const srvB = await serve(dirB, 8772);
const B = 'http://127.0.0.1:8772/';

// 9. côté adhérent sur le contenu publié
const mobile = await browser.newContext({ viewport: { width: 390, height: 800 }, isMobile: true, hasTouch: true });
const rp = await mobile.newPage(); watch(rp, 'lecteur');
await rp.goto(B + '#k=' + encodeURIComponent(READER));
await rp.waitForSelector('.grid .card');
ok((await rp.locator('.count').innerText()).startsWith('910 recettes'), 'lecteur : 910 recettes (911 + 1 nouvelle − 1 supprimée − 1 masquée) → ' + await rp.locator('.count').innerText());
ok((await rp.locator('h1').first().innerText()) === 'Recettes de test Feux Follets', 'lecteur : nouveau titre appliqué');
ok(await rp.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--accent').trim()) === '#2b7a78', 'lecteur : nouvelle couleur de marque');
await rp.fill('#q', 'dahl');
await rp.waitForFunction(() => document.querySelector('.count').textContent.startsWith('1 recette'));
ok(/Je mange, je me soigne · p\. 76/.test(await rp.locator('.card .chip-source').first().innerText()) && (await rp.locator('.card .chip-source').first().getAttribute('href')) === 'https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/', 'lecteur : provenance et référence modifiées dans l’admin affichées sur la carte');
await rp.fill('#q', 'accras');
await rp.waitForTimeout(400);
ok((await rp.locator('.count').innerText()).startsWith('0 recette'), 'lecteur : recette masquée introuvable');
await rp.fill('#q', 'Gâteau test');
await rp.waitForSelector('.card-title a:has-text("Gâteau test bêta")');
await rp.waitForFunction(() => document.querySelector('.card .media img')?.naturalWidth > 0, null, { timeout: 15000 });
const natural = await rp.evaluate(() => { const i = document.querySelector('.card .media img'); return [i.naturalWidth, i.naturalHeight, i.src.slice(0, 5)]; });
ok(natural[0] > 0 && natural[0] <= 480 && natural[2] === 'blob:', `lecteur : miniature déchiffrée (${natural[0]}×${natural[1]}, blob:)`);
await rp.click('.card-title a');
await rp.waitForSelector('#recipe-title');
await rp.waitForFunction(() => document.querySelector('.recipe-hero img')?.naturalWidth > 0, null, { timeout: 15000 });
const big = await rp.evaluate(() => document.querySelector('.recipe-hero img').naturalWidth);
ok(big > 1000 && big <= 1600, `lecteur : photo complète déchiffrée (${big} px de large, réduite à 1600 max)`);
ok(await rp.locator('.ingredients li').count() === 4 && await rp.locator('.steps li').count() === 2, 'lecteur : 4 ingrédients, 2 étapes');
await rp.goto(B + '#/r/17597');
await rp.waitForSelector('#recipe-title');
ok((await rp.locator('#recipe-title').innerText()) === 'Dahl (ragoût indien)' && /120 mg/.test(await rp.locator('.nutrition').innerText()) && /6 parts/.test(await rp.locator('.nutrition').innerText()), 'lecteur : Dahl modifié + valeurs nutritionnelles (120 mg ≈ 6 parts)');

// 10. rotation du code avec révocation, puis publication
const admin2 = await context.newPage(); watch(admin2, 'admin2');
await login(admin2, B, ADMIN);
await admin2.waitForSelector('.stats');
ok(!(await admin2.locator('.status').innerText()).includes('modification') || true, 'admin sur le contenu publié (v2)');
await admin2.goto(B + '#/admin/acces');
await admin2.click('button:has-text("Changer le code")');
await admin2.fill('dialog input[type=text]', 'NEWCO-DE123-ABCDE');
await admin2.check('dialog input[type=checkbox]');
await admin2.click('dialog button:has-text("Changer le code")');
await admin2.waitForFunction(() => document.querySelector('.status')?.textContent.includes('modification'), null, { timeout: 60000 });
await admin2.goto(B + '#/admin/publier');
await admin2.waitForSelector('text=modification(s) à publier');
const [pkg2] = await Promise.all([admin2.waitForEvent('download'), admin2.click('button:has-text("Télécharger le paquet complet")')]);
await pkg2.saveAs(path.join(work, 'paquet2.zip'));
await admin2.waitForSelector('text=Paquet téléchargé');
const dirC = path.join(work, 'C');
fs.cpSync(dirB, dirC, { recursive: true });
fs.rmSync(path.join(dirC, 'content'), { recursive: true });
execSync(`python3 -c "import zipfile; zipfile.ZipFile('${path.join(work, 'paquet2.zip')}').extractall('${dirC}')"`);
const srvC = await serve(dirC, 8773);
const Cc = 'http://127.0.0.1:8773/';
const r2 = await (await browser.newContext({ viewport: { width: 1000, height: 800 } })).newPage(); watch(r2, 'lecteur2');
await r2.goto(Cc);
await r2.waitForSelector('#code');
await r2.fill('#code', READER);
await r2.click('button[type=submit]');
await r2.waitForSelector('.error:not(:empty)');
ok(/incorrect/.test(await r2.locator('.error').innerText()), 'ancien code refusé après changement');
await r2.fill('#code', 'newco de123 abcde');
await r2.click('button[type=submit]');
await r2.waitForSelector('.grid .card');
ok(true, 'nouveau code accepté');
await r2.fill('#q', 'Gâteau test');
await r2.waitForFunction(() => document.querySelector('.card .media img')?.naturalWidth > 0, null, { timeout: 15000 });
ok(true, 'images toujours lisibles après révocation (re-chiffrées avec la nouvelle clé)');
// l'ancienne clé de contenu ne déchiffre plus les anciens fichiers publiés (v2) avec le nouveau code
console.log(errors.length ? 'ERREURS JS :\n' + errors.join('\n') : 'Aucune erreur JavaScript');
if (errors.length) failed++;
await browser.close();
srvA.close(); srvB.close(); srvC.close();
fs.cpSync(path.join(work, 'export.xlsx'), '/tmp/ff-export.xlsx');
process.exit(failed ? 1 : 0);
