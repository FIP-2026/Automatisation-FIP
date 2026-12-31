# AN1 – Ancrages : document de passation (07/12/2026)

Récapitulatif destiné à une nouvelle session Claude Code chargée du module **AN1** (ancrages d'une platine sur béton).
La session d'origine (« Assemblages ») se concentre désormais sur **AS2** et ne touche plus à AN1, hormis les fichiers partagés (§ 6).
État du dépôt au moment de la rédaction : `main` en **v3.34**, 279 tests conformes au manuel, aucune pull request ouverte.

Lire d'abord : `CLAUDE.md` (règles du dépôt), puis le chapitre AN1 du manuel (`manuel/index.html`, `id="an1"`, « 10 ter bis »)
et les lignes du journal des modifications marquées AN1 (2.58 à 2.95, 3.02 à 3.15, 3.23, 3.24, 3.27).

---

## 1. Consignes permanentes de l'utilisateur (à appliquer telles quelles)

L'utilisateur est ingénieur structure chez FIP. Il relit et fusionne lui-même les pull requests. Les réponses sont en français.

- **`CLAUDE.md` à la lettre** :
  - règle « déjà fait ? » avant toute modification : `git fetch`, `outils/deja-fait.sh "mot clé"`, pull requests ouvertes ; s'arrêter et alerter si c'est déjà fait ;
  - « règle permanente » à chaque modification d'un outil : aide « ? », référentiel (`referentiel/fiches.js`), manuel (formules, tests `tests()`, journal), familles `CALC_CATEGORIES`, version `CALC_VERSION` et tous les `?v=`.
- **Confidentialité.** Les notes Robot, IDEA StatiCa et Hilti PROFIS et les fichiers clients transmis restent dans la session : seules des valeurs anonymisées vont dans les tests, sans aucun nom de client, de site ou de projet dans le dépôt. Aucune donnée d'authentification. Un dépôt privé pour les notes est en discussion, non disponible.
- **Logiciels du commerce** : comparaison des résultats en boîte noire seulement. Pas d'imitation d'interface, pas de reprise de textes ou de bases, pas de décompilation.
- **Valeurs normatives non vérifiées sur le texte** : les signaler « à vérifier » dans l'outil et dans le manuel. En phase APS / APD, la mention « non valable pour exécution » est obligatoire.
- **Unités** : calcul interne en N et mm, affichage en daN et daN·m (convention d'AN1 et de S1).
- **Qualification avant usage** : chaque type est comparé à une référence, avec les écarts documentés au manuel et des tests en direct (modèle suivi jusqu'ici par AN1).
- **Coefficients partiels** : en cas de choix, on prend l'annexe nationale (décision générale de l'utilisateur, par exemple pour γ_M3).
- **Tests et commits** :
  - tester chaque page modifiée dans Chromium avec Playwright (préinstallé ; serveur local `python3 -m http.server`), sans erreur console, avant de committer ;
  - commits en français « vX.YZ : … », avec la ligne « Déjà fait ? » ;
  - pousser sur sa branche ; **pas de pull request sans demande de l'utilisateur**.
- **Numéro de version** : juste avant de pousser, prendre le suivant du plus élevé entre `main` et les branches ou PR ouvertes. Plusieurs sessions travaillent en parallèle (AS2, S1 / cahier…) ; en cas de conflit sur les `?v=`, prendre le plus haut + 1.
- **Réponses** : pronom neutre si un pronom est nécessaire ; résultats présentés honnêtement (écarts non sécuritaires signalés, tests en échec cités).

## 2. Périmètre et fichiers

| Fichier | Rôle |
|---|---|
| `ancrages/index.html` | Page AN1 (≈ 1 080 lignes) : saisie, plan 2D éditable, vue 3D, combinaisons, règles, résultats, note Word / PDF, aide `AIDE.init` en fin de page |
| `commun/chevilles.js` (`CHEV`) | Moteur NF EN 1992-4 + AN : produits (ETE), répartition en platine rigide, tous les modes de rupture, interactions, séisme (annexe C), h_ef optimale |
| `commun/cbfem.js` (`CBFEM`) | Platine flexible : plaque MITC4 élasto-plastique, béton de Winkler unilatéral, chevilles en traction seule, profilé à parois rigides, raidisseurs, tubes, gauchissement des I, soudures |
| `commun/prescellements.js` (`PRESC`) | Tiges d'ancrage préscellées (famille `TIGE` ajoutée à `CHEV.PROD`, drapeau `coule`) |
| `manuel/index.html` | Chapitre `id="an1"`, tests en direct d'AN1 dans `tests()` (blocs « AN1 – … », qualification PROFIS anonymisée vers la ligne 804) |
| `referentiel/fiches.js` | Fiches vulgarisées liées à AN1 (chevilles, CBFEM, prescellements) |
| `docs/AS2-cahier-des-charges.md` | § 6.2 (phase 1, prescellements) et § 6.3 (phase 2, tiges traversantes) : feuille de route d'AN1 |

Données enregistrées : `fip.an1` (saisie), `fip.ident.AN1`, `fip.an1.retour` (déclarées dans `SUIVI.MODULES`, `commun/suivi.js`).

## 3. Ce que fait AN1 aujourd'hui

**Chevilles** (NF EN 1992-4 + AN de décembre 2022) :
- produits : HIT-HY 200-A V3 + HAS-U / HAS (ETA-19/0601, M8–M30, classes 5.8 et 8.8) et HST4 (ETA-21/0878) ;
- tous les modes en traction et en cisaillement, interactions (7.54) à (7.56) ;
- séisme (annexe C) : C1 / C2, α_eq, α_gap, réduction DLS ; coefficient de la Fig. NA.1 en option ;
- h_ef optimale (plus petite profondeur de la plage de l'ETE vérifiant toutes les combinaisons, par pas de 5 mm) ; conditions de pose.

**Répartition des efforts** :
- platine rigide (§6.2.1, analogie avec la section de béton armé, zone comprimée sous la platine) ;
- ou platine flexible CBFEM (depuis la 2.63) : contrainte et déformation plastique de la platine, pression, effet de levier ;
- raidisseurs positionnables (3.06) ; soudures par la méthode directionnelle (3.07) ; tubes ronds et carrés (3.09, 3.10) ; cordons des raidisseurs élasto-plastiques (3.12) ; gauchissement d'un I en torsion (3.13).
- Taux unique de la platine (3.15) : σ/f_y tant que l'acier est élastique ; une fois plastifiée, 100 % tant que ε_pl ≤ 5 %, puis ε_pl/5 %.

**Tiges préscellées** (3.24, revues en 3.27 selon les recommandations CNC2M d'avril 2015, §6) :
- section filetée β_anc = 0,85 ; plaque d'ancrage du Tab. 19 ;
- cisaillement selon la disposition : mortier à trous normaux, trous surdimensionnés avec rondelles soudées et flexion de la tige, platine de préscellement avec ou sans bêche ;
- crosse, tête ronde, tige lisse ; massif étroit (h'_ef) ;
- critère d'articulation de l'AN 5.2.1 (2) ; recoupement informatif aux règles CM66 (Lescouarc'h, « Les pieds de poteaux articulés »).

**Sorties** : plan 2D éditable et vue 3D cotés, cartes de couleurs CBFEM, note de calcul simplifiée ou détaillée (Word et PDF, trame FIP, sur le modèle de la note PROFIS).

## 4. Liaisons avec les autres modules

| Source | Clé | Contenu |
|---|---|---|
| S1 (`supports/`, `ouvrirAN1`) → AN1 | `fip.an1.pre` (envoi ponctuel, lu s'il a moins d'une heure) | Réactions de platine projetées dans les axes de la platine (`CHEV.effortsPlatine` : sol, plafond, mur), combinaisons ELU et sismiques extrêmes |
| A1 (`auvent/`) → AN1 | `fip.an1.pre` | Pieds de poteaux articulés (N, Vx ; M = 0), platine agrandie à h + 100 × b + 100 mm au moins |
| Cahier CS (`cahier/`) → AN1 | `fip.an1.pre` | Chevillage par type de platine (enveloppe des configurations) |
| AN1 → S1 / A1 / CS | `fip.an1.retour[clé]` | Taux, produit, diamètre, nombre, h_ef, platine, disposition des chevilles, empreinte des efforts (« à relancer » si les efforts ont changé). S1 reprend les entraxes d'AN1 ; le cahier bloque les plans d'exécution tant qu'une platine n'est pas vérifiée |

Règle du projet : AN1 est **maître des chevilles**. Les autres modules affichent son résultat en lecture, avec un lien. À venir côté AS2 : les pieds de poteaux et platines chevillées d'AS2 seront envoyés à AN1 (types N-PS et N-PP du cahier des charges AS2) ; à coordonner avec la session AS2.

## 5. Qualification acquise (détails au manuel, chapitre AN1)

- **Résistances NF EN 1992-4** : 19 valeurs de 4 notes PROFIS anonymisées (V1 à V4 : chimique M16 en séisme C2, M16 près d'un bord, HST4 M16, chimique M27 en cercle). Avec les efforts par cheville imposés, les écarts sont ≤ 0,02 %. La répartition rigide est identique à la « platine rigide équivalente » de PROFIS.
- **CBFEM** :
  - cheville la plus tendue entre −9 % et +7 % sur 19 notes (raideur des chevilles calée sur 12 notes) ;
  - en traction centrée, sous-estimation de 3 à 9 %, **non sécuritaire**, alerte affichée ; HAS M20 jusqu'à −14,8 % en platine de 20 mm ;
  - deux notes à très faibles efforts : faibles tractions sous-estimées ;
  - résultats dépendant du maillage (effet de levier +10 à 15 % avec une maille de 5 mm).
- **Raidisseurs et soudures** : 7 notes détaillées (R1 à R7) ; écarts documentés cas par cas, dont un −14 % non sécuritaire sur la contrainte d'un raidisseur (R1). Coefficient de pointe 1,35 sur les cordons des raidisseurs des tubes (empirique, « à vérifier »). Torsion d'un I : note R7.
- **Tiges préscellées** : un seul cas (P1, note à l'Eurocode et note CM66 du même pied). Acier, section filetée et pression diamétrale identiques ; cône ×1,709, expliqué par les coefficients CEB de la note ; cisaillement prudent (section filetée).
- **Non-régression** : `outils/nonreg-assemblages.js` compare AN1 dans 117 états de la page à une copie de référence (avec AS1 et S1).

## 6. Fichiers partagés avec la session AS2 (à coordonner)

- **`commun/assemblages.js` (`ASM`)** : socle commun (boulons M8–M36, classes, γ_M, β_w, aciers, briques de vérification, `ASM.LIEN` d'AS2). Utilisé par AS1, AN1, S1, AS2.
- **`commun/acier.js`** (`NUANCES`) : f_y selon l'épaisseur, un seul f_u.
- **`outils/nonreg-assemblages.js`** : usage `git worktree add /chemin/ref origin/main`, puis `node outils/nonreg-assemblages.js /chemin/ref .` ; code de sortie 0 si tout est identique ; `NONREG_EXCLURE="regex"` pour un changement voulu, à citer dans le commit.
- `commun/suivi.js` et `commun/projet.js` : clés du projet.

Toute modification de ces fichiers : non-régression complète et mention dans le commit. **Ne pas modifier** `assemblages/` ni `commun/platine-about.js` (AS2).

## 7. Points ouverts, par priorité

1. **Massifs étroits pour les chevilles HAS et HST4 (h'_ef, NF EN 1992-4 §7.2.1.4 (8))** — décision de l'utilisateur en attente.
   - Aujourd'hui la règle n'est appliquée qu'aux tiges préscellées (`PRESC.hefReduit`). Le texte dit que le calcul sans elle « conduit à des résultats prudents » : l'appliquer **baisse** les taux.
   - Recommandation faite à l'utilisateur : l'appliquer dans une version à part (taux d'études existantes sur massifs étroits en baisse).
   - Effet estimé sur les exemples : cône ×1,36 (HAS M16 sur poteau de 250), ×1,46 (2×2 HAS M12 sur plot de 300), ×1,05 (HST4 en bout de voile), ×1,82 (exemple de la norme) ; aucun changement pour les dalles, voiles et longrines (deux bords proches ou moins).
   - Le gain est souvent plafonné en scellement chimique : la rupture combinée extraction-cône n'a pas de règle équivalente.
2. **f_y (et f_u) selon l'épaisseur de la platine.** AN1 prend f_y pour t ≤ 40 mm quelle que soit l'épaisseur ; une alerte « à vérifier » s'affiche au-delà de 40 mm. La correction (Tab. 3.1 de la NF EN 1993-1-1 : 215 / 255 / 335 MPa pour 40 < t ≤ 80 mm) était convenue pour « une version suivante », avec l'accord de l'utilisateur. f_u unique dans `NUANCES` : concerne tous les modules, donc à voir avec l'utilisateur.
3. **Tiges préscellées : qualification à compléter.** Cas à obtenir : pied sur quatre tiges avec rondelles soudées en soulèvement, tige à crosse, si possible avec une seconde source.
   - Rondelle soudée : **méthode FIP à valider** (mécanisme plastique conique construit par la session ; le livre de Lescouarc'h ne la chiffre pas).
   - Pas de situation sismique pour les tiges ; armatures du massif non vérifiées ; effort tranchant dans l'âme de la bêche simplifié.
   - Paragraphes des NF EN 1992-4, 1992-1-1 et 1993-1-8 cités de mémoire dans `prescellements.js` : « à vérifier ». Extraits demandés à l'utilisateur : NF EN 1992-4 §6.2.2.3, §7.2.1.3 à 7.2.1.8, §7.2.2.3 ; NF EN 1993-1-8 §3.6.1, Tab. 3.3 et 3.4, §6.2.6.12 ; CNC2M sur les ronds lisses et les crosses.
4. **Phase 2 : tiges traversantes et contre-plaque sur voile (type N-TV)**, non commencée. Cahier des charges AS2 § 6.3 : pression localisée sous la contre-plaque (NF EN 1992-1-1 §6.7), contre-plaque en flexion (tronçon en T), poinçonnement du voile. S1 vérifie déjà les tiges seules. Nouveau mode d'AN1.
5. **CBFEM** :
   - raideur des chevilles « à vérifier » (règle calée : chimique L = 80 mm ; HST4 160 / 125 kN/mm) ;
   - traction centrée non sécuritaire (alerte) ;
   - qualification « sans raidisseur » et torsion à compléter avec les notes Hilti PROFIS annoncées par l'utilisateur ;
   - ε_pl indicative (pointes locales sous-estimées).
6. **HST4** : performances sismiques non intégrées ; c_cr,sp selon la formule de l'ETE (Tab. C1 et C2) depuis la 4.19 ; sous C20/25, N_Rk,p, k_1, V⁰_Rk,s et k_8 restent ceux du béton ≥ C20/25 (Tab. C2 et C5 non intégrés) ; s_min et c_min à confirmer selon h_ef et h.
7. **Rapport de calcul RC** : AN1 n'y figure pas (AN1 a sa propre note Word / PDF). Liaison à prévoir avec la session qui gère RC.
8. Hors périmètre déclaré : plus de 3 × 3 chevilles hors méthode étendue, platines décollées, rails, fatigue, feu.

## 8. Vérifications avant chaque commit

```bash
git fetch origin && outils/deja-fait.sh "mot clé"
```

```bash
python3 -m http.server 8765 --bind 127.0.0.1
```

- Ouvrir `ancrages/`, `supports/`, `auvent/`, `cahier/`, `manuel/` et `referentiel/` dans Chromium (Playwright), sans erreur console ; les pages protégées demandent une session : `localStorage['calculettes.session'] = {u, exp}`.
- Manuel : le bandeau de `tests()` doit afficher « ✔ N tests conformes ». Une ligne contient « non conforme » dans sa référence (critère d'articulation, θ = 8 mrad) : c'est attendu.
- Non-régression contre `origin/main` (§ 6).
