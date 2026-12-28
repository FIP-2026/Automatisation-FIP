/* Base commune tuyauterie FIP Études (T1 portée, S1 supports…)
   Tubes ASME B36.10M / B36.19M, matériaux EN / ASTM, modules E, fluides.
   3.89 : matériaux EN relus sur les NF EN 10216-2:2024 (Tab. 5), 10216-3:2014 (Tab. 5) et 10216-5:2021 (Tab. 9) ;
   ASME B36.10M / B36.19M et ASTM / ASME II-D absents du référentiel : à vérifier. */
/* =====================================================================
   BASE DE DONNÉES TUBES : ASME B36.10M (acier) / B36.19M (inox, suffixe S)
   OD en mm ; épaisseurs en mm (ASME B36.10M / B36.19M, absentes du référentiel : à vérifier).
   Les tubes EN (NF EN 10220:2003, Tab. 1, série 1, relue en 3.89) n'ont pas tous les mêmes diamètres : DN 20 = 26,9 ; DN 25 = 33,7 ;
   DN 32 = 42,4 ; DN 65 = 76,1 ; DN 125 = 139,7 ; DN 300 = 323,9 mm (autres DN identiques). Inox : NF EN ISO 1127.
   ===================================================================== */
const PIPES = [
 {dn:15, nps:'1/2"', od:21.3, s:{'5S':1.65,'10S':2.11,'40':2.77,'40S':2.77,'STD':2.77,'80':3.73,'80S':3.73,'XS':3.73,'160':4.78,'XXS':7.47}},
 {dn:20, nps:'3/4"', od:26.7, s:{'5S':1.65,'10S':2.11,'40':2.87,'40S':2.87,'STD':2.87,'80':3.91,'80S':3.91,'XS':3.91,'160':5.56,'XXS':7.82}},
 {dn:25, nps:'1"', od:33.4, s:{'5S':1.65,'10S':2.77,'40':3.38,'40S':3.38,'STD':3.38,'80':4.55,'80S':4.55,'XS':4.55,'160':6.35,'XXS':9.09}},
 {dn:32, nps:'1-1/4"', od:42.2, s:{'5S':1.65,'10S':2.77,'40':3.56,'40S':3.56,'STD':3.56,'80':4.85,'80S':4.85,'XS':4.85,'160':6.35,'XXS':9.70}},
 {dn:40, nps:'1-1/2"', od:48.3, s:{'5S':1.65,'10S':2.77,'40':3.68,'40S':3.68,'STD':3.68,'80':5.08,'80S':5.08,'XS':5.08,'160':7.14,'XXS':10.15}},
 {dn:50, nps:'2"', od:60.3, s:{'5S':1.65,'10S':2.77,'40':3.91,'40S':3.91,'STD':3.91,'80':5.54,'80S':5.54,'XS':5.54,'160':8.74,'XXS':11.07}},
 {dn:65, nps:'2-1/2"', od:73.0, s:{'5S':2.11,'10S':3.05,'40':5.16,'40S':5.16,'STD':5.16,'80':7.01,'80S':7.01,'XS':7.01,'160':9.53,'XXS':14.02}},
 {dn:80, nps:'3"', od:88.9, s:{'5S':2.11,'10S':3.05,'40':5.49,'40S':5.49,'STD':5.49,'80':7.62,'80S':7.62,'XS':7.62,'160':11.13,'XXS':15.24}},
 {dn:100, nps:'4"', od:114.3, s:{'5S':2.11,'10S':3.05,'40':6.02,'40S':6.02,'STD':6.02,'80':8.56,'80S':8.56,'XS':8.56,'120':11.13,'160':13.49,'XXS':17.12}},
 {dn:125, nps:'5"', od:141.3, s:{'5S':2.77,'10S':3.40,'40':6.55,'40S':6.55,'STD':6.55,'80':9.53,'80S':9.53,'XS':9.53,'120':12.70,'160':15.88,'XXS':19.05}},
 {dn:150, nps:'6"', od:168.3, s:{'5S':2.77,'10S':3.40,'40':7.11,'40S':7.11,'STD':7.11,'80':10.97,'80S':10.97,'XS':10.97,'120':14.27,'160':18.26,'XXS':21.95}},
 {dn:200, nps:'8"', od:219.1, s:{'5S':2.77,'10S':3.76,'20':6.35,'30':7.04,'40':8.18,'40S':8.18,'STD':8.18,'60':10.31,'80':12.70,'80S':12.70,'XS':12.70,'100':15.09,'120':18.26,'140':20.62,'160':23.01,'XXS':22.23}},
 {dn:250, nps:'10"', od:273.0, s:{'5S':3.40,'10S':4.19,'20':6.35,'30':7.80,'40':9.27,'40S':9.27,'STD':9.27,'60':12.70,'80S':12.70,'XS':12.70,'80':15.09,'100':18.26,'120':21.44,'140':25.40,'160':28.58}},
 {dn:300, nps:'12"', od:323.8, s:{'5S':3.96,'10S':4.57,'20':6.35,'30':8.38,'40S':9.53,'STD':9.53,'40':10.31,'80S':12.70,'XS':12.70,'60':14.27,'80':17.48,'100':21.44,'120':25.40,'140':28.58,'160':33.32}},
 {dn:350, nps:'14"', od:355.6, s:{'5S':3.96,'10S':4.78,'10':6.35,'20':7.92,'30':9.53,'STD':9.53,'40':11.13,'XS':12.70,'60':15.09,'80':19.05,'100':23.83,'120':27.79,'140':31.75,'160':35.71}},
 {dn:400, nps:'16"', od:406.4, s:{'5S':4.19,'10S':4.78,'10':6.35,'20':7.92,'30':9.53,'STD':9.53,'40':12.70,'XS':12.70,'60':16.66,'80':21.44,'100':26.19,'120':30.96,'140':36.53,'160':40.49}},
 {dn:450, nps:'18"', od:457.0, s:{'5S':4.19,'10S':4.78,'10':6.35,'20':7.92,'STD':9.53,'30':11.13,'XS':12.70,'40':14.27,'60':19.05,'80':23.83,'100':29.36,'120':34.93,'140':39.67,'160':45.24}},
 {dn:500, nps:'20"', od:508.0, s:{'5S':4.78,'10S':5.54,'10':6.35,'20':9.53,'STD':9.53,'30':12.70,'XS':12.70,'40':15.09,'60':20.62,'80':26.19,'100':32.54,'120':38.10,'140':44.45,'160':50.01}},
 {dn:600, nps:'24"', od:610.0, s:{'5S':5.54,'10S':6.35,'10':6.35,'20':9.53,'STD':9.53,'XS':12.70,'30':14.27,'40':17.48,'60':24.61,'80':30.96,'100':38.89,'120':46.02,'140':52.37,'160':59.54}},
];
const SCH_ORDER=['5S','10S','10','20','30','40S','STD','40','60','80S','XS','80','100','120','140','160','XXS'];

