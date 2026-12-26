// Test de bout en bout de la lecture (Playwright). Prérequis : serveur statique sur http://127.0.0.1:8765/ et un paquet content/ généré.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_PATH || '/opt/npm-tools/node_modules/playwright');
const URL0 = process.env.APP_URL || 'http://127.0.0.1:8765/';
const CODE = process.env.FF_CODE;
let failed = 0;
const ok = (cond, msg) => { console.log((cond ? 'OK   ' : 'ÉCHEC') + ' ' + msg); if (!cond) failed++; };

const browser = await chromium.launch();
const ctxB = await browser.newContext({ viewport: { width: 390, height: 800 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
const page = await ctxB.newPage();
const errors = [];
page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_NAME_NOT_RESOLVED|ERR_INTERNET/.test(m.text())) errors.push('console: ' + m.text()); });

// 1. écran de déblocage : mauvais code puis bon code
await page.goto(URL0);
await page.waitForSelector('#code');
ok(await page.locator('h1').first().innerText() === 'Recettes hypoprotidiques' && await page.locator('img.logo-lff').count() === 1, 'écran de déblocage affiché avec le logo de l’association');
await page.fill('#code', 'AAAAA-BBBBB-CCCCC-DDDDD');
await page.click('button[type=submit]');
await page.waitForSelector('.error:not(:empty)');
ok(/Code incorrect/.test(await page.locator('.error').innerText()), 'mauvais code refusé avec message');
await page.fill('#code', CODE.toLowerCase());   // saisie tolérante (minuscules)
await page.click('button[type=submit]');
await page.waitForSelector('.grid .card');
ok(true, 'bon code accepté (saisie en minuscules)');
ok((await page.locator('.count').innerText()).startsWith('911 recettes'), 'compteur : 911 recettes (669 du site + 242 du livre)');
ok(await page.locator('.grid .card').count() === 24, '24 cartes affichées par page');
await page.screenshot({ path: '/home/claude/shot-m-list.png' });

// 2. recherche sans accents, filtres, puces
await page.fill('#q', 'creme patissiere');
await page.waitForFunction(() => parseInt(document.querySelector('.count').textContent, 10) < 12);
ok((await page.locator('.card-title a').first().innerText()).startsWith('Crème patissière'), 'recherche « creme patissiere » (sans accents) : la recette au titre exact arrive en premier');
await page.fill('#q', '');
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('911'));
await page.click('.filters-toggle');
ok(await page.locator('#filters.open').count() === 1 && (await page.getAttribute('.filters-toggle', 'aria-expanded')) === 'true', 'panneau de filtres ouvert (aria-expanded)');
await page.check('label.check:has-text("Soupe") input');
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('43 recettes'));
ok(true, 'filtre « Soupe » = 43 recettes (30 + 13 du livre)');
await page.selectOption('#f-time', '30');
const n30 = parseInt(await page.locator('.count').innerText(), 10);
ok(n30 > 0 && n30 < 43, `filtre temps ≤ 30 min : ${n30} soupes`);
ok(await page.locator('.chips .chip').count() === 2, 'deux puces de filtres actives');
await page.click('.chips .chip:has-text("Soupe") button');
await page.click('button:has-text("Tout effacer")');
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('911'));
// ingrédient à inclure / exclure
await page.fill('input[aria-label="Avec les ingrédients…"]', 'pomme de terre');
await page.keyboard.press('Enter');
const nPdt = parseInt(await page.locator('.count').innerText(), 10);
ok(nPdt > 5 && nPdt < 911, `ingrédient « pomme de terre » : ${nPdt} recettes`);
await page.fill('input[aria-label="Sans les ingrédients…"]', 'beurre');
await page.keyboard.press('Enter');
const nSans = parseInt(await page.locator('.count').innerText(), 10);
ok(nSans < nPdt, `avec pomme de terre, sans beurre : ${nSans} recettes`);
await page.click('button:has-text("Tout effacer")');

