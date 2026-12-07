/* =====================================================================
   RÉFÉRENTIEL — fiches vulgarisées (normes, notions, formules)
   Chaque fiche : id (ancre), titre, theme, bref (2-3 lignes), corps (HTML), refs, calc (calculettes concernées)
   ===================================================================== */
const FICHES = [
/* ---------------- NORMES ---------------- */
{ id: "normes", theme: "Normes", titre: "Les textes utilisés par les calculettes",
  bref: "Les Eurocodes donnent les règles européennes ; l'Annexe nationale (AN) fixe les valeurs propres à la France. Les deux se lisent toujours ensemble.",
  corps: `<table><tr><th>Texte</th><th>Sujet</th><th>Outils</th></tr>
  <tr><td>NF EN 1990 + AN</td><td>Bases de calcul : états limites, combinaisons d'actions, coefficients γ et ψ</td><td>P1, P2, S1, NH</td></tr>
  <tr><td>NF EN 1991-1-1 + AN</td><td>Poids volumiques (Annexe A), poids propres, charges d'exploitation et garde-corps</td><td>G1, Q1, NH, P1</td></tr>
  <tr><td>NF E 85-015</td><td>Éléments d'installations industrielles – moyens d'accès permanents : escaliers, échelles, garde-corps (cas général industriel)</td><td>Q1</td></tr>
  <tr><td>NF E 85-014</td><td>Moyens d'accès permanents : passerelles et plates-formes (non intégrée dans les outils)</td><td>—</td></tr>
  <tr><td>NF EN ISO 14122-2 et -3</td><td>Moyens d'accès permanents aux machines (machines spéciales) : plates-formes, passerelles, garde-corps</td><td>Q1</td></tr>
  <tr><td>NF EN 1991-1-3 + AN</td><td>Neige (cartes, coefficients de forme)</td><td>C1, S1, P1</td></tr>
  <tr><td>NF EN 1991-1-4 + AN</td><td>Vent (pression, coefficients de pression et de force)</td><td>C1, S1, P1, P2</td></tr>
  <tr><td>Recommandations CNC2M N0380 (2017)</td><td>Application de l'EN 1991-1-4 aux structures métalliques</td><td>C1</td></tr>
  <tr><td>NF EN 1993-1-1 + AN</td><td>Calcul des structures en acier : résistance, flambement, déversement, flèches</td><td>P1, P2, S1</td></tr>
  <tr><td>NF EN 1993-1-8 + AN</td><td>Assemblages : boulons, pinces, soudures</td><td>S1, AS1, AN1, A1</td></tr>
  <tr><td>NF EN 1992-4 + AN (déc. 2022)</td><td>Fixations dans le béton : chevilles mécaniques et chimiques, modes de rupture, coefficients partiels, séisme (catégories C1 / C2)</td><td>AN1</td></tr>
  <tr><td>NF EN 1993-1-5 annexe C</td><td>Calcul des plaques par éléments finis : loi de l'acier, limite de déformation plastique de 5 % (C.8)</td><td>AN1 (CBFEM)</td></tr>
  <tr><td>ETE (évaluations techniques européennes) des chevilles</td><td>Valeurs caractéristiques par produit : N<sub>Rk,s</sub>, k₁, adhérence τ<sub>Rk</sub>, γ<sub>inst</sub>, h<sub>ef</sub>, s<sub>min</sub>, c<sub>min</sub> (ex. ETA-19/0601 HIT-HY 200-A V3, ETA-21/0878 HST4)</td><td>AN1</td></tr>
  <tr><td>NF EN 1998-1 + AN, arrêté du 22/10/2010</td><td>Séisme : zonage, spectre, éléments non structuraux</td><td>C1, S1</td></tr>
  <tr><td>CODETI, NF EN 13480-3, ASME B31.3</td><td>Tuyauteries : contraintes admissibles, flexibilité</td><td>T1, S1</td></tr></table>
  <p>Une <b>Annexe nationale</b> ne réécrit pas la norme : elle choisit les « paramètres déterminés au niveau national » (valeurs de vent, coefficients partiels, cartes…). Quand l'AN dit « valeur recommandée », c'est la valeur proposée dans la norme européenne.</p>`,
  refs: "Catalogue AFNOR ; NF EN 1990 §1.1." },

/* ---------------- BASES DE CALCUL ---------------- */
{ id: "etats-limites", theme: "Bases de calcul", titre: "ELU, ELS : vérifier la résistance et l'usage",
  bref: "ELU (état limite ultime) : la structure ne doit pas rompre ni flamber. ELS (état limite de service) : elle ne doit pas trop se déformer ni vibrer.",
  corps: `<p>À l'<b>ELU</b>, on majore les charges (coefficients γ<sub>F</sub> : 1,35 sur le permanent, 1,5 sur le variable) et on minore la résistance du matériau (γ<sub>M</sub>). En France, pour l'acier, γ<sub>M0</sub> = γ<sub>M1</sub> = 1,0 et γ<sub>M2</sub> = 1,25 (boulons).</p>
  <p>À l'<b>ELS</b>, on prend les charges réelles (non majorées) et on compare les déplacements à des limites (L/150, L/200…) fixées pour le confort, l'aspect ou le bon fonctionnement (tuyauteries, bardages).</p>
  <div class="form">Vérification ELU : E<sub>d</sub> ≤ R<sub>d</sub> &nbsp;⇔&nbsp; taux = E<sub>d</sub> / R<sub>d</sub> ≤ 100 %</div>`,
  refs: "NF EN 1990 §3.3, §3.4, §6.4, §6.5 ; NF EN 1993-1-1/NA §6.1.", calc: "P1, P2, S1" },
{ id: "combinaisons", theme: "Bases de calcul", titre: "Les combinaisons d'actions",
  bref: "On ne fait pas agir toutes les charges à leur maximum en même temps : une action variable « dominante » à 100 %, les autres réduites par un coefficient ψ₀.",
  corps: `<div class="form">ELU (6.10) : 1,35·G + 1,5·Q<sub>1</sub> + Σ 1,5·ψ<sub>0,i</sub>·Q<sub>i</sub> &nbsp;(et 1,0·G si le permanent est favorable)<br>
  ELS caractéristique : G + Q<sub>1</sub> + Σ ψ<sub>0,i</sub>·Q<sub>i</sub><br>Situation sismique : G + ψ<sub>2</sub>·Q + A<sub>Ed</sub></div>
  <p>Exemple : avec du vent (ψ<sub>0</sub> = 0,6) et de la neige (ψ<sub>0</sub> = 0,5), on étudie « neige dominante + 0,6 × vent » et « vent dominant + 0,5 × neige ». Les calculettes génèrent toutes les combinaisons et retiennent la plus défavorable pour chaque vérification.</p>
  <p>Les directions de vent (±X, ±Y) ne se cumulent pas entre elles : ce sont des cas exclusifs.</p>`,
  refs: "NF EN 1990 §6.4.3.2 (éq. 6.10), §6.5.3, Tableau A1.1 + AN (ψ), Tableau A1.2(B).", calc: "P1, P2, S1" },
{ id: "charges", theme: "Bases de calcul", titre: "Les actions : G, Q, S, W, T, E",
  bref: "G : permanent (poids propres). Q : exploitation. S : neige. W : vent. T : température (dilatation, frottement). E : séisme.",
  corps: `<ul><li><b>G</b> : poids des profilés, des tuyaux pleins, du calorifuge, des équipements.</li>
  <li><b>Q</b> : charges d'exploitation des planchers (catégories A à E), personnel d'entretien.</li>
  <li><b>S</b> : neige au sol s<sub>k</sub> × coefficient de forme μ (voir <a href="#neige">Neige</a>).</li>
  <li><b>W</b> : vent q<sub>p</sub> × coefficient de pression ou de force (voir <a href="#vent">Vent</a>).</li>
  <li><b>T</b> : pour un support de tuyauterie, le frottement μ·G quand le tuyau se dilate, et les efforts des points fixes (voir <a href="#supportage">Supportage</a>).</li>
  <li><b>E</b> : séisme (voir <a href="#seisme">Séisme</a>). <b>EP</b> : épreuve hydraulique (tuyauteries pleines d'eau), cas temporaire.</li></ul>`,
  refs: "NF EN 1990 §4.1 ; NF EN 1991-1-1 Tab. 6.2 + AN.", calc: "toutes" },
{ id: "permanentes", theme: "Bases de calcul", titre: "Charges permanentes : complexes, tuyauteries, équipements",
  bref: "Tout ce qui pèse en permanence en plus de la structure calculée : couverture, bardage, plancher, réseaux, garde-corps, tuyauteries en service, équipements. Le poids propre de la structure est ajouté par chaque calculette.",
  corps: `<div class="form">Complexe : g = (1 + m)·Σ ρ<sub>i</sub>·e<sub>i</sub>·g<sub>0</sub> (ou masse surfacique) &nbsp;·&nbsp; Tuyauterie : q = g<sub>0</sub>·(m<sub>tube</sub> + m<sub>calo</sub> + m<sub>contenu</sub>) par mètre</div>
  <ul><li><b>Poids volumiques</b> : Annexe A de la NF EN 1991-1-1 (béton armé 25 kN/m³, acier 77 à 78,5 kN/m³, bois, maçonnerie, matières stockées…), sinon fiches fabricants. Pour une fourchette, l'AN impose la <b>valeur médiane</b> si le projet ne précise rien.</li>
  <li><b>Tuyauterie</b> : à vide (tube + calorifuge), en service (+ fluide) et pleine d'eau (épreuve). Le contenu en service est classé en <b>G</b>. Si le fluide est plus léger que l'eau (gaz, vapeur, hydrocarbures légers), il faut prévoir la situation d'<b>épreuve hydraulique</b> : la ligne est remplie d'eau à la place du fluide, et cette eau est une action variable <b>Q</b> (situation transitoire) : 1,35·q<sub>vide</sub> + 1,5·q<sub>eau</sub>, sans autre action variable. Dans G1, la liste des lignes se reprend du <b>cahier de supportage</b> (repères de lignes et DN de la maquette, propriétés du tube du support S1 qui porte la ligne).</li>
  <li><b>Équipements</b> (Coriolis, CTA, pompe) : masse à vide en G ; le contenu en G s'il est stable, sinon en Q (à préciser).</li>
  <li><b>Divers / réseaux</b> (éclairage, sprinkler, gaines) : provisions forfaitaires à confirmer par les lots concernés.</li></ul>`,
  refs: "NF EN 1991-1-1 §2.1, §4, §5, Annexe A ; NF EN 1990 §3.2, §4.1.1.", calc: "G1, S1, T1, NH" },
{ id: "exploitation", theme: "Bases de calcul", titre: "Charges d'exploitation : catégories, q_k et Q_k",
  bref: "Chaque usage a sa charge répartie q_k (effets d'ensemble) et sa charge concentrée Q_k (effets locaux) ; les deux ne se cumulent pas. La France fixe ses propres valeurs dans l'annexe nationale.",
  corps: `<table><tr><th>Usage</th><th>q<sub>k</sub> (kN/m²)</th><th>Q<sub>k</sub> (kN)</th></tr><tr><td>A habitation</td><td>1,5</td><td>2,0</td></tr><tr><td>B bureaux</td><td>2,5</td><td>4,0</td></tr><tr><td>C lieux de réunion (C1 à C5)</td><td>2,5 à 5,0</td><td>3,0 à 7,0</td></tr><tr><td>D commerces</td><td>5,0</td><td>5,0 / 7,0</td></tr><tr><td>E1 stockage</td><td>7,5</td><td>7,0</td></tr><tr><td>F / G véhicules légers / moyens</td><td>2,3 / 5,0</td><td>15 / 90</td></tr><tr><td>Usage inconnu</td><td colspan="2">comme D1</td></tr><tr><td>H toiture inaccessible (pente &lt; 15 %, étanchée)</td><td>0,8</td><td>1,5</td></tr><tr><td>Passerelle d'accès aux machines (ISO 14122-2)</td><td>2,0</td><td>1,5 sur 200 × 200 mm</td></tr><tr><td>Escalier et palier industriels (NF E 85-015 §5.1.2.1)</td><td>2,0 (1,5 accès occasionnel, une personne de front)</td><td>1,0 sur 100 × 100 mm</td></tr></table>
  <ul><li>q<sub>k</sub> pour les poutres, poteaux, fondations ; Q<sub>k</sub> pour le platelage, le caillebotis, les solives.</li><li>Toiture H : charge d'entretien, jamais cumulée avec la neige ni le vent.</li><li>Grandes surfaces : réduction α<sub>A</sub> = 0,77 + 3,5/A ≤ 1 (A, B, C3, D1, F), non cumulable avec la réduction α<sub>n</sub> en fonction du nombre d'étages.</li><li>Garde-corps : force horizontale linéique à hauteur de main courante (≤ 1,20 m) : 0,6 kN/m (A, B, C1), 1,0 (C2 à C4, D), 3,0 (C5), 2,0 minimum (E) selon l'AN ; garde-corps de bâtiment : NF P 01-012.</li><li><b>Garde-corps industriels (NF E 85-015 §7.3.2)</b> : F<sub>min,ser</sub> = 300 N par mètre d'entraxe des montants (30 daN/m), flèche &lt; 30 mm et résiduelle ≤ 3 mm ; ELU F<sub>ult</sub> = γ<sub>M1</sub> × 1,5 × F<sub>min,ser</sub> = 1,725 F<sub>min,ser</sub> (γ<sub>M1</sub> = 1,15 à défaut). Par le calcul (§7.3.4) : flèche ≤ 30 mm sous 1,2 F<sub>min,ser</sub> et comportement élastique sous 1,2 F<sub>ult</sub> ≈ 2,07 F<sub>min,ser</sub>. <b>Machines spéciales (NF EN ISO 14122-3 §8.2.2)</b> : même F<sub>U</sub> = 300 N/m, essai de résistance à F<sub>S</sub> = 1,75 F<sub>U</sub> (525 N/m).</li></ul>`,
  refs: "NF EN 1991-1-1 §6.3, §6.4 + AN (NF P 06-111-2) Tab. 6.2(NF), 6.8(NF), 6.10(NF), 6.12(NF), §6.3.1.2(10)-(11) ; NF P 01-012 ; NF E 85-015 ; NF EN ISO 14122-2 et -3.", calc: "Q1, NH" },
{ id: "note-hyp", theme: "Bases de calcul", titre: "La note d'hypothèses",
  bref: "Document de début d'affaire qui fixe, avant tout calcul, les règles, les matériaux, les charges et les combinaisons : tout le monde calcule ensuite avec les mêmes données.",
  corps: `<p>Contenu type : objet, références normatives, hypothèses générales (durée d'utilisation, classe de conséquences, matériaux), charges permanentes, d'exploitation, climatiques et sismiques, combinaisons et coefficients ψ. Dans FIP Études : C1 + G1 + Q1 → <b>NH</b>, en version simplifiée, classique (tableaux et schémas) ou complète (détail des calculs).</p><p>Elle cite les <b>documents de référence</b> (plans, CCTP, mails, comptes rendus avec leur indice et leur date : ce sont eux qui justifient une hypothèse en cas de litige ou de modification) et récapitule les <b>unités</b> employées (kN, kN/m², MPa… ; 1 kN = 100 daN). Ces deux tableaux sont repris dans les notes de calcul.</p>`,
  refs: "NF EN 1990 §2 (durée d'utilisation Tab. 2.1(NF)), Annexe B (classes de conséquences), §6.4, §6.5.", calc: "NH" },
{ id: "rapport", theme: "Bases de calcul", titre: "Le rapport de calcul",
  bref: "Document qui justifie l'ouvrage : il rappelle les hypothèses (renvoi à la note d'hypothèses), présente le modèle, les vérifications avec leurs taux, les descentes de charges et conclut. Il doit permettre à un contrôleur de refaire le cheminement.",
  corps: `<p>Contenu type : identification, objet, documents de référence, unités, hypothèses, ossature (modèle, chargements, combinaisons, stabilité, vérifications), éléments secondaires, assemblages, descentes de charges, synthèse des taux et conclusion. Dans FIP Études : outil <b>RC</b>, alimenté par A1, le cahier de supportage et AS1.</p>`,
  refs: "NF EN 1990 §2, Annexe B (gestion de la qualité) ; usages de contrôle technique.", calc: "RC, NH" },
{ id: "projet", theme: "Normes", titre: "Projets : identification, enregistrement, fichier projet",
  bref: "Les données saisies restent dans le navigateur du poste. En haut de l'accueil : le projet de travail (liste des projets enregistrés, avec recherche par mot clé), son identification, reprise dans tous les outils, et l'état de chaque module. Pour qu'un projeteur et un calculateur travaillent sur la même affaire, on échange un fichier projet (.json) qui contient tout.",
  corps: `<ul><li><b>Identification du projet</b> (accueil) : n° d'affaire, intitulé, client, site, phase et logo sont communs à tous les outils (cartouches, notes Word, plans) ; une modification faite dans un outil revient à l'accueil. Bon pour et auteurs sont proposés par défaut. N° de document, indice et date restent propres à chaque document.</li><li><b>Modules reliés</b> : les données de base sont saisies une fois et reprises par tous les modules (C1 → S1 et cahier ; S1 ↔ AN1 pour les chevilles ; S1 → cahier → rapport de calcul).</li><li><b>Enregistrer</b> (💾 sur chaque page, Ctrl+S) : valide les modifications ; un module n'est « renseigné » qu'après une saisie, « modifié, non enregistré » tant qu'il n'est pas validé.</li><li><b>Auteurs</b> : chaque modification est attribuée à l'utilisateur connecté (colonne « Modifié par » de l'accueil, journal du projet).</li><li><b>Conflits</b> : à l'ouverture du fichier projet d'un collègue, un module modifié des deux côtés depuis le dernier échange déclenche une alerte (qui, quand) ; on garde sa version ou on prend celle du fichier, le choix est tracé au journal.</li><li><b>Liste des projets</b> : la le champ « 🔎 » liste les projets enregistrés dans ce navigateur et les filtre par mot clé (n°, intitulé, client, site, phase) ; « Ouvrir » ouvre un projet, le projet en cours étant d'abord enregistré dans la liste ; « 🗑 » le supprime (exporter avant pour le garder). Fermer les autres onglets avant de changer de projet.</li><li><b>État par module</b> : ○ non renseigné, ● renseigné mais jamais exporté, ▲ modifié depuis le dernier export, ✔ à jour (identique au dernier fichier exporté ou importé), avec la date de dernière modification.</li><li><b>Exporter</b> (accueil ou rapport de calcul) en fin de session, ranger le fichier sur le réseau FIP / SharePoint de l'affaire.</li><li><b>Ouvrir un fichier projet</b> sur l'autre poste : il devient le projet de travail ; le projet précédent reste dans la liste.</li><li><b>Nouveau projet</b> : enregistre le projet en cours dans la liste et repart d'un projet vide.</li><li>Un seul fichier à jour à la fois : convenir de qui « tient la main » (projeteur pour le cahier et les plans, calculateur pour S1 et le rapport).</li></ul>`,
  refs: "Organisation interne FIP.", calc: "toutes" },
{ id: "taux", theme: "Bases de calcul", titre: "Taux de travail, taux cible et couleurs",
  bref: "Le taux de travail = sollicitation / résistance. Vert ≤ taux cible, jaune entre le taux cible et 100 %, rouge au-delà de 100 %.",
  corps: `<p>Le <b>taux cible</b> (90 % par défaut) laisse une marge en APS/APD : les charges et la géométrie évoluent souvent en phase d'exécution. Un taux jaune n'est pas faux, mais il faudra peut-être reprendre le profilé.</p>
  <p>Le <b>critère dimensionnant</b> est celui qui a le plus fort taux (résistance, stabilité, déplacement…) : c'est lui qu'il faut améliorer.</p>`,
  refs: "Pratique FIP (prédimensionnement).", calc: "P1, P2, S1, T1" },

/* ---------------- CLIMAT ---------------- */
{ id: "vent", theme: "Actions climatiques", titre: "Le vent : de la carte à la pression q_p",
  bref: "La carte donne une vitesse de référence. On la corrige selon le terrain (rugosité), la hauteur et le relief, puis on la transforme en pression.",
  corps: `<div class="form">v<sub>b</sub> = c<sub>dir</sub>·c<sub>season</sub>·v<sub>b,0</sub> &nbsp;(zone 1 à 4 : 22 à 28 m/s)<br>
  v<sub>m</sub>(z) = c<sub>r</sub>(z)·c<sub>o</sub>(z)·v<sub>b</sub> avec c<sub>r</sub> = k<sub>r</sub>·ln(z/z<sub>0</sub>)<br>
  q<sub>p</sub>(z) = [1 + 7·I<sub>v</sub>(z)]·½·ρ·v<sub>m</sub>²(z) &nbsp;(ρ = 1,225 kg/m³)</div>
  <ul><li><b>Rugosité</b> (catégories 0 à IV) : plus le terrain est lisse (mer, plaine), plus le vent est fort au sol. On prend la plus lisse rencontrée autour du site.</li>
  <li><b>Hauteur z</b> : le vent augmente avec la hauteur (profil logarithmique). En dessous de z<sub>min</sub>, la valeur est constante.</li>
  <li><b>Turbulence I<sub>v</sub></b> : les rafales ; le terme 7·I<sub>v</sub> transforme le vent moyen en vent de pointe.</li>
  <li><b>v<sub>b,0</sub> imposé</b> : quand le cahier des charges ou une étude de vent fixe la vitesse de base de référence (site cyclonique, par exemple), C1 permet de la saisir à la place de la valeur de zone. Vérifier qu'il s'agit bien d'une vitesse moyenne sur 10 min à 10 m en catégorie II (et non d'une rafale).</li>
  <li><b>Relief c<sub>o</sub></b> : 1 en terrain sans relief marqué ; procédure 1 de l'AN (altitude du site par rapport aux points à 500 m et 1 000 m) ; au-delà de 1,15, étude spécifique.</li></ul>
  <p><b>Ordres de grandeur</b> : à 10 m de hauteur, q<sub>p</sub> ≈ 0,5 kN/m² (zone 1, terrain bocager) à 1,5 kN/m² (zone 4, bord de mer).</p>`,
  refs: "NF EN 1991-1-4 §4.2 à §4.5 + AN (Tab. 4.1 NA, 4.12 à 4.14-NA, 4.20-NA).", calc: "C1 → S1, P1, P2" },
{ id: "coef-vent", theme: "Actions climatiques", titre: "Coefficients de pression et de force",
  bref: "La pression q_p ne suffit pas : le vent pousse ou aspire selon la forme. Les coefficients c_pe, c_pi (bâtiments) et c_f (objets, profilés) traduisent cette forme.",
  corps: `<div class="form">Paroi : w = q<sub>p</sub>(z<sub>e</sub>)·(c<sub>pe</sub> − c<sub>pi</sub>) &nbsp;&nbsp; Objet, barre : F = c<sub>f</sub>·q<sub>p</sub>(z<sub>e</sub>)·A<sub>ref</sub></div>
  <ul><li><b>c<sub>pe</sub></b> (extérieur) : positif = pression (face au vent, zone D), négatif = dépression/aspiration (côtés, toiture, arrière). Les zones A, B, C, F, G… se mesurent avec e = min(b ; 2h).</li>
  <li><b>c<sub>pe,10</sub> / c<sub>pe,1</sub></b> : pour les surfaces ≥ 10 m² ou ≤ 1 m². En charpente on utilise c<sub>pe,10</sub> (CNC2M §7).</li>
  <li><b>c<sub>pi</sub></b> (intérieur) : +0,2 et −0,3 si la perméabilité des façades n'est pas connue (AN) ; avec une grande ouverture sur une face (« face dominante »), l'intérieur prend 75 à 90 % de la pression extérieure de cette face ; sinon c<sub>pi</sub> se lit sur la figure 7.13 selon la part d'ouvertures en dépression μ.</li>
  <li><b>c<sub>p,net</sub></b> (net) : ce qui agit vraiment sur la paroi, extérieur moins intérieur : c<sub>p,net</sub> = c<sub>pe</sub> − c<sub>pi</sub>. On prend pour chaque zone le c<sub>pi</sub> le plus défavorable : une aspiration extérieure (−1,3) et une surpression intérieure (+0,2) s'additionnent (−1,5). Auvents et murs isolés : c<sub>p,net</sub> donné directement par les tableaux (pas d'intérieur).</li>
  <li><b>c<sub>f</sub></b> des profilés : l'AN donne des valeurs par forme (cornière, U, I, H, tubes) selon l'angle du vent ; un tube rond (tuyau) a c<sub>f</sub> ≤ 1,2.</li>
  <li><b>Toitures isolées</b> (auvents) : c<sub>f</sub> dépend de l'encombrement φ dessous (0 vide, 1 encombré).</li></ul>`,
  refs: "NF EN 1991-1-4 §5.2, §7.2 (Tab. 7.1 à 7.4), §7.2.9 (c_pi, éq. 7.1 à 7.3, fig. 7.13), §7.3 (Tab. 7.6, 7.7), §7.4 (Tab. 7.9), §7.7 + AN (fig. 7.39 à 7.50 NA) ; CNC2M N0380 §5 à §8.", calc: "C1, S1" },
{ id: "zones-vent", theme: "Actions climatiques", titre: "Zones de vent des murs et des toitures (A à J)",
  bref: "Le vent aspire plus fort près des arêtes attaquées : la paroi est découpée en zones dont la taille dépend de e = min(b ; 2h). Plus la zone est près d'un angle au vent, plus le c_pe est négatif.",
  corps: `<table><tr><th>Zone</th><th>Où</th><th>Dimension</th></tr><tr><td><b>A, B, C</b></td><td>murs latéraux (parallèles au vent), depuis l'arête au vent</td><td>A : e/5 ; B : 4e/5 ; C : le reste</td></tr><tr><td><b>D</b> / <b>E</b></td><td>mur au vent (pression) / mur sous le vent (dépression)</td><td>toute la face</td></tr>
  <tr><td><b>F</b></td><td>angles de toiture côté vent : succion maximale</td><td>e/10 (sens du vent) × e/4 (le long de la rive)</td></tr><tr><td><b>G</b></td><td>rive au vent entre les deux zones F</td><td>e/10 × (b − e/2)</td></tr><tr><td><b>H</b></td><td>reste du versant au vent (ou jusqu'à e/2 pour θ = 90°)</td><td>—</td></tr><tr><td><b>J</b></td><td>bande sous le vent juste après le faîtage (2 versants, θ = 0°)</td><td>e/10</td></tr><tr><td><b>I</b></td><td>reste de la toiture sous le vent</td><td>—</td></tr></table>
  <p>Toiture à un versant, vent parallèle à la pente : F se dédouble en F<sub>haut</sub> (rive haute) et F<sub>bas</sub>. Les schémas de C1 donnent les cotes réelles (e/10, e/4, e/2) et une légende des c<sub>pe,10</sub>.</p>`,
  refs: "NF EN 1991-1-4 §7.2.2 (fig. 7.5, Tab. 7.1), §7.2.3 (fig. 7.6), §7.2.4 (fig. 7.7, Tab. 7.3a), §7.2.5 (fig. 7.8, Tab. 7.4a-b) + AN.", calc: "C1" },
{ id: "neige", theme: "Actions climatiques", titre: "La neige",
  bref: "La carte donne la neige au sol s_k (selon la zone et l'altitude). Sur une toiture, on la multiplie par un coefficient de forme μ qui dépend de la pente.",
  corps: `<div class="form">s = μ<sub>i</sub>·C<sub>e</sub>·C<sub>t</sub>·s<sub>k</sub> &nbsp;&nbsp; μ<sub>1</sub> = 0,8 (α ≤ 30°) ; 0,8·(60 − α)/30 (30° à 60°) ; 0 (α ≥ 60°)</div>
  <ul><li><b>s<sub>k</sub></b> : zones A1 à E, majorée avec l'altitude au-delà de 200 m.</li>
  <li><b>Toiture à deux versants</b> : trois cas, la neige non déplacée (i) et la neige soufflée d'un côté (ii, iii : moitié sur un versant).</li>
  <li><b>C<sub>e</sub></b> = 1,0 (1,25 si le site est abrité en permanence) ; <b>C<sub>t</sub></b> = 1,0 (AN).</li>
  <li><b>Faible pente</b> (écoulement &lt; 5 %) : +0,1 à +0,2 kN/m² (pluie sur neige, AN).</li>
  <li><b>s<sub>Ad</sub></b> : neige exceptionnelle, situation accidentelle.</li></ul>
  <p>Sur une tuyauterie extérieure, S1 prend 0,8 × s<sub>k</sub> sur le diamètre calorifugé (pratique courante, pas de règle explicite dans la norme).</p>`,
  refs: "NF EN 1991-1-3 §5.2, §5.3, Tab. 5.2, fig. 5.2-5.3 + AN (5.2(6), 5.2(7), 5.2(8)).", calc: "C1 → S1, P1" },
{ id: "seisme", theme: "Actions climatiques", titre: "Le séisme pour les équipements et supports",
  bref: "En zone sismique, un support ou une tuyauterie (élément « non structural ») reçoit une force horizontale égale à une fraction de son poids, amplifiée selon sa hauteur dans le bâtiment.",
  corps: `<div class="form">F<sub>a</sub> = S<sub>a</sub>·W<sub>a</sub>·γ<sub>a</sub>/q<sub>a</sub> &nbsp; avec S<sub>a</sub> = α·S·[3·(1 + z/H)/(1 + (1 − T<sub>a</sub>/T<sub>1</sub>)²) − 0,5] ≥ α·S</div>
  <ul><li><b>α = a<sub>g</sub>/g</b> : accélération du sol (zone 1 à 5 et catégorie d'importance).</li><li><b>S</b> : amplification due au sol (classes A à E). Sans étude de sol, C1 retient par défaut l'enveloppe des classes D et E ; sans information sur le bâtiment, la catégorie d'importance IV (γ<sub>I</sub> = 1,4).</li>
  <li><b>z/H</b> : position de l'équipement dans le bâtiment (plus haut = plus sollicité).</li><li><b>q<sub>a</sub></b> : capacité à dissiper (1 à 2) ; γ<sub>a</sub> : importance (1 à 1,5).</li></ul>
  <p>S1 combine les directions 100 % / 30 % (X et Y) avec le poids (G + ψ<sub>2</sub>·Q + E).</p>`,
  refs: "NF EN 1998-1 §4.3.5 (éq. 4.24, 4.25) + AN ; arrêté du 22 octobre 2010 modifié ; §4.3.3.5.2 (combinaison des directions).", calc: "C1 → S1" },

/* ---------------- ACIER ---------------- */
{ id: "classes", theme: "Calcul acier", titre: "Classes de section : la section peut-elle plastifier ?",
  bref: "Une paroi mince et large se voile (cloque) avant que l'acier ne plastifie. La classe (1 à 4) dit jusqu'où on peut exploiter la section.",
  corps: `<ul><li><b>Classe 1 et 2</b> : la section peut plastifier entièrement → résistance plastique (W<sub>pl</sub>).</li>
  <li><b>Classe 3</b> : seule la fibre extrême atteint f<sub>y</sub> → résistance élastique (W<sub>el</sub>).</li>
  <li><b>Classe 4</b> : voilement local avant f<sub>y</sub> → section efficace réduite (non traité par les calculettes : choisir une paroi plus épaisse).</li></ul>
  <div class="form">Critère : élancement de paroi c/t comparé à 9ε, 10ε, 14ε (parois comprimées en console) ou 72ε, 83ε, 124ε (âmes fléchies), ε = √(235/f<sub>y</sub>)</div>
  <p>Les cornières sont au mieux de classe 3 (calcul élastique).</p>`,
  refs: "NF EN 1993-1-1 §5.5, Tableau 5.2.", calc: "P1, P2, S1, BD" },
{ id: "resistance", theme: "Calcul acier", titre: "Résistance d'une section (N, M, V)",
  bref: "On compare les efforts (effort normal N, moments M, effort tranchant V) à ce que la section peut reprendre, puis on cumule.",
  corps: `<div class="form">N<sub>Rd</sub> = A·f<sub>y</sub>/γ<sub>M0</sub> &nbsp; M<sub>Rd</sub> = W·f<sub>y</sub>/γ<sub>M0</sub> &nbsp; V<sub>Rd</sub> = A<sub>v</sub>·(f<sub>y</sub>/√3)/γ<sub>M0</sub><br>
  Cumul prudent (critère linéaire) : N<sub>Ed</sub>/N<sub>Rd</sub> + M<sub>y,Ed</sub>/M<sub>y,Rd</sub> + M<sub>z,Ed</sub>/M<sub>z,Rd</sub> ≤ 1</div>
  <p>W = W<sub>pl</sub> (classe 1-2) ou W<sub>el</sub> (classe 3). Le critère linéaire est simple et sécuritaire ; les formules plastiques de la norme donneraient un peu plus de résistance.</p>`,
  refs: "NF EN 1993-1-1 §6.2.3 à §6.2.10, §6.2.1(7).", calc: "P1, P2, S1" },
{ id: "flambement", theme: "Calcul acier", titre: "Le flambement : une barre comprimée qui se dérobe",
  bref: "Une barre longue et mince comprimée se courbe brusquement bien avant que l'acier n'atteigne sa limite. Plus elle est longue et souple, plus la charge admissible chute.",
  corps: `<div class="form">N<sub>cr</sub> = π²·E·I / L<sub>cr</sub>² &nbsp; λ̄ = √(A·f<sub>y</sub>/N<sub>cr</sub>) &nbsp; N<sub>b,Rd</sub> = χ·A·f<sub>y</sub>/γ<sub>M1</sub></div>
  <ul><li><b>L<sub>cr</sub></b> (longueur de flambement) dépend des liaisons aux extrémités : L pour une barre articulée aux deux bouts, <b>2L pour une console</b> (encastrée en pied, libre en tête), 0,7L encastrée-articulée.</li>
  <li><b>χ</b> ≤ 1 : coefficient de réduction, lu sur une courbe (a<sub>0</sub>, a, b, c, d) qui dépend de la forme et de la fabrication (tubes formés à froid : c).</li>
  <li>Élancement usuel maximal L<sub>cr</sub>/i ≈ 200 pour une barre comprimée.</li></ul>
  <p>S1 prend volontairement L<sub>cr</sub> = 2L pour les montants et consoles (prudent en APS).</p>`,
  refs: "NF EN 1993-1-1 §6.3.1, Tab. 6.1 et 6.2.", calc: "P2, S1" },
{ id: "deversement", theme: "Calcul acier", titre: "Le déversement : une poutre qui se couche",
  bref: "Une poutre fléchie dont la semelle comprimée n'est pas tenue latéralement peut se dérober de côté en tournant. C'est le « flambement latéral » des poutres.",
  corps: `<div class="form">λ̄<sub>LT</sub> = √(W<sub>y</sub>·f<sub>y</sub>/M<sub>cr</sub>) &nbsp; M<sub>b,Rd</sub> = χ<sub>LT</sub>·W<sub>y</sub>·f<sub>y</sub>/γ<sub>M1</sub></div>
  <p>M<sub>cr</sub> (moment critique) augmente avec l'inertie latérale I<sub>z</sub>, la rigidité de torsion I<sub>t</sub> et de gauchissement I<sub>w</sub>, et diminue avec la longueur entre maintiens. Les profilés en H et les tubes déversent peu ; les IPE longs sans maintien déversent beaucoup.</p>`,
  refs: "NF EN 1993-1-1 §6.3.2 ; M<sub>cr</sub> : formule à 3 facteurs (C<sub>1</sub>, C<sub>2</sub>, z<sub>g</sub>).", calc: "P1, P2, S1" },
{ id: "torsion", theme: "Calcul acier", titre: "Torsion : pourquoi les tubes sont meilleurs",
  bref: "Un profilé ouvert (U, I, cornière) est très souple en torsion ; un tube fermé est des centaines de fois plus rigide. Un tuyau décalé de l'axe d'un montant le fait tourner.",
  corps: `<ul><li><b>Torsion de Saint-Venant</b> : rigidité G·I<sub>t</sub>. I<sub>t</sub> d'un UPN 100 ≈ 2,8 cm⁴, d'un tube carré 100×100×4 ≈ 360 cm⁴.</li>
  <li><b>Gauchissement</b> : les profilés ouverts se gondolent en tournant. Si une extrémité est bloquée (platine soudée), cela ajoute de la rigidité et des contraintes σ<sub>w</sub> = B·ω/I<sub>w</sub>.</li></ul>
  <div class="form">Rotation d'une console tordue par un couple T : φ = T·L / (G·I<sub>t</sub>) ; avec gauchissement bloqué en pied : φ = T/(G·I<sub>t</sub>)·[L − a·tanh(L/a)], a = √(E·I<sub>w</sub>/G·I<sub>t</sub>)</div>
  <p>Conséquence pratique : un point fixe ou un frottement sur un tuyau décalé tord le support. Préférer un tube, un U ou réduire l'excentricité.</p>`,
  refs: "NF EN 1993-1-1 §6.2.7 ; théorie de Vlassov.", calc: "S1" },
{ id: "portiques", theme: "Calcul acier", titre: "Portiques : second ordre, α_cr et imperfections",
  bref: "Un portique à pieds articulés est souple latéralement : les charges verticales amplifient son déplacement (effet P-Δ). L'Eurocode mesure cette sensibilité par α_cr et ajoute un petit défaut d'aplomb φ.",
  corps: `<div class="form">α<sub>cr</sub> = (H<sub>Ed</sub>/V<sub>Ed</sub>)·(h/δ<sub>H,Ed</sub>) &nbsp;·&nbsp; α<sub>cr</sub> ≥ 10 : 1<sup>er</sup> ordre suffisant &nbsp;·&nbsp; 3 ≤ α<sub>cr</sub> &lt; 10 : amplifier par 1/(1 − 1/α<sub>cr</sub>) &nbsp;·&nbsp; φ = 1/200 × α<sub>h</sub> × α<sub>m</sub></div>
  <ul><li><b>α<sub>cr</sub></b> : combien de fois il faudrait multiplier les charges verticales pour que le portique flambe latéralement. Plus il est petit, plus le second ordre compte.</li>
  <li><b>Imperfection φ</b> : les poteaux ne sont jamais parfaitement verticaux ; on l'introduit par des forces horizontales φ·N en tête (environ 1/250 à 1/300).</li>
  <li><b>Jarrets</b> : renforts près des nœuds, là où le moment est maximal ; ils raidissent le portique et soulagent la traverse.</li>
  <li><b>Bracons</b> : sous soulèvement ou près des nœuds, la semelle inférieure de la traverse est comprimée et libre : des bracons la relient aux pannes pour éviter le déversement.</li>
  <li><b>Un maintien doit être tenu</b> : une panne ne retient la traverse que si sa ligne aboutit à un point fixe (poutre au vent), directement ou de panne en panne jusqu'à la travée contreventée ; un bracon n'est utile que si sa panne est elle-même tenue. Sinon, seuls les nœuds de la poutre au vent comptent.</li>
  <li><b>Profils minces</b> (pannes Z, Σ) : leurs parois fines voilent localement ; on calcule avec des caractéristiques « efficaces » (W<sub>eff</sub>) plus faibles que les brutes (NF EN 1993-1-3), fournies par le fabricant.</li>
  <li><b>Toiture isolée</b> : pas de pression intérieure ; le vent agit sur les deux faces (c<sub>f</sub>, c<sub>p,net</sub>), avec un soulèvement souvent dimensionnant pour les pannes, la traverse et les ancrages.</li></ul>`,
  refs: "NF EN 1993-1-1 §5.2.1, §5.2.2, §5.3.2, §6.3.2 ; NF EN 1991-1-4 §7.3 ; CNC2M N0380.", calc: "A1" },
{ id: "contreventement", theme: "Calcul acier", titre: "Contreventement : poutre au vent et palées",
  bref: "Les portiques ne tiennent que dans leur plan. Dans l'autre direction (vent sur le pignon, séisme longitudinal, maintien des traverses), il faut un contreventement : une poutre au vent en toiture et des palées dans les long-pans.",
  corps: `<ul><li><b>Poutre au vent</b> : treillis horizontal dans une travée (souvent aux deux extrémités) ; les traverses en sont les membrures, les pannes les montants, des croix (ronds ou cornières) les diagonales, idéalement entre 30° et 60°.</li>
  <li><b>Palée de stabilité</b> : descend l'effort de la poutre au vent au sol, dans le long-pan. En croix (tirants tendus ; deux croix superposées si le panneau est trop haut) ou en cadre (poteaux encastrés sur une sablière, plus souple).</li>
  <li><b>Forces de stabilisation</b> : en plus du vent, la poutre au vent retient les traverses qui tendent à déverser ; l'Eurocode fixe cet effort à partir d'un défaut de rectitude e<sub>0</sub> = α<sub>m</sub>·L/500.</li>
  <li><b>Séisme longitudinal</b> : toute la masse du bâtiment est ramenée aux travées contreventées.</li></ul>`,
  refs: "NF EN 1993-1-1 §5.3.3 ; NF EN 1991-1-4 §7.5 (frottement) ; NF EN 1998-1 §4.3.3.2 ; NF EN 1993-1-8 §3.10.3 (cornières).", calc: "A1" },
{ id: "tendues", theme: "Calcul acier", titre: "Cornières et UPN tendus boulonnés",
  bref: "Une barre tendue casse rarement en pleine section : c'est l'attache qui limite. Trous (section nette), boulons, pression sur les trous, arrachement d'un bloc de matière et gousset sont tous à vérifier.",
  corps: `<ul><li><b>Cornière attachée par une aile</b> : l'effort passe par la ligne de boulons, pas par le centre de gravité ; cette excentricité réduit la section nette efficace (β<sub>2</sub>, β<sub>3</sub>) et charge les boulons de travers.</li>
  <li><b>Pinces et entraxes</b> : trop faibles, la tôle se déchire devant le boulon (pression diamétrale) ou un bloc s'arrache.</li>
  <li><b>Gousset</b> : l'effort se diffuse à environ 30° de part et d'autre de la file de boulons ; la largeur utile en dépend.</li>
  <li><b>Cornières jumelées</b> de part et d'autre du gousset : les boulons travaillent sur deux plans de cisaillement.</li></ul>`,
  refs: "NF EN 1993-1-1 §6.2.3 ; NF EN 1993-1-8 §3.5 (Tab. 3.3), §3.6.1 (Tab. 3.4), §3.10.2, §3.10.3 ; CTICM.", calc: "AS1, A1" },
{ id: "deplacements", theme: "Calcul acier", titre: "Flèches et déplacements (ELS)",
  bref: "Même résistant, un élément trop souple pose problème : tuyau qui fait des points bas, bardage qui fissure, vibrations. On limite donc les déformations.",
  corps: `<div class="form">Poutre sur 2 appuis, charge répartie : f = 5·q·L⁴ / (384·E·I) &nbsp; Console : f = q·L⁴ / (8·E·I)</div>
  <ul><li>Poutres : L/200 à L/350 selon l'usage (AN Tab. 7.1).</li><li>Poteaux de bâtiment industriel : H/150 en tête (parois non fragiles).</li>
  <li>Supports de tuyauterie : min(L/150 ; 5 mm) au point d'appui du tuyau (pratique, modifiable).</li>
  <li>Fréquence propre d'un plancher : ≥ 2,6 à 5 Hz selon l'usage (vibrations).</li></ul>`,
  refs: "NF EN 1993-1-1 §7.2 + AN (Tab. 7.1, §7.2.2, §7.2.3) ; NF EN 1990 A1.4.", calc: "P1, P2, S1" },
{ id: "modele", theme: "Calcul acier", titre: "Modèle de calcul : nœuds, barres et liaisons",
  bref: "Un logiciel de calcul de structure (Robot, etc.) décrit l'ouvrage par des nœuds (points), des barres qui relient deux nœuds (avec une section et un matériau) et des liaisons aux appuis (déplacements et rotations bloqués ou libres).",
  corps: `<ul><li><b>Nœuds</b> : extrémités des barres, appuis et jonctions entre barres ; coordonnées X, Y, Z dans le repère global.</li>
  <li><b>Barres</b> : élément entre deux nœuds (origine → extrémité), section, matériau, éventuels relâchements (barre articulée qui ne transmet que l'effort normal, comme une jambe de force).</li>
  <li><b>Liaisons</b> : pour chaque appui, les six degrés de liberté DX, DY, DZ (translations) et RX, RY, RZ (rotations) sont bloqués, libres ou retenus par un ressort (platine semi-rigide). Encastrement : tout bloqué ; rotule : translations bloquées, rotations libres.</li>
  <li><b>Pourquoi numéroter</b> : un assemblage (pied de poteau, jonction poteau – traverse) se calcule à un nœud avec les efforts des barres qui y arrivent ; la numérotation permet de les retrouver, de contrôler le modèle et d'échanger avec un autre logiciel.</li></ul>
  <p>Le logiciel découpe en plus chaque barre en petits éléments pour le calcul (maillage) : ces points de calcul ne sont pas numérotés pour rester lisible.</p>
  <p><b>Échanges</b> : depuis un nœud d'appui, l'assemblage (chevillage AN1) reçoit les efforts du nœud et renvoie son taux ; l'export Robot produit un fichier texte .str à ouvrir directement dans Robot (modèle et cas de charge) et un classeur Excel (mêmes données et combinaisons).</p>`,
  refs: "NF EN 1993-1-1 §5.2 (analyse globale), NF EN 1993-1-8 §5 (modélisation des assemblages).", calc: "S1, A1" },
{ id: "chevilles", theme: "Calcul acier", titre: "Chevilles dans le béton : modes de rupture et platine rigide",
  bref: "Une cheville peut céder par l'acier, par arrachement d'un cône de béton, par glissement (adhérence de la résine), par fendage ou, en cisaillement, par effet de levier et rupture du bord. La NF EN 1992-4 vérifie chaque mode, avec une platine supposée rigide.",
  corps: `<ul><li><b>Traction</b> : acier (N<sub>Rk,s</sub> de l'ETE), cône de béton (N⁰<sub>Rk,c</sub> = k₁·√f<sub>ck</sub>·h<sub>ef</sub><sup>1,5</sup>, k₁ = 7,7 en béton fissuré et 11,0 non fissuré pour les chevilles chimiques ; s<sub>cr,N</sub> = 3h<sub>ef</sub>), extraction-glissement (mécanique) ou rupture combinée par adhérence (chimique, τ<sub>Rk</sub> selon la température et la durée), fendage.</li>
  <li><b>Cisaillement</b> : acier (avec ou sans bras de levier si la platine est décollée), effet de levier (k₈ × résistance en traction du béton), rupture du bord du béton.</li>
  <li><b>Interaction</b> : acier (N/N<sub>Rd</sub>)² + (V/V<sub>Rd</sub>)² ≤ 1 ; béton β<sub>N</sub><sup>1,5</sup> + β<sub>V</sub><sup>1,5</sup> ≤ 1 ou (β<sub>N</sub> + β<sub>V</sub>)/1,2 ≤ 1.</li>
  <li><b>Coefficients (AN Tab. 4.1)</b> : acier en traction 1,2·f<sub>uk</sub>/f<sub>yk</sub> ≥ 1,4 ; en cisaillement 1,0·f<sub>uk</sub>/f<sub>yk</sub> ≥ 1,25 ; béton γ<sub>Mc</sub> = 1,5·γ<sub>inst</sub> (γ<sub>inst</sub> donné par l'ETE : 1,0 en trou sec, 1,4 en trou rempli d'eau pour une résine) ; sismique γ<sub>c</sub> = 1,3.</li>
  <li><b>Platine rigide ou flexible</b> : la norme répartit les efforts linéairement, comme une section de béton armé. Une platine trop mince fléchit : les chevilles proches du profilé reprennent beaucoup plus (exemple réel : 1 480 daN au lieu de 330 daN avec l'hypothèse rigide). La méthode CBFEM modélise la platine en éléments finis (plaque qui fléchit, béton qui ne travaille qu'en compression, chevilles qui ne travaillent qu'en traction) : AN1 la propose en option et affiche le rapport entre la traction « flexible » et la traction « rigide ». Le résultat dépend beaucoup de la raideur des chevilles : plus elles sont raides, plus la platine fait levier sur elles. La platine et les raidisseurs sont jugés sur « contrainte / déformation plastique » : en dessous de f<sub>y</sub>, taux = σ/f<sub>y</sub> ; une plastification locale est admise (taux 100 %) tant que la déformation plastique reste sous 5 %.</li>
  <li><b>Sens des efforts</b> : on raisonne dans les axes de la platine, z sortant du béton. Une charge descendante sur une platine au sol comprime le béton ; la même charge sous une platine de plafond tire sur les chevilles. AN1 fait cette projection quand il reprend les réactions de S1 (sol, plafond, mur) ou les pieds de poteaux de A1.</li>
  <li><b>Raidisseurs et soudures</b> : des raidisseurs soudés au profilé et à la platine la raidissent et réduisent l'effet de levier ; ils sont efficaces dans le prolongement d'une paroi ou face à l'âme ; sur un tube rond, la paroi mince ne les encastre pas : les prendre hauts (2 fois leur longueur) et en nombre suffisant. Leurs cordons sur la platine reprennent l'effort perpendiculaire à la platine et un cisaillement le long du cordon, avec une pointe en bout de raidisseur près des chevilles (sur les tubes, AN1 majore leur contrainte de 35 %, valeur calée sur des notes de comparaison). Un raidisseur ne transmet pas plus que la résistance de ses cordons : soudé d'un seul côté ou avec une petite gorge, il est moins efficace et les chevilles sont plus chargées – préférer deux cordons. <b>Torsion</b> : un profilé en I ou H tordu transmet la torsion à la platine par la flexion opposée de ses deux ailes (gauchissement), ce qui peut doubler les tractions des chevilles ; un profilé creux n'a pas cet effet – à préférer dès qu'un poteau reprend de la torsion. Soudures d'angle : gorge a (patte z = a·√2) ; contrainte équivalente dans la gorge σ<sub>w</sub> = √(σ<sub>⊥</sub>² + 3·(τ<sub>⊥</sub>² + τ<sub>∥</sub>²)) ≤ f<sub>u</sub>/(β<sub>w</sub>·γ<sub>M2</sub>) (360 N/mm² en S235) ; pour un effort q par millimètre perpendiculaire à la platine repris par deux cordons : σ<sub>w</sub> = q/(√2·a).</li>
  <li><b>Espace annulaire</b> : le trou de la platine est plus grand que la cheville. Avec ce jeu, le cisaillement ne se répartit pas sur toutes les chevilles (près d'un bord, seule la rangée la plus proche compte ; en séisme α<sub>gap</sub> = 0,5). Le combler (rondelle de remplissage avec injection, ou mortier) supprime le jeu.</li>
  <li><b>Domaine de la norme</b> : groupes rectangulaires jusqu'à 3 × 3 ; près d'un bord, espace annulaire comblé pour le cisaillement. Au-delà, méthodes fabricant (Hilti / SOFA, fib bulletin 58).</li></ul>`,
  refs: "NF EN 1992-4 §1.2 (Fig. 1.2), §6.2.1, §6.2.2, §7.2.1 à §7.2.3, Tab. 7.3 ; NF EN 1992-4/NA (déc. 2022) Tab. 4.1, annexe C ; NF EN 1993-1-8 §4.5.3.2 (soudures, méthode directionnelle) ; ETE du produit.", calc: "AN1" },
{ id: "platine-about", theme: "Calcul acier", titre: "Platine d'about boulonnée : la méthode des composantes",
  bref: "Un assemblage par platine d'about (poutre sur poteau, faîtage, joint de continuité) se calcule en le découpant en composantes simples : chaque rangée de boulons tendue est limitée par la pièce la plus faible qu'elle sollicite, et le moment résistant est la somme des efforts des rangées multipliés par leur bras de levier.",
  corps: `<ul><li><b>Tronçon en T</b> : autour d'une rangée de boulons, la platine (ou la semelle du poteau) se comporte comme un T tiré par son âme. Trois modes de ruine : la tôle plie seule (mode 1, tôle mince), la tôle plie et les boulons cassent (mode 2), les boulons cassent seuls (mode 3, tôle épaisse).</li>
  <li><b>Longueur efficace</b> : la longueur de tôle qui travaille avec la rangée ; elle augmente près d'une semelle ou d'un raidisseur (coefficient α de l'abaque) et se partage entre rangées proches (groupes). Pour un groupe partiel de rangées, deux lectures des tableaux existent : AS2 retient la plus sévère.</li>
  <li><b>Zone comprimée et panneau d'âme</b> : la somme des tractions des rangées ne peut pas dépasser ce que supportent la semelle comprimée de la poutre, l'âme du poteau en compression et le panneau d'âme du poteau en cisaillement.</li>
  <li><b>Boulons déterminants</b> : si une rangée atteint presque la résistance de ses boulons (plus de 1,9·F<sub>t,Rd</sub>), l'assemblage est peu ductile : l'annexe nationale impose alors une répartition triangulaire des efforts dans les rangées situées dessous.</li>
  <li><b>Platine épaisse ou mince ?</b> Une platine mince (t ≤ 0,36·d·√(f<sub>ub</sub>/f<sub>y</sub>)) se déforme avant les boulons et donne de la capacité de rotation ; une platine épaisse est plus rigide mais la ruine vient des boulons. La règle vaut pour la platine ou pour la semelle du poteau : il suffit que l'une des deux soit mince.</li>
  <li><b>Redistribution ou premier boulon ?</b> La norme laisse les rangées se décharger les unes sur les autres (redistribution plastique). Un calcul en plaques s'arrête dès que le premier boulon atteint sa limite. Avec un jarret, les rangées basses ont un grand bras de levier et la redistribution devient très favorable : FIP retient alors aussi la répartition élastique des efforts (selon la rigidité de chaque rangée), plus sévère.</li>
  <li><b>Faîtage et joint de continuité</b> : deux platines identiques boulonnées face à face, sans poteau. Il ne reste que la platine en flexion, l'âme de la poutre tendue et la semelle comprimée. Comme la norme y redistribue aussi les efforts entre rangées, FIP retient là encore la répartition élastique en plus du moment résistant.</li>
  <li><b>Rigide ou semi-rigide ?</b> Un assemblage boulonné se déforme : sa rigidité en rotation S<sub>j,ini</sub> se calcule en mettant en série la souplesse des platines et des boulons de chaque rangée. Si elle est assez grande devant celle de la poutre (8·E·I/L en ossature contreventée, 25·E·I/L sinon : limites à vérifier sur le texte), la poutre peut être calculée comme continue ; sinon il faut mettre un ressort dans le modèle. AS2 la donne pour le faîtage.</li>
  <li><b>Effort tranchant</b> : un boulon déjà tendu résiste moins au cisaillement. AS2 réduit les boulons de chaque rangée tendue selon sa traction sous le moment appliqué, sans descendre sous 0,4/1,4 de leur résistance.</li>
  <li><b>D'où viennent les efforts ?</b> Du module S1 pour les supports : il envoie les profilés et les combinaisons extrêmes du nœud (moment des deux signes, effort tranchant) et reçoit le taux en retour. Un moment négatif tend la semelle basse : le calcul est refait sur l'assemblage retourné.</li></ul>
  <div class="form">M<sub>j,Rd</sub> = Σ h<sub>r</sub>·F<sub>tr,Rd</sub> &nbsp; F<sub>T,1</sub> = 4·M<sub>pl,1</sub>/m &nbsp; F<sub>T,2</sub> = (2·M<sub>pl,2</sub> + n·ΣF<sub>t,Rd</sub>)/(m + n) &nbsp; F<sub>T,3</sub> = ΣF<sub>t,Rd</sub> &nbsp; S<sub>j,ini</sub> = E·z<sub>eq</sub>²·k<sub>eq</sub> (continuité de poutre)</div>`,
  refs: "NF EN 1993-1-8 §6.2.4 (Tab. 6.2), §6.2.6, Tab. 6.4 à 6.6, Fig. 6.11, §6.2.7.2, §6.3 (Tab. 6.10 et 6.11), §6.4.2, Tab. 3.4 ; NF EN 1993-1-8/NA clause 6.2.7.2 (9).", calc: "AS2" },
{ id: "prescellements", theme: "Calcul acier", titre: "Tiges d'ancrage préscellées : pied de poteau, crosse, plaque d'ancrage, bêche",
  bref: "Une tige d'ancrage coulée dans le massif retient le poteau au soulèvement ; l'effort horizontal passe par le frottement, par les tiges ou, mieux, par une bêche. Avec un mortier de calage épais, la tige fléchit : c'est souvent ce qui limite.",
  corps: `<ul><li><b>Ancrage dans le béton</b> : en France, le plus souvent une tige droite avec plaque d'ancrage carrée (le béton est comprimé dessus ; épaisseur de la plaque ≥ 0,3 fois son demi-côté) ; la crosse, ancrée par adhérence, est moins employée et interdite pour les aciers de plus de 300 MPa. Dans tous les cas, un cône de béton peut s'arracher : dans un massif étroit, sa résistance chute, car le cône est tronqué par les bords ; la formule courante devient alors trop prudente et la norme permet un calcul plus précis avec une profondeur réduite h'<sub>ef</sub> (au moins trois bords proches).</li>
  <li><b>Trois dispositions pour l'effort horizontal</b> (recommandations CNC2M) : platine sur mortier avec trous normaux (la tige ne reprend qu'un effort limité : coefficient α<sub>bc</sub> ≈ 0,37 en classe 4.6) ; trous agrandis pour le réglage avec rondelles soudées (la tige fléchit : traction équivalente F<sub>t,éq</sub> = F<sub>v</sub>·(e/d)·5π/6) ; platine de préscellement noyée dans le massif, sur laquelle on pose la platine du poteau, avec une bêche dessous.</li>
  <li><b>Rondelle soudée</b> : quand le trou de la platine est agrandi pour le réglage, une rondelle carrée épaisse est soudée sur la platine après la pose ; elle travaille en flexion au soulèvement et ses cordons transmettent traction et cisaillement.</li>
  <li><b>Bêche</b> : profilé soudé sous la platine, noyé dans le massif ; elle reprend l'effort horizontal par butée sur le béton. Sa longueur utile exclut les 3 premiers centimètres (bourrage imparfait).</li>
  <li><b>Pied articulé ou non ?</b> Une platine de moins de 300 mm de long se comporte en articulation ; jusqu'à 600 mm, il faut que la rotation du pied soulève peu la platine (θ·h<sub>p</sub> ≤ 3 mm) et que le moment parasite reste faible (N·θ·h<sub>c</sub> ≤ 1,5 kN·m), sous charges non pondérées.</li></ul>`,
  refs: "Recommandations CNC2M pour le dimensionnement des assemblages selon la NF EN 1993-1-8 (BNCM, avril 2015), §6 ; NF EN 1993-1-8 §6.2.2, §6.2.6.12 ; NF EN 1993-1-8/NA clause 5.2.1 (2) ; NF EN 1992-4 §7.2.1.4, §7.2.1.5, §7.2.1.8, §7.2.2 ; Y. Lescouarc'h, « Les pieds de poteaux articulés », CTICM (recoupement).", calc: "AN1" },
{ id: "assemblages", theme: "Calcul acier", titre: "Boulons, tiges filetées, pinces, chevilles",
  bref: "Une fixation travaille en traction (arrachement) et en cisaillement (glissement). On vérifie chacune et leur combinaison ; les trous doivent être assez loin des bords.",
  corps: `<div class="form">F<sub>t,Rd</sub> = 0,9·f<sub>ub</sub>·A<sub>s</sub>/γ<sub>M2</sub> &nbsp; F<sub>v,Rd</sub> = α<sub>v</sub>·f<sub>ub</sub>·A<sub>s</sub>/γ<sub>M2</sub> (α<sub>v</sub> = 0,6 pour 4.6, 5.6, 8.8 ; 0,5 pour 4.8, 5.8, 6.8, 10.9 si le plan de cisaillement passe par le filetage)<br>
  Interaction : F<sub>v,Ed</sub>/F<sub>v,Rd</sub> + F<sub>t,Ed</sub>/(1,4·F<sub>t,Rd</sub>) ≤ 1 &nbsp; Pince latérale e<sub>2</sub> ≥ 1,2·d<sub>0</sub></div>
  <ul><li><b>A<sub>s</sub></b> : section résistante filetée (M12 : 84,3 mm² ; M16 : 157 mm²).</li>
  <li><b>Groupe de 4 fixations</b> : la traction la plus forte = N/4 + M<sub>1</sub>/(2·a<sub>2</sub>) + M<sub>2</sub>/(2·a<sub>1</sub>) (prudent).</li>
  <li><b>Chevilles</b> : leur résistance dépend du béton, des distances aux bords et de l'entraxe : vérification par le logiciel du fabricant (Hilti PROFIS, Fischer).</li>
  <li><b>Crapauds</b> (pince-poutre) : ils tiennent par serrage ; le glissement le long de la poutre est souvent la limite : F<sub>s,Rd</sub> = k<sub>s</sub>·n·μ·(0,7·f<sub>ub</sub>·A<sub>s</sub> − 0,8·F<sub>t,Ed</sub>)/γ<sub>M3</sub> (§3.9.1), μ selon la préparation des surfaces.</li>
  <li><b>Dans FIP Études</b>, AS1, AN1 et S1 prennent les mêmes valeurs de boulons (M8 à M36), de classes (4.6 à 10.9), de γ<sub>M</sub>, de β<sub>w</sub> et d'aciers : socle commun des assemblages (manuel technique, chapitre 10 ter A), base du futur module AS2.</li>
  <li><b>Soudures des plans</b> : sauf indication contraire, gorge des cordons d'angle a ≥ 0,7 × min(e1 ; e2) (règle d'atelier courante : cordon au moins aussi résistant que la pièce la plus mince) et a ≥ 3 mm (NF EN 1993-1-8 §4.5.2). Cordons discontinus possibles sur pièces peintes à l'intérieur (intervalles limités, NF EN 1993-1-8 §4.3.2.2), jamais sur pièces galvanisées ni en ambiance corrosive : les interstices retiennent l'acide du bain de galvanisation et rouillent (NF EN ISO 14713-2).</li></ul>`,
  refs: "NF EN 1993-1-8 §3.6, Tab. 3.3 (pinces), Tab. 3.4 (résistances), Tab. 2.1 + AN clause 2.2(2) (γ<sub>M2</sub> = 1,25 ; γ<sub>M3</sub> = 1,1, appliqué par S1 depuis la 3.27), §3.9.1 (glissement).", calc: "S1, AS1, AN1" },
{ id: "platines", theme: "Calcul acier", titre: "Platines : encastrement parfait ou semi-rigide ?",
  bref: "Une platine chevillée n'empêche jamais totalement la rotation : la platine fléchit, les chevilles s'allongent. On la modélise par un ressort.",
  corps: `<div class="form">Pied de poteau « rigide » si S<sub>j,ini</sub> ≥ 30·E·I/L (ossature non contreventée) ; S1 prend S<sub>j</sub> = 10·E·I/L (semi-rigide, prudent)</div>
  <p>Effet : les déplacements augmentent (critère ELS plus sévère) ; les efforts dans la barre changent peu. Pour un vrai encastrement, il faut une platine épaisse avec raidisseurs.</p>`,
  refs: "NF EN 1993-1-8 §5.2.2.5(2) (classification des pieds de poteaux).", calc: "S1" },
{ id: "modelisation", theme: "Calcul acier", titre: "Comment S1 modélise un support",
  bref: "Le support est découpé en barres (poutres 3D) reliées entre elles ; les tuyaux appliquent leurs charges par des bras rigides (excentricités). Le calcul est élastique au 1er ordre.",
  corps: `<ul><li>Méthode des déplacements (comme Robot), 6 degrés de liberté par nœud.</li><li>Cas de charge élémentaires (G, T, S, W, E…) calculés une fois puis combinés.</li>
  <li>Hypothèses prudentes : L<sub>cr</sub> = 2L, platines semi-rigides, critère linéaire, c<sub>f</sub> maximal, composantes de descente de charges non concomitantes.</li>
  <li><b>Console en applique sur un poteau existant</b> (sans platine) : console sur deux appuis, les fixations de part et d'autre du poteau (entraxe p<sub>1</sub> = largeur du poteau vue de la console + jeu ; en sandwich, poteau éventuellement tourné de 90°, contre-plaque sur la face opposée ; crapauds seulement sur une semelle présentée à plat). Le poids et le porte-à-faux chargent les fixations dans le plan de la semelle (l'avant descend, l'arrière remonte) : ces efforts ne sont tenus que par frottement. La traction vient de l'arrachement (effort normal à la semelle) et de la torsion de la console : T = T<sub>x</sub>/n<sub>r</sub> + |M<sub>y</sub>|/p<sub>2</sub> (2 rangées) ou 2·|M<sub>y</sub>|/h<sub>f</sub> (1 rangée) ; F<sub>s,Rd</sub> = μ·(0,7·f<sub>ub</sub>·A<sub>s</sub> − 0,8·F<sub>t,Ed</sub>)/γ<sub>M3</sub> par boulon serré (crapauds ou sandwich). La semelle et le poteau existants se vérifient à part.</li>
  <li>Non traité : effets du 2<sup>e</sup> ordre (P-Δ), déversement des cornières, composante verticale du séisme. Pour affiner : Robot.</li></ul>`,
  refs: "Hypothèses détaillées dans la note de calcul S1 (« Hypothèses et limites ») ; NF EN 1993-1-8 §3.9.1 et Tab. 3.3 (console en applique).", calc: "S1" },

/* ---------------- TUYAUTERIE ---------------- */
{ id: "portee", theme: "Tuyauterie", titre: "Portée entre supports d'une tuyauterie",
  bref: "Un tuyau entre deux supports est une poutre : il ne doit ni trop travailler (contrainte), ni trop fléchir (points bas, vidange), ni vibrer.",
  corps: `<div class="form">Contrainte : σ = P·D/(4·e) + M/Z ≤ f &nbsp; (pression + flexion) <br>Flèche (tuyau continu) : f ≈ q·L⁴/(185·E·I) &nbsp; Fréquence propre ≥ 4 Hz (usuel)</div>
  <ul><li><b>f</b> : contrainte admissible du matériau à chaud (R<sub>p0,2,t</sub>/1,5 ; R<sub>m</sub>/2,4).</li><li>Le tuyau est chargé <b>plein</b> (fluide ou eau d'épreuve) + calorifuge.</li>
  <li>Ordre de grandeur : DN100 acier plein d'eau ≈ 5 à 6 m entre supports.</li></ul>`,
  refs: "CODETI Div. 1 ; NF EN 13480-3 §5, §12 ; ASME B31.3 §302.", calc: "T1" },
{ id: "supportage", theme: "Tuyauterie", titre: "Glissant, guidé, butée, point fixe : libertés des supports et dilatation",
  bref: "Un tuyau chaud s'allonge (≈ 1,2 mm par mètre pour 100 °C). Les supports le laissent glisser (glissant), le guident (guidé) ou le bloquent (point fixe).",
  corps: `<div class="form">Allongement : Δ = α·ΔT·L (acier α ≈ 12·10⁻⁶ /K) &nbsp; Frottement sur un support : F = μ·G (μ = 0,3 acier/acier ; 0,1 PTFE)</div>
  <ul><li><b>Glissant</b> : posé, libre dans le plan horizontal. Sur un montant vertical il est impossible (le tuyau tomberait).</li>
  <li><b>Guidé</b> : libre dans l'axe, bloqué latéralement (butées).</li>
  <li><b>Point fixe</b> : bloqué ; il reprend le frottement de toute la ligne qui se dilate vers lui, plus la réaction de la lyre, du coude ou du compensateur.</li>
  <li><b>Butée</b> : bloquée dans l'axe (dans un sens ou les deux), libre latéralement ; <b>appui bilatéral</b> : retient aussi le soulèvement.</li></ul>
  <table><tr><th>Type (CAESAR II)</th><th>Lo (axial)</th><th>Tr (transversal)</th><th>Vr (vertical)</th></tr>
  <tr><td>+Vr – support poids</td><td>libre</td><td>libre</td><td>appui</td></tr><tr><td>Vr – bilatéral</td><td>libre</td><td>libre</td><td>bloqué</td></tr>
  <tr><td>GUI – guide</td><td>libre</td><td>bloqué</td><td>appui</td></tr><tr><td>LIM – butée</td><td>bloqué</td><td>libre</td><td>appui</td></tr>
  <tr><td>+LIM / −LIM – butée un sens</td><td>+ libre / − bloqué (ou l'inverse)</td><td>libre</td><td>appui</td></tr><tr><td>GUI LIM</td><td>bloqué</td><td>bloqué</td><td>appui</td></tr>
  <tr><td>ANC – ancrage</td><td>bloqué</td><td>bloqué</td><td>bloqué</td></tr></table>
  <p>Un axe libre transmet le frottement μ·G (axe du tuyau), un axe bloqué l'effort de l'étude de flexibilité ; une butée un sens ne reprend l'effort que dans son sens bloqué.</p>
  <div class="form">Estimation APS d'un point fixe : F<sub>x</sub> ≈ μ·q·L<sub>r</sub> + 12·E·I·Δ/L<sub>b</sub>³ (coude, méthode de la console guidée) ou c·Δ + P·A<sub>eff</sub> (compensateur, point fixe principal)</div>
  <p>Les vraies valeurs viennent de l'étude de flexibilité (CAESAR II, ROHR2).</p>
  <p><b>Maquette 3D et cahier</b> : dans la maquette (Plant 3D), la famille d'un support (ex. collier) ne dit pas toujours s'il est glissant ou fixe ; la fonction se décide avec l'étude de flexibilité et se porte dans la nomenclature du cahier (code CAESAR II), puis repart vers la maquette. Un même repère pour la maquette, l'étude de flexibilité et le cahier évite les ressaisies. Distinguer l'<b>accessoire de tuyauterie</b> (patin, collier, coquille : un par tuyau, sur l'iso) du <b>support charpente</b> qui le porte (montant, potence : un pour plusieurs tuyaux, sur les plans de supportage) ; chaque accessoire porte le repère de son support charpente.</p>`,
  refs: "NF EN 13480-3 §12, §13 ; ASME B31.3 §319 ; EJMA (compensateurs) ; méthode de la console guidée (M.W. Kellogg).", calc: "S1" },
{ id: "fluides", theme: "Tuyauterie", titre: "Propriétés des fluides : masse volumique, viscosité, pression de vapeur",
  bref: "Les propriétés d'un liquide changent avec la température : il s'allège et devient plus fluide en chauffant, et sa pression de vapeur augmente vite (risque d'ébullition, de cavitation).",
  corps: `<ul><li><b>Masse volumique ρ</b> : sert aux charges (tuyau plein) et aux pressions statiques. Les produits pétroliers se dilatent d'environ 0,1 % par °C (≈ 10 fois plus que l'eau autour de 20 °C).</li>
  <li><b>Viscosité</b> : dynamique μ (mPa·s = cP) ou cinématique ν = μ/ρ (mm²/s = cSt). Elle fixe le régime d'écoulement (Re = V·D/ν) et les pertes de charge ; elle chute fortement quand la température monte (gazole : ≈ 5 cSt à 20 °C, 3 cSt à 40 °C).</li>
  <li><b>Pression de vapeur P<sub>v</sub></b> : au-dessous, le liquide se vaporise. À l'aspiration d'une pompe, il faut NPSH disponible = (P<sub>surface</sub> − P<sub>v</sub>)/(ρ·g) + H<sub>géo</sub> − pertes, supérieur au NPSH requis de la pompe avec une marge. L'eau bout à 100 °C sous 1 atm, l'essence a une P<sub>v</sub> de 30 à 70 kPa à température ambiante.</li>
  <li><b>Familles d'hydrocarbures</b> : essences (légères, volatiles), distillats moyens (gazole, fioul domestique : ρ<sub>15</sub> ≈ 820 à 860 kg/m³, peu volatils), fiouls lourds, brut. H1 propose un « distillat moyen » générique à compléter avec la fiche produit.</li></ul>
  <p>Températures à retenir : la plus froide pour les pertes de charge (viscosité maximale), la plus chaude pour la cavitation (P<sub>v</sub> maximale).</p>`,
  refs: "IAPWS (eau) ; API MPMS 11.1 / ASTM D1250 (masse volumique des produits pétroliers) ; US EPA AP-42 §7.1 (pression de vapeur) ; ASTM D341 (viscosité).", calc: "H1, T1" },
{ id: "entraxes", theme: "Tuyauterie", titre: "Entraxes entre tuyauteries",
  bref: "Deux tuyaux voisins doivent garder un jeu pour le calorifuge, les brides, le montage et les mouvements.",
  corps: `<div class="form">E ≥ (D<sub>1</sub> + D<sub>2</sub>)/2 + e<sub>cal,1</sub> + e<sub>cal,2</sub> + J &nbsp; (J = 50 à 100 mm)</div><p>Prévoir plus si brides décalées ou fortes dilatations latérales.</p>`,
  refs: "Règle de l'art (piping design).", calc: "S1" },
];