/* =====================================================================
   BASE MATÉRIAUX : EN relus sur le texte en 3.89 (voir en-tête) ; ASTM : valeurs indicatives, À VÉRIFIER (ASME II-D absent)
   Températures : 20,100,150,200,250,300,350,400 °C
   EN : Rp0.2 (ReH à 20 °C) selon EN 10216-2:2024 Tab. 4 et 5 / 10216-3:2014 Tab. 4 et 5 (épaisseur ≤ 16 mm, ≤ 20 mm pour P355NH)
        / 10216-5:2021 Tab. 7 et 9 (Rp0,2 et Rp1,0 ; à 20 °C : valeurs à l'ambiante ; 3.89 : valeurs de l'édition 2021)
   ASTM : Sy selon ASME BPVC II-D Tableau Y-1 (approx.)
   ===================================================================== */
const TT=[20,100,150,200,250,300,350,400];
const MATS=[
 {id:'P235GH',name:'P235GH — EN 10216-2 / 10217-2',fam:'F',rho:7850,Rm:360,rp:[235,198,187,170,150,132,120,112]},
 {id:'P265GH',name:'P265GH — EN 10216-2 / 10217-2',fam:'F',rho:7850,Rm:410,rp:[265,226,213,192,171,154,141,134]},
 {id:'16Mo3',name:'16Mo3 — EN 10216-2',fam:'F',rho:7850,Rm:450,rp:[280,243,237,224,205,173,159,156]},
 {id:'P355NH',name:'P355NH — EN 10216-3',fam:'F',rho:7850,Rm:490,rp:[355,304,284,255,235,216,196,167]},
 {id:'1.4301',name:'1.4301 (X5CrNi18-10, « 304 ») — EN 10216-5',fam:'A',rho:7900,Rm:500,rp:[195,155,140,127,118,110,104,98],rp1:[230,190,170,155,145,135,129,125]},
 {id:'1.4307',name:'1.4307 (X2CrNi18-9, « 304L ») — EN 10216-5',fam:'A',rho:7900,Rm:460,rp:[180,145,130,118,108,100,94,89],rp1:[215,180,160,145,135,127,121,116]},
 {id:'1.4404',name:'1.4404 (X2CrNiMo17-12-2, « 316L ») — EN 10216-5',fam:'A',rho:8000,Rm:490,rp:[190,165,150,137,127,119,113,108],rp1:[225,200,180,165,153,145,139,135]},
 {id:'1.4571',name:'1.4571 (X6CrNiMoTi17-12-2, « 316Ti ») — EN 10216-5, fini à chaud',fam:'A',rho:8000,Rm:490,rp:[190,166,152,137,127,118,113,108],rp1:[225,199,181,167,157,145,139,135]},
 {id:'A106B',name:'ASTM A106 Gr. B',fam:'F',rho:7850,Rm:415,rp:[240,218,212,206,196,183,170,157]},
 {id:'A53B',name:'ASTM A53 Gr. B',fam:'F',rho:7850,Rm:415,rp:[240,218,212,206,196,183,170,157]},
 {id:'API5LB',name:'API 5L Gr. B',fam:'F',rho:7850,Rm:415,rp:[245,222,216,210,200,187,173,160]},
 {id:'TP304',name:'ASTM A312 TP304',fam:'A',rho:7900,Rm:515,rp:[205,170,156,144,135,128,122,118]},
 {id:'TP304L',name:'ASTM A312 TP304L',fam:'A',rho:7900,Rm:485,rp:[170,145,132,121,113,107,102,98]},
 {id:'TP316',name:'ASTM A312 TP316',fam:'A',rho:8000,Rm:515,rp:[205,177,162,150,141,134,128,124]},
 {id:'TP316L',name:'ASTM A312 TP316L',fam:'A',rho:8000,Rm:485,rp:[170,147,133,123,115,108,103,99]},
];
// Module d'Young (GPa) — EN 13480-3 / EN 13445-3 (valeurs moyennes)
const E_F=[212,207,203,199,195,192,188,184];
const E_A=[200,194,190,186,182,179,175,172];

