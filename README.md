# Recettes hypoprotidiques — Les Feux Follets

Catalogue de recettes réservé aux adhérents, à intégrer dans l'espace adhérent **Yapla** et à héberger sur
**GitHub Pages** (bêta) puis sur **phenylcetonurie.org** (ou rester sur GitHub).

- **911 recettes** : 669 reprises de l'ancien site WordPress et **242 du guide « Je mange, je me soigne »** (texte, photos, valeurs nutritionnelles), avec ingrédients, étapes, durées, étiquettes, notes, badge « validée par la diététicienne ».
- **Étiquette de provenance cliquable, toujours présente** sur chaque recette : « Recette des Feux Follets » (669 recettes de l'import initial) ouvre https://www.phenylcetonurie.org/, « Je mange, je me soigne · p. N » (242 recettes du livre) ouvre https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/, chacune dans un nouvel onglet. Un filtre *Provenance* permet de n'afficher que l'une ou l'autre.
- Recherche sans accents, filtres dans un bandeau qui se déplie sous la barre de recherche (type de plat, niveau, temps, ingrédients à inclure / exclure, photo, favoris, valeurs de Phé), tri, fiche détaillée,
  **ajustement des portions**, **mode cuisine** (étape par étape, écran allumé), **impression**, **favoris**, lien vers **Phécile**, **utilisation hors connexion**.
- **Espace d'administration** protégé par mot de passe : ajouter / modifier / masquer / supprimer des recettes, images, listes, réglages, **import / export Excel**.
- **Contenu chiffré** : les fichiers déposés sur le site sont illisibles sans le code de déblocage, que seule la page Yapla réservée aux adhérents contient.
- **Logo de l'association** et **illustrations vectorielles propres à chaque recette** sans photo : contenant (bol, assiette, verre, tarte, muffins, brochettes…) choisi d'après le plat, garni des ingrédients principaux de la recette.
- Mobile d'abord, accessible (contrastes, clavier, lecteurs d'écran, taille de texte réglable), sans cookie, sans service externe.

---

## 1. Comment c'est organisé : « fonctions » d'un côté, « contenu » de l'autre

```
index.html · sw.js · manifest.webmanifest   ┐
assets/  (css, js, images de l'interface)   ┘  FONCTIONS  — l'outil lui-même ; on n'y touche pas pour ajouter une recette
content/                                       CONTENU     — recettes + photos, chiffrés ; c'est le seul dossier à remplacer
  ├─ manifest.json   (clés « enveloppées », numéro de version)
  ├─ data.enc        (recettes publiées — ce que voient les adhérents)
  ├─ admin.enc       (catalogue complet, recettes masquées, code — lisible seulement avec le mot de passe admin)
  └─ img/            (photos chiffrées, une miniature + une version complète)
tools/   build.mjs · rapatrier-images.mjs   (facultatif : ligne de commande, Node 20+)
tests/   tests automatiques
.htaccess · robots.txt · .nojekyll · .gitignore
```

- **Ajouter ou retirer une recette** → espace admin → *Publier* → vous déposez le nouveau dossier `content/`. Rien d'autre ne change.
- **Mettre à jour l'outil** (nouvelle version du code) → on remplace tout *sauf* `content/`.

## 2. Sécurité : ce qui est protégé, et les limites

| | |
|---|---|
| Chiffrement | AES-256-GCM ; clés dérivées du code par PBKDF2-SHA256 (600 000 itérations). Le déchiffrement se fait **dans le navigateur** : le serveur ne voit jamais les recettes en clair. |
| Code de déblocage | 20 caractères aléatoires (≈ 100 bits). Il est placé dans l'adresse `#k=…` de l'iframe, donc **jamais envoyé au serveur**. |
| Mot de passe admin | Ouvre `admin.enc` (recettes masquées + brouillon). Distinct du code des adhérents. |
| Recettes masquées | Absentes de `data.enc` : un adhérent ne peut pas les lire. |