// 2b. provenance : filtre, étiquette cliquable vers la page des recettes, crédit, valeurs nutritionnelles du livre
const SRC_URL = 'https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/';
if ((await page.getAttribute('.filters-toggle', 'aria-expanded')) !== 'true') await page.click('.filters-toggle');
ok(await page.locator('#f-source').count() === 1, 'filtre « Provenance » présent');
const optTxt = await page.locator('#f-source option').allInnerTexts();
ok(optTxt.some((t) => /Je mange, je me soigne \(242\)/.test(t)) && optTxt.some((t) => /Recette des Feux Follets \(669\)/.test(t)), 'options de provenance avec effectifs : ' + optTxt.join(' | '));
await page.selectOption('#f-source', { label: optTxt.find((t) => /Je mange/.test(t)) });
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('242 recettes'));
ok(true, 'filtre « Je mange, je me soigne » = 242 recettes');
const tag = page.locator('.card .chip-source').first();
ok((await tag.getAttribute('href')) === SRC_URL && (await tag.getAttribute('target')) === '_blank' && /noopener/.test(await tag.getAttribute('rel')), 'étiquette de provenance sur la carte : lien vers ' + SRC_URL + ', nouvel onglet, noopener');
ok(/Je mange, je me soigne · p\. \d+/.test(await tag.innerText()), 'étiquette : « ' + (await tag.innerText()).replace(/\s+/g, ' ').trim() + ' »');
ok(/nouvel onglet/.test(await tag.locator('.visually-hidden').innerText()), 'étiquette : mention « nouvel onglet » pour les lecteurs d’écran');
ok(await page.locator('.card .chip-source').count() === await page.locator('.grid .card').count(), 'toutes les cartes filtrées portent l’étiquette');
// l'étiquette ouvre bien la page de l'association dans un nouvel onglet (la navigation est interceptée : pas d'accès réseau ici)
const popupP = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
await page.context().route(SRC_URL, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>ok</title>' }));
await tag.click();
const popup = await popupP;
ok(popup && popup.url().startsWith(SRC_URL), 'clic sur l’étiquette : nouvel onglet vers ' + (popup ? popup.url() : 'aucun'));
if (popup) await popup.close();
// fiche d'une recette du livre
await page.fill('#q', 'creme d asperges');
await page.waitForFunction(() => document.querySelector('.card-title a')?.textContent.startsWith('Crème d’asperges'));
await page.click('.card-title a');
await page.waitForSelector('#recipe-title');
ok(await page.locator('.recipe-badges .chip-source, .chip-source').first().getAttribute('href') === SRC_URL, 'fiche : étiquette de provenance cliquable');
ok(/Recette extraite du guide culinaire thérapeutique/.test(await page.locator('.credit').innerText()), 'fiche : crédit des auteurs et de la filière affiché');
ok(await page.locator('.ingredients li').count() >= 3 && await page.locator('.steps li').count() >= 2, 'fiche : ingrédients et étapes repris du livre');
await page.waitForSelector('.recipe-hero img', { timeout: 15000 }).catch(() => {});
ok(await page.locator('.recipe-hero img').count() === 1, 'fiche : photo du livre affichée (déchiffrée à la demande)');
ok(await page.locator('details.aminos').count() === 1 || await page.locator('.nut-table').count() === 1, 'fiche : valeurs nutritionnelles détaillées (acides aminés ou variantes)');
await page.screenshot({ path: '/home/claude/shot-m-book.png', fullPage: true });
await page.goBack();
await page.waitForSelector('.grid');
await page.fill('#q', '');
if ((await page.getAttribute('.filters-toggle', 'aria-expanded')) !== 'true') await page.click('.filters-toggle');
await page.selectOption('#f-source', '');
await page.click('button:has-text("Tout effacer")').catch(() => {});
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('911'));

// 2c. l'étiquette d'origine est toujours présente : « Recette des Feux Follets » → www.phenylcetonurie.org
await page.selectOption('#f-source', { label: optTxt.find((t) => /Feux Follets/.test(t)) });
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('669 recettes'));
const ffTag = page.locator('.card .chip-source').first();
ok((await ffTag.getAttribute('href')) === 'https://www.phenylcetonurie.org/' && (await ffTag.getAttribute('target')) === '_blank' && /noopener/.test(await ffTag.getAttribute('rel')), 'étiquette « Recette des Feux Follets » : lien vers www.phenylcetonurie.org, nouvel onglet, noopener');
ok(/^\s*Recette des Feux Follets/.test(await ffTag.innerText()), 'étiquette d’origine : « ' + (await ffTag.innerText()).replace(/\s+/g, ' ').trim() + ' »');
await page.context().route('https://www.phenylcetonurie.org/**', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '<title>ok</title>' }));
const popup2P = page.waitForEvent('popup', { timeout: 5000 }).catch(() => null);
await ffTag.click();
const popup2 = await popup2P;
ok(popup2 && popup2.url().startsWith('https://www.phenylcetonurie.org'), 'clic sur « Recette des Feux Follets » : nouvel onglet vers ' + (popup2 ? popup2.url() : 'aucun'));
if (popup2) await popup2.close();
await page.selectOption('#f-source', '');
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('911'));

