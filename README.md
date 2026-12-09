# FIP Études

Portail d'outils du bureau d'études (calculs, chiffrage, documents), aux couleurs FIP (bleu #114088, rouge #e30009, ciel #0098db). Site statique, GitHub Pages.

## Structure
```
index.html                 ← page de connexion (l'adresse à communiquer)
accueil.html               ← tableau de bord : une tuile par calculette
fluides/                   ← H1 propriétés des fluides (ρ, μ, ν, P_v selon t) ; moteur commun/fluides.js
supports/                  ← S1 supports de tuyauterie (montant, console, suspente, T, L, U, L mural) – calcul 3D, DDC, vues 2D/3D
formation/                 ← F1 parcours junior (formation ludique : socle, métiers et expertises FIP ; vérifier l'IA) ; moteur commun/formation.js
referentiel/               ← RF référentiel vulgarisé (fiches.js) ; ancres #id appelées par les 📘 des calculettes
base/                      ← BD base de données (profilés, tubes, matériaux, fluides, aciers, ψ, flèches, c_f vent)
cahier/                    ← CS cahier de supportage : types / configurations (ST-01.1), spéciaux (SPE-1.1), BOM, plans types cotés, DDC ; modèles BOM / simplifié / complet ; export .json
portee-tuyauterie/         ← T1 portée entre supports (CODETI / EN 13480-3, ASME B31.3)
poutre/                    ← P1 poutre acier sur deux appuis (EN 1990 combinaisons + EN 1993-1-1)
poteau/                    ← P2 poteau acier (flambement, déversement, interaction N–M)
climat/                    ← C1 hypothèses climatiques, sismiques et complexes (carte, vent, neige, séisme)
  data/                    ← bases de zonage (générées depuis le classeur Excel), contours des départements
modeles/Base_prix_FIP_modele.xlsx ← modèle VIDE de base de prix (structure, formules, ouvrages) ; une fois rempli, le ranger sur le réseau FIP, jamais ici
outils/generer_base_prix.py ← régénère le modèle de base de prix
outils/generer_profils.py  ← régénère commun/data/profils.js (I, U, cornières, tubes)
outils/proprietes_cornieres.py ← caractéristiques des cornières (axes principaux)
outils/extraire_excel.py   ← régénère climat/data/ à partir du classeur Excel
outils/deja-fait.sh        ← avant une modification : déjà faite ou en cours ? (main, branches, journal)
commun/
  apps.js                  ← liste des calculettes affichées sur l'accueil
  auth.js                  ← logique de connexion / protection des pages
  style.css                ← style commun (charte FIP)
  img/                     ← logo et picto FIP
  barres3d.js              ← calcul de barres 3D (méthode des déplacements), validé sur cas analytiques
  data/tuyauterie.js       ← base commune tubes / matériaux / fluides (T1, S1)
  coefvent.js              ← coefficients aérodynamiques (AN fig. 7.39–7.50, Tab. 7.1–7.4, 7.9, CNC2M N0380) : C1 et S1
  aide.js                  ← aide intégrée : bouton Aide (tutoriel, FAQ, recherche) et bulles « ? » ; contenus : supports/aide-s1.js, climat/aide-c1.js, cahier/aide-cs.js
  replier.js               ← cartes repliables (− / +) et « tout replier » sur toutes les pages
  cahier.js                ← stockage du cahier (localStorage « fip.cahier ») + remplissage auto des champs d'affaire + cartouche Word
  acier.js                 ← moteur commun P1/P2 : combinaisons, classes, χ, Mcr
  calc.css                 ← style commun des calculettes P1/P2
  data/profils.js          ← 141 profilés (IPE, HEA, HEB, HEM : eurocodepy LGPL ; IPN, UPN, UPE : classeur)
  export.js                ← boutons Word (.docx) et Excel (.xlsx) de toutes les calculettes
  lib/docx/                ← docx 9.5.1 (MIT), chargée au clic
  lib/xlsx/                ← SheetJS 0.18.5 (Apache-2.0), chargée au clic
  lib/three/               ← Three.js 0.160.1 (MIT), vue 3D chargée à la demande
  lib/leaflet/             ← bibliothèque de carte Leaflet 1.9.4 (licence BSD-2)
robots.txt                 ← demande aux moteurs de recherche de ne pas indexer
docs/                      ← cahiers des charges des modules en préparation (ex. AS2-cahier-des-charges.md)
```

## Utilisateurs
Pas de comptes ni de mots de passe (retirés en 3.14 à la demande du service informatique : aucune donnée d'authentification dans le dépôt). La page d'entrée demande seulement le nom de l'utilisateur, repris dans l'état du projet (« Modifié par ») ; il est gardé dans le navigateur.

## Ajouter une calculette
1. Créer un dossier (ex. `poutre-acier/index.html`).
2. En tête de la page, ajouter :
   ```html
   <meta name="robots" content="noindex, nofollow">
   <script src="../commun/auth.js"></script>
   <script>calcProteger("../");</script>
   ```
3. Ajouter une entrée dans `commun/apps.js`.

## Sécurité : à savoir
Le site et son dépôt sont **publics** : tout le code est lisible par tous et il n'y a **aucun contrôle d'accès** (un site statique n'a pas de serveur pour en faire). Ne jamais mettre dans le dépôt de mot de passe, d'empreinte de mot de passe, de clé ou de jeton, ni de données confidentielles (voir les consignes). Pour réserver l'accès au personnel FIP, il faut un hébergement protégé, à décider avec le service informatique : par exemple Cloudflare Pages + Cloudflare Access, Azure Static Web Apps avec authentification Entra ID, ou un serveur interne. Un dépôt privé seul ne suffit pas : avec l'offre GitHub Team, un site GitHub Pages publié depuis un dépôt privé reste public (le contrôle d'accès aux sites Pages est réservé à GitHub Enterprise Cloud).

## Mise en ligne
Settings → Pages → Deploy from a branch → `main` / `(root)`. Adresse : `https://<utilisateur>.github.io/Calculettes/`.

## C1 – Hypothèses climatiques et sismiques
- Reprend le classeur « Hypotheses_climatiques_sismiques_complexes.xlsx » : mêmes formules et mêmes bases.
  Non-régression : 27 valeurs de l'exemple (Montpellier) identiques à Excel.
- Services en ligne utilisés par le navigateur (gratuits, sans clé) : Géoplateforme IGN (fond de carte,
  recherche d'adresse, altitude RGE ALTI) ; secours : api-adresse.data.gouv.fr. Sans connexion : saisie
  département / commune / INSEE.
- Mise à jour des bases : `python3 outils/extraire_excel.py classeur.xlsx`, puis commit de `climat/data/`.

## Nouvelle version
À chaque mise à jour, incrémenter `CALC_VERSION` dans `commun/apps.js` et le paramètre `?v=` des liens vers `commun/*.js|css` et `climat/data/*.js` (oblige les navigateurs à recharger les fichiers).

## P1 / P2 – Poutre et poteau acier
- Base : classeur « Calculette_poutre-poteau_v5.xlsm », corrigé et complété (voir l'historique des commits).
- Contrôles : M_cr et χ_LT recoupés avec le classeur (écart < 1 %) ; IPE 220 L = 5 m recalculé à la main.
