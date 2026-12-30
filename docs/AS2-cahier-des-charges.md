# AS2 – Assemblages des supports et ossatures : cahier des charges

*Version de travail du 01/12/2026 (phase 0 livrée en v3.23), établie à partir des orientations de l'utilisateur (ingénieur structure FIP, 30/11–01/12/2026). Rien n'est encore développé. Ce document sert de référence aux sessions qui développeront AS2 : le relire avant toute modification (règle « déjà fait ? » du `CLAUDE.md`), le tenir à jour à chaque phase livrée.*

*Les numéros de paragraphe et valeurs normatives cités ici sont de mémoire, sauf mention contraire : **à vérifier sur les textes en vigueur** avant de les coder (règle du `CLAUDE.md`) et à marquer « à vérifier » dans l'outil tant qu'ils ne l'ont pas été.*

---

## 1. Objet et périmètre

Calculer dans FIP Études les **nœuds d'assemblage courants** des supports de tuyauterie (S1, cahier CS) et des ossatures (A1, futur portique fermé), **automatiquement pour toutes les configurations et toutes les combinaisons**, là où les outils du commerce imposent une saisie nœud par nœud :

- **catalogue fermé d'assemblages types FIP**, paramétriques — ce n'est pas un logiciel d'assemblage généraliste ;
- trois niveaux de méthode (§ 4) : composantes NF EN 1993-1-8, modèle en plaques maison (extension du CBFEM d'AN1), modèle Nastran généré pour les cas hors catalogue ;
- le cahier d'exécution ne sort (plans exe, nomenclature, DXF laser) qu'avec des **nœuds vérifiés**, comme il le fait déjà pour les platines chevillées vérifiées dans AN1.

Hors périmètre (renvoyé vers un logiciel dédié ou Nastran par la carte d'alertes) : géométries libres, nœuds tridimensionnels non répertoriés, fatigue (sauf mode expert du niveau 3), assemblages bois (phase 7, à la demande).

## 2. Existant réutilisable (inventaire du code au 01/12/2026)

### 2.1 Ce qui est déjà calculé

| Module | Assemblage | Vérifié | Non vérifié |
|---|---|---|---|
| **AS1** (`barres-tendues/`, `commun/tendues.js`) | Attache boulonnée d'une barre tendue (cornière, UPN) sur gousset | Boulons en cisaillement §3.6.1 (α_v, M12/M14, réduction d'excentricité CTICM), section brute et nette (§3.10.3, UPN 0,9·A_net), pression diamétrale Tab. 3.4 (`fb()`), cisaillement de bloc §3.10.2 (centré et excentré), gousset (diffusion de Whitmore à 30°, section nette, bloc) ; validé sur le classeur BE à 0,1 % | Boulons en traction, poinçonnement, soudures ; pinces et entraxes Tab. 3.3 en alertes seulement |
| **S1** (`supports/index.html`, `fixations()`) | Fixation de la platine : chevilles, **tiges traversantes + contre-plaque**, **sandwich**, **crapaud** (« maison » ou du commerce) | Efforts par fixation (platine rigide, 4 fixations : T = N/4 + M/(2a), V = V/4 + M_t/(4r)) ; tiges et sandwich : F_t,Rd, F_v,Rd, interaction Tab. 3.4 ; crapaud « maison » : glissement §3.9.1, F_s,Rd = μ·(F_p,C − 0,8·T)/γ_M3 (k_s = 1, n = 1), μ selon la classe de surface ; crapaud du commerce : résistances saisies | Platine, contre-plaque, soudures, mur (écrasement sous la contre-plaque), profil existant ; sabot (envoyé à AN1 comme parois du CBFEM) ; S_j non calculée (§6.3) : platines rigides, semi-rigides S_j = 10·EI/L ou saisie |
| **A1** (`auvent/`) | Pieds (articulés), jarrets, faîtage, contreventement | Diagonale de contreventement avec l'attache AS1 par défaut (2 M16 8.8, gousset 8 mm) ; pieds envoyés à AN1 (M = 0) | Jarret, faîtage, pieds de poteau (hors chevilles), ancrages autres que chevilles (déclarés « non traités ») |
| **AN1** (`ancrages/`, `commun/chevilles.js`, `commun/cbfem.js`) | Platine chevillée sur béton | Chevilles HAS (chimiques) et HST4 (expansion) : tous les modes NF EN 1992-4 + séisme ; platine rigide ou CBFEM (von Mises / ε_pl 5 %, f_jd §6.2.5, soudures méthode directionnelle, raidisseurs, gauchissement des I) | Prescellements (tête, crosse, plaque d'ancrage, rondelle soudée) : aucun ; tronçon en T §6.2.4 / §6.2.6 : aucun ; en platine rigide, pas de flexion de la platine |
| **CS** (`cahier/exec.js` `collecter()`) | Porte du cahier d'exécution | Platine marquée AN1 sans retour, périmée, taux > 1 ou sans disposition des chevilles → bloque les plans exe et le ZIP laser | Platines crapautées ou non chevillées : simple avertissement « 12 mm à justifier » ; tiges et crapauds comptés seulement en nomenclature |
| **RC** (`rapport-calcul/`) | Note | Section « Assemblages AS1 » (tableau + instantanés) | AN1 n'apparaît pas dans le rapport |

### 2.2 Briques réutilisables

- `CBFEM.calculer({plaque, A, ka, kc, parois, raid, comb:{N, Mx, My}, h, plastique, gauch})` : plaque MITC4 élasto-plastique, Winkler unilatéral, ressorts de chevilles en traction seule, parois du profil rigides ou plats libres (sabot), raidisseurs, tubes, gauchissement ; `cordons`, `sigmaSoudure`, `effortCordon`. Ne prend que N, M_x, M_y (V et M_z traités à part) ; **pas** de boulon en cisaillement, de contre-plaque ni de contact acier / acier.
- `CHEV.verifier`, `repartition`, `effortsPlatine`, `axesPlatine` (`commun/chevilles.js`) : ajouter un type d'ancrage = une entrée `PROD` + le traitement du drapeau de famille dans `verifier` et `raideurCheville`.
- `ACIER`, `NUANCES`, `profil()`, `classeSection` (`commun/acier.js`) ; profils `commun/data/profils.js` (h, b, tw, tf, r, A, I, W, I_t, I_w ; pente des ailes IPN / UPN / UPE ; cornières : t, e_y, e_z, I_u, I_v, α).
- `commun/barres3d.js` : efforts d'extrémité des barres (`el.f`, `interne()`) pour S1, A1.
- `commun/topo.js` : numérotation type Robot, export `.str` et Excel, empreinte et retour entre modules (`TOPO.retour`, `badge`) — modèle à suivre pour S1 / CS → AS2.
- Liens existants : `fip.as1.pre` (A1 → AS1), `fip.an1.pre` et `fip.an1.retour` (S1, A1 → AN1), `fip.rc.as1` (AS1 → RC).

### 2.3 Incohérences à résorber avant AS2 (phase 0)

> **Phase 0 livrée en v3.23** : `commun/assemblages.js` (objet `ASM`) porte les tables uniques et les briques ; AS1, AN1 et S1 (tiges, sandwich, crapaud « maison ») s'y raccordent sans changement de résultat (`outils/nonreg-assemblages.js` : plus de 100 000 cas d'AS1, 78 états d'AN1, 50 fixations de S1, écarts nuls ; 14 tests au manuel). Restent à traiter dans une version suivante (accord de l'utilisateur du 01/12/2026) : f_y d'AN1 indépendant de l'épaisseur de la platine (t > 40 mm, alerte affichée), f_u unique par nuance dans `NUANCES` (Tab. 3.1 : valeur réduite pour 40 < t ≤ 80 mm, à vérifier), table propre des tiges de contreventement d'A1 (`commun/portique.js`, `AS_TIGE`).

- Tables de boulons et de matériaux **en triple** : `TENDUES.BOULONS` / `CLASSES` (M10–M36, 4.6 à 10.9, γ_M2), S1 `AS_T` / `FUB` (M10–M24, 4.6 / 5.6 / 8.8 seulement, repli `|| 1000` pour 10.9), AN1 `FY` / `FU` / `BW` (β_w). À regrouper dans `commun/assemblages.js` (boulons, classes, γ_M2, γ_M3, β_w, f_y / f_u par nuance et épaisseur), avec tests de non-régression d'AS1 (classeur BE), de S1 et d'AN1.
- Unités : AN1 en daN / daN·m, AS1 en kN. AS2 calcule en N / mm en interne et affiche en daN / daN·m comme AN1 et S1 (convention du cahier).
- Import des résultats de Robot (efforts d'extrémité par combinaison) : **inexistant**, à créer (phase 4).

## 3. Catalogue initial des nœuds

Classement provisoire, **à compléter avec la liste des nœuds récurrents de l'utilisateur** (croquis ou captures : profil, attache, efforts dominants).

| Code | Nœud | Où il apparaît | Niveau | Méthode / références (à vérifier) |
|---|---|---|---|---|
| N-PS | Pied de montant ou de poteau sur platine chevillée | S1 (montant, T, U), A1 | AN1 (existant) | NF EN 1992-4, CBFEM d'AN1 |
| N-PP | Pied de poteau sur **prescellements** (tiges à tête, à crosse ou plaque d'ancrage, rondelles carrées soudées) | S1, A1, ossatures | 1 (phase 1) | NF EN 1993-1-8 §6.2.5, §6.2.6.12, §6.2.2(7) ; NF EN 1992-4 (cisaillement avec bras de levier, tête / plaque d'ancrage) ; NF EN 1992-1-1 §8.4 (crosse) |
| N-TV | Platine sur voile avec **tiges traversantes et contre-plaque** | S1 (console murale, L mural) | 1 (phase 2) | NF EN 1993-1-8 §3.6.1, §6.2.5 ; NF EN 1992-1-1 §6.7, §6.4 (poinçonnement) |
| N-OL | **Oreille de levage** | équipements, supports préfabriqués | 1 (phase 3) | NF EN 1993-1-8 §3.13, Tab. 3.9 et 3.10 ; soudures §4.5 ; coefficients de levage (statut « accessoire de levage » à vérifier) |
| N-AP | Platine d'about boulonnée poutre – poteau, faîtage, jarret (I / H) | A1, portique fermé | 1 (phase 4) | §6.2.4 (tronçon en T), §6.2.6, §6.2.7, §6.3, §5.2.2 |
| N-GC | Gousset de contreventement (cornières, UPN, plats, tubes) | A1, palées | 1 (non livré ; lot 8 reçu le 10/12/2026 ; rigidité axiale des attaches boulonnées livrée dans AS1 et A1 en v3.65, § 8.18) | AS1 existant + gousset (Whitmore, flambement du gousset), §3.10.2 |
| N-EC | Éclissage (couvre-joints d'âme et d'ailes) | poutres longues, traverses | 1 (**livré v3.50**, boulons non précontraints, § 8.14) | §3.6, §3.7, §3.8, §3.10.2 ; NF EN 1993-1-1 §6.2.3, §6.2.6 ; recommandations CNC2M N0175 §2.1 (5), §2.2 (1) et (6) |
| N-DC | Attache articulée de poutre : plat d'âme, cornières d'âme, platine d'about partielle, poutre grugée | pannes, solives, chevêtres | 1 (**livré v3.53**, effort tranchant seul, § 8.15 ; **v3.74** : poutre en U sur la semelle d'un poteau en U par un plat d'âme, § 8.19) | Tab. 3.4, §3.10.2, §4.5.3.2, éq. (6.32) ; NF EN 1993-1-1 §6.2.6 ; recommandations CNC2M N0175 §2.1 (5), §2.2 (1), §2.2 (4) et Tab. 6 ; CECM n°126 (à vérifier) |
| N-AU | Platine d'about sur **UPN**, cornière ou tube | S1 (consoles, traverses en UPN) | 2 (phase 5 ; lot 9 de notes reçu le 10/12/2026, § 8.19 ; **première configuration livrée en v3.66** : poutre UPN / UPE sur la semelle d'un poteau en I ou H ; **deuxième en v3.68** : continuité de poutre en U par platines d'about, gousset de débord ; **troisième en v3.69** : poutre en U sur la semelle d'un poteau en U, une file de boulons ; **quatrième en v3.70** : barre en U attachée âme contre âme sur une poutre en U, sans platine (moteur `commun/ame-ame.js`) ; **cinquième en v3.71** : barre en U attachée par ses ailes sur deux cornières soudées sur l'âme d'une poutre en U (moteur `commun/ailes-cornieres.js`) ; **sixième en v3.72** : éclissage d'âme d'une poutre en U (type « Éclissage », moteur `commun/eclissage.js`) ; restent cornière, tube) | Composantes de la norme côté poteau + modèle en plaques de la platine côté poutre (effort tranchant hors du centre de cisaillement : couple sur le groupe de boulons) |
| N-CS | **Console soudée** sur platine (murale ou au plafond) | S1 (console murale, suspente, L plafonnier) | 2 | Soudures §4.5 + platine (AN1 ou contre-plaque) |
| N-TM | Traverse sur montant (soudée ou boulonnée) | S1 (T, U, L, L mural) | 1 ou 2 selon profils | §4.5, §6.2.6 ; UPN : niveau 2. **Première configuration livrée en v3.73** : poutre en U soudée sur la semelle d'un poteau en U raidi ; **deuxième en v3.76** : poteau en I ou H raidi des deux côtés de son âme (§ 8.19) ; **troisième en v4.07** : poutre en I, H ou U sur tube carré ou rectangulaire, sans raidisseur (`commun/poutre-tube.js`, §7.5.2.1, Tab. 7.13 ; U : méthode FIP à vérifier) |
| N-JF | Attache de **jambe de force** (pied articulé, tête sur console) | S1 (console + jambe de force) | 1 | §3.6 (boulon unique : articulation déclarée), §3.10.2 |
| N-CR | **Crapaud** (pince-poutre) sur poutre existante | S1 (sabot, fixation sur charpente existante) | 2 | Règle à trancher (§ 6.3) : frottement §3.9 ou butée ; crapauds du commerce : valeurs du fabricant |
| N-SW | **Sandwich** avec contre-plaque autour d'une aile existante | S1 | 2 | Idem crapaud + flexion des plaques (tronçon en T), boulons §3.6 |
| N-SB | **Sabot** (S1) : platine sur aile de poutre existante | S1 (sabot gauche / droit) | 1 ou 2 | §6.2.6.4 (aile en flexion), boulons §3.6 |
| N-NX | Hors catalogue | — | 3 | Inventor Nastran (fichier `.nas` généré) ou logiciel dédié |

## 4. Architecture en trois niveaux

| Niveau | Cas | Méthode |
|---|---|---|
| **1. Courant standard** | Nœuds en I / H du bâtiment, pieds de poteaux, goussets, éclissages, cornières d'âme ; prescellements, tiges traversantes, oreilles de levage | Analytique : méthode des composantes NF EN 1993-1-8 + AN, NF EN 1992-4 / 1992-1-1 pour le béton |
| **2. Courant FIP hors Robot** | Platine d'about sur UPN / cornière / tube, console soudée, crapaud, sandwich | Composantes là où elles s'appliquent **et** modèle en plaques maison (extension de `commun/cbfem.js`), avec recoupement des deux méthodes et alerte si l'écart dépasse un seuil (à fixer, ex. 15 %) |
| **3. Complexe** | Géométrie libre, volumes, contact avec frottement, voile béton, imperfections, fatigue | Inventor Nastran : FIP Études génère le `.nas`, relit le `.f06` / `.pch`, vérifie boulons et soudures et rédige la note |

### 4.1 Niveau 2 : extensions nécessaires du modèle en plaques d'AN1

Le CBFEM d'AN1 modélise une **platine** (plaque MITC4 élasto-plastique), le **béton** (Winkler unilatéral), des **chevilles** (ressorts en traction seule), des **raidisseurs** (poutres de Timoshenko en T) et des **parois du profilé indéformables** (corps rigide). Pour le niveau 2 il faut, dans cet ordre :

1. **Contact plaque / plaque** unilatéral (platine sur aile, contre-plaque, crapaud) : réutiliser la logique du Winkler unilatéral avec une raideur de contact élevée et un frottement optionnel (μ, §3.9) ; glissant et articulation déclarée (tableau § 7.2).
2. **Boulons** : ressorts en traction seule (raideur §6.3, Tab. 6.11 : k₁₀ = 1,6·A_s/L_b, à vérifier) + cisaillement (raideur Tab. 6.11 k₁₁ / k₁₂) ; précontrainte optionnelle.
3. **Profil déformable** : parois du profil en plaques (âme et ailes d'un UPN, d'une cornière), nécessaire pour la torsion des sections dissymétriques. C'est l'extension la plus lourde : à faire après validation de 1 et 2 sur des cas symétriques.
4. **Charges appliquées sur une plaque ou un trou** (oreille, patte), sans barre fictive.
5. **Stabilisation** d'un modèle instable par un ressort de faible raideur dont la **réaction est affichée** (alerte si > 1 % de l'effort).

Critère : déformation plastique ε_pl ≤ 5 % (NF EN 1993-1-5 annexe C.8), même règle de taux « contrainte / déformation plastique » qu'AN1 (3.15).

### 4.2 Niveau 3 : Inventor Nastran

- Phase d'échange de fichiers seulement au départ : export `.nas` (CQUAD4 / CTRIA3, CHEXA / CTETRA si volumes, boulons CBUSH / CBAR, RBE2 / RBE3, un sous-cas par combinaison, non linéaire matériau, flambement), calcul manuel par l'utilisateur, import du `.f06` / `.pch`.
- **Cartes de contact et options non linéaires propres à Autodesk Nastran : à caler sur la version installée** à partir d'un petit modèle exemple fourni par l'utilisateur (plaque non linéaire, `.nas` + `.f06`).
- Couplage coque / volume : coque prolongée ou RBE3.
- Mode standard (plaques, mêmes critères que le niveau 2) par défaut ; mode expert (volumes, contact frottant, sous-modèle, imperfections, points chauds NF EN 1993-1-9 annexe B) activé volontairement, tracé dans la note, comparé automatiquement au mode standard.
- Lanceur local en ligne de commande seulement si le solveur l'accepte **et** si le service informatique est d'accord.

## 5. Module AS2 : organisation

### 5.1 Page et données

- Page `assemblages/` (code **AS2**), famille « Assemblages et ancrages » de l'accueil (relire `nom` / `sousTitre` de la famille, `commun/apps.js`).
- Données du projet dans `localStorage` `fip.as2` (déclarées dans `SUIVI.MODULES`) :
  - `types[]` : assemblages types (code du catalogue, paramètres, matériaux, boulons, soudures) ;
  - `groupes[]` : un type appliqué à une famille de nœuds (« tous les pieds de ST-03 ») ;
  - `noeuds[]` : nœud réel = source (S1 / CS / A1 / Robot), repère, combinaisons d'efforts, type affecté, résultat ;
  - envoi ponctuel `fip.as2.pre` (avec lien de retour), retour `fip.as2.retour[clé]` (taux, mode déterminant, S_j), comme S1 ↔ AN1.
- Identification : carte `IDENT.init` (n° de document, indice, repère) ; projet repris de l'accueil.

### 5.2 Saisie pensée pour le dessinateur (exigences de l'utilisateur)

- **Paramétrique** comme S1 : on choisit un type du catalogue et on renseigne ses paramètres, jamais d'opération par opération.
- **Symétrie native** (gauche / droite, haut / bas), **répétitions** de boulons, raidisseurs et goussets avec entraxes calculés et arrondis à 10 mm.
- **Paramètres pilotants** : changer le profil ou la platine met à jour pinces, entraxes et gorges ; la carte d'alertes signale ce qui ne passe plus.
- **Groupes** : un type appliqué à tous les nœuds d'une famille du cahier, vérifié nœud par nœud avec ses efforts, modifié une seule fois.
- Copie entre configurations ; vue 3D cotée et vues 2D cotées immédiates ; carte « Règles de conception et alertes » (pinces et entraxes §3.5, ductilité de la platine, accessibilité des boulons et des soudures, domaine du type).
- Saisie assistée par l'IA (description → paramètres) éventuellement plus tard, toujours avec contrôle visuel (vue 3D cotée, liste des hypothèses).

### 5.3 Efforts

- Sources : S1 (réactions et efforts d'extrémité par combinaison), A1 et futur portique fermé, **import Robot** (tableau des efforts d'extrémité des barres par combinaison, export Excel ou CSV de Robot).
- **Efforts concomitants** : chaque combinaison vérifiée avec ses propres N, V, M ; jamais de mélange de maxima de combinaisons différentes. La note retient la combinaison déterminante par vérification.
- Repères d'efforts explicites (axes de la barre, du nœud, de la platine), avec schéma, comme AN1 (axes de la platine, z sortant).
- Retour de la **raideur en rotation S_j** et de la classification (§5.2.2) vers le modèle global ; export d'un ressort d'extrémité vers Robot (`.str`, `commun/topo.js`).

### 5.4 Sorties

- Pas de note dans le module (règle du `CLAUDE.md`) : la note est produite par **RC – Rapport de calcul** (simplifiée / complète), avec chaque hypothèse de modélisation (contacts, μ, stabilisation).
- Cahier : taux et statut de chaque nœud dans la synthèse ; **porte du cahier d'exécution étendue** aux assemblages boulonnés et soudés.
- Plans : détails d'assemblage cotés (planches et DXF du cahier), mention « non valable pour exécution » en APS/APD.

## 6. Méthodes de calcul par nœud (premier niveau de détail)

### 6.1 Briques communes (`commun/assemblages.js`, créé en v3.23)

Existe : `ASM.BOULONS` (M8–M36), `CLASSES`, `GAMMA`, `BETA_W`, `acier(nuance, t)`, `limSoudure`, `boulon`, `classe`, `d0`, `alphaV`, `FvRd`, `FtRd`, `BpRd`, `interactionVT`, `FbRd`, `FpC`, `FsRd`, `bloc`, `dispositions` (N, mm). À ajouter au fil des phases : tronçon en T, soudures (`CBFEM.sigmaSoudure` à y déplacer), classes de surface (μ).

- **Boulons** (NF EN 1993-1-8 Tab. 3.4, à vérifier) : F_v,Rd = α_v·f_ub·A/γ_M2 ; F_t,Rd = k₂·f_ub·A_s/γ_M2 (k₂ = 0,9) ; F_b,Rd = k₁·α_b·f_u·d·t/γ_M2 ; B_p,Rd = 0,6·π·d_m·t_p·f_u/γ_M2 ; interaction F_v,Ed/F_v,Rd + F_t,Ed/(1,4·F_t,Rd) ≤ 1. Réutiliser ce qu'AS1 a déjà codé et validé plutôt que de le réécrire (voir § 2).
- **Pinces et entraxes** Tab. 3.3 ; trous surdimensionnés.
- **Résistance au glissement** §3.9 : F_s,Rd = k_s·n·μ·F_p,C/γ_M3, F_p,C = 0,7·f_ub·A_s ; classes de surface (μ) Tab. 3.7.
- **Cisaillement de bloc** §3.10.2 ; cornières attachées par une aile §3.10.3.
- **Soudures** §4.5 (méthode directionnelle, déjà codée dans AN1 : `CBFEM.sigmaSoudure`) ; notes de soudure des plans (3.17) cohérentes avec les gorges calculées.
- **Tronçon en T** §6.2.4 Tab. 6.2 (modes 1, 2, 3, avec et sans effet de levier), longueurs efficaces Tab. 6.4 à 6.6 ; c = t·√(f_y/(3·f_jd·γ_M0)) en compression sur béton (§6.2.5).