// 3. fiche recette : Dahl (id 17597), portions, favori
await page.fill('#q', 'dahl');
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('1 recette'));
await page.click('.card-title a');
await page.waitForSelector('#recipe-title');
ok((await page.locator('#recipe-title').innerText()).startsWith('Dahl'), 'fiche recette ouverte');
ok(await page.locator('.ingredients li').count() === 13, '13 ingrédients');
ok(await page.locator('.steps li').count() === 7, '7 étapes');
ok(/Validée par Annick Perrier/.test(await page.locator('.chip-ok').innerText()), 'badge « Validée par » (diététicienne)');
const first = await page.locator('.ingredients li').first().innerText();
await page.click('button[aria-label="Une portion de plus"]');
await page.click('button[aria-label="Une portion de plus"]');
const scaled = await page.locator('.ingredients li').first().innerText();
ok(first.includes('250') && scaled.includes('500'), `portions 2→4 : « ${first.trim()} » → « ${scaled.trim()} »`);
ok(/recalculées pour 4 portions/.test(await page.locator('.scaler ~ .hint, .panel .hint[role=status]').first().innerText()), 'avertissement : étapes non recalculées');
await page.click('button:has-text("Réinitialiser")');
ok((await page.locator('.ingredients li').first().innerText()).includes('250'), 'réinitialisation des portions');
ok((await page.locator('a:has-text("Phé-cile")').getAttribute('href')) === 'https://phecile.fr/', 'lien Phécile corrigé : https://phecile.fr/');
await page.click('button:has-text("Ajouter aux favoris")');
ok(await page.locator('button[aria-pressed=true]:has-text("Dans mes favoris")').count() === 1, 'ajout aux favoris');
await page.screenshot({ path: '/home/claude/shot-m-detail.png', fullPage: true });

// 4. mode cuisine
await page.click('a:has-text("Mode cuisine")');
await page.waitForSelector('.cook');
ok(/Étape 1 sur 7/.test(await page.locator('.cook-progress').innerText()), 'mode cuisine : étape 1 sur 7');
await page.click('.cook-nav button:has-text("Suivant")');
ok(/Étape 2 sur 7/.test(await page.locator('.cook-progress').innerText()), 'étape suivante');
await page.keyboard.press('ArrowLeft');
ok(/Étape 1 sur 7/.test(await page.locator('.cook-progress').innerText()), 'flèche gauche : étape précédente');
for (let i = 0; i < 6; i++) await page.keyboard.press('ArrowRight');
ok(await page.locator('.cook-nav a:has-text("Terminé")').isVisible(), 'dernière étape : bouton « Terminé »');
await page.screenshot({ path: '/home/claude/shot-m-cook.png' });
await page.click('.cook-top a:has-text("Quitter")');
await page.waitForSelector('#recipe-title');
ok(await page.locator('.cook').count() === 0, 'sortie du mode cuisine');

// 5. retour liste : favori, scroll conservé
await page.click('a:has-text("Toutes les recettes")');
await page.waitForSelector('.grid');
await page.click('.filters-toggle');
await page.check('label.check:has-text("Mes favoris") input');
await page.waitForFunction(() => document.querySelector('.count').textContent.startsWith('1 recette'));
ok(true, 'filtre « Mes favoris »');

// 6. recharge : le code est gardé pour la session (pas de nouvel écran de déblocage)
await page.reload();
await page.waitForSelector('.grid .card');
ok(true, 'rechargement sans ressaisir le code (session)');