const FLUIDS=[
 {n:'Eau (20 °C)',r:1000},{n:'Eau chaude (90 °C)',r:965},{n:'Eau de mer',r:1025},
 {n:'Eau glycolée 30 %',r:1040},{n:'Gazole',r:840},{n:'Fioul lourd',r:980},
 {n:'Acide sulfurique 98 %',r:1830},{n:'Acide nitrique 65 %',r:1390},{n:'Acide chlorhydrique 33 %',r:1160},
 {n:'Soude caustique 50 %',r:1525},{n:'Gaz / air / vapeur (négligé)',r:0},{n:'Personnalisé',r:null},
 {n:'Essence (SP95, SP98, E10) (15 °C)',r:745},{n:'Distillat moyen (15 °C)',r:850},
 {n:'Kérosène / Jet A-1 (15 °C)',r:800},{n:'Carburéacteur JP-4 / Jet B (15 °C)',r:760},{n:'Essence aviation (Avgas 100LL) (15 °C)',r:710},
 {n:'Fioul domestique / GNR (15 °C)',r:845},{n:'Naphta léger (15 °C)',r:700},{n:'Éthanol (15 °C)',r:794},{n:'Pétrole brut (15 °C)',r:850},
 {n:'GPL liquide, type propane (15 °C)',r:510},{n:'Butane liquide (15 °C)',r:580},{n:'Huile lubrifiante (15 °C)',r:880},{n:'Émulseur (AFFF, AR-AFFF…) (20 °C)',r:1040},
];
/* Liste commune T1, S1, G1 (masse du contenu). Les indices sont enregistrés (S1, G1, cahier) : ajouter les fluides en fin de liste ;
   FLUIDS_ORDRE = ordre d'affichage : eaux, carburants et hydrocarbures, GPL, autres produits, gaz, Personnalisé en dernier.
   Masses volumiques : essence, distillat, Jet A-1, JP-4, fioul domestique, naphta, éthanol, brut (15 °C) et émulseur (20 °C) = valeurs de base de H1 (commun/fluides.js) ;
   Avgas, GPL, butane, huile lubrifiante = Mesures Canada, bulletin V-18 (masses volumiques types à 15 °C). Jet A-1 : 775 à 840 kg/m³ admis par la DEF STAN 91-091 (3.95).
   Valeurs types : la fiche produit du projet prime (champ ρ modifiable). */