### 6.2 Phase 1 – Prescellements (extension d'AN1)

> **Révision v3.27 (02/12/2026)** : méthode alignée sur la pratique française indiquée par l'utilisateur (tiges droites à plaque d'ancrage carrée, platine de préscellement avec bêche ; les crosses sont peu employées) et sur les **recommandations CNC2M (avril 2015), §6**, lues en entier ; contrôle sur les extraits fournis des NF EN 1993-1-8 (§6.2) et NF EN 1992-4 (§6.2.2 à §7.2.3). Partie acier : CNC2M (β_anc = 0,85 ; Tab. 19 ; Fig. 14 platine sur mortier à trous normaux, Fig. 15 trous surdimensionnés et rondelles soudées avec F_t,éq = F_v·(e/d)·5π/6, Fig. 16 platine de préscellement) ; béton : NF EN 1992-4. Le bras de levier de la NF EN 1992-4 ne sert plus que pour une platine sur cales ou écrous (option). Schéma de pose et vue 3D propres aux tiges. **Règle générale retenue par l'utilisateur : on applique l'annexe nationale** (γ_M3 = 1,1 appliqué à S1 en v3.27). Restent sans texte de référence : la rondelle soudée elle-même et la bêche (méthodes à valider sur des notes) ; non contrôlés : Tab. 3.4, §3.6.1 et Tab. 6.11 de la NF EN 1993-1-8 (hors de l'extrait), M⁰_Rk,s et k_8 (valeurs d'ETE). Constats pour la suite : L_b* du Tab. 6.2 = 8,8·m³·A_s·n_b/(Σl_eff,1·t_f³) (facteur n_b à ne pas oublier en phase 4) ; §6.2.8 et Tab. 6.7 (pieds de poteaux encastrés) relevés ; la règle h'_ef (§7.2.1.4 (8)) n'est pas appliquée aux chevilles HAS et HST4 : c'est un affinement favorable (le texte dit que le calcul sans elle est prudent), AN1 est donc du côté de la sécurité ; gain chiffré le 02/12/2026 : cône × 1,05 à × 1,8 avec trois ou quatre bords proches, plafonné par la rupture combinée des scellements chimiques ; à appliquer sur décision de l'utilisateur.