// 7. bureau ; pas de mode sombre : même avec un appareil réglé en sombre, l'outil reste clair
const desk = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'dark' });
await desk.goto(URL0 + '#k=' + encodeURIComponent(CODE));
await desk.waitForSelector('.grid .card');
ok(!(await desk.evaluate(() => location.hash)).includes('k='), 'code retiré de l’adresse après lecture (#k=…)');
ok(await desk.evaluate(() => getComputedStyle(document.body).backgroundColor) === 'rgb(255, 250, 242)', 'pas de mode sombre : fond clair même si l’appareil est en mode sombre');
ok(await desk.evaluate(() => matchMedia('(prefers-color-scheme: dark)').matches && getComputedStyle(document.documentElement).colorScheme.includes('light')), 'color-scheme verrouillé sur « light »');
const light = await browser.newPage({ viewport: { width: 1280, height: 900 }, colorScheme: 'light' });
await light.goto(URL0 + '#k=' + encodeURIComponent(CODE));
await light.waitForSelector('.grid .card');
await light.screenshot({ path: '/home/claude/shot-d-light.png' });
const cols = () => light.evaluate(() => getComputedStyle(document.querySelector('.grid')).gridTemplateColumns.split(' ').length);
ok(await cols() === 6, 'bureau : 6 recettes par ligne');
ok(!(await light.locator('#filters').isVisible()) && await light.locator('.filters-toggle').isVisible(), 'bureau : bandeau « Filtres » replié par défaut');
await light.click('.filters-toggle');
const geo = await light.evaluate(() => { const b = (s) => document.querySelector(s).getBoundingClientRect(); return { search: b('.searchbox').bottom, band: b('.filters-toggle').top, panel: b('#filters').top, bandEnd: b('.filterband').bottom, grid: b('.grid').top, w: b('.filterband').width, gw: b('.grid').width }; });
ok(geo.search <= geo.band && geo.band < geo.panel && geo.bandEnd <= geo.grid && Math.abs(geo.w - geo.gw) < 2, 'bureau : le bandeau se déplie sous la recherche, au-dessus de la liste, sur toute la largeur');
await light.screenshot({ path: '/home/claude/shot-d-filters.png' });
await light.click('.filters-toggle');
ok(!(await light.locator('#filters').isVisible()), 'bureau : un second clic replie le bandeau');
ok(!/Bienvenue dans l’espace/.test(await light.locator('body').innerText()), 'encart de bienvenue retiré');
// cartes de même taille (toutes les recettes), aux trois largeurs et avec le texte agrandi
await light.selectOption('#sort', 'az');
while (await light.locator('.more button').count()) await light.click('.more button');
const sizes = () => light.evaluate(() => { const hs = [...document.querySelectorAll('.card')].map((c) => c.getBoundingClientRect().height); const cut = [...document.querySelectorAll('.card-body')].filter((b) => b.scrollHeight > b.clientHeight + 1).length; return { n: hs.length, min: Math.min(...hs), max: Math.max(...hs), cut }; });
for (const [w, scale] of [[1280, 1], [1000, 1], [760, 1], [390, 1], [1280, 1.3]]) {
  await light.setViewportSize({ width: w, height: 900 });
  await light.evaluate((v) => document.documentElement.style.setProperty('--scale', v), scale);
  const z = await sizes();
  ok(z.n === 911 && z.max - z.min < 1 && !z.cut, `cartes de même taille à ${w} px (texte ×${scale}) : ${z.n} cartes, ${Math.round(z.min)} à ${Math.round(z.max)} px`);
}
await light.evaluate(() => document.documentElement.style.removeProperty('--scale'));
await light.setViewportSize({ width: 1280, height: 900 });
// ordre aléatoire
const titles = (p) => p.locator('.card-title').allInnerTexts().then((t) => t.slice(0, 24).join('|'));
const other = await browser.newPage({ viewport: { width: 1280, height: 900 } });
await other.goto(URL0 + '#k=' + encodeURIComponent(CODE));
await other.waitForSelector('.grid .card');
const r1 = await titles(other);
ok(await other.locator('#sort').inputValue() === 'rand' && r1 !== await titles(light), 'ordre aléatoire par défaut');
await other.click('button:has-text("Rafraîchir de façon aléatoire")');
const r2 = await titles(other);
ok(r1 !== r2 && await other.locator('.grid .card').count() === 24, 'bouton « Rafraîchir de façon aléatoire » : nouvelle sélection de 24 recettes');
await other.click('.card-title a >> nth=3'); await other.waitForSelector('#recipe-title'); await other.goBack(); await other.waitForSelector('.grid .card');
ok(await titles(other) === r2, 'retour d’une fiche : l’ordre est conservé');
await other.screenshot({ path: '/home/claude/shot-d-random.png' });

// 8. photos absentes de l'hébergement : l'illustration reste, un avertissement est affiché (pas d'échec silencieux)
const miss = await (await browser.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'block' })).newPage();
await miss.route(/\/content\/img\//, (route) => route.fulfill({ status: 404, body: '' }));
await miss.goto(URL0 + '#k=' + encodeURIComponent(CODE));
await miss.waitForSelector('.grid .card');
await miss.waitForSelector('.toast.err', { timeout: 15000 });
ok(/photos ne se chargent pas/.test(await miss.locator('.toast.err').first().innerText()) && await miss.locator('.grid .card .media svg').count() > 0, 'photos absentes : illustration conservée et avertissement affiché');

console.log(errors.length ? 'ERREURS JS :\n' + errors.join('\n') : 'Aucune erreur JavaScript');
if (errors.length) failed++;
await browser.close();
process.exit(failed ? 1 : 0);