const FLUIDS_ORDRE=[0,1,2,3, 14,15,16,12,4,17,13,5,18,20, 21,22, 19,23,24, 6,7,8,9, 10, 11];


/* =====================================================================
   T1 – TYPES DE RÉSEAU (3.85, références relues en 3.88) : aide au choix des critères de portée.
   La contrainte longitudinale soutenue est toujours vérifiée ; un type règle les critères de service :
   d1 = flèche absolue (mm, null = inactif), d2 = flèche relative déduite de la pente (true / false), f = fréquence propre mini (Hz, null = inactif).
   Références marquées « à vérifier » : non contrôlées sur le texte. NF EN 13480-3:2024 (Annexe Q) et NF EN 1991-1-4 (Annexe E) relues sur le texte (3.88).
   ===================================================================== */
const RESEAUX_T1 = [
 {id:'liq', n:'Process liquide, eau, utilités – ligne horizontale sans pente imposée', d1:2.5, d2:false, f:null,
  ex:'eau industrielle, eau glacée, eau incendie, process liquide, hydrocarbures liquides',
  note:'<b>Contrainte + flèche absolue 2,5 mm.</b> Cas général : la flèche limite les points bas (rétention, vidange incomplète) et l\'aspect. 2,5 mm est la base des portées suggérées de l\'ASME B31.1 (§121.5, Tab. 121.5) ; la NF EN 13480-3:2024 Annexe Q (informative) donne des portées sur une base voisine : Q.2.2 et Tableau Q.1, flèche f = 3 mm jusqu\'au DN 50 et 5 mm au-delà, travée sur appuis simples, E = 200 GPa (Q.6.1.1.2) ; 2,5 mm est donc plus sévère. MSS SP-58 et AD 2000 HP 100 R : bases voisines, <i>à vérifier sur le texte</i>. Fréquence : inutile sans source de vibration.'},
 {id:'gaz', n:'Air comprimé, gaz, vapeur – réseau de distribution', d1:2.5, d2:false, f:null,
  ex:'air comprimé, air instrument, azote, gaz naturel, vapeur sèche',
  note:'<b>Contrainte + flèche absolue 2,5 mm</b> (colonne « gaz, vapeur, air » du Tab. 121.5 de l\'ASME B31.1, même base de flèche). Le contenu est léger : choisir le fluide « Gaz / air / vapeur » et laisser coché le cas « rempli d\'eau » si la ligne est éprouvée à l\'eau (le décocher seulement si l\'épreuve est pneumatique). Si la ligne est posée <b>en pente vers des purges</b> (condensats d\'air comprimé ou de vapeur), prendre le type « ligne en pente ». À moins de quelques travées d\'un <b>compresseur à pistons</b>, prendre le type « ligne soumise à vibrations ».'},
 {id:'pente', n:'Ligne en pente à vidanger par gravité (condensats, purges, écoulement gravitaire)', d1:null, d2:true, f:null,
  ex:'collecteur de condensats, vapeur avec purgeurs, air comprimé humide en pente, égout process, ligne à vidanger entre campagnes',
  note:'<b>Contrainte + flèche relative déduite de la pente.</b> Pour qu\'aucune poche ne se forme, la rotation du tuyau à l\'appui doit rester inférieure à la pente i. Travée sur appuis simples sous charge uniforme : θ = qL³/(24EI) = 3,2·δ/L, d\'où δ ≤ i·L/3,2 ; l\'outil retient <b>δ ≤ i·L/4</b> (pratique de tuyauterie, arrondi du côté de la sécurité), soit L/(4/i) : L/400 pour 1 %, L/800 pour 0,5 %. La flèche absolue est désactivée : c\'est la pente qui fixe la flèche utile. Sans pente, revenir au type « ligne horizontale ».'},
 {id:'vib', n:'Ligne soumise à vibrations (machine alternative, écoulement pulsé ou diphasique)', d1:2.5, d2:false, f:4,
  ex:'aspiration / refoulement d\'un compresseur ou d\'une pompe à pistons, ligne diphasique, aval d\'une vanne de détente, ligne fixée sur un châssis de machine',
  note:'<b>Contrainte + flèche absolue + fréquence propre ≥ 4 Hz.</b> La fréquence éloigne la travée des excitations à basse fréquence. 4 Hz est un minimum d\'usage en tuyauterie de process ; près d\'une machine alternative, viser plus haut et écarter f₁ des fréquences d\'excitation (vitesse de rotation et ses harmoniques, marge de l\'ordre de ± 20 % : API 618, <i>à vérifier sur le texte</i>) : l\'étude vibratoire ou pulsatoire du constructeur prime. f₁ est ici celle d\'une travée droite sur appuis simples, sans la masse d\'une vanne : une charge ponctuelle l\'abaisse.'},
 {id:'vent', n:'Ligne extérieure exposée au vent (rack, grande portée, tube vide ou gaz)', d1:2.5, d2:false, f:4,
  ex:'ligne de gaz ou de torche sur rack, traversée de voirie, tube léger de grand diamètre',
  note:'<b>Contrainte + flèche absolue + fréquence propre ≥ 4 Hz.</b> Un tube léger et élancé peut être excité par le détachement tourbillonnaire : vitesse critique v<sub>crit</sub> = f₁·D/St avec St = 0,18 pour un cylindre (NF EN 1991-1-4 Annexe E, §E.1.3.1 et Tab. E.1) ; pas de vérification nécessaire si v<sub>crit</sub> &gt; 1,25·v<sub>m</sub> (§E.1.2). Relever f₁ (portée plus courte) éloigne v<sub>crit</sub> des vitesses de vent courantes. La charge de vent sur le tuyau et le support se traite dans S1.'},
 {id:'perso', n:'Personnalisé (critères choisis à la main)', d1:undefined, d2:undefined, f:undefined, ex:'',
  note:'Critères cochés à la main. Rappel : <b>flèche absolue</b> pour une ligne horizontale (points bas, aspect) ; <b>flèche relative</b> pour une ligne en pente à vidanger (δ ≤ i·L/4) ou si le cahier des charges du client l\'impose ; <b>fréquence</b> s\'il existe une source de vibration (machine alternative, écoulement pulsé ou diphasique, vent sur une ligne légère).'},
];
/* Flèche relative équivalente à une pente (en %) : δ ≤ i·L/4, soit L/(400/pente) ; le dénominateur est renvoyé. */
function T1_RATIO_PENTE(pentePct){ return pentePct>0 ? 400/pentePct : Infinity; }