> **Phase 1 livrée en v3.24 (première version, à qualifier davantage)** : famille « Tige d'ancrage préscellée » dans AN1 (`commun/prescellements.js`, objet `PRESC`, branchée dans `CHEV.verifier` par le drapeau `coule`). Livré : acier (NF EN 1992-4 et 1993-1-8), cône avec h'_ef, extraction sous tête ou plaque, éclatement latéral, crosse par adhérence, flexion de la tige (bras de levier), règle §6.2.2 (7), pression diamétrale, frottement, rondelle soudée (méthode FIP : mécanisme conique, à valider), bêche (mécanique de Lescouarc'h, résistances Eurocode), critère d'articulation de l'AN 5.2.1 (2), recoupement informatif Lescouarc'h / CM66, raideur des tiges pour le CBFEM. Qualifié sur le cas P1 (notes Eurocode et CM66 d'un même pied) : manuel, chapitre AN1. **Reste à faire** : vérifier sur les textes les paragraphes des NF EN 1992-4, 1992-1-1 et 1993-1-8 (extraits à fournir, ainsi que les recommandations CNC2M pour les ronds lisses et les crosses) ; deux cas de qualification (quatre tiges avec rondelles soudées en soulèvement, tige à crosse) ; tronçon en T de la platine en platine rigide ; séisme ; dessin de la tige (plaque, crosse) dans le schéma et la vue 3D ; pages 110 à 119 du livre de Lescouarc'h absentes du PDF fourni ; règle absente pour les chevilles : h'_ef (§7.2.1.4 (8)) n'est appliquée qu'aux tiges préscellées.

Nouveau « type d'ancrage » d'AN1, analytique, sans ETE :

- **Données** : tige (diamètre, classe ou nuance, longueur d'ancrage), extrémité (tête, plaque d'ancrage, crosse), rondelle carrée soudée sur la platine (côté, épaisseur, gorge), épaisseur de calage ou de mortier et jeu dans le trou de la platine, béton (repris d'AN1).
- **Vérifications** :
  - tiges en traction : §6.2.6.12 (F_t,Rd) ;
  - tiges en cisaillement : §6.2.2(7), F_vb,Rd = α_bc·f_ub·A_s/γ_M2, α_bc = 0,44 − 0,0003·f_yb ; ou frottement sous la platine C_f,d·N_c,Ed (§6.2.2(6)) ;
  - **flexion des tiges avec jeu ou calage** : cisaillement avec bras de levier (NF EN 1992-4, M_Rk,s = M⁰_Rk,s·(1 − N_Ed/N_Rd,s), M⁰_Rk,s = 1,2·W_el·f_uk, bras de levier selon l'épaisseur de calage) ;
  - **rondelle soudée** : flexion de la rondelle au soulèvement (plaque appuyée sur ses bords, chargée par la tige) et ses soudures (§4.5) ;
  - ancrage dans le béton : tige à tête ou plaque d'ancrage par la NF EN 1992-4 (rupture du cône, extraction, éclatement : moteur `commun/chevilles.js` d'AN1 avec les données géométriques de la tête au lieu de l'ETE) ; tige à crosse par adhérence NF EN 1992-1-1 §8.4 (l_bd) ;
  - compression de la platine sur le mortier et le béton : §6.2.5 (f_jd), déjà dans AN1.
- **Référence de recoupement** : logiciel du CTICM pour les pieds de poteaux et prescellements, ou calcul manuel publié ; deux ou trois cas à fournir par l'utilisateur.
- **Pratique FIP et limites de Robot (utilisateur, 01/12/2026)** :
  - Robot ne permet pas de modéliser la platine de prescellement ni de raidir un pied de poteau ; les raidisseurs deviennent nécessaires quand les critères de Lescouarc'h (« Les pieds de poteaux articulés », CTICM) ne sont pas respectés : longueur de platine supérieure à 300 mm, critère sur N et la rotation (déplacement angulaire). Le BE fait donc **une première passe à l'Eurocode puis une seconde aux règles CM66** (méthode de Lescouarc'h dans Robot). AN1 devra couvrir le pied raidi (le CBFEM d'AN1 sait déjà raidir une platine) et proposer la vérification selon Lescouarc'h / CM66 au moins comme **recoupement informatif** (règles retirées : à trancher avec l'utilisateur).
  - **Critère d'articulation normatif** : la NF EN 1993-1-8/NA, clause 5.2.1(2), reprend le critère de Lescouarc'h. Pied sous effort normal seul considéré articulé si h_p ≤ 300 mm (longueur hors tout de la platine), ou si simultanément 300 ≤ h_p ≤ 600 mm, θ·h_p ≤ 3 mm et N_Ed·θ·h_c ≤ 1,5·10⁶ N·mm (θ : rotation locale du pied, N_Ed : effort normal, sous charges non pondérées ; h_c : hauteur de la section du poteau). **Décision du 01/12/2026** : ce critère est vérifié dans AN1 comme une vérification à part entière (carte « Règles de conception et alertes », θ repris du modèle A1 / S1 ou saisi) ; les formules de Lescouarc'h / CM66 ne sont qu'un **recoupement informatif**. La **bêche** est traitée dès la phase 1.
  - **Non vérifiés par Robot**, à intégrer : la **flexion des tiges** (jeu, calage) et la **rondelle soudée sur la platine** (flexion et soudures), en particulier en soulèvement sous le vent.
  - Note Robot Eurocode reçue : le béton y est vérifié selon le guide CEB « Design of fastenings in concrete » (γ_Mc = 2,16, adhérence NF EN 1992-1-1 §8.4.2, F_t,Rd,s = min(0,85·0,9·f_ub·A_s/γ_M2 ; f_yb·A_s/γ_Ms)), et non selon la NF EN 1992-4 : écarts attendus avec AN1, à documenter au manuel.
- **Numéros de paragraphe à vérifier** sur les éditions en vigueur.

### 6.3 Phase 2 – Tiges traversantes avec contre-plaque sur voile

Ce ne sont pas des chevilles : la NF EN 1992-4 ne s'applique pas telle quelle. Nouveau mode d'AN1 :

- compression de la platine sur le béton (§6.2.5, f_jd) ;
- tiges en traction et en cisaillement (§3.6.1) ;
- pression localisée sous la contre-plaque (NF EN 1992-1-1 §6.7) ;
- contre-plaque en flexion (tronçon en T) ;
- voile : flexion locale, effort tranchant, poinçonnement (NF EN 1992-1-1 §6.4) — épaisseur et ferraillage du voile à saisir, sinon alerte « voile à vérifier par le BET béton ».

### 6.4 Phase 3 – Oreille de levage

- Géométrie type A / B : §3.13, Tab. 3.9 ; axe : Tab. 3.10 (cisaillement, flexion, pression diamétrale, axe démontable §3.13.2) ;
- soudures de l'oreille sur la paroi (§4.5) et paroi porteuse (flexion locale) ;
- coefficients dynamique et de levage, angle des élingues : **statut de la pièce à trancher** (élément de structure ou accessoire de levage au sens de la Directive Machines : coefficients et épreuves différents).

### 6.5 Crapauds et sandwichs – règle à confirmer avec l'utilisateur

S1 applique déjà l'option A pour le crapaud « maison » (F_s,Rd = μ·(F_p,C − 0,8·T)/γ_M3, k_s = 1, n = 1) et vérifie les boulons du sandwich en cisaillement et traction. AS2 complète la flexion des plaques et la vérification du profil existant ; la règle reste à confirmer :

- **Option A (frottement)** : boulons précontraints, résistance au glissement §3.9 avec μ selon la classe de surface ; exige une précontrainte contrôlée à la pose.
- **Option B (butée mécanique, sans frottement)** : plus prudent, l'effort parallèle à l'aile passe par butée (cale soudée, talon) ; à défaut, le crapaud ne reprend que des efforts perpendiculaires.
- Crapauds du commerce : valeurs d'agrément du fabricant (non publiées dans le dépôt).

## 7. Interface et liaisons

### 7.1 Liens entre modules

S1 / CS → AS2 (nœuds des supports types, efforts de toutes les configurations) avec retour du taux ; A1 → AS2 ; AS2 → AN1 pour les pieds et platines chevillées (AN1 reste maître des chevilles) ; AS2 → RC (note) ; AS2 → CS (porte du cahier d'exécution, détails cotés) ; AS2 → Robot (S_j).

### 7.2 Liaisons explicites (niveaux 2 et 3), sans soudure fictive

| Type | Comportement | Usage |
|---|---|---|
| Contact sans pénétration | Compression seule, décollement possible, frottement optionnel (μ, §3.9) | Platine sur semelle, contre-plaque sur béton, crapaud |
| Solidaire (collé) | Surfaces liées | Petite surface réellement solidaire |
| Glissant | Sans pénétration et sans frottement | Appuis glissants, cale PTFE |
| Articulation explicite | Rotation libérée, déclarée | Boulon unique, axe d'oreille de levage |

Chaque hypothèse (contact, μ, stabilisation) figure dans la note et dans la carte d'alertes.

## 8. Qualification

- Chaque type est comparé à une référence **avant usage** : calcul manuel, exemple publié, note Robot ou IDEA anonymisée ; résultats et écarts au manuel (chapitre AS2), sur le modèle de la qualification d'AN1.
- Tests en direct dans `manuel/index.html` (`tests()`) pour chaque type livré.
- Analyse des logiciels tiers **en boîte noire uniquement** (comparaison des notes et du comportement) ; documentation publique des éditeurs citée sans reprise de textes, d'interfaces ou de bases ; pas de décompilation.
- Notes, modèles et fichiers clients hors dépôt ; seules des valeurs anonymisées vont dans les tests.

### 8.1 Notes Robot à fournir (niveau 1)

Le module d'assemblages de Robot couvre les nœuds en I / H du bâtiment : ces notes qualifient le **niveau 1**. Pour chaque type, **deux cas** si possible (l'un gouverné par les boulons, l'autre par la platine ou le poteau), note **complète** (valeurs intermédiaires de chaque composante), anonymisée, avec les efforts appliqués :

1. platine d'about poutre – poteau encastrée (boulons en traction, 2 ou 4 rangées) ;
2. pied de poteau encastré et pied articulé sur tiges ;
3. gousset de contreventement (cornière ou UPN) ;
4. éclissage de poutre ;
5. double cornière d'âme (articulation poutre – poutre ou poutre – poteau) ;
6. faîtage par platines d'about.

Pour le niveau 2 (UPN, crapaud, sandwich, console soudée), Robot ne s'applique pas : notes IDEA anonymisées ou calculs manuels.

**Notes reçues** (01/12/2026, conservées hors dépôt ; seules des valeurs anonymisées iront dans les tests) : pied de poteau articulé sur deux tiges avec plaque d'ancrage, rondelle et bêche, calculé à l'Eurocode et aux règles CM66 (Lescouarc'h) ; faîtage par platines d'about boulonnées (note complète et note simplifiée) ; jarret traverse – poteau par platine d'about (note complète). L'utilisateur fournira d'autres notes au fur et à mesure, y compris IDEA StatiCa. L'aide en ligne publique de Robot (assemblages) sert de référence fonctionnelle (types de nœuds, vérifications listées) ; l'interface d'AS2 suit les conventions de FIP Études, sans reprise de l'interface ni des textes de Robot.

### 8.2 Notes IDEA StatiCa reçues (03/12/2026) et premiers résultats

Lot « partie 1 » : 52 assemblages modèles du logiciel (valeurs par défaut, profilés en I et H, S355, boulons M16 8.8, un cas de charge), notes complètes et fichiers IFC, conservés hors dépôt (dépôt privé à créer). Classement : soudé avec raidisseurs (5), platine d'about (10), platine d'about avec jarret (7), plat d'âme (9), cornières (12), tronçon en T rapporté (3), éclisses (4), divers. Les IFC donnent la géométrie (platines, boulons, soudures), les notes donnent l'effort de chaque boulon et les formules unitaires. Le fichier projet du logiciel (format propriétaire) n'est pas exploité. Pas de pied de poteau dans ce lot ; pas de profilés en U (niveau 2, cas dédiés à fournir).

**Page AS2 et extensions, v3.29** : page `assemblages/` (catalogue, saisie paramétrique, fonctions de dessinateur : disposition automatique, symétrie, ajustement de la platine, gorges, arrondi ; combinaisons à efforts concomitants ; vue 3D avec taux des boulons, vues 2D cotées, règles de conception, détail des rangées, voilement des parois ; données `fip.as2` dans le projet). Organisation fonctionnelle voisine de celle des logiciels d'assemblages (modèle 3D, paramètres, vérifications), dans la charte de FIP Études, sans reprise d'interface ni de textes. Moteur : jarret à semelle, deux poutres (β), indicateur élastique. Qualification sur huit notes : sans jarret, composantes du côté de la sécurité (+1 à +16 %) ; **avec jarret, taux du moment résistant inférieur de 1 à 21 % à celui du calcul en plaques** (redistribution plastique), l'indicateur élastique restant plus sévère : à trancher avec l'utilisateur (critère retenu avec jarret). **Voilement** : contrôles analytiques des parois seulement ; le facteur critique d'ensemble (analyse de flambement linéaire) demande le modèle en plaques du niveau 2 : rigidité géométrique à ajouter au moteur MITC4 de `commun/cbfem.js`, parois du profil déformables (§ 4.1, points 3 et 5). **Reste à faire** : liaisons S1 / CS / A1 → AS2 et AS2 → RC, renvoi du taux au cahier, goussets de platine sans semelle (notes CON21, CON47), contre-plaques (CON45), platine articulée (CON10, CON26), poteau sur poutre (CON34 à CON36), effort normal, S_j.

**Platine d'about (N-AP), v3.28** : moteur `commun/platine-about.js` (`PLAB`), méthode des composantes, qualifié sur trois cas (poutre sur semelle de poteau raidi, sans jarret) : taux 3 à 16 % au-dessus de celui des boulons du calcul en plaques (côté sécurité). **Reste à faire pour N-AP** : page AS2 (saisie paramétrique, schémas, alertes, note par RC), jarret, deux poutres de part et d'autre, contre-plaques, poteau sur poutre, platines courtes articulées (cisaillement seul), effort normal, rigidité S_j (§6.3 à fournir), poteau non raidi (cas à fournir), variantes de boulons et de nuances.

### 8.3 Second lot de notes IDEA StatiCa (03/12/2026) : poutre sur l'âme du poteau

Lot « export 2 » : 32 assemblages modèles (notes complètes, 1 206 pages, et IFC ; mêmes conventions que le premier lot : S355, M16 8.8, un cas de charge ; numérotation CON1 à CON32 propre à ce lot, à ne pas confondre avec le premier). Dans 31 cas le poteau est tourné de 90° : **la poutre s'attache sur l'âme du poteau** (axe faible) ; un cas à deux poutres. Types : soudé avec raidisseurs (3), platine d'about (5), platine d'about avec jarret ou gousset (4), plat d'âme (5), cornières (10), tronçon rapporté (2), éclisses et divers (3).

Conséquence pour le module : l'âme du poteau fléchie hors de son plan **n'est pas une composante de la NF EN 1993-1-8** (Tab. 6.1 : aucune ligne). Ces nœuds relèvent donc soit d'une méthode par lignes de rupture de l'âme (littérature, à documenter et à qualifier), soit du niveau 2 (modèle en plaques). Les attaches articulées (cornières, plat d'âme) sur l'âme restent du niveau 1 (boulons, pression diamétrale, bloc). Ce lot servira à qualifier ces deux voies. Conservé hors dépôt, comme le premier.

**Rigidité (demande de l'utilisateur du 03/12/2026 ; notes de rigidité reçues le 09/12/2026 et S_j du type poutre – poteau livrée en v3.54, § 8.16)** : les notes actuelles sont du type « contrainte, déformation ». Pour qualifier la rigidité en rotation S_j et la classification (§5.2.2, §6.3), l'utilisateur relancera les mêmes modèles avec le type d'analyse « rigidité » du logiciel (seul le type d'étude change). Côté FIP Études : coefficients k_i du Tab. 6.11 et S_j = E·z²/(μ·Σ1/k_i) **vérifiés sur le texte en v3.30** (extrait des pages 86 à 94 : §6.3, Tab. 6.8 à 6.12, §6.4 ; k_3 reste fini pour une attache boulonnée raidie), puis renvoi de S_j vers le modèle global (S1, A1) et l'export Robot. L'indicateur élastique de la platine d'about (v3.29) utilise déjà ces coefficients, de mémoire.

### 8.4 Décisions et liaison S1 (v3.30, 03/12/2026)

- **Critère avec jarret** (décision de l'utilisateur : « on ne va pas prendre le moins sévère ») : le taux retient le plus élevé du moment résistant (§6.2.7.2) et de la répartition élastique des efforts entre rangées. Constat : avec le k_3 du Tab. 6.11 (fini près d'un raidisseur), la répartition élastique est elle-même moins sévère que le calcul en plaques avec jarret ; l'enveloppe avec la variante « raidisseur rigide » (k_3 = ∞ pour la rangée voisine) le dépasse de 7 à 23 % sur les trois cas. À recouper sur des cas sans raidisseur. **Enveloppe validée par l'utilisateur le 03/12/2026.**
- **Calcul en plaques de comparaison** (partie théorique des notes) : matériau élasto-plastique parfait, déformation plastique limite de 5 % (NF EN 1993-1-5 annexe C), boulons et soudures vérifiés par les formules de la NF EN 1993-1-8, boulon à loi bilinéaire ; le taux des boulons y est donc un critère « premier boulon à sa résistance de calcul » après redistribution par la plastification des plaques seulement.
- **Liaison S1 → AS2 → S1 livrée** : `ASM.LIEN` (`fip.as2.pre`, `fip.as2.retour[clé]`) ; S1 envoie les nœuds poutre – poteau en I ou H (poutre sur la semelle du montant) avec les combinaisons extrêmes à efforts concomitants ; AS2 renvoie le taux et restitue la saisie du nœud. Effort normal, efforts hors plan et torsion : transmis, affichés, signalés « non couverts ». Moment négatif traité (géométrie retournée).
- **Restent à relier** : cahier de supportage (porte du cahier d'exécution), A1, rapport RC ; consoles en UPN (type N-AU) ; poutre sur l'âme du poteau (lot 2) ; rigidité S_j vers S1 (option « platine semi-rigide »).

### 8.5 Troisième lot de notes IDEA StatiCa (03/12/2026) : têtes de poteau

Lot « export 3 » : 18 assemblages modèles (notes complètes, 578 pages, et 18 IFC ; S355, M16 8.8, un cas de charge ; numérotation CON1 à CON18 propre à ce lot). Conservé hors dépôt, comme les deux premiers. Deux familles :

| Famille | Cas | Attache | Efforts | Taux des boulons de la note |
|---|---|---|---|---|
| **Poteau sous poutre continue** (la poutre file, le poteau s'arrête dessous, comprimé) | CON1 | soudée, raidisseurs d'âme de la poutre | M = 50 kN·m | — (soudures 98 %) |
| | CON2 | platine de tête soudée | M = 30 | — |
| | CON3 | platine de tête élargie boulonnée sous la semelle, goussets, nervures, 6 raidisseurs | M = 90 | 13 % |
| | CON4 | platine de tête boulonnée sous la semelle, raidisseurs | M = 80 | 11 % |
| | CON10, 11, 12 | articulées : tronçon et plat, plat d'âme, cornières | V seul | 48 %, 3 %, 27 % |
| **Deux poutres de part et d'autre de l'âme du poteau**, en tête de poteau (platine de tête) | CON5, 6 | soudées | M = 60 ; 65 | — |
| | CON7 | platines d'about face à face, boulons traversant l'âme du poteau | M = 25 de chaque côté | 83 % |
| | CON8 | idem avec jarrets | M = 80 | 84 % |
| | CON9 | plats d'âme et semelles soudées | M = 70 | 11 % |
| | CON13 | platines d'about partielles (articulées) | V seul | 40 % |
| | CON14, 15 | plats d'âme | V seul | 51 %, 49 % |
| | CON16, 17, 18 | cornières | V seul | 54 %, 43 %, 47 % |

Conséquences pour le module :
- **CON7 et CON8** : les moments s'équilibrent à travers l'âme du poteau, qui n'est pas fléchie ; l'assemblage se calcule comme une **continuité de poutre par platines d'about** (Tab. 6.10 : platine fléchie de chaque côté et boulons ; pas de composante du poteau). C'est le moteur actuel sans les composantes du poteau : type « faîtage / continuité » du catalogue, **livré en v3.31** (§ 8.6) et qualifié sur ces deux cas et sur la note Robot de faîtage (le premier lot IDEA ne contient aucun assemblage poutre – poutre, contrairement à ce qui avait été noté ici).
- **Poteau sous poutre** (CON1 à CON4) : c'est le support en T de S1 (traverse filante sur le montant), aujourd'hui « non couvert » par la liaison S1 → AS2. Composantes : âme de la poutre comprimée transversalement avec ou sans raidisseurs (§6.2.6.2 appliqué à la poutre), platine de tête, boulons peu sollicités (compression dominante).
- **Attaches articulées** (CON10 à CON18, et celles du lot 2) : boulons, pression diamétrale, cisaillement de bloc du socle ; type N-DC du catalogue.

### 8.6 Faîtage / continuité de poutre (v3.31, 03/12/2026)

Second type du catalogue AS2 : deux platines d'about identiques boulonnées face à face (`PLAB.calculer({continu: true, inter})`), pente des versants, jarret, âme de poteau traversée facultative, rigidité S_j,ini (Tab. 6.10 : k_5 gauche, k_5 droit, k_10).

| Cas | Source | Référence | FIP | Rapport |
|---|---|---|---|---|
| N-CP 1 | note Robot de faîtage (HEA 240 S235, platines de 20 mm, 3 rangées M16 10.9) | M_j,Rd = 5 574 daN·m, taux 1,24 ; V_j,Rd = 21 121 daN ; S_j,ini = 3 775 507 daN·m/rad | M_j,Rd = 5 767 ; taux retenu 1,23 ; V_Rd = 20 138 ; S_j,ini = 3 473 913 (3 802 549 avec L_b = 54 mm) | +3,5 % ; 0,99 ; 0,95 ; 0,92 (1,007) |
| N-CP 2 | IDEA lot 3, CON7 | boulons 82,7 % | moment résistant 0,76 ; élastique 0,88 ; retenu 0,88 | 1,07 |
| N-CP 3 | IDEA lot 3, CON8 (jarrets comprimés) | boulons 83,5 % | moment résistant 0,95 ; élastique 0,68 ; retenu 0,95 | 1,14 |

**Décisions de l'utilisateur (03/12/2026)** : les quatre points ci-dessous sont validés, et pour les sous-groupes de rangées c'est la lecture de Robot qui est retenue (v3.33 : la plus petite des deux lectures, donc jamais moins sévère que le Tab. 6.6 pris à la lettre). N-CP 1 après v3.33 : M_j,Rd = 5 595 daN·m (+0,4 %), taux 1,24.

Points décidés dans le code en v3.31 :
- **Critère élastique étendu à la continuité** (décision « ne pas prendre le moins sévère » de la v3.30) : sur CON7 le moment résistant seul donne 0,92 du taux des boulons d'IDEA.
- **Sous-groupes de rangées** : Robot additionne, pour un sous-groupe, les longueurs efficaces calculées dans le groupe complet (rangée 2 comptée comme rangée intérieure) ; FIP applique le Tab. 6.6 au sous-groupe (rangée 2 = rangée d'extrémité). D'où +3,5 % sur M_j,Rd. La lecture de Robot est plus sévère ; l'adopter toucherait aussi le type poutre – poteau.
- **Longueur des boulons L_b** : Robot ne compte pas les rondelles ; FIP garde 8 mm forfaitaires (définition du Tab. 6.11), d'où −8 % sur S_j,ini.
- **Effort tranchant** (les deux types) : interaction traction – cisaillement par rangée avec l'effort sous M_Ed, comme Robot, à la place du 0,4/1,4 forfaitaire en moitié haute.
- **Jarret de faîtage en zone tendue** : négligé (prudent), non qualifié : une note Robot ou IDEA de faîtage avec jarret sous charges descendantes est à fournir.

À faire ensuite : envoi des faîtages depuis A1 et S1 (ASM.LIEN), effort normal (N_Ed > 5 % N_pl,Rd), ~~S_j du type poutre – poteau (k_1, k_2)~~ (livrée en v3.54, § 8.16), retour de S_j vers le modèle global.

### 8.7 Poteau sous poutre – tête de poteau (v3.35, 07/12/2026)

Troisième type du catalogue AS2 (`PLAB.tete`) : platine de tête soudée au poteau, boulonnée sous la semelle inférieure d'une poutre continue, **âme du poteau dans le plan de la poutre**. Moteur de la platine d'about avec les rôles de la norme inversés (poteau = barre attachée, poutre = barre support) ; effort normal et moment du poteau par l'équilibre d'un effort par côté, tendu (somme des F_tr,Rd des rangées du côté) ou comprimé (min de la semelle du poteau comprimée et de l'âme de la poutre en compression transversale, raidisseurs compris, k_wc selon le moment de la poutre sur l'appui), sur le modèle du Tab. 6.7 des pieds de poteau (**à vérifier** sur le texte) ; panneau d'âme de la poutre (V_wp,Ed = |M|/z + |N|/2, prudent) ; soudures du poteau (contact non compté) ; boulons au cisaillement.

| Cas | Source | Référence | FIP | Lecture |
|---|---|---|---|---|
| N-TP 1 | IDEA lot 1, CON34 (HEA 200 sous IPE 220, platine 340 × 200 × 10, 4 M16 8.8, raidisseurs, N = −300 kN) | pas de plastification ; boulons 19 % ; soudures des semelles 64 % | taux 0,48 (panneau d'âme de la poutre) ; boulons 0 ; soudures 46 % | boulons : glissement de la platine (non compté) ; **soudures : FIP moins sévère, point ouvert** |
| N-TP 2 | IDEA lot 9, CON6 (poteau UE 240 sous poutre UE 240, platine de tête 12 × 90 × 480, 4 M16 8.8 en une file, goussets 5 × 105 × 160, raidisseurs de 10 mm, N = −120 kN, poutre à 90 kN·m) | soudures des goussets 98,5 % (goussets plastifiés à 1,0 %) ; boulons 43,2 % (cisaillement 24,1 kN, traction 16,0 kN) ; platine 0,0 % | taux 0,77 (goussets, lecture « console ») ; cordons des goussets 74 % et 49 % ; boulons 1 % dans le taux, 21,8 kN de cisaillement de compatibilité hors taux | **FIP moins sévère (0,78)** : la note compte la déformation imposée par la poutre fléchie, FIP la traite hors taux (alertes) ; point soumis en v3.75, **validé le 14/12/2026** |

Les autres têtes de poteau des lots IDEA sont hors domaine : lot 3 CON3 et CON4 (poteau tourné de 90°, âme en travers de la poutre, CON3 avec élargisseurs et nervures), lot 1 CON36 (âme prolongée par des plats), CON37 à CON41 (tronçons, cornières, plats). **Aucune note avec moment du poteau** : le moment est couvert par le moteur poutre – poteau qualifié (N-AP) ; une note de comparaison avec N + M sur le poteau est à demander.

À faire ensuite : poteau tourné de 90° ; liaison avec le support en T de S1 (traverse filante sur le montant) ; décision sur les soudures en compression (contrainte moyenne ou pointe du calcul en plaques) ; isovaleurs (contrainte, déformée, déformation plastique) par le modèle en plaques d'AN1, dans la page et dans RC.

### 8.8 Isovaleurs de la platine – modèle en plaques (v3.36, 07/12/2026)

Demande de l'utilisateur : afficher, comme un logiciel d'assemblages en plaques et comme AN1, les isovaleurs (contrainte, déformée, déformation plastique…) dans l'interface et dans les notes. Première étape (niveau 2, §4.1, point 1 simplifié) : `PLAB.ef` construit le modèle CBFEM d'AN1 de la platine des trois types N-AP (barre attachée indéformable, contact unilatéral sur la semelle en vis-à-vis limité à sa largeur — `commun/cbfem.js` accepte désormais k_c(x, y) —, boulons en traction seule) ; affichage commun `commun/isovaleurs.js` (carte 2D, légende, maillage 3D coloré et déformé). Indicatif, hors taux ; alerte si ε_pl > 5 % ou boulon > F_t,Rd.

Comparaison aux notes du lot 1 sans recalage (manuel, chapitre AS2) : boulon le plus tendu −25 % à +22 % sur six platines d'about (N-AP 1, 2, 3, 4, 6, 8), ε_pl 0,04 à 0,17 % contre 0,1 % ; tête de poteau comprimée (N-TP 1) : contrainte de platine 9 contre 132 N/mm² (semelle de la poutre supposée rigide). **Suite** : semelle en vis-à-vis en plaque (contact plaque / plaque, §4.1 point 1 complet) ; raidisseurs du poteau ; isovaleurs dans la note RC (liaison AS2 → RC `fip.rc.as2` à créer, comme `fip.rc.as1`) ; adoption de `commun/isovaleurs.js` par AN1 (session ancrages).

### 8.9 Vues et saisie par barre (v3.38 – v3.39, 07/12/2026)

Demandes de l'utilisateur (capture des isovaleurs 3D) : (1) propager les valeurs aux autres pièces (poutre, raidisseurs…) ; (2) sélectionner une pièce dans la 3D pour la voir seule ; (3) saisir, comme AN1, le torseur de chaque barre (toutes les barres, ou seulement les barres chargées avec une barre d'appui, « charges en équilibre » décochée) ou importer les efforts de S1, pour calculer un assemblage sans dépendre d'une structure du projet, et le voir en 3D ; (4) SCU et vue en perspective dans le rapport, comme S1 ; (5) bouton « efforts boulons » en 3D et 2D.

- v3.38 (affichage) : SCU (couleurs de S1) et repères locaux des barres en 3D, SCU de chaque vue 2D et de la carte des isovaleurs, efforts boulons (T et V par boulon) en 3D et 2D, masquage / sélection (clic) / isolement (double-clic) des pièces, vue en perspective à l'impression.
- v3.39 : `ASM.TORS` (barres et repères locaux de chaque type de nœud, bilan au nœud, réactions de la barre d'appui, efforts de l'assemblage déduits, k_wc du poteau) ; mode « Torseurs par barre » de la carte Efforts, case « Charges en équilibre » (déséquilibre affiché) ; flèches des torseurs en 3D ; barres et raidisseurs colorés en théorie des poutres (indicatif) avec la platine en plaques.
- Reste : modèle en plaques de tout le nœud (poutre, poteau, raidisseurs en coques : niveau 2, § 4.1) à la place de la théorie des poutres ; sections reconstituées soudées (PRS) : **livrées en v3.42** (`ASM.sectionPRS`, s = √2·a, A_vz = h_w·t_w, classe du Tab. 5.2 ; soudures âme – semelles de la PRS non vérifiées).

### 8.10 Quatrième lot de notes IDEA StatiCa (09/12/2026) : deux poutres de part et d'autre de l'âme du poteau (v3.46)

Lot « export 4 » : 15 assemblages modèles (notes complètes, 747 pages, et IFC ; S355, M16 8.8, un cas de charge en équilibre ; numérotation CON1 à CON15 propre au lot). Dans les 15 cas un poteau continu (HEA 200 ou HEB 180) est tourné de 90° et **deux poutres identiques (IPE 220 ou IPE 360) s'attachent de part et d'autre de son âme**, avec les mêmes efforts des deux côtés : le moment passe d'une poutre à l'autre, l'âme du poteau ne reprend que la somme des efforts tranchants. Conservé hors dépôt.

| Famille | Cas | Taux de la note | Position dans AS2 |
|---|---|---|---|
| Soudé, raidisseurs dans l'axe des semelles | CON1 | soudures 74 % | hors catalogue (attache soudée) |
| Tronçons soudés sur l'âme + continuité par platines d'about | CON2 | boulons 81 % | **N-CP 7** (continuité sans âme entre les platines) |
| Platines d'about boulonnées à travers l'âme | CON3, CON4 (débordantes), CON11 (partielles, V seul) | 81 %, 55 %, 38 % | **N-CP 4, 5, 8** (`inter` = 6,5 mm) |
| Idem avec jarret en zone comprimée | CON5 | 81 % | **N-CP 6** |
| Idem avec goussets raidissant les débords (deux rangées par débord) | CON6 | 77 % | hors domaine : débord raidi |
| Plats d'âme, semelles soudées ou éclissées | CON7, CON8 | 2 %, 43 % | hors catalogue |
| Plat d'âme seul (articulation) | CON12 | 75 % | hors catalogue (niveau 1 : boulons, pression diamétrale, bloc) |
| Cornières ou tés d'âme, avec ou sans cornières de semelles | CON9, CON10, CON13, CON14, CON15 | 49 % à 69 % | hors catalogue |

Recoupement des cinq cas du domaine (détail au manuel, chapitre AS2, N-CP 4 à 8) : taux retenu par FIP de **0,98 à 1,37 fois** le taux des boulons de la note ; moment résistant seul de 0,98 à 1,12. Lectures :

- **Répartition élastique** (décision de la v3.30, étendue à la continuité en v3.31) : c'est elle qui place FIP 19 % à 37 % au-dessus des notes pour les platines minces sans jarret ; avec jarret l'accord est à 2 %.
- **Rangée du débord** (CON4) : la note y lit 100 kN sans plastifier la platine, la résistance FIP est de 80 kN (mode 1, méthode 1 du Tab. 6.2). La méthode 2 du Tab. 6.2 (taille de la rondelle) donnerait environ 100 kN : non retenue (moins sévère), **à décider**.
- **Pression diamétrale sur l'âme traversée** (CON11) : FIP prend la demi-épaisseur de l'âme avec les pinces de la platine ; l'âme du poteau est continue, donc sans pince. Raffinement possible (pression diamétrale de l'âme avec ses propres distances : taux 0,33 pour 0,38 dans la note, au lieu de 0,51) : **à décider**, car moins sévère que l'existant.
- **Soudures au droit des rangées tendues** : cordons d'âme de 3 mm sur une âme de 5,9 mm à 98 % en pointe dans les notes (plastifiés au droit de la rangée tendue), quand FIP n'y vérifiait que l'effort tranchant (6 % à 11 %). **v3.46** : alerte quand la gorge ne donne pas la pleine résistance (a/t ≥ f_y·β_w·γ_M2/(√2·f_u·γ_M0), soit 0,58·t en S355 : recommandations CNC2M N0175, clause 3 (4)). **v3.49** : vérification chiffrée des recommandations CNC2M §4.3.6 (3) et (5) (rangée extérieure, intérieure, centrale ; Tab. 12), comptée dans le taux maxi : 0,45, 0,36 et 0,51 sur CON3, CON4 et CON2, pour une « capacité » du cordon d'âme de 0,60, 0,45 et 0,80 dans les notes.

À ajouter au catalogue d'après ce lot : débord raidi par gousset ; attache soudée poutre – poteau ; attaches articulées (plat d'âme, cornières d'âme) ; éclissage des semelles.

### 8.11 Cinquième lot de notes IDEA StatiCa (09/12/2026) : profils creux

Lot « export 5 » : 30 assemblages modèles (notes complètes, 777 pages, et IFC ; S355, M16 8.8 ; numérotation CON1 à CON30 propre au lot), **tous en profils creux carrés ou rectangulaires** (200 × 200 × 8 ou 10, 300 × 200 × 8, 140 × 140 × 6,3, 160 × 160 × 8, 300 × 250 × 10). Quatre configurations, chacune déclinée par mode d'attache :

| Configuration | Cas | Modes d'attache (taux des notes) |
|---|---|---|
| Angle de portique : poteau arrêté, une poutre (pente 0° ou 10°) | CON1 à CON6 | coupe d'onglet soudée (déformation plastique 2,6 %) ; poutre soudée sur la face avec plat de fermeture (soudures 98 %) ; platine d'about sur doublure débordante (boulons 61 %) ; plats sur les semelles (14 %) ; tés (35 %) ; cornières (51 %) |
| Poutre sur la face d'un poteau continu | CON7 à CON15 | soudée directe (98 %) ; soudée avec plat traversant (98 %) ; platine d'about boulonnée à travers la paroi avec contre-plaque intérieure (64 %) ; platine sur doublure débordante (54 %) ; plats de semelles (14 %) ; tés (39 %) ; cornières (47 %) ; chape sur gousset (14 %) ; flasques latérales (80 %) |
| Poteau sous une poutre continue | CON16 à CON21 | soudé direct (95 %) ; soudé avec nervures (72 %) ; platine boulonnée à travers la paroi (26 %) ; cornières (68 %) ; flasques latérales (89 %) ; plat traversant et languette (93 %) |
| Deux poutres de part et d'autre d'un poteau continu | CON22 à CON30 | soudées directes (92 %) ; plat traversant (98 %) ; platines sur doublures (91 %) ; plats de semelles (44 %) ; tés (65 %, deux cas identiques) ; chapes sur plat traversant (32 %) ; flasques (67 %) ; cornières (61 %) |

**Aucun de ces nœuds n'est dans le domaine actuel d'AS2** (profilés en I ou H, laminés ou PRS). Le catalogue de profilés contient déjà les SHS et RHS (S1 les utilise). Conséquences pour le module, par ordre de coût :

1. **Nœuds soudés de profils creux** (8 cas : T, X, angle) : NF EN 1993-1-8 **§7** (Tab. 7.10 à 7.14 pour les RHS : plastification de la face, écrasement ou voilement des parois latérales, largeur efficace de la barre attachée, poinçonnement ; moments dans le plan et hors plan ; angles soudés). Méthode analytique à domaine de validité fermé (β, b/t, angles), bien adaptée à un nouveau type d'AS2. **Extrait du §7 à fournir** : aucune valeur de ces tableaux n'est vérifiée sur le texte.
2. **Attaches par plats, tés, cornières, chapes et flasques** (17 cas) : niveau 1 (boulons, pression diamétrale, bloc, soudures) avec, pour la paroi du profil creux, la plastification de la face (§7, plat longitudinal ou transversal, Tab. 7.13).
3. **Platines d'about sur profils creux** (5 cas : doublures débordantes, boulons à travers la paroi avec contre-plaque) : pas de composante au Tab. 6.1 pour la paroi d'un profil creux fléchie ; relève du modèle en plaques (niveau 2) ou de la littérature (guides CIDECT), à qualifier sur ces notes.

Ces notes serviront de références de qualification le moment venu ; aucun calcul FIP n'est encore comparé sur ce lot.

### 8.12 Sixième lot de notes IDEA StatiCa (09/12/2026) : tubes ronds

Lot « export 6 » : 16 assemblages modèles (338 pages, IFC ; S355, M16 8.8), **tous en tubes ronds** (323,9 × 10, 219,1 × 8 ou 10, 168,3 × 8, 139,7 × 6,3), dans les quatre configurations du lot 5 :

| Configuration | Cas | Modes d'attache (taux des notes) |
|---|---|---|
| Angle de portique (poutre à 10°) | CON1 à CON4 | coupe d'onglet soudée (déformation plastique 0,9 %) ; poutre soudée sur le poteau avec plat de fermeture (soudures 98 %) ; tronçon soudé et brides boulonnées (boulons 83 %) ; plat traversant et languette (35 %) |
| Poutre sur un poteau continu | CON5 à CON8 | soudée directe (88 %) ; plat traversant (98 %) ; tronçon et brides (43 %) ; chape sur gousset (47 %) |
| Poteau sous une poutre continue | CON9 à CON12 | soudé direct (54 %) ; soudé sur plat (51 %) ; chape sur gousset (32 %) ; plat traversant et languette (83 %) |
| Deux poutres sur un poteau continu | CON13 à CON16 | soudées directes (98 %) ; plat traversant (98 %) ; tronçons et brides (81 %) ; plat traversant et chapes (41 %) |

Hors domaine actuel d'AS2. Mêmes pistes que le lot 5, avec pour les tubes ronds les Tab. 7.1 à 7.6 du §7 de la NF EN 1993-1-8 (nœuds soudés, plats sur tubes) et, pour les brides boulonnées, une méthode à rechercher (non traitée par la norme) ou le modèle en plaques.

### 8.13 Septième lot de notes IDEA StatiCa (09/12/2026) : poutre sur poutre et raboutages (v3.49)

Lot « export 7 » : 21 assemblages modèles (621 pages, IFC ; S355, M16 8.8).

| Famille | Cas | Modes d'attache (taux des notes) | Position dans AS2 |
|---|---|---|---|
| Solive HEA 240 sur l'âme d'une porteuse HEB 300 (semelles supérieures alignées), avec ou sans moment | CON1 à CON9 | soudée avec raidisseur opposé (soudures 98 %) ; platine d'about sur plat fermant les semelles (boulons 88 %) ; tronçon soudé et platines (84 %) ; platine partielle sur l'âme (44 %) ; plat d'âme (36 %) ; raidisseur prolongé (65 %) ; doubles cornières (60 %) ; té (74 %) ; cornières sur IPE 360 (12 %) | hors catalogue : attaches articulées (N-DC), solive encastrée |
| Raboutage de deux IPE 300 | CON10, CON11 | platines d'about (boulons 84,5 %) ; platines et jarrets (90,5 %) | **N-CP 9 et 10** |
| Raboutage de deux IPE 300 | CON12 à CON17 | couvre-joints boulonnés semelles et âme (67 %) ; semelles seules (68 %) ; couvre-joints soudés (98 %, 92 %) ; âme seule, V = 250 kN (69 %) ; âme soudée (98 %) | couvre-joints boulonnés : type N-EC livré en v3.50 (§ 8.14) ; couvre-joints soudés : hors domaine |
| Tubes | CON18 à CON21 | RHS en T soudé (98 %) ; raboutage RHS par platines (82 %) ; tube rond en T soudé (90 %) ; raboutage par brides (81 %) | hors domaine (§ 8.11 et 8.12) |

**Point ouvert (N-CP 9 et 10)** : sur ces deux raboutages à platines épaisses (18 et 16 mm, rangées en mode 3), le taux retenu par FIP est **0,84 et 0,85 fois** celui des notes : FIP moins sévère de 15 %. Les boulons de la rangée haute portent 76 et 82 kN dans le calcul en plaques pour 64 et 69 kN dans la répartition élastique FIP : effet de levier élastique que le tronçon en T ne compte pas en mode 3. Piste : le coefficient k_10 = 1,6·A_s/L_b du Tab. 6.11 suppose lui-même 0,63·F par boulon au lieu de 0,5·F (**à vérifier**) ; appliqué au critère élastique, le taux passerait à 0,89 et 0,97 (1,06 et 1,07 fois les notes), mais N-CP 1 passerait de 1,24 à 1,55 alors que la note par la méthode des composantes donne 1,24. **Décision de l'utilisateur (09/12/2026) : « on garde la norme »** ; rien n'est codé, l'écart reste documenté au manuel (tests N-CP 9 et 10). Réserve sur CON10 : la platine de la note (280 mm) ne couvre pas les semelles de la poutre (300 mm).

À ajouter au catalogue d'après ce lot : éclissage par couvre-joints (N-EC, livré en v3.50, § 8.14), attaches articulées poutre sur poutre (N-DC, livré en v3.53, § 8.15), solive encastrée sur porteuse.

### 8.14 Éclissage de poutre par couvre-joints boulonnés (v3.50, 09/12/2026)

Demande de l'utilisateur : « on garde la norme, vas-y pour l'éclissage ». Quatrième type du catalogue d'AS2 (N-EC), moteur `commun/eclissage.js` (objet `ECL`), carte de saisie « Couvre-joints » dans `assemblages/`.

**Domaine** : poutre en I ou H (laminée ou PRS), même profilé de part et d'autre, joint droit ; couvre-joints de semelle extérieurs, avec ou sans plats intérieurs (double cisaillement) ; couvre-joints d'âme sur une ou deux faces ; boulons non précontraints (catégorie A) ; efforts M, V, N par combinaison ou par torseurs des deux tronçons.

**Méthode** (détail et statut « vérifié / à vérifier » de chaque clause au manuel, chapitre AS2) :

- répartition des efforts, **choix FIP** (enveloppe prudente) : tout le moment sur les semelles, F = M/(h − t_f) ± N·A_f/A ; l'âme reprend V, N·A_w/A, la part M·I_w/I du moment et le moment d'excentrement V·e ; sans couvre-joint d'âme, un effort tranchant n'a aucun chemin vérifié (assemblage déclaré non vérifié) ;
- boulons de semelle : effort égal par boulon, cisaillement par plan (partage entre plans au prorata des sections des couvre-joints), assemblage long (§3.8), groupe de fixations (§3.7) ;
- boulons d'âme : répartition polaire ; pression diamétrale sous effort oblique par l'interaction quadratique des recommandations CNC2M N0175 §2.1 (5) ;
- sections : semelle tendue percée (NF EN 1993-1-1 §6.2.3, §6.2.5 (4)), couvre-joints tendus et comprimés (flambement entre fixations, Tab. 3.3 note 2), cisaillement de bloc (§3.10.2 ; âme de poutre non grugée : CNC2M §2.2 (1)), couvre-joints d'âme en cisaillement et en flexion ;
- dispositions : Tab. 3.3, CNC2M §2.2 (6) (demi-longueur ≥ largeur du profil, deux rangées au moins).

**Qualification** sur les trois notes boulonnées du lot 7 (valeurs anonymisées, IPE 300 en S355, M16 8.8) :

| Cas | Note | Grandeur | Note | FIP | Rapport |
|---|---|---|---|---|---|
| N-EC 1 | CON12 (semelles avec plats intérieurs + âme, M = 90, V = 40) | boulons de semelle | 0,666 | 0,686 | 1,03 |
| | | boulon d'âme le plus chargé | 34,4 kN ; 0,394 | 44,7 kN ; 0,546 | 1,39 (enveloppe) |
| | | taux retenu | boulons 0,666 ; semelle à 349 MPa (ε_pl 0,1 %) | 0,72 (section nette de la semelle tendue) | 1,09 |
| N-EC 2 | CON13 (semelles seules, simple cisaillement, M = 45) | boulons de semelle | 0,676 (dont traction d'excentrement) | 0,645 | **0,95** (FIP moins sévère, documenté) |
| N-EC 3 | CON16 (âme seule, V = 250) | boulon le plus chargé | 67,6 kN | 68,3 kN | 1,01 |
| | | pression diamétrale sur l'âme | 0,692 | 0,865 (interaction CNC2M) | 1,25 |

**Écarts et réserves** : N-EC 2, FIP 5 % moins sévère (traction des boulons d'un couvre-joint excentré, non demandée par la norme au-delà d'une rangée : conforme à la décision « on garde la norme », message dans la page) ; dans la note CON13, V = 10 kN passe par la flexion des plats de semelle, chemin que FIP refuse ; dans la note CON12, les plats intérieurs de 66 mm empiètent sur le congé (alerte FIP). Clauses reprises sans le texte : §3.6.1 (10), §3.7 (1), §3.8, Tab. 3.3 note 2 de la NF EN 1993-1-8 ; §6.2.3, §6.2.5 (4), §6.2.6, §6.2.8 de la NF EN 1993-1-1 ; figure 7 des recommandations CNC2M : **à vérifier**.

**Non traité** : couvre-joints soudés (CON14, CON15, CON17), boulons précontraints (catégories B et C), fourrures, profilés différents, joint de poteau par contact, bloc de l'âme sous effort normal, efforts hors plan et torsion ; liaison avec S1 (aucun nœud d'éclissage envoyé par S1 à ce jour).

**Décision de l'utilisateur (09/12/2026) : « on garde l'enveloppe »**. La répartition prudente du moment entre semelles et âme (tout le moment sur les semelles, part I_w/I en plus sur l'âme) est conservée ; pas de répartition au prorata des inerties. Rien n'est modifié dans le code.

### 8.15 Attache articulée de poutre (v3.53, 09/12/2026)

Demande de l'utilisateur : « on garde l'enveloppe, vas-y pour les attaches articulées ». Cinquième type du catalogue d'AS2 (N-DC), moteur `commun/attache.js` (objet `ATT`), carte de saisie « Attache articulée » dans `assemblages/`.

**Domaine** : about d'une poutre en I ou H (laminée ou PRS) attaché par son âme sur l'âme d'une poutre porteuse (dénivelé entre les dessus), ou sur l'âme ou la semelle d'un poteau ; trois attaches : plat d'âme soudé (deux cordons d'angle) et boulonné sur l'âme, cornières d'âme boulonnées (une ou deux), platine d'about partielle soudée sur l'âme et boulonnée sur le support ; grugeage haut, bas ou double ; attache des deux côtés de la paroi (autre poutre en vis-à-vis) ; boulons non précontraints (catégorie A) ; effort tranchant V seul (N et M signalés, vérification partielle).

**Méthode** (NF EN 1993-1-8 section 3 et §4.5.3.2, NF EN 1993-1-1 §6.2, recommandations CNC2M N0175 §2.1 (5), §2.2 (1), §2.2 (4) et Tab. 6, clause 3 (4)) :

- position de la rotule, **enveloppe prudente (choix FIP, cohérent avec « on garde l'enveloppe »)** : boulons de l'âme avec la rotule au nu du support (V et V·e sur le groupe, répartition polaire élastique) ; cordons du plat avec la rotule sur les boulons (V et V·e) ; section grugée fléchie depuis le nu du support, M = V·(jeu + l_n) ;
- boulons : cisaillement (un ou deux plans), pression diamétrale sous effort oblique par l'interaction quadratique des composantes ; pince verticale de l'âme réduite par le grugeage ;
- pièce d'attache : cisaillement brut (divisé par 1,27) et net, cisaillement de bloc, flexion élastique sous V·e ;
- âme de la poutre : cisaillement de bloc sur l'épaisseur de l'âme seule ; platine partielle : cisaillement de l'âme sur la hauteur de la platine ;
- section grugée : cisaillement sur l'âme seule (brut et net), flexion élastique de la section en té ;
- boulons sur le support : V/n ≤ 0,8·F_v,Rd, pression diamétrale sur la pièce et la paroi, cisaillement de bloc ;
- soudures : méthode directionnelle ; alerte hors taux si la gorge est inférieure à la pleine résistance ;
- paroi du support : cisaillement local ; moment V·e transmis au support par un plat d'un seul côté : affiché, non vérifié ;
- critères d'articulation (hors taux) : ductilité t_p/d ≤ 0,36·√(f_ub/f_y), rotation disponible avant contact de la semelle inférieure.

**Qualification** (lot 7, § 8.13 ; HEA 240 S355 grugée, paroi de 11 mm, M16 8.8 ; valeurs anonymisées, boîte noire) :

| Cas | Note | Grandeur | Note | FIP | FIP / note |
|---|---|---|---|---|---|
| N-DC 1 | CON5 (plat d'âme 100 × 160 × 10, 2 boulons, V = 40) | boulon le plus chargé | 19,8 à 20,2 kN | 34,2 kN (V·e en plus) | 1,69 |
| | | F_b,Rd âme (pince réduite par le grugeage) ; plat | 78,4 ; 116,1 kN | 78,4 ; 116,1 kN | 1,00 |
| | | taux retenu (boulons) | 0,364 | 0,567 | 1,56 |
| N-DC 2 | CON7 (2 cornières 100 × 100 × 8, 2 + 4 boulons, V = 80) | boulons sur l'âme, F_b,Rd | 89,3 kN | 89,3 kN | 1,00 |
| | | boulons sur le support | 0,604 (traction jusqu'à 34 kN) | 0,415 (forfait 0,8·F_v,Rd) | **0,69** (composant, documenté) |
| | | taux retenu | 0,604 | 0,733 (pression diamétrale sur l'âme) | 1,21 |
| N-DC 3 | CON4 (platine partielle 160 × 140 × 10, 4 boulons, V = 100) | boulons sur le support | 0,438 | 0,518 | 1,18 |

24 tests en direct au manuel (396 tests conformes).

**Écarts et réserves** : FIP plus sévère de 18 à 56 % sur le taux retenu (enveloppe de la rotule) ; **boulons des cornières sur le support (CON7) : FIP moins sévère sur ce composant (0,415 contre 0,604)**, le calcul en plaques y trouvant une traction avec effet de levier que FIP couvre par le forfait 0,8 sans la calculer, le taux retenu de l'assemblage restant supérieur à la note ; soudures : taux du calcul en plaques (93 à 98 %, pointes plastiques) non comparables au calcul élastique, même conclusion sur la gorge de pleine résistance (CON5 : 3 mm insuffisants). Valeurs reprises sans le texte, **à vérifier** : facteurs 0,8 (boulons côté support) et 1,27 (cisaillement brut des pièces) de la publication CECM n°126, à laquelle renvoient les recommandations CNC2M §2.2 (4) ; expressions de la rotation disponible du Tab. 6 (extraction dégradée) ; critère de déversement d'un plat d'âme long ; limites d'usage du grugeage (l_n ≤ h, d_n ≤ h/2).

**Non traité** : effort normal (traction de chaînage, tronçon en T des cornières et de la platine) et moment ; traction et effet de levier des boulons côté support ; voilement local de l'âme grugée ; âme élancée (h_w/t_w > 72·ε, CNC2M §2.2 (5)) ; boulons précontraints ; plat traversant ; attache sur profil creux ; attache soudée des deux côtés ; vérification du support sous le moment V·e (torsion de la porteuse) ; liaison avec S1 et A1 (aucun nœud articulé envoyé à ce jour).

### 8.16 Notes de rigidité des lots 1 et 2 ; rigidité en rotation du type poutre – poteau (v3.54, 09/12/2026)

Reçu le 09/12/2026 : les lots 1 (52 assemblages, § 8.2) et 2 (32 assemblages sur l'âme du poteau, § 8.3) relancés par l'utilisateur avec l'analyse « rigidité » du logiciel (seul le type d'étude change), comme convenu le 03/12/2026. Chaque note donne, pour la barre analysée : M_j,Rd, S_j,ini, la capacité de rotation, les limites 25·E·I/L et 0,5·E·I/L (L = 6 m) et le classement ; pour les têtes de poteau, la rigidité axiale. Conservées hors dépôt comme les autres ; la géométrie est celle des lots d'origine.

**Livré en v3.54** : S_j,ini du type poutre – poteau dans `PLAB.calculer` (`rig.Sj`, `rig.k1`, `rig.k2`, `rig.SjLit`), affichée dans les vérifications de la page avec S_j sous la combinaison et la portée à partir de laquelle l'assemblage est rigide. Texte du §6.3 et des Tab. 6.8 à 6.11 relu sur l'extrait : Tab. 6.10 (k_1, k_2, k_eq ; k_1 absent pour des moments égaux et opposés), k_1 = 0,38·A_vc/(β·z_eq), k_2 = 0,7·b_eff,c,wc·t_wc/d_c (infini si raidi).

**Choix FIP à confirmer** : le Tab. 6.11 écrit « attache raidie : k_1 = ∞ ». Des raidisseurs transversaux ne s'opposent pas à la distorsion du panneau d'âme ; FIP garde k_1 fini (rigidité plus faible, classement plus sévère) et affiche la lecture littérale à part. Motif chiffré : sur N-AP 2, la lecture littérale classe l'assemblage « rigide » (24,7 ≥ 24,3 MN·m/rad) alors que la note le trouve semi-rigide (18,3).

**Qualification** (huit nœuds N-AP 1 à 8 ; MN·m/rad) :

| Cas | Note du lot 1 | S_j,ini note ; classement | FIP (k_1 fini) | FIP / note | Classement FIP | Lecture littérale | M_j,Rd note ; FIP (kN·m) |
|---|---|---|---|---|---|---|---|
| N-AP 1 | CON18 | 8,4 ; semi-rigide | 5,7 | 0,68 | semi-rigide | 7,7 | 37,0 ; 30,1 (0,81) |
| N-AP 2 | CON19 | 18,3 ; semi-rigide | 13,2 | 0,72 | semi-rigide | 24,7 (rigide : moins sévère) | 64,6 ; 49,5 (0,77) |
| N-AP 3 | CON4 | 10,1 ; semi-rigide | 12,1 | 1,20 | semi-rigide | 23,4 | 63,1 ; 55,8 (0,88) |
| N-AP 4 | CON44 | 8,3 ; semi-rigide | 10,7 | 1,29 | semi-rigide | — (β = 0) | 36,1 ; 34,4 (0,95) |
| N-AP 5 | CON46 | 17,1 ; semi-rigide | 11,2 | 0,65 | semi-rigide | — | 49,8 ; 44,2 (0,89) |
| N-AP 6 | CON6 (jarret) | ∞ ; rigide | 33,0 | — | semi-rigide (plus sévère) | 87,3 | 112,1 ; 108,5 (0,97) |
| N-AP 7 | CON5 (jarret) | 106,5 ; rigide | 34,5 | 0,32 | rigide | 93,6 | 115,2 ; 112,6 (0,98) |
| N-AP 8 | CON20 (jarret) | ∞ ; rigide | 23,3 | — | semi-rigide (plus sévère) | 58,9 | 88,4 ; 91,1 (1,03) |

Rigidité de 0,32 à 1,29 fois celle des notes (précision habituelle de la méthode des composantes pour les rigidités) ; classement jamais moins sévère ; moment résistant de 0,77 à 1,03 fois celui de l'analyse de rigidité (le 1,03 est le cas à jarret déjà couvert par le critère élastique, § 8.4). Réserve : dans les notes, le poteau est un tronçon court tenu près du nœud (ou la poutre est tenue et le poteau chargé), ce qui limite la distorsion du panneau d'âme. 12 tests en direct au manuel (408 tests conformes).

**Autres enseignements des deux lots** (non exploités dans le code) :

| Famille | Notes | S_j,ini (MN·m/rad) | Classement des notes |
|---|---|---|---|
| Lot 1, soudé avec raidisseurs | CON1, 2, 16, 42 | 56 à 127 | semi-rigide (angle de portique, poteau analysé) ou rigide |
| Lot 1, platine d'about sans jarret | CON4, 18, 19, 44, 45 | 8,3 à 42 | semi-rigide sauf CON45 |
| Lot 1, platine d'about avec jarret | CON5, 6, 20, 21, 46, 47 | 17 à ∞ | rigide sauf CON46 |
| Lot 1, plats d'âme et semelles attachées, cornières de semelles, tronçons rapportés | CON3, 7 à 9, 17, 22, 23, 25, 43, 48 à 50 | 6,6 à 154 | semi-rigide, sauf trois cas rigides (CON7, 22, 48) |
| Lot 1, attaches « articulées » en angle de portique (platine partielle, plat d'âme, cornières) | CON10 à 15 | 3,1 à 26 | **semi-rigide** (aucune « articulée ») |
| Lot 1, attaches articulées sur poteau continu ; lot 2, idem | lot 1 : CON24, 26 à 31, 51, 52 ; lot 2 : CON1, 27 à 32 | non donnée (pas de moment sur la barre analysée) | — |
| Lot 1, poteau sous ou sur poutre | CON32 à 41 | rigidité axiale seule (37 à 106 MN/m) | — |
| Lot 2, poutre sur l'âme du poteau avec moment | CON2 à 9, 16 à 26 | 1,4 à 203, ∞ dans trois cas | semi-rigide le plus souvent (six cas rigides) |
| Lot 2, attaches « articulées » sur l'âme du poteau | CON10 à 15 | 0,2 à 1,3 (deux cas « ∞ » sous un moment quasi nul) | une « articulée », trois semi-rigides |

Conséquences :
- **Attaches articulées (N-DC, § 8.15)** : par la seule rigidité, une platine partielle, un plat d'âme ou des cornières sur la semelle d'un poteau ne sont pas « nominalement articulés » (3 à 26 MN·m/rad, pour une limite 0,5·E·I_b/L_b de 0,5 à 1,5 MN·m/rad à 6 m). AS2 classe ces attaches articulées par les critères de ductilité et de rotation des recommandations CNC2M (Tab. 6), non par leur rigidité, et ne calcule pas de rigidité pour ce type (pas de composantes dans la NF EN 1993-1-8). **Point à confirmer par l'utilisateur** ; le §5.2.2 (classement par l'expérience ou par la rigidité) n'est pas dans les extraits fournis.
- **Poutre sur l'âme du poteau (lot 2)** : rigidités disponibles pour qualifier une future méthode (lignes de rupture de l'âme) ou le modèle en plaques de niveau 2 ; rien de codé.
- **Rigidité axiale des têtes de poteau** : disponible (lot 1, CON32 à 41), non exploitée.

**Non traité** : rigidité de la tête de poteau et des types N-EC et N-DC ; renvoi de S_j à S1 (option « platine semi-rigide ») et à A1 ; limites de classification du §5.2.2.5 **à vérifier** (extrait à fournir) ; aucun cas non raidi dans les notes (k_2 fini non recoupé).

### 8.17 Notes de rigidité des lots 3 à 7 ; rigidité du faîtage / continuité et de l'éclissage (v3.59, 10/12/2026)

Reçu le 10/12/2026 : les lots 3 à 7 (§ 8.5, 8.10 à 8.13) relancés par l'utilisateur avec l'analyse « rigidité », comme les lots 1 et 2 (§ 8.16). Conservés hors dépôt. Entre-temps la v3.54 a été fusionnée dans `main` (PR 42) ; `main` est passé en v3.56 et une autre branche (PS1) porte les v3.57 et v3.58 : cette livraison est la v3.59.

**Faîtage / continuité (N-CP)** : six notes recoupent la rigidité livrée en v3.31 (MN·m/rad ; limite « rigide » des notes 25·E·I/L à 6 m) :

| Cas | Note | S_j,ini note ; classement | FIP, formule (Tab. 6.10) | FIP / note | Classement par la formule | Valeur prudente (÷ 4) | Classement retenu | M_j,Rd note ; FIP (kN·m) |
|---|---|---|---|---|---|---|---|---|
| N-CP 4 | lot 4, CON3 | 5,7 ; semi-rigide (24,3) | 16,6 | 2,92 | semi-rigide | 4,2 (0,73) | semi-rigide | 35,7 ; 29,8 (0,84) |
| N-CP 5 | lot 4, CON4 | 11,8 ; semi-rigide | 33,1 | 2,81 | **rigide (moins sévère)** | 8,3 (0,70) | semi-rigide | 62,3 ; 49,5 (0,79) |
| N-CP 6 | lot 4, CON5 (jarrets) | ∞ ; rigide | 87,9 | — | rigide | 22,0 | semi-rigide (plus sévère) | 82,5 ; 88,1 (1,07) |
| N-CP 7 | lot 4, CON2 | 8,3 ; semi-rigide | 26,0 | 3,14 | **rigide (moins sévère)** | 6,5 (0,78) | semi-rigide | 38,1 ; 33,0 (0,87) |
| N-CP 9 | lot 7, CON10 | 15,1 ; semi-rigide (73,1) | 56,7 | 3,75 | semi-rigide | 14,2 (0,94) | semi-rigide | 75,2 ; 79,0 (1,05) |
| N-CP 10 | lot 7, CON11 (jarrets) | 32,9 ; semi-rigide (73,1) | 120,9 | 3,67 | **rigide (moins sévère)** | 30,2 (0,92) | semi-rigide | 110,6 ; 119,3 (1,08) |

La formule de la norme est programmée correctement (N-CP 1, même méthode, recoupée à 0,7 %) mais sort 2,8 à 3,8 fois plus raide que le calcul en plaques et classe « rigide » trois nœuds semi-rigides dans les notes. Les deux règles de l'utilisateur se croisent ici (« on garde la norme », « on ne prend pas le moins sévère »). **Choix FIP livré, validé par l'utilisateur le 10/12/2026 (« on garde la valeur prudente »)** : la valeur de la norme reste calculée et affichée (`rig.Sj`) ; le classement (portée à partir de laquelle l'assemblage est rigide) se fait avec `rig.SjPr` = S_j,ini/4, jamais moins sévère que les notes ; la page recommande de vérifier un assemblage semi-rigide avec les deux bornes. N-CP 2 et 3 (lot 3, CON7 et CON8) : la note n'analyse que le poteau (rigidité axiale), pas de recoupement. Moment résistant : 0,79 à 0,87 fois celui des notes sans jarret ; 1,05 à 1,08 sur N-CP 6, 9 et 10, écart déjà connu (§ 8.10, § 8.13 ; décision « on garde la norme »).

**Éclissage (N-EC)** : `ECL.calculer` restitue `rig` (k_11, k_12 de la semelle et des couvre-joints, k_c, S_j,ini, rotation de glissement). Composantes du Tab. 6.11 relues sur l'extrait : k_11 = 16·n_b·d²·f_ub/(E·d_M16), k_12 = 24·n_b·k_b·k_t·d·f_u/E. Les couvre-joints ne figurent pas au Tab. 6.10 : **transposition FIP, validée par l'utilisateur le 10/12/2026 (« ok pour la transposition »)** (par semelle et par côté du joint, k_11 × nombre de plans, k_12 de la semelle et k_12 des couvre-joints en série ; deux côtés et deux semelles en série ; couvre-joints d'âme et allongement des plats négligés).

| Cas | Note | S_j,ini note ; classement (limite 73,1) | FIP | FIP / note | M_j,Rd note ; FIP (kN·m) |
|---|---|---|---|---|---|
| N-EC 1 | lot 7, CON12 | 9,8 ; semi-rigide | 4,5 | 0,46 | 172,4 ; 124,5 (0,72) |
| N-EC 2 | lot 7, CON13 | 4,7 ; semi-rigide | 3,0 | 0,63 | 71,4 ; 69,8 (0,98) |
| N-EC 3 | lot 7, CON16 (âme seule) | non donnée | non restituée | — | — |

Enseignement : un éclissage à boulons non précontraints est semi-rigide (7 à 15 fois sous la limite « rigide » à 6 m), avant même le glissement dans les jeux des trous (ordre de grandeur 2·(d_0 − d)/z, 14 mrad pour un IPE 300 en M16, non compris) ; les couvre-joints soudés des mêmes notes (CON14, CON15) sont rigides (3 215 et 262 MN·m/rad). 18 tests en direct au manuel (453 tests conformes).

**Autres enseignements** (non exploités dans le code) :

| Lot | Famille | Résultat des notes |
|---|---|---|
| 3 | têtes de poteau sous poutre continue ou entre deux poutres | rigidité axiale seule : 36 à 107 MN/m (platines, soudé) ; 16 à 20 MN/m (deux poutres par plats d'âme ou cornières) |
| 4 | deux poutres de part et d'autre de l'âme du poteau | soudé ∞ ; débords raidis par goussets (CON6) 61,6 ; plats d'âme et semelles soudées (CON7) 34,8 : rigides ; semelles éclissées (CON8) 5,8 ; cornières (CON9, CON10) 1,2 et 7,8 : semi-rigides ; attaches articulées (CON11 à 15) : pas de rigidité donnée |
| 5 | profils creux carrés et rectangulaires | angles de portique 1,8 à 84, tous semi-rigides ; poutre sur la face 0,9 à 256 ; deux poutres 0,8 à 105 ; rigide seulement soudé (direct ou plat traversant) |
| 6 | tubes ronds | angles 2,7 à 13,1 ; soudé direct 14,6 à 20,6 (semi-rigide) ; plat traversant 139 à 144 (rigide) ; brides boulonnées 1,6 à 2,0 |
| 7 | solive encastrée sur porteuse | soudée avec raidisseur opposé 74,8 (rigide) ; platine d'about ou tronçon et platines 6,4 et 4,8 (semi-rigide) ; attaches articulées (N-DC) : pas de rigidité donnée |

**Non traité** : rigidité de la tête de poteau (N-TP), des attaches articulées (aucune valeur dans les lots 3, 4 et 7 pour ce type), des profils creux ; boulons précontraints (k_11 = k_12 = ∞ selon le Tab. 6.11) ; renvoi des rigidités vers S1 et A1.

**Décisions de l'utilisateur (10/12/2026, enregistrées en v3.61)** : « on garde la valeur prudente, ok pour la transposition » ; boulons précontraints : « non ». Donc : classement du faîtage / continuité avec S_j,ini/4 conservé ; transposition de k_11 et k_12 aux couvre-joints validée (k_11 doublé en double cisaillement compris) ; les boulons précontraints (catégories B et C) ne sont pas à traiter. Seuls des textes changent en v3.61 (mentions « à confirmer » levées), aucun résultat.

### 8.18 Huitième lot de notes IDEA StatiCa (10/12/2026) : nœuds de contreventement, pieds de poteau ; rigidité axiale des attaches boulonnées (v3.65)

Reçu le 10/12/2026 : un lot nouveau (39 assemblages, acier S 355, boulons et tiges M16 8.8, béton C25/30), **uniquement en analyse « rigidité »**. Conservé hors dépôt. La note de rigidité ne donne que les barres, les efforts, une vue 3D et les rigidités : documentée d'abord sans recoupement (commit du 10/12/2026, aucun outil modifié). **La note de vérification complète a été transmise le même jour** (trois fichiers pour CON1 à CON30 : platines, goussets, boulons, soudures, ancrages, dessins cotés ; maquettes d'échange des 39 nœuds), avec deux décisions de l'utilisateur : « pied de poteau, ancrage c'est AN1, on laisse à AN1 et on fera le lien vers S1 » ; « si ce n'est pas trop compliqué on peut prendre en compte la rigidité des attaches ». D'où la **v3.65** (ci-dessous).

Vérification « déjà fait ? » (10/12/2026, `main` en v3.64, aucune branche non fusionnée, aucune PR ouverte) : rien sur la rigidité axiale des attaches de contreventement, sur un type « gousset » d'AS2 ni sur la rigidité des pieds de poteau.

**Contenu du lot** :

| Notes | Famille | Module FIP concerné |
|---|---|---|
| CON1 à 6 | membrure HEA 140, deux diagonales SHS 80×6,3 à 45° d'un même côté (nœud en K) : soudées directement, sur gousset soudé, sur gousset boulonné (2 M16 par diagonale) | N-GC (catalogue § 3, non livré) ; A1 pour l'usage |
| CON7, 8 | croisement de quatre cornières L 100×8 sur un gousset central : soudées, boulonnées | AS1 (résistance de la barre et du gousset) ; N-GC |
| CON9 à 14 | membrure RHS 200×100×8 ou RHS 160×80×8, mêmes trois technologies | N-GC ; profils creux (§7 de la NF EN 1993-1-8, extrait non fourni) |
| CON15 à 17 | croisement de quatre SHS 80×6,3 sur gousset : fendus soudés, boulonnés (platine d'extrémité et plat, ou plat en fente) | N-GC |
| CON18 à 22 | membrure CHS 168,3×8, diagonales CHS 88,9×5 | N-GC ; profils creux |
| CON23 à 25 | croisement de quatre CHS 88,9×5 sur gousset | N-GC |
| CON26 à 28 | pied de poteau HEB 300 sur massif, quatre tiges M16 de 300 mm : platine nue, platine raidie, pied articulé (effort normal seul) | AN1 (prescellements, autre session) |
| CON29, 30, 32 | pied de poteau HEB 300 avec diagonale CHS 88,9×5 attachée au pied, bêche HEA 100 | AN1 ; N-GC |
| CON31 | pied de poteau HEB 180 avec deux diagonales SHS 60×5 dans deux plans | AN1 ; N-GC |
| CON33, 34 | pied de poteau RHS 300×250×10 : platine nue, platine raidie | AN1 |
| CON35 à 37 | pied de tube rond 267×12,5 : platine circulaire nue, goussets rayonnants, double couronne | AN1 |
| CON38, 39 | poutre IPE 220 sur la semelle d'un poteau HEA 200 raidi, platine d'about débordante portant une ou deux diagonales SHS 80×5 | AS2 (poutre – poteau), diagonales non traitées |

**Rigidité axiale des attaches de diagonales** (MN/m, barre D1 chargée, les autres barres tenues) :

| Membrure | Soudé direct | Gousset soudé | Gousset boulonné |
|---|---|---|---|
| HEA 140 | 593 (CON1) ; 345 (CON4) | 939 (CON2) ; 344 (CON5) | 355 (CON3) ; 99 (CON6) |
| RHS 200×100×8 / 160×80×8 | 690 (CON9) ; 374 (CON12) | 1 469 (CON10) ; 281 (CON13) | 431 (CON11) ; 90 (CON14) |
| CHS 168,3×8 | 605 (CON18) ; 270 (CON20) | 786 (CON19) ; 291 (CON21) | 90 (CON22) |
| Croisement de 4 L 100×8 | — | 71 (CON7) | 17 (CON8) |
| Croisement de 4 SHS 80×6,3 | — | « infinie » (CON15, déplacement nul) | 111 (CON16) ; 52 (CON17) |
| Croisement de 4 CHS 88,9×5 | — | « infinie » (CON23) | 111 (CON24) ; 52 (CON25) |

Pour chaque membrure, la première valeur est celle des diagonales sous la membrure (γ = −45°), la seconde celle des diagonales au-dessus (γ = +45°) ; l'écart entre les deux (jusqu'à 1 à 5) ne vient pas de l'attache : le métré de la note complète est le même (CON3 et CON6 : gousset de 12 mm, chape de deux plats de 10 mm, 2 M16 ; CON11 et CON14 de même). Il tient au modèle en plaques (déformation du gousset, de la platine d'extrémité du tube et de la paroi de la membrure).

Enseignements (ordres de grandeur, à confirmer avec la géométrie) :
- Repère : la rigidité propre E·A/L d'une diagonale de 5 m vaut 76 MN/m (SHS 80×6,3), 55 MN/m (CHS 88,9×5) et 65 MN/m (L 100×8). Une attache sur gousset boulonné (17 à 111 MN/m dans huit cas sur dix, 355 et 431 dans les deux autres) est donc **du même ordre que la barre elle-même** : deux attaches en série peuvent diviser par 2 à 9 la rigidité axiale d'une diagonale, avant même le glissement dans les jeux des trous (jusqu'à d_0 − d par attache). Les attaches soudées (270 à 1 469 MN/m) pèsent peu.
- La norme ne donne pas de rigidité axiale pour ces attaches (elles sont calculées articulées, en résistance). La transposition des composantes k_11 et k_12 du Tab. 6.11 (boulons en cisaillement et en pression diamétrale, validée pour l'éclissage en v3.59 – v3.61) est qualifiée ci-dessous sur la géométrie réelle.
- Cornière attachée par une aile (CON7, 8) : en boulonné, la rigidité est trois à six fois plus faible que pour un tube centré (17 contre 52 à 111 MN/m ; excentricité de l'attache), ce que la résistance d'AS1 prend déjà en compte par l'excentricité CTICM.

**Livré en v3.65 : rigidité axiale d'une attache boulonnée** (`ASM.rigAttache` dans `commun/assemblages.js`, restituée par `TENDUES.calculer` → `rig`, affichée par AS1, reprise par A1). K = E/(1/k_11 + Σ 1/k_12), k_11 = n_plans·16·n_b·d²·f_ub/(E·d_M16), k_12 = 24·n_b·k_b·k_t·d·f_u/E par plat. Qualification sur les dix attaches boulonnées du lot (géométrie de la note complète ; 1 MN/m = 1 kN/mm) :

| Note | Attache (2 M16 8.8 par barre, S 355) | Note | Formule K | K / note | Valeur prudente | Prudente / note |
|---|---|---|---|---|---|---|
| CON3 | chape 2 × 10 sur gousset de 12, membrure HEA, dessous | 355 | 234 | 0,66 | 78 (K/3) | 0,22 |
| CON6 | idem, dessus | 99 | 234 | 2,36 | 78 | 0,79 |
| CON11 | idem, membrure RHS, dessous | 431 | 234 | 0,54 | 78 | 0,18 |
| CON14 | idem, dessus | 90 | 234 | 2,59 | 78 | 0,86 |
| CON22 | chape 2 × 10 sur gousset de 10, membrure CHS | 90 | 213 | 2,37 | 71 | 0,79 |
| CON16, 24 | croisement, chape 2 × 10 sur gousset de 10 | 111 | 194 | 1,74 | 65 | 0,58 |
| CON17, 25 | croisement, plat simple de 10 dans l'axe du tube | 52 | 130 | 2,50 | 43 | 0,83 |
| CON8 | cornière L 100×8 attachée par une aile, gousset de 10 | 17 | 131 | 7,69 | 16,3 (K/8) | 0,96 |

**Choix FIP à confirmer** : valeur prudente K/3 pour une attache centrée (barres jumelées de part et d'autre du gousset), K/8 pour une barre simple attachée d'un seul côté (un seul cas de cornière dans les notes, dont la rigidité est dominée par la flexion d'excentricité : la même attache soudée ne donne que 71 MN/m ; aucun cas d'UPN). Jamais moins sévère que les notes (« on ne prend pas le moins sévère »). Le glissement dans les jeux des trous n'est pas compris ; il est signalé.

- **AS1** : sous les vérifications, formule, valeur prudente, allongement sous N_Ed, longueur de barre de même souplesse qu'une attache, glissement possible. Aucune vérification modifiée.
- **A1** (point de liaison, demandé par l'utilisateur) : pour des diagonales en cornières, la rigidité axiale de la diagonale devient 1/(d/(E·A) + 2/K_pr) dans la flèche δ_q de la poutre au vent (§5.3.3) ; ligne ajoutée au tableau du contreventement, règle de conception sur le glissement, FAQ. Effet sur l'auvent par défaut (L 50×5 à L 100×10) : diagonale à 13 à 32 % de E·A/L, δ_q de 0,3 – 1,0 mm à 2,0 – 3,4 mm, effort des diagonales +3 à +4,5 %. Ronds filetés : inchangé.
- 12 tests en direct au manuel (489 tests conformes) ; chapitres 10 bis et 10 ter, journal 3.65.
- **Non traité** : type « gousset de contreventement » d'AS2 (N-GC : tubes sur chape ou plat, résistance du gousset et des soudures) ; rigidité des attaches soudées (270 à 1 469 MN/m dans les notes : négligées, la barre gouverne) ; attache détaillée dans AS1 renvoyée à A1 (A1 prend l'attache par défaut) ; déplacement en tête des palées en croix.

**Pieds de poteau** (laissés à AN1 par décision de l'utilisateur du 10/12/2026 ; le lien vers S1 reste à faire ; la note complète donne les platines, raidisseurs, tiges et bêches de CON26 à CON30 ; rigidité en rotation en MN·m/rad, limites de la note 25·E·I/L et 0,5·E·I/L avec L = 6 m ; rigidité axiale en MN/m) :

| Note | Pied | N ; M_y ; M_z (kN, kN·m) | S_j,ini M_y ; classement (limite) | S_j,ini M_z ; classement (limite) | M_j,Rd M_y ; M_z (kN·m) | Rigidité axiale |
|---|---|---|---|---|---|---|
| CON26 | HEB 300, platine nue | −300 ; 70 ; 8 | 29,6 ; semi-rigide (220,2) | 88,3 ; rigide (74,9) | 153,7 ; 71,7 | « infinie » |
| CON27 | HEB 300, platine raidie | −300 ; 70 ; 8 | 40,1 ; semi-rigide | 122,5 ; rigide | 171,8 ; 80,2 | « infinie » |
| CON28 | HEB 300, articulé | −1 200 ; 0 ; 0 | — | — | — | 1 776 |
| CON29 | HEB 300 raidi + diagonale à 40°, bêche | −1 000 ; 120 ; 12 | 176,9 ; semi-rigide | 213,3 ; rigide | 243,5 ; 113,7 | 6 014 |
| CON30 | HEB 300 raidi + diagonale à 60°, bêche | −800 ; 70 ; 8 | 259,0 ; rigide | 639,7 ; rigide | 228,8 ; 106,8 | 11 129 |
| CON31 | HEB 180 + deux diagonales | −700 ; V = 15 et 15 | — | — | — | 1 325 |
| CON32 | HEB 300 articulé + diagonale, bêche | −800 ; V = 30 | — | — | — | 2 020 |
| CON33 | RHS 300×250×10, platine nue | −300 ; 70 ; 8 | 27,7 ; semi-rigide (121,8) | 162,0 ; rigide (91,9) | 138,8 ; 122,5 | « infinie » |
| CON34 | RHS 300×250×10, platine raidie | −300 ; 70 ; 8 | 45,2 ; semi-rigide | 255,5 ; rigide | 180,1 ; 159,0 | 29 300 |
| CON35 | tube 267×12,5, platine circulaire nue | −500 ; 60 (V = 80) | 30,3 ; semi-rigide (69,6) | — | 166,5 | 4 365 |
| CON36 | tube 267×12,5, goussets rayonnants | −500 ; 65 | 268,8 ; rigide | — | 216,3 | 4 235 |
| CON37 | tube 267×12,5, double couronne | −500 ; 70 | 77,0 ; rigide | — | 224,1 | 4 358 |

Enseignements :
- Un pied « encastré » sur quatre tiges M16 et platine nue est **semi-rigide selon l'axe fort** (27,7 à 45,2 MN·m/rad, soit 3 à 7 fois sous la limite) même avec des raidisseurs ; il est rigide selon l'axe faible. La rigidité dépend de l'effort normal (176,9 et 259,0 sous −1 000 et −800 kN, contre 40,1 sous −300 kN pour une platine raidie comparable) : une rigidité de pied ne se donne pas sans son effort normal.
- Tube rond : la platine circulaire nue est semi-rigide (30,3), les goussets rayonnants la rendent rigide (268,8) ; la double couronne est intermédiaire (77,0).
- La note classe les pieds de poteau avec les limites des poutres (25·E·I/L, L = 6 m par défaut). Le §5.2.2.5 de la NF EN 1993-1-8 donne des limites propres aux pieds de poteau (en fonction de l'élancement du poteau pour une ossature contreventée, 30·E·I_c/L_c sinon) : **à vérifier**, l'extrait du §5.2.2 n'est toujours pas fourni.
- AN1 ne calcule pas de rigidité de pied de poteau (§6.3.4 de la NF EN 1993-1-8, composantes k_13, k_15, k_16) ; S1 a une option « platines semi-rigides » (S_j = 10·E·I/L forfaitaire ou raideur saisie). **Point de liaison à signaler aux sessions AN1 et S1** ; rien n'est modifié dans ces modules par cette session. Recoupement du forfait de S1 : § 8.20.

**Poutre – poteau avec diagonales (CON38, 39)** : S_j,ini = 392,4 MN·m/rad puis « infinie » (limite 24,3), M_j,Rd = 101,5 kN·m, soit le moment plastique de l'IPE 220 en S 355. La diagonale tenue à son extrémité triangule le nœud : la valeur mesure le système triangulé, pas l'assemblage, et ne se compare pas à la rigidité du type poutre – poteau d'AS2 (8,3 à 42 MN·m/rad pour les platines sans jarret du lot 1, § 8.16). Une diagonale attachée sur la platine d'about n'est pas traitée par AS2.

**Reste à décider par l'utilisateur** : confirmation des diviseurs 3 et 8 de la valeur prudente ; le gousset de contreventement (N-GC) comme prochain type d'AS2 ou non ; pieds de poteau : à traiter par la session AN1 avec la note complète du lot 8, puis lien vers S1 (option « platines semi-rigides »).

### 8.19 Neuvième lot de notes IDEA StatiCa (10/12/2026) : assemblages de profilés en U (UE 240)

Reçu le 10/12/2026 : une note de vérification (analyse contrainte / déformation, 305 pages), la même en analyse « rigidité » (59 pages) et les maquettes d'échange, pour 11 assemblages d'un U à ailes parallèles UE 240 (h = 240, b = 90, âme 5,6 mm, ailes 10 mm ; acier S 355, boulons et tiges M16 8.8). Conservé hors dépôt. `main` est en v3.65 (PR 48 fusionnée) ; vérification « déjà fait ? » : rien sur les assemblages de U (`outils/deja-fait.sh` « UE 240 », « platine d'about sur UPN », « N-AU », « centre de cisaillement »), aucune branche non fusionnée, aucune PR ouverte.

**Aucun type livré d'AS2 ne couvre ces nœuds** : les cinq types (poutre – poteau, faîtage / continuité, poteau sous poutre, éclissage, attache articulée) sont écrits pour des poutres en I ou H, et la page ne propose que les familles IPE, HEA, HEB, HEM et les PRS en I. Le lot correspond aux lignes N-AU (platine d'about sur UPN) et N-TM (traverse sur montant) du catalogue (§ 3), prévues au niveau 2 (phase 5 : composantes + modèle en plaques, à cause de la torsion). **Rien n'est modifié dans le code (pas de nouvelle version).**

| Note | Assemblage | Efforts (kN, kN·m) | Taux de la note | Rigidité (note de rigidité) |
|---|---|---|---|---|
| CON1 | angle de portique soudé, poteau et traverse (pente 10°) en UE 240, raidisseurs de 14 mm | N = −172 ; V = 30 ; M = 120 | soudures **101,6 %** ; déformation plastique 1,4 % | non restituée (0,0, « articulé ») |
| CON4 | traverse UE 240 sur la semelle d'un poteau HEA 200 raidi, platine d'about 10 × 190 × 370, 8 M16 | M = 40 ; V = 20 | boulons 83,1 % ; soudures 99,5 % | non restituée ; rotation 14,7 mrad sous 40 kN·m (soit 2,7 MN·m/rad en sécante) |
| CON5 | traverse UE 240 sur poteau UE 240, platine 12 × 100 × 460 à 2 M16 et deux goussets de 12 mm | M = 20 ; V = 20 | boulons 87,4 % ; soudures 98,1 % | non restituée ; 10,6 mrad sous 20 kN·m (1,9) |
| CON6 | poteau UE 240 sous une poutre UE 240 continue, platine de tête 12 × 90 × 480, 4 M16, raidisseurs | N = −120 | boulons 43,2 % ; soudures 98,5 % | rigidité axiale non restituée ; **livré en v3.75** (N-TP 2) |
| CON7 | traverse UE 240 soudée sur la semelle d'un poteau HEA 200 raidi | M = 60 ; V = 40 | soudures **105,1 %** | non restituée ; 25,3 mrad sous 60 kN·m (2,4) ; **livré en v3.76** (N-TM 2) |
| CON3 | angle de portique UE – UE, plat d'âme de 10 mm soudé et 2 M16 | N = −70 ; V = 70 ; M = 12,8 | boulons 93,2 % ; soudures 98,0 % ; déformation plastique 3,2 % | non restituée ; **livré en v3.74** (N-DC 4) |
| « 8 » | pied de poteau UE 240, platine 20 × 250 × 400, 4 tiges M16 de 300 mm | N = −300 ; M_y = 50 ; M_z = 8 | tiges 73,3 % ; béton 63,8 % ; soudures 98,2 % | non restituée ; 16,8 mrad sous 50 kN·m (3,0) ; axiale 352 MN/m |
| CON10 | raboutage par deux couvre-joints d'âme 8 × 300 × 170, 2 × 4 M16 | V = 50 | boulons 37,2 % (cisaillement seul 29,4 %) ; âme plastifiée (0,5 %) | — |
| CON11 | raboutage par platines d'about 16 × 140 × 355, 10 M16, goussets de 12 mm | M = 40 ; V = 10 | boulons 91,5 % ; soudures 98,1 % | non restituée |
| CON12 | suspente UE 240 sous une poutre UE 240, âme contre âme, 4 M16 | N = 50 ; V_y = 50 ; V_z = 50 | boulons 82,9 % ; déformation plastique 2,1 % | axiale 40 MN/m |
| CON13 | même nœud avec deux cornières L 80×8 soudées, 4 M16 | V = 20 ; M = 20 | boulons 78,6 % ; soudures 98,1 % | **S_j,ini = 2,8 MN·m/rad, semi-rigide** (limite 25,4) ; M_j,Rd = 28,0 kN·m |

**Précision de l'utilisateur sur ces notes (14/12/2026)** : elles sortent des **gabarits de base** du logiciel, sans réglage particulier. Le logiciel permet aussi de régler le **point d'application de la charge** (aux boulons, à une distance donnée, ou au nœud : valeur par défaut) et le **type de modèle** de la barre (N-V, N-V-M…), qui décrit la liaison supposée : N-V est une articulation (seuls l'effort normal et l'effort tranchant sont transmis). Conséquences pour les recoupements : la position des efforts et le type de liaison d'une note sont ceux du gabarit, pas un choix de calcul propre au nœud ; les écarts qui en dépendent sont à lire avec cette réserve (N-DC 4 : effort appliqué au droit des boulons, d'où des boulons sans le moment V·e que l'enveloppe de la rotule leur donne dans FIP ; N-TP 2 : efforts donnés au nœud, dont le moment de 90 kN·m de la poutre) ; une note refaite avec un autre réglage peut lever un doute sur un écart.

Les rigidités « en sécante » sont le rapport M/Φ des valeurs données par la note : c'est une lecture FIP, la note affiche 0,0 et classe ces nœuds « articulés » (sauf CON13). Deux notes dépassent 100 % sur les soudures (CON1, CON7).

**Recoupement possible : CON10 avec le moteur d'éclissage** (`ECL.calculer`, couvre-joints d'âme seuls, profil saisi à la main : il n'est pas proposé par la page). FIP : boulon le plus chargé 21,6 % au cisaillement (26 kN sur deux plans : répartition polaire, excentricité de 81 mm), 31,4 % en pression diamétrale sur l'âme (taux maximal). Note : 29,4 % au cisaillement seul, 37,2 % avec la traction des boulons (jusqu'à 18,7 kN), âme plastifiée. **FIP est moins sévère (0,73 fois la note au cisaillement, 0,84 sur le taux maximal)** : l'effort tranchant d'un U ne passe pas par le plan de l'âme (centre de cisaillement hors de la section), le profilé se tord, les boulons sont tendus et les deux couvre-joints ne sont pas chargés également. **Le type « éclissage » d'AS2 ne doit pas être étendu tel quel aux U.**

Enseignements (à confirmer) :
- **Rigidité** : quel que soit le détail (soudé, platine d'about, sur HEA ou sur U, pied de poteau), un encastrement d'UE 240 sort entre 1,9 et 3,0 MN·m/rad, soit 8 à 13 fois sous la limite « rigide » (25,4 à 6 m). Les platines d'about sans jarret de poutres en I du lot 1 donnaient 8 à 42 MN·m/rad (§ 8.16). C'est la section en U (torsion, distorsion de l'âme mince) qui gouverne, pas l'attache.
- **Liaison S1 (à signaler à la session S1, rien n'est modifié)** : l'option « platines semi-rigides » de S1 prend un forfait S_j = 10·E·I/L ; pour un UE 240 de 6 m, 10·E·I/L = 10,2 MN·m/rad, soit 3 à 5 fois les valeurs de ce lot (et l'écart croît quand la barre est courte). ~~À recouper sur un profilé et une longueur de support réels avant de conclure.~~ Recoupé le 14/12/2026 : § 8.20.
- **Pied de poteau « 8 »** : à AN1, comme les pieds du lot 8 (décision du 10/12/2026). Déjà comparé par AN1 en v3.67 (cas « PU ») ; complément en lecture seule au § 8.21 (14/12/2026).
- **Soudures** : presque toutes les notes sont à 98 – 105 % sur les soudures ; avec une âme de 5,6 mm, la gorge utile est vite limitée par l'épaisseur.

**Livré en v3.66 (décision de l'utilisateur du 10/12/2026 : « oui pour les U, commence par CON4 », avec les familles UPN et UPE existantes, sans famille UE).** Le type « Platine d'about poutre – poteau » accepte une poutre en U (`PLAB.calculerU`, `commun/platine-about.js`) :

- **Méthode** : composantes de la NF EN 1993-1-8 côté poteau (semelle en flexion, âme tendue, comprimée, panneau, M_j,Rd), composantes de la platine retirées ; platine calculée par le modèle en plaques d'AN1 (parois du U indéformables, contact sur la semelle du poteau, boulons en série avec la souplesse du poteau, Tab. 6.11 ; deux lectures de k_3 pour un poteau raidi, enveloppe) ; traction des boulons du modèle × 1,10 (coefficient de modèle FIP) ; rangée du poteau, déformation plastique de la platine (5 %), effort tranchant par boulon avec le couple V·e (âme ou centre de cisaillement), soudures par les formules de la platine d'about et par les efforts du modèle ; rigidité sécante, classement avec S_j/4.
- **Essais écartés** : tronçons en T « à la main » pour le U (longueurs efficaces inventées : trop sévères ou non prudentes selon la lecture) ; modèle en plaques sur appui rigide (boulon côté âme à 1,36 fois la note).
- **Qualification N-AU 1 (CON4)** : boulon le plus tendu 71,0 kN au modèle (note 75,2 ; 0,94), 78,1 kN de calcul (1,04) ; taux des boulons 86,4 % (note 83,1 %) ; rangée du poteau 87,5 % ; cordons de la semelle tendue 105 % (note 98,9 %, plastifiés) ; cordons d'âme 84 % (note 99,5 % : **FIP moins sévère sur ce composant**, alerte « sous la pleine résistance ») ; taux retenu 105 % (note 99,5 % ; 1,06) ; déformation plastique 0,6 % (note 0,3 %) ; rotation 4,3 mrad (note 14,7) : S_j = 9,4 MN·m/rad, valeur prudente S_j/4 = 2,3 (note 2,7). **Écart défavorable documenté** : somme des tractions des quatre boulons tendus 193 kN contre 267 kN dans la note (effet de levier côté poteau, hors du modèle FIP ; couvert par la vérification de la rangée du poteau). 17 tests en direct au manuel.
- **Limites** : une seule note ; pas de pente, de jarret, d'effort normal ni de torsion propre de la poutre ; un U dans un autre type de nœud est refusé avec un message.
- **Liaisons (rien de modifié hors AS2)** : S1 ne liste que les nœuds de poutres en I ou H pour l'envoi vers AS2 ; l'envoi des consoles et traverses en UPN reste à faire avec la session S1.
- ~~À confirmer par l'utilisateur : coefficient de modèle 1,10 ; diviseur 4 de la rigidité ; lecture « CON4 refusé à 105 % » (gorge des ailes à porter de 5 à 6 mm).~~ **Validés par l'utilisateur le 10/12/2026** (« ok pour les 3 points, continue avec CON11 »).

**Livré en v3.68 (demande de l'utilisateur du 10/12/2026 : « continue avec CON11 »).** Le type « Faîtage / continuité de poutre » accepte une poutre en U (`PLAB.calculerU` avec `continu`) ; option « gousset de débord » pour les deux types ouverts aux U :

- **Méthode** : pas de poteau ; zone comprimée de la poutre par la norme (6.21, M_c,Rd) ; modèle en plaques d'une platine avec plan de symétrie (contact sur toute la platine, E/t_p ; boulon = demi-tige) ; traction des boulons × 1,10 ; platine (5 %) ; effort tranchant excentré ; soudures (formules, cordons des rangées sous la traction du modèle, efforts du modèle) ; rigidité S_j = M/(2·θ), classement avec S_j/4.
- **Gousset de débord** : paroi indéformable de plus dans le plan de l'âme (ramenée au nu de la rive si une face sortait de la platine : le moteur lie les deux faces de chaque paroi) ; cordons sur la platine (méthode d'AN1), cordons sur la semelle (v = F/l, q = 4·F·d/l²), contrainte du plat, élancement h/t ≤ 14·ε ; voilement non calculé.
- **Nouvelle vérification pour toute poutre en U** (elle s'applique aussi au nœud livré en v3.66) : parois de la poutre tendues au droit de chaque rangée, transposition de 6.22 avec les sections du Tab. 12 des recommandations CNC2M (à vérifier) ; alerte quand la gorge des ailes est sous la pleine résistance.
- **Qualification N-AU 2 (CON11)** : boulon le plus tendu 90,0 kN au modèle (note 82,8 ; 1,09), 99,0 kN de calcul (1,20) ; taux des boulons 109,5 % (note 91,5 %) ; taux retenu 109,5 % (note 98,1 % sur ses soudures ; 1,12) : **FIP refuse cet assemblage**, que la note accepte. **Écarts défavorables documentés** : somme des tractions 212 kN contre 276 kN (0,77 : les parois déformables de la note répartissent davantage vers la deuxième rangée et le bout des ailes) ; soudures moins sévères que les pointes plastifiées de la note (semelle tendue 80 % contre 98 % ; âme 43 % contre 96 % ; gousset – platine 86 % contre 98 % ; gousset – semelle 42 % contre 98 %), couvertes par l'alerte de pleine résistance ; déformation plastique de la platine 0 % contre 0,5 %. Rigidité : 30,6 MN·m/rad, 7,6 après division par 4 ; **non recoupée** (la note n'en restitue pas ; les autres nœuds du lot sont entre 1,9 et 3,0). Sans gousset (calcul FIP) : boulon 114 kN, cordons de la semelle 119 %. 19 tests en direct au manuel (18 pour N-AU 2, 1 pour les parois de N-AU 1).
- **Limites** : une seule note pour cette configuration ; deux poutres et deux platines identiques ; pas de pente, de jarret, d'effort normal ni de torsion propre ; un U en poteau sous poutre, en éclissage par couvre-joints ou en attache articulée est refusé avec un message.
- ~~Points soumis à l'utilisateur : refus de CON11 à 110 % sur les boulons (note 91,5 %)~~ : **coefficient 1,10 conservé** (« on garde 1,10, continue avec CON5 », 10/12/2026) ; restent la rigidité de la continuité en U (indicative) et les soudures du gousset et de l'âme, moins sévères que la note.

**Livré en v3.69 (demande de l'utilisateur du 10/12/2026 : « on garde 1,10, continue avec CON5 »).** Le type « Platine d'about poutre – poteau » accepte un poteau UPN / UPE avec une poutre en U (`PLAB.calculerU`, `PLAB.calculer` avec `colModele`) ; entraxe w = 0 : une seule file de boulons dans l'axe de la platine :

- **Méthode** : deux modèles en plaques. Modèle de la platine d'about (celui des v3.66 / v3.68 ; boulon = tige seule, contact sur la largeur de la semelle du poteau). Modèle de la semelle du poteau (nouveau) : plaque b_c × (h_p + 3·b_c) d'épaisseur t_fc, tenue par un corps indéformable fait de l'âme (une ligne en rive, rotation libre) et des raidisseurs, appuyée sur la platine supposée indéformable (E/t_p), chargée par le moment seul. Tractions des boulons = enveloppe des deux modèles × 1,10. Panneau d'âme par (6.7) avec l'aire de cisaillement du U, sans (6.8) ; M_Rd = min(F_c,fb ; V_wp/β)·h_1.
- **Vérifications nouvelles** : semelle du poteau (ε_pl ≤ 5 %) ; raidisseurs du poteau (cordons sur la semelle par la méthode d'AN1, cordons sur l'âme en cisaillement sur l_w = h − 2·(t_f + r), contrainte du plat ; × 1,10 côté tendu) ; effort local de l'âme du poteau (moyenne sur 5·(t_fc + r) ≤ t_wc·f_y : transposition, à vérifier) ; alertes de gorge de pleine résistance pour les raidisseurs et pour les goussets (cette dernière s'applique aussi à la continuité, v3.68).
- **Domaine** : raidisseurs du poteau obligatoires au droit des deux semelles de la poutre (refus sinon) ; semelle du poteau centrée sur la platine ; âmes du même côté ; une poutre ; boulons hors de l'âme et du congé du poteau. Un poteau en U avec une poutre en I ou H, ou dans un autre type, est refusé avec un message.
- **Choix de modélisation calé sur la note** : âme articulée (une ligne de liaison) : 79,6 kN ; âme encastrée (deux faces) : 60,0 kN ; âme avec ressort de rotation : 66,4 kN ; note : 79,1 kN.
- **Qualification N-AU 3 (CON5)** : boulon le plus tendu 79,6 kN au modèle (note 79,1 ; 1,01), 87,5 kN de calcul (1,11) ; second boulon 13,8 kN (note 11,3) ; taux des boulons 96,8 % (note 87,4 %) ; taux retenu 96,8 % (note 98,1 % sur le cordon du gousset comprimé ; 0,99, composant différent) : **les deux calculs acceptent l'assemblage**. Semelle du poteau ε_pl 0,89 % (note 1,2 %). **Écarts défavorables documentés** : soudures moins sévères que la note (raidisseur tendu – semelle 31 % contre 71 % ; gousset comprimé – platine 29 % contre 98 % ; gousset tendu 32 % contre 60 % ; âme de la poutre 9,5 % contre 37 %), couvertes par les alertes de pleine résistance ; platine 0,01 % contre 0,2 %. Rigidité : 4,19 MN·m/rad (note 1,89 ; 2,2), 1,05 après division par 4 (0,56). Sans goussets (calcul FIP) : boulon 108,5 kN, refus à 132 %. 20 tests en direct au manuel.
- **Limites** : une seule note ; torsion du poteau et de la poutre, effort normal et moments propres du poteau non comptés ; voilement des raidisseurs et des goussets non calculé ; poteau non raidi, âmes opposées, semelle décalée non traités.
- ~~**Points soumis à l'utilisateur** : raidisseurs obligatoires sur un poteau en U ; âme articulée dans le modèle (calée sur une seule note) ; soudures moins sévères que la note, traitées par alertes et non par un taux.~~ **Validés le 11/12/2026** (« ok pour les 4 points ») : 1. raidisseurs obligatoires sur un poteau en U ; 2. âme du poteau articulée dans le modèle de sa semelle ; 3. les deux valeurs « à vérifier » (transposition de l'effort local de l'âme, formule de l'aire de cisaillement d'un U saisi) restent signalées ; 4. soudures traitées par les alertes de pleine résistance plutôt que par un taux majoré.

**Livré en v3.70 (demande de l'utilisateur du 11/12/2026 : « ok pour les 4 points, continue avec CON12 / CON13 »).** Nouveau type du catalogue « Barre en U attachée âme contre âme sur une poutre en U » (N-AU, quatrième configuration ; moteur `commun/ame-ame.js`, objet `AMA`) : suspente, potelet ou console en U boulonné à plat par son âme sur l'âme d'une poutre en U, sans platine ni soudure :

- **Dans le plan des âmes** (N, V_z, M_y) : répartition polaire élastique ; cisaillement (Tab. 3.4) ; pression diamétrale sur chaque âme selon le sens de l'effort (pince en bout seulement si le boulon pousse vers le bout ; les semelles ne sont pas des bords libres), interaction des composantes (CNC2M § 2.1 (5)).
- **Hors du plan des âmes** (méthode FIP) : efforts de la barre appliqués à son centre de gravité, à y_s du plan de joint : moments N·y_s et V_z·y_s, plus l'effort V_y ; deux modèles en plaques (moteur d'AN1) : âme de la barre attachée puis âme de la poutre, rives encastrées sur les semelles, appui unilatéral sur l'autre âme supposée indéformable ; tractions des boulons = enveloppe × 1,10 ; traction, poinçonnement, interaction, déformation plastique des âmes (5 %).
- **Barre tendue** : section nette de l'âme seule (choix prudent, à vérifier) et cisaillement de bloc. **Rigidité** indicative : composantes k_11 et k_12 du Tab. 6.11, valeur prudente K/8.
- **Page** : carte « Attache âme contre âme » (rangées × files, entraxes, pince en bout, décalage), disposition automatique, combinaisons N, V_z, V_y, M_y, vues 2D (face et coupe) et 3D, efforts par boulon, règles, aide ; champs « Poutre porteuse » et « Barre attachée » limités aux U.
- **Qualification N-AU 4 (CON12)** : boulon le plus tendu 72,7 kN au modèle (note 75,0 ; 0,97), 79,9 kN de calcul (1,07) ; taux retenu 92,5 % par l'interaction (note 82,9 % sur la traction ; 1,12) : **les deux calculs acceptent l'assemblage**. Écart favorable : somme des tractions 212 kN contre 132 kN (effet de levier plus fort). **Écart défavorable documenté** : cisaillement du boulon le plus chargé 17,7 kN contre 37,6 kN (0,47) et pression diamétrale 21 % contre 43 % : la note décharge le boulon le plus tendu de son cisaillement et le reporte sur les autres, FIP garde la répartition égale de la norme et vérifie l'interaction sur chaque boulon. Déformations plastiques des âmes 0,79 % et 0,53 % (note 2,1 % et 0,9 %). Rigidité : 189,8 MN/m par la formule, 23,7 MN/m en valeur prudente (note 40 MN/m). 21 tests en direct (583 au total).
- **Limites** : une seule note ; barres à 90° ; M_z et torsion de la barre non couverts ; flexion, cisaillement, torsion des deux barres et voilement des âmes non vérifiés (facteur critique de la note : 6,11).
- **Points soumis à l'utilisateur** : lecture du chargement de la note (efforts au centre de gravité de la barre, V_y en arrachement) ; rives des âmes encastrées sur les semelles (articulées : ruine plastique que la note ne trouve pas) ; répartition égale du cisaillement conservée (moins sévère que la note sur le cisaillement seul, plus sévère sur l'interaction) ; section nette limitée à l'âme (à vérifier) ; diviseur 8 de la rigidité.

**Livré en v3.71 (même demande, second nœud).** Nouveau type du catalogue « Barre en U attachée par ses ailes sur deux cornières soudées sur une poutre en U » (N-AU, cinquième configuration ; moteur `commun/ailes-cornieres.js`, objet `ACO`) : suspente, potelet ou console en U posé dos à dos contre l'âme d'une poutre en U, âmes non boulonnées, tenu par deux cornières soudées sur l'âme de la poutre et boulonnées sur la face extérieure de ses ailes (une file de boulons par cornière) :

- **Équilibre** (méthode FIP) : effort le long de la barre N/2 ± M_y/h par cornière (tout le moment par le couple des ailes), V_y/2 en travers s'il écarte la barre, excentrement de N (y_s − y_b) repris par la file ; **tout V_z en traction sur un seul boulon** de la cornière tirée (valeur prudente), appui de l'autre cornière non compté.
- **Vérifications** : boulon (cisaillement, pression diamétrale sur l'aile saillante et sur l'aile de la barre selon le sens de l'effort, traction, poinçonnement, interaction) ; ailes en console sous la traction du boulon (transposition du tronçon en T sans effet de levier, Tab. 6.2 et 6.4, **à vérifier**) ; cisaillement et cisaillement de bloc de l'aile saillante ; cisaillement de bloc et section nette des ailes de la barre (**à vérifier**) ; cordon du talon des cornières seul (méthode directionnelle, § 4.5.3.2 **à vérifier**, répartition élastique, pointe 2·T/(π·y_b) sous la traction du boulon). **Rigidité** indicative : S_j = K·h²/2 (Tab. 6.11), valeur prudente S_j/3.
- **Page** : carte « Attache par cornières sur les ailes » (cornière, gorge, boulons, distance de la file à l'âme, pince, décalage), disposition automatique, combinaisons N, V_z, V_y, M_y, vues 2D (face et coupe) et 3D, efforts par boulon et par cordon, règles, aide.
- **Qualification N-AU 5 (CON13)** : cisaillement par boulon 41,7 kN (note 37,2 à 37,9 ; 1,10 à 1,12), traction 20,0 kN sur un boulon (note 20,0), interaction 84,9 % (note 78,6 % ; 1,08) ; cordon de la cornière sans boulon tendu 59,4 % (note 56,2 % ; 1,06). **Écart défavorable documenté** : cordon de la cornière tirée 72,0 % contre 98,1 % en pointe dans la note (0,73 ; cordon plastifié à 0,3 %), 73,2 % par l'estimation de capacité de la même note (0,98) ; taux retenu 84,9 % (boulon) contre 98,1 % (cordon) : 0,87. L'outil affiche une alerte dès que le cordon de la cornière tirée dépasse 70 %. Rigidité 3,82 MN·m/rad par la formule, 1,27 en valeur prudente (note 2,8) ; moment résistant des boulons 28,9 kN·m (note 28,0). 19 tests en direct (602 au total).
- **Limites** : une seule note ; barres à 90° ; M_z et torsion de la barre non couverts ; âme de la poutre porteuse (flexion locale sous les cornières), flexion, cisaillement et torsion des deux barres non vérifiés ; cordon du talon à souder avant la pose de la barre.
- **Points soumis à l'utilisateur** : ~~cordons de la cornière tirée (garder le calcul et l'alerte à 70 %, ou coefficient de modèle de l'ordre de 1,35 sur ces cordons)~~ (« on garde le calcul et l'alerte à 70 % », 11/12/2026) ; tout le moment par le couple des ailes ; tout V_z sur un boulon ; transposition du tronçon en T (rangée d'extrémité seule, congé = épaisseur) ; cordon du talon seul ; section nette limitée aux ailes ; diviseur 3 de la rigidité.

**Livré en v3.72 (demande de l'utilisateur du 11/12/2026 : « on garde le calcul et l'alerte à 70 %, continue avec CON10 »).** Décision enregistrée pour N-AU 5 : calcul des cordons de la cornière tirée maintenu, sans coefficient de modèle, avec l'alerte à 70 %. Nœud livré : **éclissage d'âme d'une poutre en U** (N-AU, sixième configuration), par extension du type « Éclissage de poutre » (moteur `commun/eclissage.js`, objet `ECL`) aux profilés UPN / UPE :

- **Principe** (méthode FIP) : les efforts de la poutre sont pris au centre de gravité de la section, à e_y = y_s − t_w/2 du plan de l'âme (y_s calculé sur la géométrie, ailes d'épaisseur constante) : couple de torsion V·e_y à travers le joint, moment latéral N·e_y. Couvre-joints d'âme seulement (couvre-joints de semelle refusés sur un U).
- **Enveloppe de deux états d'équilibre** : (1) torsion de Saint-Venant des couvre-joints, τ_T = 3·M_x/(n_faces·h_p·t_p²) ajoutée au cisaillement, critère élastique ; traction d'un boulon T = M_x/(n_faces·((n_r − 1)·p_2/2 + h_p/3)), poinçonnement, interaction ; (2) couvre-joints en opposition : le plan de cisaillement et le plat les plus chargés reprennent p_V = min(1 ; 1/2 + e_y/(t_w + t_p)) de V et p_N = 1/2 + e_y/(t_w + t_p) de N. Âme : pression diamétrale et cisaillement de bloc avec les efforts entiers ; âme tendue : section nette de l'âme seule (**à vérifier**). Un seul couvre-joint : torsion entière et flexion latérale du plat, alerte.
- **Page** : type « Éclissage de poutre (… poutre en I, H ou U) », note de la carte, disposition automatique propre aux U (plats entre les congés, deux faces), coupe du U avec son centre de gravité, vue 3D, tableau des boulons (plan le plus chargé, traction), règles, aide.
- **Qualification N-AU 6 (CON10)** : effort des boulons sur l'âme 25,90 kN (note 25,8 ; 1,00), résistances en pression diamétrale 87,81 et 75,61 kN (note 87,8 et 75,6) ; cisaillement dans le plan le plus chargé 25,9 kN, 43,0 % (note 17,5 kN par plan, 29 % ; 1,48) ; interaction 47,6 % (note 37,2 % ; 1,28) ; couvre-joints 346,9 N/mm², 97,7 % en élastique (note : 355,4 MPa, plastifiés à 0,2 %) ; **traction des boulons 5,9 kN contre 18,7 kN au plus dans la note (0,31) : écart documenté**. Taux retenu 97,7 % (couvre-joints) contre 37,2 % (boulons de la note, qui admet la plastification des plaques). 18 tests en direct (620 au total).
- **Limites** : une seule note, sous effort tranchant seul : effort normal excentré et moment non qualifiés ; poutre elle-même (flexion latérale, torsion) non vérifiée ; maintiens proches du joint non pris en compte ; couvre-joints de semelle d'un U non couverts ; pas de rigidité (âme seule).
- ~~**Points soumis à l'utilisateur** : efforts au centre de gravité sans maintien (ou option « poutre maintenue latéralement et en torsion près du joint », qui supprimerait ces moments d'excentrement) ; critère élastique de torsion des plats (98 %) ou plastique (65 % environ) ; tout V sur un plan de cisaillement ; traction des boulons de la note non reproduite ; part p_N de N non plafonnée et section nette de l'âme seule ; couvre-joints de semelle sur un U.~~ **Validés le 11/12/2026** (« ok pour les 6 points, continue avec CON1 ») : calcul gardé tel quel.

**Livré en v3.73 (demande de l'utilisateur du 11/12/2026 : « ok pour les 6 points, continue avec CON1 »).** Nœud livré : **poutre en U soudée sur la semelle d'un poteau en U, raidisseurs** (N-TM, première configuration ; angle de portique soudé, traverse sur montant), nouveau type de la page AS2 et nouveau moteur `commun/poutre-soudee.js` (objet `PSO`) :

- **Principe** (méthode FIP, la norme ne couvrant pas deux profilés en U) : efforts de la poutre au nu de la semelle du poteau (M, V, N) ; ailes F = M/(h − t_f) ± N·A_f/A, âme V et N·A_w/A ; couple de torsion V·e_y repris par les cordons des ailes.
- **Cordons** (§4.5.3.2, méthode directionnelle) : ailes de la poutre (répartition uniforme sur les deux cordons, composantes de la pente) ; âme de la poutre (effort tranchant, part de N, flexion élastique en bout d'âme).
- **Raidisseurs obligatoires** au droit des deux ailes de la poutre (plat entre les ailes du poteau ou platine de tête ; un ou deux cordons) : tout l'effort de l'aile par le cordon sur l'aile chargée du poteau, cisaillement le long du cordon d'âme, couple Q = F·e_s/h_s sur les deux cordons d'aile ; contrainte du plat. Panneau d'âme du poteau : formule (6.7) avec l'aire de cisaillement du U, sans (6.8) (**à vérifier** : transposition à un U). Aile et âme de la poutre.
- **Page** : carte « Poutre soudée sur le poteau, raidisseurs » (pente jusqu'à 30°, gorges, deux raidisseurs, disposition automatique à cordons de pleine résistance), tableau des cordons et des raidisseurs, règles et alertes, élévation et coupe cotées (cordons colorés selon leur taux), vue 3D, aide ; fiche et schéma au référentiel.
- **Qualification N-TM 1 (CON1 ; note de vérification : V = 60 kN, M = 40 kN·m sur la poutre, les efforts du tableau ci-dessus étant ceux de la note de rigidité)** : cordon du raidisseur bas sur l'aile chargée 431,7 N/mm², 99,1 % (note 98,3 à 98,5 % ; 1,01) ; son cordon d'âme 43,4 % (note 45,3 % ; 0,96) ; cordon de la platine de tête (un seul cordon de 4 mm) 198,2 % (note 101,6 % avec 9 % de déformation plastique) : même cordon déterminant, assemblage refusé par les deux calculs ; panneau d'âme 64,7 % (note : âme plastifiée à 1,4 %, admise). **Écarts défavorables documentés** : cordons des ailes de la poutre 53,8 % (note 88,5 à 98,1 % en pointe ; estimation de capacité 59 à 85 %), cordons de l'âme 36,0 % (note 98,4 %), cordon de l'aile opposée du raidisseur bas 24,6 % (note 39 à 43 %). 21 tests en direct (641 au total).
- **Limites** : une seule note, refusée, sous M et V : aucun cas vérifié comparé, effort normal et moment négatif non qualifiés ; efforts de la note donnés au nœud (axe du poteau) et repris au nu de la semelle ; pas de redistribution plastique (les pointes de la note viennent de cordons de raidisseur sous-dimensionnés) ; poteau et poutre eux-mêmes non vérifiés ; pas de rigidité en rotation ; U sur U seulement.
- **Points soumis à l'utilisateur** : ~~tout l'effort de l'aile par le cordon d'entrée du raidisseur ; couple Q sur les deux cordons d'aile ; cordons de la poutre sans coefficient de modèle, avec alerte quand un cordon d'entrée de raidisseur est sous-dimensionné et chargé à plus de 70 % (variante : coefficient de modèle, ou largeur efficace du §4.10) ; raidisseurs obligatoires et platine de tête traitée comme un raidisseur ; panneau par (6.7) sans (6.8) ; efforts lus au nu de la semelle, pas de rigidité, domaine U sur U~~ : **validés par l'utilisateur le 11/12/2026** (« ok pour les 6 points, continue avec CON3 » : calcul gardé tel quel).

**Livré en v3.74 (demande de l'utilisateur du 11/12/2026 : « ok pour les 6 points, continue avec CON3 »).** Nœud livré : **poutre en U attachée par un plat d'âme sur la semelle d'un poteau en U** (N-DC, extension du type « Attache articulée de poutre » ; le « moment » de 12,8 kN·m de la note n'est que V × 175 mm au nœud : l'attache est une articulation), nouveau moteur `commun/plat-ame-u.js` (objet `PAU`), qui appelle `commun/attache.js` (inchangé) :

- **Dans le plan de l'âme** : vérifications de l'attache articulée (3.53), enveloppe de la position de la rotule comprise.
- **Hors du plan** (méthode FIP) : effort au centre de gravité de la poutre (convention des assemblages de U) ; couple V·e_i au plan de joint : traction des boulons par l'enveloppe de deux modèles en plaques (âme tenue par ses ailes et appuyée sur le plat ; plat encastré sur sa soudure et appuyé sur l'âme) × 1,10, poinçonnement, interaction traction – cisaillement, déformation plastique ≤ 5 % ; couple V·e_p : interaction plastique du plat M/M_pl + (V/V_pl + T/T_pl)² ≤ 1 (NF EN 1993-1-1 §6.2.7 : **à vérifier**), cisaillement longitudinal de sens opposé dans les deux cordons (bras t_p + 2·√2·a/3), sans coefficient de modèle, alerte au-delà de 70 % si la gorge n'a pas la pleine résistance ; âme du poteau cisaillée au droit du plat ; torsion de la poutre affichée hors taux (alerte au-delà de la limite élastique de Saint-Venant).
- **Page** : type « Attache articulée de poutre » avec deux U (plat entre les ailes de la poutre ou contre son dos, disposition automatique), tableau des tractions, vue de dessus et vue 3D des deux U, aide ; fiche du référentiel complétée.
- **Qualification N-DC 4 (CON3)** : résistances identiques (F_t,Rd 90,4 kN ; B_p,Rd 105,0 kN ; F_b,Rd 87,8 kN) ; cisaillement du boulon 59,5 kN (note 42,4 kN ; 1,40, enveloppe de la rotule) ; taux retenu 128,8 % (interaction traction – cisaillement) pour 98,0 % dans la note (1,31) : **nœud refusé par FIP, accepté par la note** ; plat à sa limite dans les deux calculs (0,975 ; 0,2 % plastique). **Écarts défavorables documentés** : traction du boulon le plus tendu 38,0 kN (note 57,8 kN ; 0,66), cordons 78,7 % (note 98,0 % en pointe ; 0,80). Dans la note, la poutre est plastifiée en torsion (3,2 %), ce que l'outil ne vérifie pas et signale. 21 tests en direct (662 au total).
- **Limites** : une seule note, dont la poutre est plastifiée en torsion ; plat d'âme seulement, sans grugeage, U sur U ; effort normal, torsion et flexion des barres, flexion locale du plat sous la traction des boulons non traités ; pas de rigidité.
- ~~**Points soumis à l'utilisateur** : effort au centre de gravité de la poutre, excentrements e_i et e_p ; traction des boulons par les modèles en plaques × 1,10 avec la torsion de la poutre hors taux (variante : compter la torsion de Saint-Venant dans le taux, ou majorer davantage la traction) ; plat par l'interaction plastique (un critère élastique refuserait le plat de la note à 138 %) ; cordons sans coefficient de modèle avec l'alerte à 70 % ; âme du poteau seule, plat au droit de l'âme ; domaine limité au plat d'âme.~~ **Validés le 14/12/2026** (« ok pour les 6 points ») : calcul gardé tel quel.

**Livré en v3.75 (demande de l'utilisateur du 14/12/2026 : « ok pour les 6 points […] continue avec CON6 »).** Nœud livré : **poteau en U sous une poutre en U, platine de tête boulonnée** (N-TP, extension du type « Poteau sous poutre »), nouveau moteur `commun/tete-u.js` (objet `TPU`) ; le type en I ou H (`PLAB.tete`) n'est pas modifié :

- **Lecture de la note** : la poutre continue est chargée à ses deux extrémités (V = 60 kN, M = 90 kN·m, soit 91 % de son moment plastique) et le poteau reçoit N = −120 kN ; platine 12 × 90 × 480 à 4 M16 en une file dans l'axe (deux boulons entre les semelles du poteau, un dans chaque débord), deux goussets 5 × 105 × 160 sous les débords, raidisseurs de la poutre de 10 mm au droit des bouts de la platine. Le cisaillement des boulons (24,1 kN sans effort tranchant appliqué) et la plastification des goussets viennent de la **déformation imposée par la poutre fléchie**, pas de l'effort du poteau.
- **Méthode FIP** : deux modèles en plaques (P : platine de tête portée par le poteau et ses goussets, appuyée sur la semelle de la poutre ; S : semelle de la poutre tenue par son âme articulée et ses raidisseurs, appuyée sur la platine) ; deux lectures du point d'application de N en travers de la poutre (G : centre de gravité du poteau ; A : plan de l'âme de la poutre), enveloppe ; tractions × 1,10 ; boulons (Tab. 3.4) ; cordons du poteau ; goussets par l'enveloppe du modèle P et d'une lecture « console » (poutre fléchie reposant sur les bouts de la platine : N/2 par bout sous N seul, réparti sur c = 2·(t_p + t_f)) ; raidisseurs de la poutre ; âme de la poutre (effort local, (6.9) transposée à la longueur d'appui avec ω, k_wc, ρ et les raidisseurs : **à vérifier**, panneau par (6.7) avec l'aire de cisaillement du U) ; cisaillement de compatibilité des boulons (glissement σ_f/E·x comparé au jeu des trous, effort sans jeu par k_11 et k_12) **hors taux**.
- **Page** : type « Poteau sous poutre » avec deux U (une ou deux files, goussets de débord, raidisseurs sous les semelles du poteau ou aux bouts de la platine, disposition proposée), tableau des boulons et des quatre calculs, élévation, vue de dessous et vue 3D, aide ; fiche du référentiel complétée.
- **Qualification N-TP 2 (CON6)** : F_t,Rd identique (90,4 kN) ; platine sans plastification dans les deux calculs ; mêmes pièces déterminantes (goussets et leurs cordons) ; taux retenu **76,8 %** (plat du gousset, lecture « console ») pour **98,5 %** dans la note (0,78) : **FIP moins sévère** ; cordons des goussets 73,8 % et 48,9 % (note 98,5 % et 98,0 %) ; cordons du poteau 19,3 % et 11,4 % (note 49,2 % et 21,4 %) ; boulons : 1 % dans le taux (note 43,2 %), cisaillement de compatibilité hors taux 21,8 kN (note 24,1 kN ; 0,90). 23 tests en direct.
- **Limites** : une seule note, en compression, sur le gabarit de base du logiciel ; traction et moment du poteau non recoupés ; âmes de côtés opposés, poteau tourné, U avec I ou H refusés ; torsion des barres, voilement des goussets et des raidisseurs, rigidité non traités ; pas d'envoi depuis S1.
- ~~**Points soumis à l'utilisateur** : deux lectures G / A du point d'application de N, enveloppe ; goussets par la lecture « console » ; **déformation imposée par la poutre fléchie hors taux** (taux retenu 0,78 fois celui de la note ; alertes : poutre à plus de 70 % de f_y, gousset élancé, cordons sous la pleine résistance, jeu des trous consommé ; variante : compter le cisaillement de compatibilité des boulons dans le taux, ou exiger d'office des goussets et cordons de pleine résistance) ; âme de la poutre par (6.9) transposée (80 à 89 % sans goussets ou sans raidisseurs) ; traction et moment du poteau sans note de recoupement ; domaine limité à deux U aux âmes du même côté.~~ **Validés le 14/12/2026** (« ok pour les 6 points, continue avec CON7 ») : calcul gardé tel quel.

**Livré en v3.76 (demande de l'utilisateur du 14/12/2026 : « ok pour les 6 points, continue avec CON7 »).** Nœud livré : **poutre en U soudée sur la semelle d'un poteau en I ou H raidi** (N-TM, deuxième configuration), par extension du moteur `commun/poutre-soudee.js` (objet `PSO`) ; le calcul d'un U sur un U (v3.73) n'est pas modifié :

- **Lecture de la note** : traverse en U de 240 × 90 soudée sur la semelle d'un poteau HEA 200, S355, sans pente, centre de gravité de la traverse dans l'axe du poteau (excentrement nul) ; cordons des ailes a = 4 mm, de l'âme a = 3 mm, des deux côtés ; quatre raidisseurs de 10 mm (deux par niveau, de part et d'autre de l'âme du poteau), deux cordons a = 5 mm ; M = 60 kN·m et V = 40 kN au nœud. Résultat : soudures 105,1 % (« non vérifié »), tous les cordons de la traverse plastifiés au même niveau (103 à 105 %), cordons d'entrée des raidisseurs à 98 %.
- **Méthode FIP** : cordons de la traverse comme en v3.73 (tout le moment par les ailes) ; position de la traverse en travers de la semelle au choix (centre de gravité dans l'axe du poteau, âme dans l'axe, centrée) ; effort linéique de l'aile f = F·cos α/b ; chaque raidisseur reprend la part en face de lui (F_i = f·l_i), la partie en face de l'âme du poteau y entre directement ; cordon d'entrée sous max(f ; F_i/l), sans étalement à travers la semelle, plus le couple Q_i = F_i·e_i/h_s ; cordon d'âme ; cordon de la semelle opposée ; plat ; panneau d'âme par (6.7) plus le complément (6.8) des raidisseurs, β = 1 (**à vérifier** sur le texte) ; torsion locale du poteau F·y_f et torsion d'ensemble V·y affichées hors taux.
- **Page** : même type (« Poutre en U soudée sur la semelle d'un poteau en U, I ou H »), le poteau en I ou H est gardé ; liste « Position de la poutre sur la semelle du poteau » ; disposition automatique ; tableau des quatre raidisseurs ; coupe et vue 3D avec les deux raidisseurs de chaque niveau ; aide et fiche du référentiel complétées.
- **Qualification N-TM 2 (CON7 ; efforts pris au nœud, comme dans la note)** : la note et FIP refusent le nœud ; taux retenu **130,4 %** (cordons des ailes de la traverse) pour **105,1 %** dans la note (cordons de l'âme) : 1,24, **FIP plus sévère** ; cordons des ailes 130,4 % pour 104,4 % (1,25) ; cordon d'entrée des raidisseurs 95,2 % pour 98,1 % (0,97) ; plat des raidisseurs 289,9 N/mm² pour 279,0 (1,04) ; cordon des raidisseurs sur l'âme du poteau 50,7 % pour 29,3 % (1,73) ; **cordons de l'âme de la traverse 62,9 % pour 105,1 % (0,60)** et cordon de la semelle opposée 14,1 % pour 36,0 % (0,39) : FIP moins sévère sur ces deux cordons, écarts documentés ; panneau 71,7 % (note : âme du poteau plastifiée à 0,8 %). 18 tests en direct.
- **Limites** : une seule note ; raidisseurs obligatoires des deux côtés de l'âme ; flexion locale de la semelle du poteau, torsion du poteau, vérification des barres, voilement, fatigue et rigidité non traités ; poutre en I ou H et poutre soudée sur l'âme du poteau refusées ; pas d'envoi depuis S1.
- ~~**Points soumis à l'utilisateur** : tout le moment par les ailes de la traverse, réparti uniformément (1,25 fois la note sur ces cordons ; variante non programmée : répartition élastique sur l'ensemble des cordons, de l'ordre de 110 % sur ce cas) ; cordon d'entrée des raidisseurs sous l'effort linéique de l'aile, sans étalement ; partage de l'aile entre les deux raidisseurs par les largeurs en face ; raidisseurs obligatoires des deux côtés ; panneau avec le complément (6.8), β = 1 ; position de la traverse au choix, torsions du poteau hors taux, cordons de l'âme de la traverse sans coefficient de modèle (0,60 de la note).~~ **Validés le 14/12/2026** (« ok pour les 6 points, continue avec le recoupement du forfait S1 ») : calcul gardé tel quel.

**Suite** (décision de l'utilisateur) : ~~recoupement du forfait 10·E·I/L de S1~~ (fait le 14/12/2026, § 8.20, aucun outil modifié) ; ~~reste le dernier nœud du lot 9 (« 8 » : pied de poteau, domaine d'AN1)~~ : déjà comparé par AN1 en v3.67, complément en lecture seule au § 8.21 (14/12/2026) ; **le lot 9 est terminé côté AS2**.

**Rédaction d'origine (avant la v3.66)** : faire des assemblages de U le prochain chantier d'AS2 (niveau 2, § 4.1 : extension du modèle en plaques, torsion comprise) ou non ; si oui, par quel nœud commencer (platine d'about sur poteau en H, CON4, le plus proche du type poutre – poteau ; ou âme contre âme boulonnée, CON12 / CON13, fréquente dans les supports) ; ajouter ou non la famille UE aux profilés (elle n'est pas dans la base : UPN et UPE seulement).

### 8.20 Recoupement du forfait S_j = 10·E·I/L de S1 (14/12/2026 ; aucun outil modifié)

Demande de l'utilisateur du 14/12/2026 (« continue avec le recoupement du forfait S1 »). Objet : savoir si le forfait de l'option « platines semi-rigides » de S1 est prudent pour un support réel (profilé, longueur, platine et chevilles de S1), comme annoncé aux § 8.18 et 8.19. **Rien n'est modifié dans S1, dans AN1 ni dans `commun/cbfem.js`** : S1 est lu et exécuté tel quel, le modèle de platine d'AN1 est appelé en lecture seule. Étude de liaison : pas de test au manuel, pas de numéro de version.

**Ce que fait S1** (lecture de `supports/index.html`) : option « Platines (encastrement) », trois choix : « rigides (encastrement parfait) », « semi-rigides : S_j = 10·E·I/L » (par défaut) et « raideur S_j saisie » (une seule valeur pour les deux axes, 500 kN·m/rad par défaut). En semi-rigide, chaque appui encastré reçoit un ressort sur ses deux rotations de flexion, S_j = 10·E·I/L, avec I l'inertie de la barre attachée autour de l'axe considéré et L la longueur de cette barre (1,000 m pour le montant au sol par défaut) ; la torsion reste bloquée. La page annonce : « S_j = 10·E·I/L < 30·E·I/L (seuil de rigidité, NF EN 1993-1-8 §5.2.2.5) — hypothèse prudente qui augmente les déplacements » (limites du §5.2.2.5 : **à vérifier**, extrait toujours non fourni, § 8.18).

**Propriété du forfait** : pour une console, la rotation du pied ajoute 3·E·I/(S_j·L) à la flèche de flexion, soit **+30 % quels que soient le profilé, la longueur, la platine, les chevilles et l'effort normal** (montant par défaut de S1 : 1,46 → 1,95 mm, +34 %). Ce n'est pas un modèle du pied : c'est une majoration fixe des déplacements. Le forfait croît quand la barre raccourcit (1/L) et avec l'inertie du profilé, alors que la rigidité d'un pied dépend de la platine, des chevilles, du bras de levier et de l'effort normal, pas de la longueur de la barre.

**Estimation FIP de la rigidité d'un pied** : `CBFEM.calculer` renvoie la rotation du profilé (`rot`) ; S_j = ΔM/Δθ entre l'état sous N seul et l'état sous N et M. Contrôle préalable sur les pieds des notes, avec les données des tests 3.67 du manuel (h_c = 30 mm, k_a = E·A_s/L_b) ; RHS : tiges à ±190 et ±165 mm, platine 460 × 410 × 20 :

| Pied (note) | Axe fort : FIP ; note ; rapport | Axe faible : FIP ; note ; rapport |
|---|---|---|
| CON26, HEB 300, platine nue de 20 | 69,5 ; 29,6 ; **2,35** | 495 ; 88,3 ; 5,6 |
| CON27, HEB 300, platine de 16 raidie | 75,6 ; 40,1 ; **1,88** | 657 ; 122,5 ; 5,4 |
| CON33, RHS 300×250×10, platine nue de 20 | 72,3 ; 27,7 ; **2,61** | 684 ; 162,0 ; 4,2 |
| Lot 9, pied « 8 », UE 240, platine 400 × 250 × 20 | 47,9 ; 3,0 (sécante lue par FIP : 50 kN·m pour 16,8 mrad) ; **16** | — |

(MN·m/rad ; N = −300 kN.) **Le modèle de platine d'AN1 n'est pas qualifié en rigidité : il est 1,9 à 2,6 fois plus raide que les notes selon l'axe fort**, 4 à 6 fois selon l'axe faible (platine entièrement comprimée : la rigidité ne dépend que de l'appui k_c = E_cm/30 mm), 16 fois pour le U (la rotation de la note comprend la distorsion et la torsion de la section en U, que les parois indéformables du modèle ignorent ; § 8.19). C'est cohérent avec les tractions de tiges sous-estimées de 19 à 51 % des tests 3.67. Sensibilité sur CON26 : il faut diviser k_a par 4 **et** k_c par 10 pour retrouver la note (30,4 contre 29,6) ; aucun recalage n'est fait (domaine d'AN1, un seul cas). **La valeur FIP est donc une borne haute de la rigidité du pied.**

**Supports réels de S1** : platine que S1 envoie à AN1 (entraxes + 80 mm, 150 mm au moins), quatre fixations M12, béton C25/30, N = 0, platine de 10 mm puis de 15 mm (valeur par défaut d'AN1) ; fourchette de la cheville à expansion en béton fissuré (125 kN/mm) au scellement chimique (E·A_s/80 mm) ; axe fort / axe faible, MN·m/rad :

| Profilé, platine, entraxes | Forfait à L = 1 m | Borne haute FIP, t = 10 | Borne haute FIP, t = 15 | Forfait / borne (axe fort) |
|---|---|---|---|---|
| UPN 80, 200 × 200, 120 × 120 | 2,23 / 0,41 | 1,04 – 1,28 / 0,77 – 0,91 | 1,89 – 2,40 / 1,46 – 1,83 | 0,9 à 2,1 |
| **UPN 100**, 200 × 200, 120 × 120 (défaut de S1) | **4,33 / 0,62** | 1,47 – 1,88 / 0,90 – 1,07 | 2,46 – 3,27 / 1,66 – 2,12 | **1,3 à 3,0** |
| UPN 140, 200 × 200, 120 × 120 | 12,7 / 1,32 | 2,27 – 3,05 / 1,10 – 1,35 | 3,37 – 4,76 / 1,97 – 2,57 | 2,7 à 5,6 |
| UPN 200, 320 × 240, 240 × 160 | 40,1 / 3,11 | 3,71 – 4,61 / 1,29 – 1,52 | 6,61 – 8,58 / 2,56 – 3,16 | 4,7 à 10,8 |
| HEA 100, 200 × 200, 120 × 120 | 7,33 / 2,81 | 2,32 – 3,29 / 2,13 – 2,98 | 3,08 – 4,64 / 2,85 – 4,25 | 1,6 à 3,2 |
| IPE 120, 200 × 200, 120 × 120 | 6,67 / 0,58 | 2,42 – 3,32 / 1,49 – 1,93 | 3,42 – 4,97 / 2,23 – 3,14 | 1,3 à 2,8 |

Lecture pour l'UPN 100 de 1 m sur platine de 10 mm : axe fort, la rotation du pied ajoute +69 à +88 % à la flèche avec la borne haute, contre +30 % avec le forfait ; axe faible, +17 à +21 % avec la borne haute. Le forfait dépasse la borne haute dès que la barre est plus courte que 10·E·I/S : 2,3 à 3,0 m selon l'axe fort, 0,6 à 0,7 m selon l'axe faible (1,3 à 1,8 m et 0,3 à 0,4 m avec une platine de 15 mm).

**S1 exécuté tel quel** (chargement par défaut, aucune erreur console ; déplacement ELS du point le plus déplacé, taux maximal) :

| Support | Rigide | Forfait | Saisie 3 270 | 1 880 | 940 | 500 kN·m/rad |
|---|---|---|---|---|---|---|
| Montant au sol UPN 100, H = 1,0 m | 1,46 mm ; 44 % | 1,95 mm ; 44 % | 1,55 mm | 1,63 mm | 1,83 mm | 2,24 mm ; 45 % |
| Montant au sol UPN 100, H = 0,5 m | 0,25 mm ; 31 % | 0,33 mm ; 31 % | 0,29 mm | 0,32 mm | 0,40 mm | 0,55 mm ; 31 % |

| Support | Rigide | Forfait | Saisie 4 610 | 1 850 | 500 kN·m/rad |
|---|---|---|---|---|---|
| Support en U, UPN 100 (montants 1,2 m, traverse 1,0 m) | 1,58 mm ; 32 % | 2,01 mm ; 40 % | 1,63 mm ; 33 % | 1,72 mm ; 34 % | 2,11 mm ; 42 % |
| Idem : moments maximaux des deux pieds ; \|F_z\| maximal d'un pied (ELU) | 0,47 et 0,37 kN·m ; 1,80 kN | 0,47 et 0,34 ; 1,84 | 0,47 et 0,34 ; 1,84 | 0,47 et 0,30 ; 1,89 | 0,47 et 0,26 ; 2,03 |
| Montant au sol UPN 200, H = 1,5 m | 0,58 mm ; 12 % | 0,84 mm ; 17 % | 0,71 mm ; 14 % | 0,95 mm ; 19 % | 2,90 mm ; 58 % |

(La rigidité saisie s'applique aux deux axes : la comparaison avec le forfait, qui diffère par axe, n'est qu'indicative ; le déplacement dimensionnant est celui de l'axe faible du U.)

**Conclusions** (à transmettre ; rien n'est modifié) :
1. Le forfait est **prudent par rapport à l'encastrement parfait** (+30 % environ sur les déplacements), pas par rapport à la rigidité du pied : selon l'**axe fort**, il dépasse la borne haute FIP pour tous les profilés essayés sur une platine de 10 mm (1,7 à 11 fois à 1 m) et, sauf l'UPN 80 sur scellement chimique, sur une platine de 15 mm ; la borne est elle-même environ 2 fois au-dessus des notes. Selon l'**axe faible** d'un U, il est sous la borne haute à 1 m (0,62 contre 0,90 à 2,12 pour l'UPN 100), mais la borne est au moins 2 fois au-dessus des notes (2 fois environ quand la platine décolle, 4 à 6 fois quand elle reste comprimée) : **non conclu**. Il devient optimiste pour les barres courtes et les profilés raides (l'écart croît en I/L).
2. **Enjeu faible sur les supports courants** : montant UPN 100 de 1 m, 1,5 à 2,2 mm pour une limite de 5 mm, taux maximal inchangé (44 à 45 %) ; pour un support à un seul pied (isostatique), la rigidité du pied ne change pas les réactions ni les efforts des chevilles. Support en U : entre l'encastrement et 500 kN·m/rad, l'effort vertical maximal d'un pied augmente de 13 % et le moment du pied le moins chargé baisse de 30 % (2 % et 10 % avec le forfait) ; le moment de l'autre pied ne change pas.
3. **Enjeu réel sur les profilés raides** : UPN 200 de 1,5 m, le critère de déplacement passe de 12 % (rigide) et 17 % (forfait) à 58 % avec 500 kN·m/rad (valeur par défaut du champ de saisie) ; la borne haute FIP de son pied sur platine de 10 mm est de 1,3 à 1,5 MN·m/rad selon l'axe faible (forfait 2,07 à 1,5 m) et de 3,7 à 4,6 selon l'axe fort (forfait 26,7).
4. **Aucune note de comparaison ne porte sur un pied de support** (toutes : HEB 300, RHS 300 ou UE 240, tiges préscellées M16, N = −300 kN) : le recoupement « sur un profilé et une longueur réels » n'est fait qu'avec la borne haute FIP, pas avec une note.

**Propositions pour la session S1** (non faites ici) : reformuler la note de l'option (« plus souple que l'encastrement ; pas une rigidité de pied ») ; plafonner le forfait par une rigidité de pied, S_j = min(10·E·I/L ; S_pied), ou reprendre la rigidité du pied depuis AN1 quand elle sera qualifiée ; une rigidité saisie par axe. **Pour la session AN1** : la rotation du profilé existe déjà dans le résultat du modèle de platine (S_j = M/θ sans nouveau calcul), mais elle ne peut être affichée qu'après une qualification en rigidité (k_a, k_c, parois indéformables), dans le même sens que l'écart connu des tests 3.67.

**Transmis le 14/12/2026** aux sessions S1 et AN1, avec l'accord de l'utilisateur (« ok pour transmettre aux sessions S1 et AN1 ») : un message de liaison à chaque session, qui résume ce paragraphe et y renvoie (constats, limites et propositions ci-dessus ; information seulement, toute évolution de S1 ou d'AN1 se décide dans la session concernée). Aucun fichier de S1 ni d'AN1 n'est modifié.

**Points soumis à l'utilisateur** : ~~accord pour transmettre ces conclusions aux sessions S1 et AN1~~ (donné et fait le 14/12/2026) ; une ou deux notes de comparaison d'un petit pied de support avec sa rigidité (par exemple UPN 100 sur platine 200 × 200 × 10, quatre chevilles M12, sous un moment selon chaque axe) pour conclure selon l'axe faible ; l'extrait du §5.2.2.5.

### 8.21 Pied de poteau « 8 » du lot 9 : déjà comparé dans AN1 ; balayage des raideurs des tiges et du béton d'assise (14/12/2026 ; aucun outil modifié)

Demande de l'utilisateur du 14/12/2026 (« continue avec le pied de poteau « 8 » »). Vérification « déjà fait ? » : **oui, dans AN1**. Le pied « 8 » est le cas « PU » de la v3.67 (10/12/2026, commit `74327c2`, session AN1, fusionnée dans `main`) : poteau en U de 240, platine 400 × 250 × 20, quatre tiges M16 ; comparaison à la note sur les tiges, la platine, les cordons et le béton (chapitre AN1 du manuel, tests « CBFEM – pied PU ») ; tige la plus tendue à −51 % de la note, somme des tractions à −23 % (écarts non sécuritaires, connus, non corrigés), alerte dans AN1 pour les tiges préscellées calculées en platine flexible. Décisions en attente dans la session AN1 : raideurs des tiges et du béton d'assise, coefficients du cône, âme de la bêche, point d'application des efforts d'un U. Avec la décision du 10/12/2026 (pieds de poteau : AN1), **rien n'est à livrer dans AS2 sur ce nœud ; le lot 9 est terminé côté AS2**. Rien n'est modifié dans AN1 ni dans `commun/cbfem.js`.

**Complément en lecture seule** (accord de l'utilisateur du 14/12/2026 pour le noter ici et le transmettre à la session AN1) : le constat de rigidité du § 8.20 éclaire-t-il l'écart sur les tractions ? Balayage de la raideur des tiges k_a et de celle du béton d'assise k_c sur trois pieds des tests 3.67, avec `CBFEM.calculer` appelé tel quel (mêmes données que les tests ; toutes les résolutions convergent). Écarts à la note : tige la plus tendue ; somme des tractions ; rigidité S_j selon l'axe fort (rapport FIP / note) ; pression moyenne du béton.

| Réglage | PP1, H de 300, platine nue de 20 | PP2, platine de 16 raidie | PU, U de 240 (pied « 8 ») |
|---|---|---|---|
| Note | 45,7 kN ; 78,7 kN ; 29,6 MN·m/rad ; 10,2 N/mm² | 43,2 kN ; — ; 40,1 | 52,2 kN ; 62,1 kN ; 3,0 ; 21,4 N/mm² |
| Valeurs par défaut d'AN1 | −28 % ; −19 % ; 2,3 fois ; 12,3 N/mm² | −34 % ; 1,9 fois | −51 % ; −23 % ; 16 fois ; 22,2 N/mm² |
| k_a ÷ 4 et k_c ÷ 10 (retrouve la rigidité de PP1, § 8.20) | −36 % ; −29 % ; 1,0 fois ; 6,3 | −38 % ; 0,8 fois | −55 % ; −33 % ; 6,3 fois ; 10,1 |
| k_a × 3 (piste examinée par AN1 en 3.67) | −8 % ; +4 % ; 3,4 fois ; 11,9 | −13 % ; 2,6 fois | −36 % ; +3 % ; 21 fois ; 20,9 |
| k_c × 0,03 | −11 % ; −8 % ; 1,3 fois ; 4,2 | −11 % ; 0,9 fois | −27 % ; −4 % ; 6,1 fois ; 6,5 |
| k_a × 3 et k_c × 0,03 | +3 % ; +4 % ; 1,6 fois ; 3,9 | +4 % ; 1,1 fois | −15 % ; +8 % ; 6,9 fois ; 5,8 |
| k_a × 3 et k_c × 0,01 | +18 % ; +15 % ; 1,0 fois ; 3,1 | +18 % ; 0,7 fois | 0 % ; +26 % ; 3,8 fois ; 5,0 |

Lecture :
1. **La raideur des tiges ne peut pas rapprocher à la fois les tractions et la rigidité** : assouplir les tiges retrouve la rigidité mais aggrave l'écart des tractions (PP1 : −28 % → −36 %) ; les raidir retrouve les tractions mais éloigne la rigidité (2,3 → 3,4 fois).
2. **Assouplir le béton d'assise va dans le bon sens pour les deux**, mais il faut le multiplier par 0,03 (soit une hauteur h_c de l'ordre de 1 m au lieu de 30 mm) et raidir les tiges par 3 pour retrouver les tractions des deux pieds en H (+3 % et +4 %) avec une rigidité 1,1 à 1,6 fois celle des notes ; la pression moyenne du béton tombe alors à 3,9 N/mm² contre 10,2 dans la note (−62 %), alors qu'elle est retrouvée à +21 % avec les valeurs par défaut. **Aucun couple (k_a, k_c) essayé ne retrouve ensemble les tractions, la rigidité et la pression du béton** ; les deux facteurs n'ont pas de justification physique.
3. **Pied en U : aucun couple ne convient, même sans regarder le béton.** Avec k_a × 3 et k_c × 0,03, la tige la plus tendue reste à −15 % et la rigidité à 6,9 fois la note. L'écart tient surtout à la **répartition** : la note met 84 % de la traction sur une seule tige (52,2 kN sur 62,1), FIP 53 % avec les valeurs par défaut (25,4 et 20,3 kN sur les deux tiges du côté tendu, la plus chargée du côté de l'âme) et 67 % au mieux. Avec k_a × 3, la somme est retrouvée (+3 %) et la tige la plus tendue reste à −36 %.
4. **Hypothèse (non vérifiée)** : la souplesse qui manque n'est ni dans les tiges ni dans le béton, mais dans le profilé et sa liaison à la platine, que les parois indéformables du modèle ne voient pas ; pour le U, la distorsion et la torsion de la section (âme de 5,6 mm) concentrent en plus la traction sur une tige. C'est le sens de la piste « parois déformables » examinée par AN1 en 3.67 et des constats sur les U d'AS2 (§ 8.19 : la section en U gouverne la rigidité, pas l'attache). La position de la tige la plus tendue dans la note (côté de l'âme ou bout des ailes) n'a pas été relue ici.

Limites : trois pieds, une combinaison chacun ; balayage par facteurs entiers, pas un recalage ; la rigidité de PU dans la note est une sécante lue par FIP (§ 8.19). **Aucune conclusion de calcul n'en est tirée dans AS2** : les décisions (raideurs, parois, point d'application) restent celles de la session AN1 et de l'utilisateur.

**Transmis le 14/12/2026 à la session AN1** (message de liaison qui résume ce paragraphe et y renvoie ; information seulement).

## 9. Phases

| Priorité | Sujet | Méthode | Où |
|---|---|---|---|
| 0 | Socle commun : tables de boulons et de matériaux uniques, briques boulons / glissement / bloc (**livré v3.23**) ; tronçon en T et soudures à ajouter avec les phases 1 et 4 | Refactorisation + tests de non-régression | `commun/assemblages.js`, AS1, S1, AN1 |
| 1 | Prescellements (**première version livrée v3.24**, qualification à compléter) | Analytique | AN1 (nouveau type d'ancrage) |
| 2 | Tiges traversantes + contre-plaque sur voile (S1 vérifie déjà les tiges : compléter contre-plaque, platine et voile) | Analytique | AN1 (nouveau mode) |
| 3 | Oreille de levage | Analytique | AS2 (premier type du catalogue) |
| 4 | AS2 niveau 1 + import des efforts Robot (**commencé en v3.28** : moteur de la platine d'about, § 8.2 ; faîtage / continuité en v3.31, § 8.6 ; éclissage boulonné en v3.50, § 8.14 ; attache articulée en v3.53, § 8.15 ; rigidité du type poutre – poteau en v3.54, § 8.16 ; rigidité du faîtage / continuité et de l'éclissage en v3.59, § 8.17 ; rigidité axiale des attaches boulonnées de diagonales, dans AS1 et A1, en v3.65, § 8.18) | Composantes | AS2 |
| 4 bis | Conception automatique (**livrée en v4.05**) : platine d'about, tête de poteau, poutre en U soudée ; lancée depuis AS2, S1 (tous les nœuds) et CS (enveloppe des configurations, nomenclature). Tubes carrés et rectangulaires en v4.07. Restent : tubes ronds, support en T de S1, montant en tube arrêté à la traverse, cornières, U sans raidisseur, DXF des platines dans le cahier d'exécution ; ordre de préférence à confirmer | Recherche sur les moteurs existants | `commun/conception.js` |
| 5 | AS2 niveau 2 (UPN, console, crapaud, sandwich ; **commencé en v3.66** : poutre en U sur platine d'about ; v3.68 : continuité de poutre en U, gousset de débord ; v3.69 : poutre en U sur poteau en U ; v3.70 : barre en U attachée âme contre âme ; v3.71 : barre en U attachée par ses ailes sur deux cornières ; v3.72 : éclissage d'âme d'une poutre en U ; v3.73 : poutre en U soudée sur un poteau en U raidi ; v3.74 : poutre en U attachée par un plat d'âme sur un poteau en U ; v3.75 : poteau en U sous une poutre en U, platine de tête ; v3.76 : poutre en U soudée sur un poteau en I ou H raidi, § 8.19) | Composantes + plaques | AS2 + `commun/cbfem.js` |
| 6 | Niveau 3 Inventor Nastran (standard puis expert ; **export du modèle livré en v4.06** : `commun/nastran-noeud.js`, contrôle `outils/controle-nastran.js`). Restent : qualification dans Nastran, relecture des résultats (.OUT) et vérification des composants, comparaison des nœuds sur tube (Tab. 7.13, U compris) | `.nas` / `.OUT` | AS2 |
| 7 | Bois / métal | NF EN 1995-1-1 §8 + AN | à la demande |

L'ordre est à ajuster selon la liste des nœuds récurrents.

## 10. À obtenir de l'utilisateur

- ~~Accord sur la phase 0~~ (donné le 01/12/2026, livrée en v3.23).
- Liste des nœuds récurrents (croquis ou captures, efforts dominants).
- Règle de calcul des crapauds et sandwichs (§ 6.5).
- Notes Robot d'assemblages (§ 8.1 ; premières notes reçues le 01/12/2026 : pied de poteau EC et CM66, faîtage, jarret), version de Robot et un export anonymisé de ses tableaux d'efforts ; notes IDEA StatiCa au fur et à mesure.
- ~~Choix Lescouarc'h / CM66~~ : recoupement informatif (01/12/2026) ; critère d'articulation de l'AN 5.2.1(2) vérifié ; bêche en phase 1.
- ~~Coefficient γ_M3~~ : annexe nationale appliquée partout (décision du 02/12/2026), S1 corrigé en v3.27.
- Notes de calcul à venir : IDEA StatiCa, Hilti PROFIS (CBFEM, torsion), autres notes Robot ; extraits manquants de la NF EN 1993-1-8 (§3.6.1, Tab. 3.3 et 3.4, §3.9, §3.10.2, §4.5.3, Tab. 6.11).
- Prescellements : cas P1 reçu (01/12/2026) ; restent un pied sur quatre tiges avec rondelles soudées en soulèvement et une tige à crosse, si possible avec une seconde source (IDEA StatiCa, calcul manuel).
- Extraits des NF EN 1992-4 (§6.2.2.3, §7.2.1.3 à 7.2.1.8, §7.2.2.3) et NF EN 1993-1-8 (§6.2.2, §6.2.6.12) ; recommandations CNC2M (ronds lisses, crosses) ; validation de la méthode de la rondelle soudée.
- Lots IDEA 4 à 7 (§ 8.10 à 8.13, 09/12/2026) : ~~effet de levier élastique des platines épaisses (N-CP 9 et 10)~~ : « on garde la norme » (09/12/2026) ; restent les décisions sur la méthode 2 du Tab. 6.2 et la pression diamétrale de l'âme traversée ; ordre de priorité des types suivants (~~éclissage~~ livré en v3.50, ~~attaches articulées~~ livrées en v3.53, débord raidi, profils creux) ;
- Éclissage (§ 8.14) : extraits de la NF EN 1993-1-8 (§3.6.1 (10), §3.7, §3.8, Tab. 3.3 et ses notes) et de la NF EN 1993-1-1 (§6.2.3, §6.2.5, §6.2.6, §6.2.8) pour lever les « à vérifier » ; ~~choix de la répartition du moment entre semelles et âme~~ : « on garde l'enveloppe » (09/12/2026) ; besoin ou non des boulons précontraints et des couvre-joints soudés ; extrait du §7 de la NF EN 1993-1-8 (Tab. 7.1 à 7.14) et du §4.5.3.
- Attache articulée (§ 8.15) : extraits de la publication CECM n°126 (résistance des attaches par cornières, plat d'âme et platine partielle : facteurs 0,8 et 1,27) et du Tab. 6 des recommandations CNC2M N0175 (rotation disponible) pour lever les « à vérifier » ; décision sur les boulons des cornières côté support (calculer la traction et l'effet de levier, ou garder le forfait 0,8) ; besoin ou non de l'effort normal de chaînage, du plat traversant et de l'attache sur profil creux ; une note sans grugeage et une note par une méthode analytique.
- Rigidité (§ 8.16) : confirmation du choix « k_1 fini pour un poteau raidi par des raidisseurs transversaux » (contre la lecture littérale du Tab. 6.11) ; confirmation du classement des attaches articulées par les critères CNC2M et non par la rigidité ; extrait du §5.2.2 de la NF EN 1993-1-8 (classification) ; une note de rigidité d'un nœud non raidi ; besoin ou non du renvoi de S_j vers S1 et A1.
- ~~Rigidité (§ 8.17)~~ : décidé le 10/12/2026 (valeur prudente conservée pour le faîtage / continuité, transposition de k_11 et k_12 validée pour l'éclissage, pas de boulons précontraints).
- Lot 8 (§ 8.18, 10/12/2026) : ~~note de vérification complète~~ (reçue) ; ~~rigidité des pieds de poteau~~ : laissée à AN1, lien vers S1 à faire ; ~~rigidité des attaches de diagonales~~ : livrée en v3.65 ; restent la confirmation des diviseurs 3 et 8 de la valeur prudente et la décision sur le type « gousset de contreventement » (N-GC).
- Lot 9 (§ 8.19, 10/12/2026) : ~~décision sur les assemblages de profilés en U, nœud de départ, famille UE~~ (« oui pour les U, commence par CON4 », UPN / UPE ; livré en v3.66) ; ~~confirmation du coefficient de modèle 1,10 sur la traction des boulons et du diviseur 4 de la rigidité~~ (validés le 10/12/2026 ; CON11 livré en v3.68) ; restent d'autres notes de poutres en U sur platine d'about (profilé, platine non débordante, poteau non raidi, continuité avec rigidité restituée), ~~l'avis sur le refus de CON11 à 110 % (boulons)~~ (« on garde 1,10 », 10/12/2026 ; CON5 livré en v3.69), ~~l'avis sur les raidisseurs obligatoires et l'âme articulée du poteau en U~~ (« ok pour les 4 points », 11/12/2026 ; CON12 livré en v3.70), l'avis sur les choix du nœud âme contre âme (lecture du chargement, rives encastrées, répartition égale du cisaillement, section nette de l'âme, diviseur 8), l'avis sur les choix du nœud à cornières sur les ailes (CON13 livré en v3.71 : ~~cordons de la cornière tirée à 72 % contre 98 % en pointe~~ (« on garde le calcul et l'alerte à 70 % », 11/12/2026), tout V_z sur un boulon, transposition du tronçon en T, cordon du talon seul, diviseur 3), ~~l'avis sur les choix de l'éclissage d'âme d'un U (CON10 livré en v3.72 : efforts au centre de gravité sans maintien, critère élastique de torsion des plats, tout V sur un plan, traction des boulons de la note non reproduite, effort normal non qualifié)~~ (« ok pour les 6 points », 11/12/2026 ; CON1 livré en v3.73), ~~l'avis sur les choix de la poutre en U soudée sur un poteau en U (tout l'effort par le cordon d'entrée du raidisseur, cordons de la poutre à 54 % et 36 % contre 88 à 98 % en pointe dans la note, raidisseurs obligatoires, panneau par (6.7), efforts au nu de la semelle)~~ (« ok pour les 6 points », 11/12/2026 ; CON3 livré en v3.74), ~~l'avis sur les choix du plat d'âme entre deux U (effort au centre de gravité, traction des boulons à 38 kN contre 58 kN dans la note dont la poutre est plastifiée en torsion, torsion de la poutre hors taux, interaction plastique du plat, cordons à 79 % contre 98 % en pointe)~~ (« ok pour les 6 points », 14/12/2026 ; CON6 livré en v3.75), ~~l'avis sur les choix du poteau en U sous une poutre en U (lectures G / A du point d'application de N, lecture « console » des goussets, déformation imposée par la poutre fléchie hors taux : 77 % contre 98,5 % dans la note, âme de la poutre par (6.9) transposée, traction et moment non recoupés)~~ (« ok pour les 6 points », 14/12/2026 ; CON7 livré en v3.76), ~~l'avis sur les choix de la poutre en U soudée sur un poteau en I ou H (tout le moment par les ailes : 130 % contre 105 % dans la note, cordon d'entrée des raidisseurs sans étalement, partage par les largeurs en face, raidisseurs obligatoires des deux côtés, panneau avec (6.8), position de la poutre et torsions du poteau hors taux, cordons de l'âme à 63 % contre 105 %)~~ (« ok pour les 6 points », 14/12/2026), le dernier nœud du lot (« 8 », AN1) ; ~~recoupement du forfait 10·E·I/L de S1~~ (fait le 14/12/2026, § 8.20).
- Recoupement du forfait de S1 (§ 8.20, 14/12/2026) : ~~accord pour transmettre les conclusions aux sessions S1 et AN1~~ (transmis le 14/12/2026) ; une ou deux notes de comparaison de petits pieds de support avec leur rigidité (par exemple UPN 100 sur platine 200 × 200 × 10, quatre chevilles M12) ; l'extrait du §5.2.2.5 de la NF EN 1993-1-8 (limites de rigidité des pieds de poteau).
- Version d'Inventor Nastran, lancement en ligne de commande possible ou non, un petit modèle exemple (`.nas` + `.f06`).
- Statut des oreilles de levage (structure ou accessoire de levage).

## 11. Veille normative

La nouvelle génération d'Eurocodes (NF EN 1993-1-8 et NF EN 1995 révisées) changera formules et numéros de paragraphes à l'entrée en vigueur des nouvelles annexes nationales : prévoir la référence d'édition dans chaque vérification et dans la note.