**Limites à connaître**
1. Les fichiers chiffrés sont publics : **la solidité du code est votre protection**. N'utilisez pas de mot courant.
2. Un adhérent connecté peut lire le code dans le code source de la page Yapla et le partager. Remèdes : changer le code de temps en temps, et le
   **révoquer** (Admin → Accès et code : l'option re-chiffre tout, les anciens accès mémorisés ne fonctionnent plus).
3. Un adhérent peut évidemment copier ou imprimer les recettes qu'il consulte.
4. Tant qu'une image est « externe » (lue depuis l'ancien site WordPress), elle reste publique à son adresse : **rapatriez-les** (§ 6).
5. **Mot de passe admin oublié = non récupérable** (c'est le principe du chiffrement). Gardez une sauvegarde : l'export Excel et/ou `catalogue.json`
   (dossier PRIVÉ fourni à part) permettent de tout reconstruire (§ 9).
6. Ce n'est pas un système de comptes individuels : tous les adhérents partagent le même code.

## 3. Tester la bêta sur GitHub Pages

1. Créez un dépôt GitHub (ex. `recettes-feux-follets`). Il peut être **public** : le contenu est chiffré (GitHub Pages gratuit exige un dépôt public).
   ⚠ N'y déposez **jamais** le dossier `PRIVE-ne-pas-publier`, ni un fichier `.xlsx` ou `catalogue.json` (déjà exclus par `.gitignore`).
2. Déposez-y tout le contenu de ce dossier (fichiers cachés `.htaccess`, `.nojekyll`, `.gitignore` compris). L'envoi par navigateur est limité à
   100 fichiers à la fois : utilisez **GitHub Desktop** ou `git`, ou envoyez `content/img` en plusieurs fois.
3. *Settings → Pages → Build and deployment → Deploy from a branch → `main` / `(root)`* → Save.
4. Au bout d'une minute : `https://<compte>.github.io/<dépôt>/` affiche l'écran de déblocage. Saisissez le code de déblocage fourni.
5. Administration : `https://<compte>.github.io/<dépôt>/#/admin` (mot de passe administrateur).

> L'outil peut **rester sur GitHub Pages** en production : il fonctionne dans l'iframe Yapla sans réglage supplémentaire.

**Si votre site est déjà en « version 11 »** (bandeau de filtres, 6 recettes par ligne, cartes de même taille, ordre aléatoire) : seuls `sw.js`, `assets/css/app.css`, `assets/js/lib/icons.js`, `assets/js/ui/reader.js` et `assets/js/ui/admin-library.js` sont à remplacer ; ne touchez pas à `content/`.

**Mise à jour d'une bêta déjà en ligne avec cette version (recettes du livre incluses)** : remplacez **tous** les fichiers du dépôt, **y compris le dossier `content/`**
(`content/img/` est maintenant rempli : ~470 fichiers chiffrés, ~13 Mo ; pensez à supprimer l'ancien `content/` avant de déposer le nouveau, pour ne pas laisser de fichiers orphelins).
Le **code de déblocage et le mot de passe administrateur restent les mêmes** ; le contenu est publié en « version 11 » pour que les appareils qui avaient déjà chargé l'ancienne version
rechargent le nouveau catalogue (le numéro de version est purement technique). Si vous aviez publié des modifications depuis l'admin, exportez-les d'abord en Excel : cette
livraison remplace le catalogue publié.

## 4. Intégration dans Yapla (espace adhérent)

1. Hébergez l'outil (GitHub ou votre site) et notez l'adresse du dossier, ex. `https://phenylcetonurie.org/recettes/`.
2. Dans l'admin de l'outil → **Accès et code** : saisissez cette adresse, copiez le **code d'intégration** généré (il contient le code de déblocage).
3. Dans Yapla : ouvrez la **page réservée aux adhérents connectés** (zone réservée, statut *Actif*) → module **Contenu personnalisé** → bouton **Source** →
   collez le code → enregistrez.
4. Testez avec un compte adhérent, puis déconnecté (la page ne doit pas être visible).
5. Si Yapla refuse les iframes, utilisez la **variante « simple lien »** proposée au même endroit (l'outil s'ouvre dans un nouvel onglet).

Points d'attention :
- La page Yapla doit rester **réservée** (le code y figure) ; si vous changez le code, mettez à jour ce bloc dans Yapla.
- **Dans Yapla, l'en-tête (logo et titre) est masqué** : la page Yapla a déjà le sien (réglage *Réglages → En-tête* : automatique, toujours, jamais). Une petite barre « Taille du texte » reste disponible.
- Le bouton **« Plein écran »** (dans Yapla) ouvre l'outil dans un **nouvel onglet** et lui **transmet le code de déblocage** : aucun mot de passe n'est redemandé.
  Le code voyage dans la partie `#` de l'adresse, qui n'est jamais envoyée au serveur, et il est retiré de la barre d'adresse dès que l'outil l'a lu. Il se désactive dans *Réglages → Fonctionnalités*.
- Dans l'iframe, il n'y a ni lien « Administration » ni mode hors connexion (ils restent disponibles sur la page autonome de l'outil).

## 5. Espace d'administration

Ouvrir `…/#/admin` (ou le lien « Administration » en bas de page) et saisir le mot de passe.

| Onglet | À quoi il sert |
|---|---|
| Tableau de bord | Chiffres clés, recettes sans photo, images à rapatrier. |
| Recettes | Recherche, filtres, **actions groupées** (publier, masquer, changer de type, supprimer), duplication, nouvelle recette. L'éditeur propose le **collage rapide** d'ingrédients (« 250 g de farine ») et d'étapes, des photos, des valeurs nutritionnelles, un **aperçu** tel que vu par les adhérents. |
| Images | Bibliothèque, texte alternatif, remplacement, import d'images (fichiers ou dossier), rapatriement. Une recette sans photo affiche une illustration vectorielle, modifiable dans l'éditeur (*Photos et illustration*). |
| Listes | Types de plat (ordre, illustration de remplacement), niveaux, **provenances** (livres, sites : nom, adresse du lien, crédit), étiquettes (renommer / fusionner / supprimer). |
| Réglages | Titre, textes, **couleur de marque** (#da8f24 par défaut ; les nuances sont recalculées pour rester lisibles), logo, liens, fonctionnalités affichées. |
| Excel | Export / import du catalogue (voir § 7). |
| Accès et code | Code de déblocage (changer / révoquer), code d'intégration Yapla, mot de passe admin. |
| Publier | Récapitulatif des changements, vérifications, **téléchargement du paquet** `content/` (complet ou seulement les nouveautés). |

**Brouillon automatique** : vos modifications sont conservées sur l'appareil ; si vous fermez l'onglet, elles sont proposées à la reconnexion.

### Publier (et mettre en ligne)

L'outil étant un site statique, il ne peut pas écrire lui-même sur le serveur : *Publier* fabrique un fichier `.zip` à déposer.
1. Admin → **Publier** → *Télécharger le paquet complet* (ou *Seulement les nouveautés*).
2. Décompressez : vous obtenez un dossier `content/`.
3. Remplacez le dossier `content/` de l'hébergement (FTP / gestionnaire de fichiers, ou dépôt GitHub). Pour « Seulement les nouveautés », déposez les fichiers **sans supprimer** les anciens.
4. Rechargez l'outil : les adhérents voient les changements à leur prochaine visite. Un seul administrateur à la fois : si quelqu'un a publié entre-temps, l'outil vous prévient.

## 6. Les images

- Le catalogue référence **165 images** de l'ancien site (157 dans des étapes, 8 en galerie). **144 recettes ont au moins une photo ; 525 n'en ont aucune** :
  elles affichent une illustration composée pour la recette en attendant que vous ajoutiez des photos (éditeur de recette → *Photos*).
- Les **242 recettes du livre** ont chacune leur photo (extraite du PDF, 900 px de large maximum, déjà stockée et chiffrée dans `content/img/` : ~13 Mo).
  Les **165 images de l'ancien site** restent « externes » (voir ci-dessous). Au total : **386 recettes avec photo, 525 sans** (illustration composée).
- Pour l'instant (livraison initiale) ces 165 images sont **« externes »** : elles s'affichent depuis l'ancien site. Il faut les **rapatrier** pour qu'elles soient
  stockées, chiffrées, dans l'outil. Trois méthodes :
  1. **Importer un dossier** (la plus simple) : téléchargez par FTP le dossier `WordPress3/wp-content/uploads` de l'ancien site, puis Admin → Images → *Importer un dossier*.
     Les fichiers sont associés automatiquement à leur nom, réduits (1600 px max) et compressés ; les miniatures WordPress (`…-300x200.png`) sont ignorées.
  2. *Rapatrier automatiquement* (Admin → Images) : ne fonctionne que si l'ancien site autorise le téléchargement depuis un autre site (rarement le cas).
  3. **Ligne de commande** : `node tools/rapatrier-images.mjs --db sources/catalogue.json --out sources/images`, puis
     `node tools/build.mjs --from sources/catalogue.json --images sources/images` (voir § 9).
- Ensuite : Publier → déposer `content/` (les images sont dans `content/img/`).

### Illustrations des recettes sans photo

Chaque recette sans photo reçoit une **illustration composée pour elle** (`assets/js/lib/compose.js`, dessin vectoriel généré à l'affichage, rien à stocker) :

- le **contenant** est choisi d'après le titre puis le type de plat parmi une trentaine de formes (bol de soupe, assiette, gratin, tarte, pizza, muffins, crêpes, gaufres, beignets,
  brochettes, verrines, flan, terrine, pâtes, riz, purée, omelette, légumes farcis, sauce, tartinade avec tartines, salade, pain, viennoiseries, biscuits, bonbons, verre…) ;
- il est **garni des ingrédients principaux** reconnus dans le titre et la liste d'ingrédients (une cinquantaine d'aliments dessinés : carotte, tomate, courgette, pomme, fraise, chocolat, champignon…) ;
- une **graine propre à chaque recette** varie la disposition : deux recettes du même type ne sont pas identiques.

Ce sont donc des illustrations *composées* à partir de modèles, pas des dessins faits à la main un par un : un plat inhabituel peut recevoir un contenant approximatif.
Dans l'éditeur de recette, *Illustration de remplacement* → « Automatique (adaptée à la recette) » (par défaut) ou l'une des 33 illustrations génériques de `art.js` ; pour tout un type de plat,
*Listes → Types de plat → Illustration*. Elles se colorent avec la couleur de marque (bols et plats). Dès qu'une photo est ajoutée à la recette, elle remplace l'illustration.

## 6 bis. Provenance des recettes (livres, sites…)

- Chaque recette peut avoir une **provenance** (liste déroulante) et une **référence** (ex. `p. 76`) : éditeur de recette → *Provenance*.
- Les provenances se gèrent dans **Listes → Provenances** : nom, adresse de la page (le lien de l'étiquette ; seules les adresses `https://` ou `http://` sont acceptées) et mention affichée sous la recette (crédit).
  Renommer une provenance met à jour toutes ses recettes ; la supprimer retire l'étiquette de ces recettes.
- Provenances déjà créées : **Recette des Feux Follets** → https://www.phenylcetonurie.org/ (attribuée aux 669 recettes de l'import initial) et **Je mange, je me soigne** → https://phenylcetonurie.org/les-recettes-hypos-des-feux-follets/ (242 recettes du livre).
- **Toute nouvelle recette** (éditeur, ou ligne ajoutée dans Excel sans provenance) reçoit par défaut « Recette des Feux Follets », pour que l'étiquette d'origine soit toujours là. Pour une autre origine, changez la provenance dans l'éditeur ; ne supprimez pas la provenance « Recette des Feux Follets » de la liste si vous voulez garder ce comportement.
- Dans le lecteur : étiquette cliquable sur les cartes et dans la fiche (ouvre un nouvel onglet), filtre *Provenance*, mention de crédit sous les notes.
- Excel : colonnes **Provenance** et **Référence dans la provenance**, feuille **Provenances**.

### Recettes du livre : ce qu'il faut savoir

- Les recettes de base (pâte brisée, crème pâtissière, meringues, potages…) sont des fiches à part entière ; les recettes qui s'en servent les citent en intertitre dans leurs ingrédients (« Recette de base : … : »).
  Un intertitre est une ligne d'ingrédient sans quantité dont le texte se termine par « : ».
- Les **variantes décrites dans un paragraphe** du livre (madeleines, muffins aux pommes, crumble aux abricots, sablés…) sont reprises dans les notes de la recette parente. Les **menus** (goûter d'anniversaire, Noël, fêtes) ne sont pas des recettes et ne sont pas repris.
- **Niveaux de difficulté** : le livre n'en indique pas. Ceux des 242 recettes sont une **estimation** (Facile 78, Modéré 142, Avancé 22), calculée d'après la façon dont l'ancien site note ses propres recettes (nombre d'étapes et d'ingrédients, longueur des explications, techniques : meringue, pâte feuilletée, brioche, bûche, rouleaux…). « Débutant » n'est pas utilisé (l'ancien site ne s'en sert presque pas). Corrigez ceux qui ne vous conviennent pas dans l'éditeur (*Niveau*) ou en Excel (colonne *Niveau*).
- Les **valeurs nutritionnelles** du livre (par portion) sont reprises : Phé, protéines, énergie **et** valine, leucine, méthionine, arginine, lysine (bloc dépliable « Autres acides aminés »). Quand le livre donne plusieurs variantes (avec / sans crème fraîche…), la fiche affiche un tableau comparatif. Une valeur « - » dans le livre (non renseignée) reste vide ; « N » (négligeable) n'est pas reprise.
  Les valeurs sont indicatives : à valider avec le/la diététicien(ne).
- **14 titres existent à la fois** dans l'ancien site et dans le livre (contenus différents) : les deux versions sont conservées ; supprimez ou masquez l'une d'elles dans l'admin si vous préférez.
- **Droits** : le texte, les recettes et les photographies du livre appartiennent à leurs auteurs et à la filière G2M ; la mention de crédit est affichée sous chaque recette. Vérifiez auprès de la filière que la reprise dans cet outil est autorisée.

## 7. Import / export Excel

Admin → **Excel** : *Exporter* donne un classeur à 5 feuilles (Recettes, Ingrédients, Étapes, Provenances, Aide) ; *Importer* l'analyse d'abord (rapport : ajouts, modifications, avertissements) puis vous laissez appliquer.

- **Recettes** : une ligne par recette (ID, titre, publiée oui/non, type de plat, niveau, durées, portions, rendement, étiquettes séparées par `;`, introduction, validée par, notes, provenance et référence, Phé / protéines / énergie et acides aminés, image de couverture, photos, illustration). Les **variantes nutritionnelles** (tableau « avec / sans … ») ne sont pas dans l'Excel mais sont **conservées** à l'import pour les recettes existantes (rattachées par leur ID) ; de même, une colonne absente de votre fichier n'efface pas les valeurs déjà enregistrées.
- **Ingrédients** et **Étapes** : une ligne par ingrédient / étape, rattachée par l'**ID** de la recette (ou son **titre exact** pour une nouvelle recette).
- ID vide = nouvelle recette. Mode *Fusionner* (ajoute / met à jour) ou *Remplacer tout* (retire ce qui n'est pas dans le fichier).
- Les **images ne sont pas dans l'Excel** (seulement leurs noms) : ajoutez-les ensuite dans l'onglet Images.
- Compatible Excel, LibreOffice, Google Sheets. Gardez l'export comme **sauvegarde lisible** (il contient tout en clair : ne le publiez pas).

## 8. Héberger sur phenylcetonurie.org (WordPress)

L'outil est un **dossier de fichiers statiques indépendant de WordPress** (pas un plugin, pas une page WordPress).

1. **Choisir l'adresse** : un dossier directement à la racine du domaine, ex. `https://phenylcetonurie.org/recettes/` (recommandé), ou un sous-domaine
   `recettes.phenylcetonurie.org`. Évitez de le mettre dans la médiathèque WordPress ou dans un thème.
2. **Envoyer les fichiers** par FTP / gestionnaire de fichiers de l'hébergeur : tout le contenu de ce dossier (y compris le fichier caché `.htaccess`) dans `recettes/`.
3. **HTTPS obligatoire** (le chiffrement du navigateur n'existe qu'en HTTPS).
4. **Vérifications** (dans un navigateur) :
   - `https://…/recettes/` → écran de déblocage ;
   - `https://…/recettes/content/manifest.json` → du texte JSON (si vous voyez une page WordPress ou une erreur 404, les règles de réécriture du site interfèrent : le `.htaccess` fourni les désactive pour ce dossier ; sinon demandez à l'hébergeur) ;
   - `https://…/recettes/content/admin.enc` s'affiche comme un fichier illisible : c'est normal.
5. **Autoriser l'iframe Yapla** : le `.htaccess` retire l'en-tête `X-Frame-Options`. Une fois que tout fonctionne, vous pouvez décommenter la ligne `Content-Security-Policy … frame-ancestors`
   en y mettant l'adresse de votre site Yapla (pour n'autoriser que lui). Si l'iframe reste vide, vérifiez ces en-têtes (outils de développement → Réseau) : un plugin de sécurité
   WordPress ou l'hébergeur peut en ajouter.
6. **Pas d'indexation** : `robots.txt` et la balise `noindex` empêchent les moteurs de recherche de référencer l'outil.
7. Mettez ensuite à jour le **code d'intégration** dans Yapla avec la nouvelle adresse (Admin → Accès et code).
8. Les mises à jour du contenu se font comme au § 5 (on remplace `content/`).

> Alternative : laisser l'outil sur GitHub Pages et ne mettre à jour que l'adresse dans Yapla. Rien d'autre à héberger, et pas de réglage d'en-têtes.

## 9. Ligne de commande (facultatif, Node 20+)

Utile pour (re)générer le paquet depuis les sources en clair, ou pour rapatrier les images en masse. Placez vos sources dans un dossier `sources/` (ignoré par git).

```bash
# 1. Télécharger les images de l'ancien site
node tools/rapatrier-images.mjs --db sources/catalogue.json --out sources/images

# 2. Générer le dossier content/ (codes aléatoires affichés une seule fois ; ou imposez-les)
node tools/build.mjs --from sources/catalogue.json --images sources/images --out content
node tools/build.mjs --from sources/catalogue.json --xlsx sources/recettes.xlsx --code "VOTRE-CODE" --admin "VOTRE MOT DE PASSE"
```

`--xlsx` seul reconstruit un catalogue depuis un export Excel (sans les images) ; avec `--from`, il fusionne. **Régénérer le paquet crée de nouvelles clés** : le code et le mot de passe affichés remplacent les précédents.

## 10. Compatibilité et accessibilité

- Navigateurs : Chrome / Edge récents, Firefox 113+, Safari / iOS 16.4+. Les anciens navigateurs affichent un message explicite.
- Conçu mobile d'abord (grille 2 colonnes, boutons de 44 px, texte ajustable A− / A+). Thème clair uniquement (pas de mode sombre, même si l'appareil est réglé en sombre).
- Audit automatisé fourni (`tests/a11y.mjs`) : noms accessibles, hiérarchie de titres, contrastes WCAG AA, anneau de focus, navigation clavier,
  cibles tactiles. Ce n'est pas un audit RGAA officiel : pour une déclaration de conformité, faites-le valider par un auditeur.
- La couleur de marque #da8f24 n'offre pas assez de contraste pour du texte blanc ou du texte sur fond blanc : l'outil l'utilise en fond (avec texte brun foncé) et calcule
  une nuance plus sombre pour les liens et textes colorés. Ces nuances suivent automatiquement la couleur choisie dans les Réglages.
- Données personnelles : aucun cookie, aucun suivi, aucune requête vers un service tiers. Favoris et préférences restent sur l'appareil.

## 11. Dépannage

| Symptôme | Piste |
|---|---|
| Des recettes (du livre ou de l'ancien site) affichent une **illustration au lieu de leur photo** | Le fichier de la photo n'est pas en ligne : le dossier `content/img` (≈ 470 fichiers) est incomplet sur l'hébergement, ou ne correspond pas à `content/manifest.json`. Admin → Tableau de bord → **Contrôler les photos en ligne** indique combien de fichiers manquent et pour quelles recettes ; redéposez alors tout le dossier `content/` du dernier paquet (par GitHub Desktop ou `git`, pas par le navigateur qui limite à 100 fichiers). Les adhérents voient aussi un message « Certaines photos ne se chargent pas ». |
| « Code incorrect » | Le code est tolérant (majuscules, tirets, espaces ignorés) ; vérifiez-le dans Admin → Accès et code. Après un changement de code, mettez à jour le bloc Yapla. |
| L'iframe Yapla est vide ou affiche un message « refusé » | En-tête `X-Frame-Options` / `frame-ancestors` (§ 8), ou module Yapla qui retire l'iframe → variante « simple lien ». |
| Les recettes s'affichent, pas les photos | Images externes inaccessibles ou pas encore rapatriées (§ 6). |
| Une modification n'apparaît pas | Le nouveau `content/` n'a pas été déposé, ou cache : rechargez en forçant (Ctrl/Cmd + Maj + R). |
| « Quelqu'un d'autre a publié » | Rouvrez l'admin pour repartir de la dernière version, ou continuez en connaissance de cause. |
| Mot de passe admin perdu | Reconstruire depuis la sauvegarde (§ 9) avec de nouveaux codes. |

## 12. Tests

```bash
npm test                      # tests unitaires (chiffrement, Excel, ZIP, quantités, paquet de contenu)
node tests/e2e-reader.mjs     # parcours adhérent complet (nécessite Playwright et un serveur statique)
node tests/e2e-admin.mjs      # parcours admin : édition, images, Excel, publication, rotation du code
node tests/e2e-embed.mjs      # iframe type Yapla et hors connexion
node tests/a11y.mjs           # audit d'accessibilité
```
Les tests de bout en bout lisent `FF_CODE` et `FF_ADMIN` (code de déblocage et mot de passe admin du paquet testé) et `PLAYWRIGHT_PATH` (chemin du module Playwright).

---
*Code fourni à l'association Les Feux Follets pour son usage. Choisissez et ajoutez la licence de votre choix si vous le partagez.*
