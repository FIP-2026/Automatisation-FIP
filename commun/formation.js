/* =====================================================================
   F1 – PARCOURS JUNIOR (formation, entraînement ludique) — moteur commun
   ---------------------------------------------------------------------
   But : apprendre et garder les bases (unités, ordres de grandeur, formules
   simples, lecture des normes) avant de travailler avec l'IA, et s'entraîner
   à VÉRIFIER un résultat produit par une IA ou un logiciel (anti-« deskilling »).
   Pistes : socle commun ; métiers (tuyauterie / procédés, structure métallique, EIA,
   installation générale) ; expertises FIP (anti-incendie, réservoirs, inspection et
   sûreté, métrologie légale, skids).
   Niveaux : 1 Bases · 2 Applications · 3 Vérifier l'IA.
   Chaque exercice est un générateur à valeurs tirées au hasard (graine) :
   la réponse attendue est calculée ici, par la formule citée dans l'explication
   (contrôlée par les tests en direct du manuel, chapitre F1).
   Résultats : auto-entraînement, gardés dans CE navigateur seulement
   (localStorage « calculettes.formation », par nom d'utilisateur) ; hors des
   données du projet (pas de clé « fip.* ») : ni fichier projet, ni transmission.
   Utilisation sans page (manuel) : FORM.instancier(id, graine), FORM.verifier(inst, saisie).
   ===================================================================== */
const FORM = (() => {
  /* ---------- outils ---------- */
  const graineAlea = () => (Math.random() * 2 ** 31) >>> 0;
  function rng(seed) {                                         // mulberry32 : tirage reproductible
    let a = seed >>> 0;
    const r = () => { a = (a + 0x6d2b79f5) >>> 0; let t = a; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
    r.ent = (a0, b0) => a0 + Math.floor(r() * (b0 - a0 + 1));
    r.choix = (L) => L[Math.floor(r() * L.length)];
    r.pas = (a0, b0, p) => a0 + p * r.ent(0, Math.round((b0 - a0) / p));
    return r;
  }
  const NF = {};                                                // un format par nombre de décimales, gardé en mémoire (toLocaleString le recrée à chaque appel)
  const nf = (x, d = 2) => (typeof x === "number" && isFinite(x)) ? (NF[d] || (NF[d] = new Intl.NumberFormat("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: d }))).format(x) : "—";
  const rd = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
  const SUP = { "-": "⁻", 0: "⁰", 1: "¹", 2: "²", 3: "³", 4: "⁴", 5: "⁵", 6: "⁶", 7: "⁷", 8: "⁸", 9: "⁹" };
  const ex10 = (x) => { const [m, e] = x.toExponential(0).split("e"); return `${m}·10${String(+e).split("").map((c) => SUP[c]).join("")}`; };   // 2e-4 → 2·10⁻⁴
  const PI = Math.PI, G = 9.81, E_ACIER = 210000, ALPHA = 12e-6, RHO_EAU = 1000, RHO_ACIER = 7850;

  /* ---------- petites bases (valeurs reprises des bases du site ; recoupées dans les tests du manuel) ---------- */
  // tubes ASME B36.10M, schedule 40 (= STD jusqu'au DN 250) : [DN, diamètre extérieur (mm), épaisseur (mm)] — commun/data/tuyauterie.js
  const TUBES = [[50, 60.3, 3.91], [80, 88.9, 5.49], [100, 114.3, 6.02], [150, 168.3, 7.11], [200, 219.1, 8.18]];
  // profilés : [nom, masse (kg/m), I_y (cm⁴), W_el,y (cm³)] — commun/data/profils.js
  const PROFILS_F = [["IPE 160", 15.8, 869.3, 108.7], ["IPE 200", 22.4, 1943, 194.3], ["IPE 240", 30.7, 3892, 324.3], ["IPE 300", 42.2, 8356, 557.1],
    ["HEA 160", 30.4, 1673, 220.1], ["HEA 200", 42.3, 3692, 388.6], ["HEA 240", 60.3, 7763, 675.1]];
  const di = (t) => t[1] - 2 * t[2];                                       // diamètre intérieur (mm)

  /* ---------- pistes et niveaux ---------- */
  // groupe : socle (tous), metier (corps de métier du bureau d'études), expertise (domaines d'expertise de FIP)
  const PISTES = [
    { id: "socle", groupe: "socle", nom: "Socle commun", court: "Socle", ic: "🧭", sous: "Unités, ordres de grandeur, lecture des Eurocodes, réflexe de vérification", fiche: "verifier" },
    { id: "fluides", groupe: "metier", nom: "Tuyauterie / Procédés", court: "Tuyauterie", ic: "💧", sous: "Tuyauterie et études procédés liquides & gaz : volumes, pressions, débits, régime d'écoulement, pompes, dilatation, supports", fiche: "supportage", outil: "portee-tuyauterie/" },
    { id: "structure", groupe: "metier", nom: "Structure métallique", court: "Structure", ic: "🏗️", sous: "Charges, combinaisons, poutres, contraintes, flèches, contreventements, escaliers", fiche: "combinaisons", outil: "poutre/" },
    { id: "eia", groupe: "metier", nom: "Électricité / Instrumentation / Automatisme", court: "EIA", ic: "⚡", sous: "Ohm, puissances, chutes de tension, 4–20 mA, code IP, zones ATEX, sécurité positive", fiche: "eia" },
    { id: "ig", groupe: "metier", nom: "Installation générale", court: "Installation", ic: "📐", sous: "Plans et maquette 3D : échelles, niveaux NGF, pentes, PFD / P&ID / isométriques, revues de maquette, scan laser", fiche: "installation" },
    { id: "incendie", groupe: "expertise", nom: "Protection anti-incendie", court: "Anti-incendie", ic: "🧯", sous: "Débits de solution moussante, taux d'émulseur, réserves d'eau, Q = K·√P, foisonnement, émulseurs non fluorés", fiche: "incendie", outil: "fluides/" },
    { id: "reservoirs", groupe: "expertise", nom: "Réservoirs de stockage", court: "Réservoirs", ic: "🛢️", sous: "Volumes, masses, pression au fond, capacité de rétention, normes de construction et d'inspection", fiche: "reservoirs" },
    { id: "inspection", groupe: "expertise", nom: "Inspection et sûreté", court: "Sûreté", ic: "🛡️", sous: "HAZOP, LOPA, niveaux SIL, durée de vie résiduelle, analyse de risques", fiche: "surete" },
    { id: "metrologie", groupe: "expertise", nom: "Métrologie légale", court: "Métrologie", ic: "⚖️", sous: "Erreur relative, EMT, volume à 15 °C, Coriolis, MID / OIML R 117", fiche: "metrologie", outil: "fluides/" },
    { id: "skids", groupe: "expertise", nom: "Solutions sur skids", court: "Skids", ic: "🧱", sous: "Masses, centre de gravité, levage par élingues, réactions d'appui, ATEX", fiche: "skids" },
  ];
  const GROUPES = [{ id: "socle", nom: "Socle commun" }, { id: "metier", nom: "Métiers" }, { id: "expertise", nom: "Expertises FIP" }];
  const NIVEAUX = [{ n: 1, nom: "Bases" }, { n: 2, nom: "Applications" }, { n: 3, nom: "Vérifier l'IA" }];
  const SERIE = 5, SEUIL = 4;                                             // série de 5 questions ; niveau validé à 4/5

  /* ---------- aides à l'écriture des exercices ---------- */
  // QCM : bonnes réponses + leurres, mélangés par le tirage
  function qcm(r, bonne, leurres) {
    const L = [bonne, ...leurres].map((t, i) => ({ t, ok: i === 0 }));
    for (let i = L.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [L[i], L[j]] = [L[j], L[i]]; }
    return { type: "qcm", choix: L.map((x) => x.t), bonne: L.findIndex((x) => x.ok) };
  }
  // « Vérifier l'IA » : l'assistant donne un résultat, juste ou avec une erreur type ; on choisit le diagnostic
  function ia(r, variantes, enonce) {
    const v = r.choix(variantes);                                          // { cle, lib, val, calc }
    const ord = variantes.map((x) => x.lib);
    return { type: "qcm", ia: true, variante: v.cle,
      q: `${enonce}<div class="f1-ia"><div class="f1-ia-t">🤖 Réponse de l'assistant IA</div>${v.calc}<div><b>Résultat : ${v.val}</b></div></div>Ce résultat est-il juste ?`,
      choix: ord, bonne: variantes.indexOf(v) };
  }
  const OK = "✔ Juste";

  /* =====================================================================
     EXERCICES : id, piste, niv, titre, fiche (référentiel), outil (calculette liée), gen(r)
     gen renvoie : q (énoncé HTML), type "num" (rep, unite, tol relative ou tolAbs) ou "qcm" (choix, bonne),
                   indice, expl (explication + formule), ref (paragraphe de norme ou source)
     ===================================================================== */
  const EXOS = [
    /* ------------------------- SOCLE · 1 Bases ------------------------- */
    { id: "s1-pression", piste: "socle", niv: 1, titre: "Conversion de pression", fiche: "conv", gen(r) {
      const P = r.choix([1.5, 2, 4, 6, 10, 16, 25, 40]), c = r.choix(["kPa", "MPa", "mCE"]);
      const rep = c === "kPa" ? P * 100 : c === "MPa" ? P / 10 : P * 1e5 / (RHO_EAU * G);
      return { q: `Une tuyauterie est éprouvée à <b>${nf(P)} bar</b>. Combien cela fait-il en <b>${c === "mCE" ? "mètres de colonne d'eau (mCE)" : c}</b> ?${c === "mCE" ? " (ρ = 1 000 kg/m³, g = 9,81 m/s²)" : ""}`,
        type: "num", rep, unite: c === "mCE" ? "m" : c, tol: c === "mCE" ? 0.025 : 0.01,
        indice: "1 bar = 10⁵ Pa = 100 kPa = 0,1 MPa ; hauteur d'eau h = P/(ρ·g).",
        expl: `1 bar = 100 kPa = 0,1 MPa. ${c === "mCE" ? `h = P/(ρ·g) = ${nf(P * 1e5)} / (1 000 × 9,81) = <b>${nf(rep, 1)} m</b> : retenir « 1 bar ≈ 10 m d'eau ».` : `${nf(P)} bar = <b>${nf(rep, 3)} ${c}</b>.`}`,
        ref: "Système international (SI) : 1 Pa = 1 N/m² ; 1 bar = 10⁵ Pa (unité admise)." }; } },
    { id: "s1-poids", piste: "socle", niv: 1, titre: "Masse et poids", fiche: "conv", gen(r) {
      const m = r.pas(50, 2000, 50), rep = m * G / 1000;
      return { q: `Un équipement a une masse de <b>${nf(m)} kg</b>. Quel effort vertical (poids) applique-t-il sur son support, en <b>kN</b> ?`,
        type: "num", rep, unite: "kN", tol: 0.025, indice: "P = m·g ; 1 kN = 1 000 N.",
        expl: `P = m·g = ${nf(m)} × 9,81 = ${nf(m * G, 0)} N = <b>${nf(rep, 2)} kN</b>. Ordre de grandeur : 100 kg ≈ 1 kN (g ≈ 10 m/s² accepté pour une estimation).`,
        ref: "NF EN 1991-1-1 §2.1 et Annexe A : les poids s'obtiennent par la masse × g." }; } },
    { id: "s1-surfacique", piste: "socle", niv: 1, titre: "Charges surfaciques", fiche: "charges", gen(r) {
      const q = r.choix([50, 75, 100, 150, 250, 350, 500]), rep = q / 100;
      return { q: `Une fiche fournisseur donne une charge de <b>${nf(q)} daN/m²</b>. Combien en <b>kN/m²</b> ?`, type: "num", rep, unite: "kN/m²", tol: 0.01,
        indice: "1 daN = 10 N ; 1 kN = 100 daN.", expl: `1 kN = 100 daN, donc ${nf(q)} daN/m² = <b>${nf(rep, 2)} kN/m²</b>.`, ref: "Système international ; NF EN 1991-1-1 (charges en kN/m²)." }; } },
    { id: "s1-ordres", piste: "socle", niv: 1, titre: "Ordres de grandeur à connaître", fiche: "conv", gen(r) {
      const Q = r.choix([
        ["Poids volumique du béton armé", "25 kN/m³", ["2,5 kN/m³", "78,5 kN/m³", "250 kN/m³"], "NF EN 1991-1-1 Annexe A, Tab. A.1 : béton normal 24 kN/m³, + 1 kN/m³ pour les armatures."],
        ["Poids volumique de l'acier", "78,5 kN/m³", ["7,85 kN/m³", "25 kN/m³", "785 kN/m³"], "NF EN 1991-1-1 Annexe A, Tab. A.4 (acier : 77,0 à 78,5 kN/m³) ; masse volumique 7 850 kg/m³."],
        ["Module d'élasticité (module d'Young) de l'acier", "210 000 MPa", ["21 000 MPa", "2 100 MPa", "210 MPa"], "NF EN 1993-1-1 §3.2.6 : E = 210 000 N/mm²."],
        ["Masse volumique de l'eau vers 20 °C", "≈ 1 000 kg/m³", ["≈ 100 kg/m³", "≈ 7 850 kg/m³", "≈ 10 000 kg/m³"], "Eau à 20 °C : 998 kg/m³ (voir H1 – Propriétés des fluides)."],
        ["Coefficient de dilatation thermique de l'acier", "12·10⁻⁶ /K", ["12·10⁻³ /K", "1,2·10⁻⁹ /K", "0,12 /K"], "NF EN 1993-1-1 §3.2.6 : α = 12·10⁻⁶ /K (soit ≈ 1,2 mm par mètre pour 100 °C)."],
      ]);
      return { q: `${Q[0]} : quelle est la bonne valeur ?`, ...qcm(r, Q[1], Q[2]), indice: "Pensez aux ordres de grandeur : l'acier est ≈ 8 fois plus lourd que l'eau, ≈ 3 fois plus que le béton.",
        expl: `Réponse : <b>${Q[1]}</b>.`, ref: Q[3] }; } },
    /* ------------------------- SOCLE · 2 Applications ------------------------- */
    { id: "s2-taux", piste: "socle", niv: 2, titre: "Taux de travail", fiche: "taux", gen(r) {
      const R = r.pas(40, 200, 5), S = rd(R * r.pas(0.4, 1.2, 0.05), 1), rep = S / R * 100;
      return { q: `Une poutre est sollicitée par M<sub>Ed</sub> = <b>${nf(S, 1)} kNm</b> ; sa résistance est M<sub>Rd</sub> = <b>${nf(R)} kNm</b>. Quel est le <b>taux de travail</b> en % ?`,
        type: "num", rep, unite: "%", tol: 0.01, indice: "Taux = sollicitation / résistance.",
        expl: `Taux = M<sub>Ed</sub>/M<sub>Rd</sub> = ${nf(S, 1)}/${nf(R)} = <b>${nf(rep, 1)} %</b> : ${rep <= 100 ? "≤ 100 %, la vérification est satisfaite." : "> 100 %, NON CONFORME : changer de profilé ou de schéma."}`,
        ref: "NF EN 1990 §6.4.2 : E<sub>d</sub> ≤ R<sub>d</sub> (taux ≤ 1)." }; } },
    { id: "s2-an", piste: "socle", niv: 2, titre: "L'annexe nationale", fiche: "normes", gen(r) {
      return { q: "Que contient l'<b>annexe nationale (AN)</b> d'un Eurocode ?",
        ...qcm(r, "Les paramètres laissés au choix de chaque pays (valeurs, méthodes, cartes) : elle se lit toujours avec la norme",
          ["Une simple traduction française de l'Eurocode, sans contenu technique", "Des recommandations facultatives qu'on peut ignorer", "Uniquement les règles de sécurité incendie"]),
        indice: "En France : « NF EN 1991-1-4 + AN » – deux textes qui vont ensemble.",
        expl: "L'AN fixe les « paramètres déterminés au niveau national » (NDP) : coefficients γ et ψ, cartes de neige et de vent, choix entre méthodes… Sans elle, le calcul n'est pas conforme en France.",
        ref: "NF EN 1990, avant-propos national et AN (NF EN 1990/NA)." }; } },
    { id: "s2-principe", piste: "socle", niv: 2, titre: "Principes et règles d'application", fiche: "normes", gen(r) {
      return { q: "Dans un Eurocode, une clause repérée par la lettre <b>(P)</b> est :",
        ...qcm(r, "Un principe : une exigence à respecter, sans alternative", ["Une règle d'application : une manière possible de satisfaire les principes", "Une note informative sans valeur d'exigence", "Un paramètre fixé par l'annexe nationale"]),
        indice: "P comme « principe ».",
        expl: "Les principes (P) sont obligatoires. Les règles d'application (sans P) sont des solutions reconnues ; on peut en utiliser d'autres si l'on démontre qu'elles respectent les principes.",
        ref: "NF EN 1990 §1.4 (distinction entre principes et règles d'application)." }; } },
    { id: "s2-elu-els", piste: "socle", niv: 2, titre: "ELU ou ELS ?", fiche: "etats-limites", gen(r) {
      const C = r.choix([["La flèche d'une poutre empêche une porte de s'ouvrir", "ELS"], ["Un poteau flambe", "ELU"], ["Une passerelle vibre de façon inconfortable", "ELS"],
        ["Un boulon se rompt par cisaillement", "ELU"], ["Un support bascule (perte d'équilibre)", "ELU"], ["Un plancher fléchit au point de fissurer une cloison", "ELS"]]);
      const choix = ["ELU – état limite ultime (sécurité, ruine)", "ELS – état limite de service (usage, confort, aspect)"];
      return { q: `Situation : <b>${C[0]}</b>. De quel état limite s'agit-il ?`, type: "qcm", choix, bonne: C[1] === "ELU" ? 0 : 1,
        indice: "Ruine ou danger pour les personnes → ELU ; gêne d'usage, confort, aspect → ELS.",
        expl: `<b>${C[1]}</b>. ELU : sécurité des personnes et de la structure (rupture, instabilité, équilibre). ELS : fonctionnement, confort, aspect (flèches, vibrations).`,
        ref: "NF EN 1990 §3.3 (ELU) et §3.4 (ELS)." }; } },
    /* ------------------------- SOCLE · 3 Vérifier l'IA ------------------------- */
    { id: "s3-ia-poids", piste: "socle", niv: 3, titre: "Vérifier : masse → poids", fiche: "verifier", gen(r) {
      const m = r.pas(200, 3000, 100), ok = m * G / 1000;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} kN`, calc: `P = m·g = ${nf(m)} × 9,81 / 1 000` },
        { cle: "unite", lib: "✘ Faux : erreur d'unité (des newtons présentés comme des kN)", val: `${nf(m * G, 0)} kN`, calc: `P = m·g = ${nf(m)} × 9,81` },
        { cle: "g", lib: "✘ Faux : g oublié (masse en tonnes confondue avec un poids en kN)", val: `${nf(m / 1000, 2)} kN`, calc: `P = ${nf(m)} / 1 000` }];
      const x = ia(r, V, `Question posée à l'IA : « quel est le poids d'un équipement de <b>${nf(m)} kg</b> en kN ? »`);
      return { ...x, indice: "Ordre de grandeur : 100 kg ≈ 1 kN.", expl: `Valeur juste : ${nf(m)} kg × 9,81 = ${nf(m * G, 0)} N = <b>${nf(ok, 2)} kN</b>. Réflexe : 100 kg ≈ 1 kN, donc ${nf(m)} kg ≈ ${nf(m / 100, 1)} kN.`,
        ref: "Méthode de vérification : unités et ordre de grandeur (Référentiel, « Vérifier un résultat »)." }; } },
    { id: "s3-ia-masse", piste: "socle", niv: 3, titre: "Vérifier : masse d'un profilé", fiche: "verifier", outil: "base/", gen(r) {
      const p = r.choix(PROFILS_F), L = r.pas(3, 12, 0.5), ok = p[1] * L;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 0)} kg`, calc: `masse = ${nf(p[1], 1)} kg/m × ${nf(L, 1)} m` },
        { cle: "x10", lib: "✘ Faux : 10 fois trop lourd", val: `${nf(ok * 10, 0)} kg`, calc: `masse = ${nf(p[1] * 10, 0)} kg/m × ${nf(L, 1)} m` },
        { cle: "d10", lib: "✘ Faux : 10 fois trop léger", val: `${nf(ok / 10, 1)} kg`, calc: `masse = ${nf(p[1] / 10, 2)} kg/m × ${nf(L, 1)} m` }];
      const x = ia(r, V, `Question : « quelle est la masse d'un <b>${p[0]}</b> de <b>${nf(L, 1)} m</b> ? »`);
      return { ...x, indice: `Un ${p[0].slice(0, 3)} courant pèse de 15 à 60 kg par mètre.`, expl: `${p[0]} : <b>${nf(p[1], 1)} kg/m</b> (le nombre après « IPE » ou « HEA » est la hauteur en mm, pas la masse). ${nf(p[1], 1)} × ${nf(L, 1)} = <b>${nf(ok, 0)} kg</b>.`,
        ref: "Catalogues de profilés (Base de données BD, commun/data/profils.js)." }; } },
    { id: "s3-methode", piste: "socle", niv: 3, titre: "Le bon réflexe face à l'IA", fiche: "verifier", gen(r) {
      return { q: "Une IA vous donne un résultat <b>sans unité ni référence normative</b>, pour une note de calcul. Que faites-vous ?",
        ...qcm(r, "Refaire un ordre de grandeur à la main et demander la formule, les unités et le paragraphe de la norme utilisés", ["L'utiliser tel quel : il a l'air précis", "Demander à l'IA si elle est sûre d'elle, et l'utiliser si elle répond oui", "Le recopier en ajoutant l'unité qui semble logique"]),
        indice: "Un résultat non vérifiable n'est pas un résultat.",
        expl: "Un résultat se vérifie par : (1) les unités, (2) un ordre de grandeur indépendant, (3) la formule et le paragraphe cités, (4) un cas limite ou un recoupement (autre outil, calcul à la main). L'IA peut se tromper avec assurance : sa confiance n'est pas une preuve.",
        ref: "Démarche de contrôle des notes de calcul (Manuel technique, chapitre 1 « démarche de qualification »)." }; } },
    /* ------------------------- FLUIDES · 1 Bases ------------------------- */
    { id: "f1-eau", piste: "fluides", niv: 1, titre: "Volume d'eau dans un tube", fiche: "portee", outil: "portee-tuyauterie/", gen(r) {
      const t = r.choix(TUBES), d = di(t), rep = PI * (d / 1000) ** 2 / 4 * RHO_EAU;
      return { q: `Tube <b>DN ${t[0]}</b> : diamètre extérieur ${nf(t[1], 1)} mm, épaisseur ${nf(t[2], 2)} mm. Quelle masse d'<b>eau</b> contient <b>1 mètre</b> de tube plein (kg/m) ?`,
        type: "num", rep, unite: "kg/m", tol: 0.03, indice: "Diamètre intérieur = D − 2e ; section = π·d²/4 ; 1 m³ d'eau ≈ 1 000 kg.",
        expl: `d = ${nf(t[1], 1)} − 2 × ${nf(t[2], 2)} = ${nf(d, 2)} mm ; section = π × ${nf(d / 1000, 4)}² / 4 = ${nf(PI * (d / 1000) ** 2 / 4, 5)} m² ; × 1 000 kg/m³ = <b>${nf(rep, 2)} kg/m</b>.`,
        ref: "Dimensions : ASME B36.10M (schedule 40) ; masse du fluide : T1 et G1 (NF EN 1991-1-1 Annexe A)." }; } },
    { id: "f1-hydro", piste: "fluides", niv: 1, titre: "Pression hydrostatique", fiche: "fluides", gen(r) {
      const h = r.pas(5, 60, 5), rep = RHO_EAU * G * h / 1e5;
      return { q: `Une colonne d'eau a une hauteur de <b>${nf(h)} m</b>. Quelle pression exerce-t-elle à sa base, en <b>bar</b> (pression relative) ?`,
        type: "num", rep, unite: "bar", tol: 0.025, indice: "P = ρ·g·h ; 1 bar = 10⁵ Pa.",
        expl: `P = ρ·g·h = 1 000 × 9,81 × ${nf(h)} = ${nf(RHO_EAU * G * h, 0)} Pa = <b>${nf(rep, 2)} bar</b> (≈ 1 bar pour 10 m d'eau).`, ref: "Hydrostatique : P = ρ·g·h." }; } },
    { id: "f1-debit", piste: "fluides", niv: 1, titre: "Débit et vitesse", fiche: "fluides", gen(r) {
      const t = r.choix(TUBES), d = di(t) / 1000, v = r.choix([1, 1.5, 2, 2.5, 3]), rep = v * PI * d * d / 4 * 3600;
      return { q: `Dans un tube <b>DN ${t[0]}</b> (diamètre intérieur ${nf(di(t), 1)} mm), l'eau circule à <b>${nf(v, 1)} m/s</b>. Quel est le débit en <b>m³/h</b> ?`,
        type: "num", rep, unite: "m³/h", tol: 0.03, indice: "Q = V·S ; 1 h = 3 600 s.",
        expl: `S = π × ${nf(d, 4)}² / 4 = ${nf(PI * d * d / 4, 5)} m² ; Q = ${nf(v, 1)} × S = ${nf(v * PI * d * d / 4, 5)} m³/s × 3 600 = <b>${nf(rep, 1)} m³/h</b>.`, ref: "Conservation du débit : Q = V·S." }; } },
    { id: "f1-dilat", piste: "fluides", niv: 1, titre: "Dilatation thermique", fiche: "supportage", gen(r) {
      const L = r.pas(10, 100, 10), dT = r.pas(40, 200, 20), rep = ALPHA * L * dT * 1000;
      return { q: `Une ligne en acier carbone de <b>${nf(L)} m</b> entre deux points fixes passe de 20 °C à ${nf(20 + dT)} °C (ΔT = ${nf(dT)} K). Quel allongement libre ΔL en <b>mm</b> ? (α = 12·10⁻⁶ /K)`,
        type: "num", rep, unite: "mm", tol: 0.02, indice: "ΔL = α·L·ΔT (L en mm pour un résultat en mm).",
        expl: `ΔL = 12·10⁻⁶ × ${nf(L * 1000)} mm × ${nf(dT)} = <b>${nf(rep, 1)} mm</b> (≈ 1,2 mm par mètre et par 100 °C). Les supports doivent l'accepter : glissants, guides, lyres, compensateurs.`,
        ref: "NF EN 13480-3 (flexibilité) ; α : NF EN 1993-1-1 §3.2.6 ; Référentiel « Glissant, guidé, butée, point fixe »." }; } },
    /* ------------------------- FLUIDES · 2 Applications ------------------------- */
    { id: "f2-plein", piste: "fluides", niv: 2, titre: "Masse linéique d'un tube plein", fiche: "portee", outil: "portee-tuyauterie/", gen(r) {
      const t = r.choix(TUBES), ac = PI * (t[1] - t[2]) * t[2] * RHO_ACIER * 1e-6, eau = PI * (di(t) / 1000) ** 2 / 4 * RHO_EAU, rep = ac + eau;
      return { q: `Tube <b>DN ${t[0]}</b> (${nf(t[1], 1)} × ${nf(t[2], 2)} mm), en acier (7 850 kg/m³), <b>rempli d'eau</b>, sans calorifuge. Quelle masse linéique totale (kg/m) ?`,
        type: "num", rep, unite: "kg/m", tol: 0.03, indice: "Acier : π·(D − e)·e × 7 850 ; eau : π·d²/4 × 1 000 (d = D − 2e).",
        expl: `Acier : π × (${nf(t[1], 1)} − ${nf(t[2], 2)}) × ${nf(t[2], 2)} = ${nf(PI * (t[1] - t[2]) * t[2], 0)} mm² → ${nf(ac, 2)} kg/m. Eau : ${nf(eau, 2)} kg/m. Total : <b>${nf(rep, 2)} kg/m</b> (soit ≈ ${nf(rep * G / 1000, 3)} kN/m pour la portée et les supports).`,
        ref: "ASME B36.10M ; T1 – portée entre supports (charges à vide / rempli)." }; } },
    { id: "f2-support", piste: "fluides", niv: 2, titre: "Choisir le type de support", fiche: "supportage", outil: "supports/", gen(r) {
      const T = { g: "Glissant", u: "Guidé", f: "Point fixe (ancrage)", b: "Butée" };
      const C = r.choix([["laisser la ligne libre dans le plan horizontal (elle se dilate dans toutes les directions) en reprenant seulement son poids", "g"],
        ["laisser la ligne se dilater dans son axe, mais la tenir latéralement", "u"], ["bloquer la ligne dans toutes les directions : il reprend le frottement de la ligne et la poussée de la lyre", "f"],
        ["bloquer la ligne dans son axe, en la laissant libre latéralement", "b"]]);
      const ord = ["g", "u", "f", "b"];
      return { q: `Quel support faut-il pour <b>${C[0]}</b> ?`, type: "qcm", choix: ord.map((k) => T[k]), bonne: ord.indexOf(C[1]),
        indice: "Penser aux degrés de liberté : axial, transversal, vertical.",
        expl: `<b>${T[C[1]]}</b>. Glissant : libre dans le plan horizontal ; guidé : libre dans l'axe, bloqué latéralement ; butée : bloquée dans l'axe ; point fixe : tout bloqué. La fonction se décide avec l'étude de flexibilité.`,
        ref: "NF EN 13480-3 §13 ; Référentiel « Glissant, guidé, butée, point fixe »." }; } },
    { id: "f2-temp", piste: "fluides", niv: 2, titre: "Quelle température de calcul ?", fiche: "fluides", outil: "fluides/", gen(r) {
      const c = r.choix([["calculer les pertes de charge d'une ligne de gazole", 0, "la viscosité est maximale quand il fait froid"], ["vérifier le NPSH d'une pompe (risque de cavitation)", 1, "la pression de vapeur est maximale quand il fait chaud"]]);
      const choix = ["La plus froide du service", "La plus chaude du service", "Toujours 20 °C", "La moyenne entre mini et maxi"];
      return { q: `Pour <b>${c[0]}</b>, quelle température du fluide faut-il retenir ?`, type: "qcm", choix, bonne: c[1],
        indice: "Quelle propriété du fluide pilote ce calcul, et comment varie-t-elle avec la température ?",
        expl: `<b>${choix[c[1]]}</b> : ${c[2]} (cas le plus défavorable).`, ref: "Référentiel « Propriétés des fluides » ; H1 (viscosité ASTM D341, pression de vapeur)." }; } },
    { id: "f2-vitesse", piste: "fluides", niv: 2, titre: "Vitesse dans une ligne", fiche: "fluides", gen(r) {
      const t = r.choix(TUBES), d = di(t) / 1000, Q = r.pas(10, 200, 10), rep = Q / 3600 / (PI * d * d / 4);
      return { q: `Un débit de <b>${nf(Q)} m³/h</b> passe dans un tube <b>DN ${t[0]}</b> (diamètre intérieur ${nf(di(t), 1)} mm). Quelle est la vitesse moyenne en <b>m/s</b> ?`,
        type: "num", rep, unite: "m/s", tol: 0.03, indice: "V = Q/S, avec Q en m³/s.",
        expl: `S = ${nf(PI * d * d / 4, 5)} m² ; Q = ${nf(Q)}/3 600 = ${nf(Q / 3600, 5)} m³/s ; V = <b>${nf(rep, 2)} m/s</b>. ${rep > 3 ? "Vitesse élevée pour un liquide : bruit, érosion, pertes de charge – vérifier le diamètre." : rep < 0.5 ? "Vitesse faible : risque de dépôts." : "Vitesse courante pour un liquide."}`,
        ref: "Q = V·S ; vitesses usuelles : règles de l'art du dimensionnement des lignes (à confirmer selon le fluide et le cahier des charges)." }; } },
    /* ------------------------- FLUIDES · 3 Vérifier l'IA ------------------------- */
    { id: "f3-ia-eau", piste: "fluides", niv: 3, titre: "Vérifier : eau dans un tube", fiche: "verifier", gen(r) {
      const t = r.choix(TUBES), d = di(t) / 1000, ok = PI * d * d / 4 * RHO_EAU;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} kg/m`, calc: `d = ${nf(di(t), 2)} mm ; π × ${nf(d, 4)}² / 4 × 1 000` },
        { cle: "od", lib: "✘ Faux : diamètre extérieur pris au lieu de l'intérieur", val: `${nf(PI * (t[1] / 1000) ** 2 / 4 * RHO_EAU, 2)} kg/m`, calc: `π × ${nf(t[1] / 1000, 4)}² / 4 × 1 000` },
        { cle: "x4", lib: "✘ Faux : section π·d² au lieu de π·d²/4 (4 fois trop)", val: `${nf(ok * 4, 2)} kg/m`, calc: `π × ${nf(d, 4)}² × 1 000` }];
      return { ...ia(r, V, `Question : « masse d'eau par mètre dans un tube <b>DN ${t[0]}</b> (${nf(t[1], 1)} × ${nf(t[2], 2)} mm) ? »`),
        indice: "Recalculer d = D − 2e et la section π·d²/4.", expl: `Valeur juste : d = ${nf(di(t), 2)} mm, <b>${nf(ok, 2)} kg/m</b>.`, ref: "ASME B36.10M ; section d'un disque π·d²/4." }; } },
    { id: "f3-ia-dilat", piste: "fluides", niv: 3, titre: "Vérifier : dilatation", fiche: "verifier", gen(r) {
      const L = r.pas(20, 80, 10), dT = r.pas(60, 180, 20), ok = ALPHA * L * dT * 1000;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 1)} mm`, calc: `ΔL = 12·10⁻⁶ × ${nf(L * 1000)} × ${nf(dT)}` },
        { cle: "m", lib: "✘ Faux : résultat en mètres présenté en millimètres", val: `${nf(ok / 1000, 3)} mm`, calc: `ΔL = 12·10⁻⁶ × ${nf(L)} × ${nf(dT)}` },
        { cle: "a", lib: "✘ Faux : coefficient α 10 fois trop grand", val: `${nf(ok * 10, 0)} mm`, calc: `ΔL = 12·10⁻⁵ × ${nf(L * 1000)} × ${nf(dT)}` }];
      return { ...ia(r, V, `Question : « allongement d'une ligne acier de <b>${nf(L)} m</b> chauffée de <b>${nf(dT)} K</b> ? »`),
        indice: "≈ 1,2 mm par mètre et par 100 °C.", expl: `Valeur juste : <b>${nf(ok, 1)} mm</b> (${nf(L)} m × ${nf(dT / 100, 1)} × 1,2 mm).`, ref: "ΔL = α·L·ΔT ; α = 12·10⁻⁶ /K (NF EN 1993-1-1 §3.2.6)." }; } },
    { id: "f3-ia-hydro", piste: "fluides", niv: 3, titre: "Vérifier : colonne d'eau", fiche: "verifier", gen(r) {
      const h = r.pas(10, 80, 5), ok = RHO_EAU * G * h / 1e5;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} bar`, calc: `P = 1 000 × 9,81 × ${nf(h)} / 10⁵` },
        { cle: "x10", lib: "✘ Faux : 10 fois trop (1 bar ≈ 10 m d'eau, pas 1 m)", val: `${nf(ok * 10, 1)} bar`, calc: `P = 1 000 × 9,81 × ${nf(h)} / 10⁴` },
        { cle: "d10", lib: "✘ Faux : 10 fois trop peu", val: `${nf(ok / 10, 3)} bar`, calc: `P = 1 000 × 9,81 × ${nf(h)} / 10⁶` }];
      return { ...ia(r, V, `Question : « pression au pied d'une colonne d'eau de <b>${nf(h)} m</b>, en bar ? »`),
        indice: "1 bar ≈ 10 m d'eau.", expl: `Valeur juste : <b>${nf(ok, 2)} bar</b> (≈ ${nf(h / 10, 1)} bar avec la règle « 10 m d'eau ≈ 1 bar »).`, ref: "P = ρ·g·h." }; } },
    /* ------------------------- STRUCTURE · 1 Bases ------------------------- */
    { id: "st1-surface", piste: "structure", niv: 1, titre: "Charge sur une plate-forme", fiche: "exploitation", outil: "charges-exploitation/", gen(r) {
      const a = r.pas(2, 8, 0.5), b = r.pas(2, 6, 0.5), q = r.choix([1.5, 2, 2.5, 3.5, 5]), rep = a * b * q;
      return { q: `Une plate-forme de <b>${nf(a, 1)} m × ${nf(b, 1)} m</b> reçoit une charge d'exploitation de <b>${nf(q, 1)} kN/m²</b>. Quelle charge totale en <b>kN</b> ?`,
        type: "num", rep, unite: "kN", tol: 0.01, indice: "Charge totale = surface × charge surfacique.",
        expl: `${nf(a, 1)} × ${nf(b, 1)} = ${nf(a * b, 2)} m² ; × ${nf(q, 1)} = <b>${nf(rep, 2)} kN</b>.`, ref: "NF EN 1991-1-1 §6.3 (charges d'exploitation q<sub>k</sub> en kN/m²)." }; } },
    { id: "st1-lineique", piste: "structure", niv: 1, titre: "Surface reprise par une poutre", fiche: "charges", gen(r) {
      const e = r.pas(1.5, 6, 0.5), q = r.choix([0.5, 0.8, 1.5, 2.5, 3.5, 5]), rep = e * q;
      return { q: `Des poutres parallèles sont espacées de <b>${nf(e, 1)} m</b> (entraxe). Le plancher porte <b>${nf(q, 1)} kN/m²</b>. Quelle charge linéique reprend une poutre courante, en <b>kN/m</b> ?`,
        type: "num", rep, unite: "kN/m", tol: 0.01, indice: "Une poutre courante reprend une bande de largeur égale à l'entraxe.",
        expl: `q = entraxe × charge surfacique = ${nf(e, 1)} × ${nf(q, 1)} = <b>${nf(rep, 2)} kN/m</b> (surface « tributaire »). Une poutre de rive ne reprend que la moitié.`, ref: "Descente de charges (Référentiel « Les actions : G, Q, S, W, T, E »)." }; } },
    { id: "st1-elu", piste: "structure", niv: 1, titre: "Combinaison ELU fondamentale", fiche: "combinaisons", outil: "poutre/", gen(r) {
      const g = r.pas(1, 10, 0.5), q = r.pas(1, 10, 0.5), rep = 1.35 * g + 1.5 * q;
      return { q: `Une poutre porte G = <b>${nf(g, 1)} kN/m</b> (permanent) et Q = <b>${nf(q, 1)} kN/m</b> (exploitation, seule action variable). Charge de calcul à l'<b>ELU</b> (kN/m) ?`,
        type: "num", rep, unite: "kN/m", tol: 0.01, indice: "Cas courant défavorable : 1,35 G + 1,5 Q.",
        expl: `q<sub>Ed</sub> = 1,35 × ${nf(g, 1)} + 1,5 × ${nf(q, 1)} = <b>${nf(rep, 3)} kN/m</b>. À l'ELS caractéristique : G + Q = ${nf(g + q, 1)} kN/m.`,
        ref: "NF EN 1990 §6.4.3.2 expression (6.10) et Annexe A1, Tab. A1.2(B) + AN (γ<sub>G</sub> = 1,35 ; γ<sub>Q</sub> = 1,5)." }; } },
    { id: "st1-masse", piste: "structure", niv: 1, titre: "Masse d'un profilé", fiche: "conv", outil: "base/", gen(r) {
      const p = r.choix(PROFILS_F), L = r.pas(2, 12, 0.5), rep = p[1] * L;
      return { q: `Quelle est la masse d'un <b>${p[0]}</b> (${nf(p[1], 1)} kg/m) de <b>${nf(L, 1)} m</b>, en kg ?`, type: "num", rep, unite: "kg", tol: 0.02,
        indice: "Masse = masse linéique × longueur.", expl: `${nf(p[1], 1)} × ${nf(L, 1)} = <b>${nf(rep, 1)} kg</b> (≈ ${nf(rep * G / 1000, 2)} kN de poids propre).`, ref: "Catalogues de profilés (Base de données BD)." }; } },
    /* ------------------------- STRUCTURE · 2 Applications ------------------------- */
    { id: "st2-moment", piste: "structure", niv: 2, titre: "Moment d'une poutre sur deux appuis", fiche: "resistance", outil: "poutre/", gen(r) {
      const q = r.pas(2, 20, 0.5), L = r.pas(3, 10, 0.5), rep = q * L * L / 8;
      return { q: `Poutre sur deux appuis simples, portée <b>L = ${nf(L, 1)} m</b>, charge uniforme <b>q = ${nf(q, 1)} kN/m</b>. Moment maximal à mi-portée (kNm) ?`,
        type: "num", rep, unite: "kNm", tol: 0.02, indice: "M = q·L²/8.",
        expl: `M = q·L²/8 = ${nf(q, 1)} × ${nf(L, 1)}² / 8 = <b>${nf(rep, 2)} kNm</b>. À retenir : console M = q·L²/2 ; poutre bi-encastrée M = q·L²/12 sur appui.`, ref: "Résistance des matériaux (formulaire) ; P1 – Poutre acier sur deux appuis." }; } },
    { id: "st2-reaction", piste: "structure", niv: 2, titre: "Réaction d'appui", fiche: "resistance", outil: "poutre/", gen(r) {
      const q = r.pas(2, 15, 0.5), L = r.pas(3, 10, 0.5), P = r.pas(0, 30, 5), rep = q * L / 2 + P / 2;
      return { q: `Poutre sur deux appuis, portée ${nf(L, 1)} m, charge uniforme <b>${nf(q, 1)} kN/m</b>${P ? ` et charge ponctuelle <b>${nf(P)} kN à mi-portée</b>` : ""}. Réaction sur un appui (kN) ?`,
        type: "num", rep, unite: "kN", tol: 0.01, indice: "Charge symétrique : chaque appui reprend la moitié de la charge totale.",
        expl: `R = q·L/2${P ? " + P/2" : ""} = ${nf(q * L / 2, 2)}${P ? ` + ${nf(P / 2, 1)}` : ""} = <b>${nf(rep, 2)} kN</b>. C'est la descente de charges transmise au poteau ou au support.`, ref: "Équilibre statique ; P1 (réactions par action)." }; } },
    { id: "st2-contrainte", piste: "structure", niv: 2, titre: "Contrainte de flexion", fiche: "resistance", outil: "poutre/", gen(r) {
      const p = r.choix(PROFILS_F), M = rd(p[3] * r.pas(0.08, 0.3, 0.01), 1), rep = M * 1000 / p[3];
      return { q: `Un <b>${p[0]}</b> (W<sub>el,y</sub> = ${nf(p[3], 1)} cm³) est soumis à M = <b>${nf(M, 1)} kNm</b>. Contrainte normale maximale σ en <b>MPa</b> ?`,
        type: "num", rep, unite: "MPa", tol: 0.02, indice: "σ = M/W ; 1 kNm = 10⁶ N·mm ; 1 cm³ = 10³ mm³.",
        expl: `σ = ${nf(M, 1)}·10⁶ N·mm / ${nf(p[3], 1)}·10³ mm³ = <b>${nf(rep, 1)} MPa</b> (N/mm²), à comparer à f<sub>y</sub> = 235 ou 275 MPa (S235, S275) divisé par γ<sub>M0</sub> = 1,0.`,
        ref: "NF EN 1993-1-1 §6.2.5 (moment résistant M<sub>el,Rd</sub> = W<sub>el</sub>·f<sub>y</sub>/γ<sub>M0</sub>) et AN (γ<sub>M0</sub> = 1,0)." }; } },
    { id: "st2-fleche", piste: "structure", niv: 2, titre: "Flèche d'une poutre", fiche: "deplacements", outil: "poutre/", gen(r) {
      const p = r.choix(PROFILS_F), L = r.pas(3, 8, 0.5), q = r.pas(2, 12, 1), I = p[2] * 1e4, Lm = L * 1000, rep = 5 * q * Lm ** 4 / (384 * E_ACIER * I);
      return { q: `Poutre sur deux appuis en <b>${p[0]}</b> (I<sub>y</sub> = ${nf(p[2], 1)} cm⁴, E = 210 000 MPa), portée <b>${nf(L, 1)} m</b>, charge de service <b>${nf(q)} kN/m</b>. Flèche à mi-portée en <b>mm</b> ?`,
        type: "num", rep, unite: "mm", tol: 0.03, indice: "f = 5·q·L⁴/(384·E·I), en N et mm : q en kN/m = N/mm ; I en mm⁴ = cm⁴ × 10⁴.",
        expl: `f = 5 × ${nf(q)} × ${nf(Lm)}⁴ / (384 × 210 000 × ${nf(I, 0)}) = <b>${nf(rep, 1)} mm</b>, soit L/${nf(Lm / rep, 0)}. À comparer à la limite de flèche du projet (Base de données, « limites de flèche »).`,
        ref: "Formulaire RDM ; NF EN 1993-1-1 §7.2 et AN (flèches) ; P1." }; } },
    { id: "st2-angle", piste: "structure", niv: 2, titre: "Angle d'une diagonale", fiche: "contreventement", outil: "passerelle/", gen(r) {
      const b = r.pas(1.5, 8, 0.5), h = r.pas(1.5, 6, 0.5), rep = Math.atan(h / b) * 180 / PI;
      return { q: `Une palée de contreventement en croix mesure <b>${nf(b, 1)} m</b> de large et <b>${nf(h, 1)} m</b> de haut. Angle d'une diagonale avec l'horizontale, en <b>degrés</b> ?`,
        type: "num", rep, unite: "°", tol: 0.02, indice: "tan α = h/b.",
        expl: `α = arctan(${nf(h, 1)}/${nf(b, 1)}) = <b>${nf(rep, 1)}°</b> : ${rep >= 30 && rep <= 60 ? "dans la plage 30° – 60°, conforme à la règle de conception." : "HORS de la plage 30° – 60° : diagonale peu efficace ou effort trop grand ; recouper la palée (deux croix) ou changer de système (V, bracons)."}`,
        ref: "Règle de conception FIP (cartes « Règles de conception et alertes » des modules A1, PS1, S1) ; Référentiel « Contreventement »." }; } },
    { id: "st2-blondel", piste: "structure", niv: 2, titre: "Escalier : formule de Blondel", fiche: "blondel", outil: "passerelle/", gen(r) {
      const h = r.pas(160, 230, 5), g = r.pas(180, 320, 10), s = g + 2 * h, k = s < 600 ? 1 : s > 660 ? 2 : 0;
      const choix = ["Oui : 600 ≤ g + 2h ≤ 660 mm", "Non : g + 2h trop petit (pas trop court)", "Non : g + 2h trop grand (pas trop long)"];
      return { q: `Un escalier industriel a des marches de hauteur <b>h = ${nf(h)} mm</b> et de giron <b>g = ${nf(g)} mm</b>. Respecte-t-il la formule de Blondel ?`, type: "qcm", choix, bonne: k,
        indice: "Calculer g + 2h et comparer à la plage 600 – 660 mm.", expl: `g + 2h = ${nf(g)} + 2 × ${nf(h)} = <b>${nf(s)} mm</b> → ${choix[k]}.`,
        ref: "NF E 85-015 et NF EN ISO 14122-3 (escaliers industriels) ; Référentiel « Escaliers industriels : formule de Blondel » ; PS1." }; } },
    /* ------------------------- STRUCTURE · 3 Vérifier l'IA ------------------------- */
    { id: "st3-ia-moment", piste: "structure", niv: 3, titre: "Vérifier : moment ELU", fiche: "verifier", outil: "poutre/", gen(r) {
      const g = r.pas(2, 8, 0.5), q = r.pas(2, 8, 0.5), L = r.pas(4, 9, 0.5), qu = 1.35 * g + 1.5 * q, ok = qu * L * L / 8;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 1)} kNm`, calc: `q<sub>Ed</sub> = 1,35 × ${nf(g, 1)} + 1,5 × ${nf(q, 1)} = ${nf(qu, 2)} kN/m ; M = q·L²/8` },
        { cle: "els", lib: "✘ Faux : coefficients ELU oubliés (G + Q)", val: `${nf((g + q) * L * L / 8, 1)} kNm`, calc: `q = ${nf(g, 1)} + ${nf(q, 1)} = ${nf(g + q, 1)} kN/m ; M = q·L²/8` },
        { cle: "cons", lib: "✘ Faux : formule de la console (q·L²/2) au lieu de la poutre sur deux appuis", val: `${nf(qu * L * L / 2, 1)} kNm`, calc: `q<sub>Ed</sub> = ${nf(qu, 2)} kN/m ; M = q·L²/2` }];
      return { ...ia(r, V, `Question : « moment ELU d'une poutre sur deux appuis de <b>${nf(L, 1)} m</b>, G = ${nf(g, 1)} kN/m, Q = ${nf(q, 1)} kN/m ? »`),
        indice: "Refaire : 1,35 G + 1,5 Q, puis q·L²/8.", expl: `Valeur juste : q<sub>Ed</sub> = ${nf(qu, 2)} kN/m ; M<sub>Ed</sub> = <b>${nf(ok, 1)} kNm</b>.`, ref: "NF EN 1990 éq. (6.10) + AN ; formulaire RDM." }; } },
    { id: "st3-ia-fleche", piste: "structure", niv: 3, titre: "Vérifier : flèche", fiche: "verifier", outil: "poutre/", gen(r) {
      const p = r.choix(PROFILS_F.slice(1)), L = r.pas(4, 8, 0.5), q = r.pas(3, 10, 1), I = p[2] * 1e4, Lm = L * 1000, ok = 5 * q * Lm ** 4 / (384 * E_ACIER * I);
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 1)} mm`, calc: `f = 5·q·L⁴/(384·E·I) avec I = ${nf(I, 0)} mm⁴` },
        { cle: "cm4", lib: "✘ Faux : I en cm⁴ utilisé comme des mm⁴ (10 000 fois trop)", val: `${nf(ok * 1e4, 0)} mm`, calc: `f = 5·q·L⁴/(384·E·I) avec I = ${nf(p[2], 1)} « mm⁴ »` },
        { cle: "ponct", lib: "✘ Faux : formule de la charge ponctuelle q·L·L³/(48·E·I)", val: `${nf(ok * 384 / 5 / 48, 1)} mm`, calc: `f = (q·L)·L³/(48·E·I)` }];
      return { ...ia(r, V, `Question : « flèche d'un <b>${p[0]}</b> (I<sub>y</sub> = ${nf(p[2], 1)} cm⁴) de <b>${nf(L, 1)} m</b> sur deux appuis, sous <b>${nf(q)} kN/m</b> ? »`),
        indice: "Une flèche de plusieurs mètres sur une poutre de quelques mètres est absurde ; sinon refaire 5qL⁴/384EI.", expl: `Valeur juste : <b>${nf(ok, 1)} mm</b> (L/${nf(Lm / ok, 0)}).`, ref: "Formulaire RDM ; P1." }; } },
    { id: "st3-ia-elu", piste: "structure", niv: 3, titre: "Vérifier : combinaison", fiche: "verifier", gen(r) {
      const g = r.pas(2, 20, 1), q = r.pas(2, 20, 1), ok = 1.35 * g + 1.5 * q;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} kN`, calc: `1,35 × ${nf(g)} + 1,5 × ${nf(q)}` },
        { cle: "inv", lib: "✘ Faux : coefficients inversés (1,5 G + 1,35 Q)", val: `${nf(1.5 * g + 1.35 * q, 2)} kN`, calc: `1,5 × ${nf(g)} + 1,35 × ${nf(q)}` },
        { cle: "els", lib: "✘ Faux : combinaison non pondérée (ELS au lieu d'ELU)", val: `${nf(g + q, 2)} kN`, calc: `${nf(g)} + ${nf(q)}` }];
      return { ...ia(r, V, `Question : « effort ELU sur un appui : G = <b>${nf(g)} kN</b>, Q = <b>${nf(q)} kN</b> (exploitation) ? »`),
        indice: "γ<sub>G</sub> = 1,35 ; γ<sub>Q</sub> = 1,5.", expl: `Valeur juste : 1,35 × ${nf(g)} + 1,5 × ${nf(q)} = <b>${nf(ok, 2)} kN</b>.${g === q ? " (Ici G = Q : l'inversion ne change pas le résultat, mais reste une erreur de méthode.)" : ""}`,
        ref: "NF EN 1990 §6.4.3.2 éq. (6.10) et Tab. A1.2(B) + AN." }; } },
    /* ------------------------- EIA · 1 Bases ------------------------- */
    { id: "e1-ohm", piste: "eia", niv: 1, titre: "Loi d'Ohm", fiche: "eia", gen(r) {
      const U = r.choix([12, 24, 48, 230]), R = r.choix([4, 6, 8, 10, 12, 24, 48, 100, 240]), rep = U / R;
      return { q: `Une résistance de <b>${nf(R)} Ω</b> est alimentée sous <b>${nf(U)} V</b>. Quel courant la traverse, en <b>A</b> ?`, type: "num", rep, unite: "A", tol: 0.01,
        indice: "U = R·I.", expl: `I = U/R = ${nf(U)}/${nf(R)} = <b>${nf(rep, 3)} A</b>. Puissance dissipée : P = U·I = ${nf(U * rep, 1)} W.`, ref: "Loi d'Ohm." }; } },
    { id: "e1-mono", piste: "eia", niv: 1, titre: "Courant d'un appareil monophasé", fiche: "eia", gen(r) {
      const P = r.pas(500, 3500, 250), rep = P / 230;
      return { q: `Un réchauffeur électrique (charge résistive, cos φ = 1) de <b>${nf(P)} W</b> est alimenté en monophasé <b>230 V</b>. Courant absorbé (A) ?`, type: "num", rep, unite: "A", tol: 0.02,
        indice: "P = U·I·cos φ.", expl: `I = P/(U·cos φ) = ${nf(P)}/230 = <b>${nf(rep, 2)} A</b>. Ordre de grandeur : ≈ 4,3 A par kW en 230 V.`, ref: "Puissance active en monophasé : P = U·I·cos φ." }; } },
    { id: "e1-tri", piste: "eia", niv: 1, titre: "Courant d'un moteur triphasé", fiche: "eia", gen(r) {
      const P = r.choix([2.2, 4, 5.5, 7.5, 11, 15, 22, 30]), c = r.choix([0.8, 0.85, 0.9]), rep = P * 1000 / (Math.sqrt(3) * 400 * c);
      return { q: `Un moteur triphasé <b>400 V</b> absorbe une puissance électrique de <b>${nf(P, 1)} kW</b> avec cos φ = <b>${nf(c, 2)}</b>. Courant de ligne (A) ?`, type: "num", rep, unite: "A", tol: 0.02,
        indice: "P = √3·U·I·cos φ (U entre phases).",
        expl: `I = P/(√3·U·cos φ) = ${nf(P * 1000)}/(1,732 × 400 × ${nf(c, 2)}) = <b>${nf(rep, 2)} A</b>. Attention : la puissance de plaque d'un moteur est la puissance <i>mécanique</i> ; la puissance absorbée l'est divisée par le rendement.`,
        ref: "Puissance active en triphasé équilibré : P = √3·U·I·cos φ." }; } },
    { id: "e1-420", piste: "eia", niv: 1, titre: "Signal 4–20 mA", fiche: "eia", gen(r) {
      const E = r.choix([[0, 10, "bar"], [0, 16, "bar"], [0, 250, "°C"], [-50, 150, "°C"], [0, 5, "m"], [0, 100, "%"]]), I = r.pas(4.5, 19.5, 0.5), rep = E[0] + (I - 4) / 16 * (E[1] - E[0]);
      return { q: `Un transmetteur a une échelle de <b>${nf(E[0])} à ${nf(E[1])} ${E[2]}</b> pour 4–20 mA. Il envoie <b>${nf(I, 1)} mA</b>. Quelle est la mesure (${E[2]}) ?`,
        type: "num", rep, unite: E[2], tolAbs: 0.005 * (E[1] - E[0]), indice: "4 mA = bas d'échelle, 20 mA = haut d'échelle : 16 mA pour toute l'étendue.",
        expl: `x = x<sub>min</sub> + (I − 4)/16 × (x<sub>max</sub> − x<sub>min</sub>) = ${nf(E[0])} + (${nf(I, 1)} − 4)/16 × ${nf(E[1] - E[0])} = <b>${nf(rep, 2)} ${E[2]}</b>.`,
        ref: "Signal analogique 4–20 mA (NF EN 60381-1) ; zéro décalé à 4 mA pour détecter la coupure de boucle." }; } },
    /* ------------------------- EIA · 2 Applications ------------------------- */
    { id: "e2-chute", piste: "eia", niv: 2, titre: "Chute de tension d'un câble", fiche: "eia", gen(r) {
      const L = r.pas(20, 100, 10), S = r.choix([1.5, 2.5, 4, 6]), I = r.choix([6, 10, 16, 20]), rho = 0.0237, rep = 2 * rho * L * I / S;
      return { q: `Circuit monophasé 230 V, câble cuivre isolé PR (U1000 R2V) de <b>${nf(L)} m</b> (longueur simple), section <b>${nf(S, 1)} mm²</b>, courant <b>${nf(I)} A</b>, charge résistive. Chute de tension ΔU en <b>V</b> ? (ρ<sub>1</sub> = 0,0237 Ω·mm²/m ; cos φ = 1, réactance négligée)`,
        type: "num", rep, unite: "V", tol: 0.02, indice: "Monophasé : le courant fait l'aller ET le retour : ΔU = 2·ρ·L·I/S.",
        expl: `ΔU = 2 × 0,0237 × ${nf(L)} × ${nf(I)} / ${nf(S, 1)} = <b>${nf(rep, 2)} V</b>, soit ${nf(rep / 230 * 100, 1)} % de 230 V (limites de la NF C 15-100-1:2024 §525 Tab. 52.23 : 3 % éclairage et 5 % autres usages pour une installation alimentée par le réseau public BT (type A) ; 6 % et 8 % par un poste de livraison ou de transformation (type B)).`,
        ref: "NF C 15-100-1:2024 §525 : u = b·(ρ₁·L/S·cos φ + λ·L·sin φ)·I<sub>B</sub>, b = 2 en monophasé ; Tab. 52.24 : ρ₁ cuivre = 0,0237 Ω·mm²/m (PR 90 °C), 0,0222 (PVC 70 °C) ; λ = 0,08 mΩ/m par défaut." }; } },
    { id: "e2-ip", piste: "eia", niv: 2, titre: "Indice de protection IP", fiche: "eia", gen(r) {
      const C = r.choix([["IP<b>6</b>x : que signifie le premier chiffre 6 ?", "Étanche à la poussière", ["Protégé contre les jets d'eau", "Protégé contre les chocs mécaniques", "Résiste à 6 bar"]],
        ["IP<b>5</b>x : que signifie le premier chiffre 5 ?", "Protégé contre la poussière (pénétration limitée, sans gêne de fonctionnement)", ["Totalement étanche à la poussière", "Protégé contre l'immersion", "Utilisable en zone ATEX 2"]],
        ["IPx<b>5</b> : que signifie le second chiffre 5 ?", "Protégé contre les jets d'eau", ["Protégé contre l'immersion temporaire", "Protégé contre la poussière", "Protégé contre la pluie seulement à la verticale"]],
        ["IPx<b>7</b> : que signifie le second chiffre 7 ?", "Protégé contre l'immersion temporaire", ["Protégé contre les jets d'eau puissants", "Étanche à la poussière", "Protégé contre l'immersion prolongée (sans limite)"]]]);
      return { q: C[0], ...qcm(r, C[1], C[2]), indice: "1er chiffre : solides et poussières (0 à 6) ; 2e chiffre : eau (0 à 8).",
        expl: `<b>${C[1]}</b>. Exemple : IP65 = étanche à la poussière et protégé contre les jets d'eau. Le code IP ne dit rien des chocs (code IK) ni des atmosphères explosives (ATEX).`, ref: "NF EN 60529 (degrés de protection procurés par les enveloppes, code IP)." }; } },
    { id: "e2-atex", piste: "eia", niv: 2, titre: "Zones ATEX", fiche: "eia", gen(r) {
      const Z = [["Zone 0", "atmosphère explosive (gaz, vapeurs) présente en permanence, pendant de longues périodes ou fréquemment"], ["Zone 1", "atmosphère explosive (gaz, vapeurs) susceptible de se former occasionnellement en fonctionnement normal"],
        ["Zone 2", "atmosphère explosive (gaz, vapeurs) non susceptible de se former en fonctionnement normal, ou seulement de courte durée"], ["Zone 21", "nuage de poussières combustibles susceptible de se former occasionnellement en fonctionnement normal"]];
      const k = r.ent(0, Z.length - 1);
      return { q: `Quelle zone correspond à : « <b>${Z[k][1]}</b> » ?`, type: "qcm", choix: Z.map((z) => z[0]), bonne: k,
        indice: "Gaz : zones 0 / 1 / 2 ; poussières : zones 20 / 21 / 22. Plus le chiffre est petit, plus la présence est fréquente.",
        expl: `<b>${Z[k][0]}</b>. Le zonage fixe la catégorie du matériel autorisé (zone 0 : catégorie 1 ; zone 1 : catégorie 2 ou 1 ; zone 2 : catégorie 3, 2 ou 1).`,
        ref: "Directive 1999/92/CE, annexe I (classement des emplacements) ; directive 2014/34/UE (matériels) ; NF EN IEC 60079-10-1 / -10-2." }; } },
    { id: "e2-namur", piste: "eia", niv: 2, titre: "Signal hors plage", fiche: "eia", gen(r) {
      const I = r.choix([2, 3.2, 4, 12, 20, 21.5, 22.5]), defaut = I <= 3.6 || I >= 21;
      const choix = ["Mesure valide : l'interpréter sur l'échelle", "Défaut (capteur, câble ou alimentation) : ne pas l'interpréter comme une mesure"];
      return { q: `Un transmetteur 4–20 mA envoie <b>${nf(I, 1)} mA</b>. Que faut-il en conclure ?`, type: "qcm", choix, bonne: defaut ? 1 : 0,
        indice: "La plage de mesure est 3,8 – 20,5 mA ; au-delà de 3,6 mA / 21 mA, c'est un signal de défaut.",
        expl: defaut ? `<b>Défaut</b> : ${nf(I, 1)} mA est hors de la plage de mesure ; l'automate doit lever une alarme de défaut et non afficher une valeur.` : `<b>Mesure valide</b> : ${nf(I, 1)} mA = ${nf((I - 4) / 16 * 100, 0)} % de l'échelle.`,
        ref: "Recommandation NAMUR NE 43 (niveaux de signal de défaut des transmetteurs 4–20 mA)." }; } },
    { id: "e2-secu", piste: "eia", niv: 2, titre: "Sécurité positive", fiche: "eia", gen(r) {
      return { q: "Une alarme de niveau très haut (LSHH) est câblée en <b>sécurité positive</b>. En fonctionnement normal, le contact du détecteur est :",
        ...qcm(r, "Fermé (courant établi) : une coupure de fil ou d'alimentation déclenche l'alarme", ["Ouvert : il se ferme seulement en cas d'alarme", "Indifférent : l'automate corrige", "Ouvert, pour économiser l'énergie"]),
        indice: "Que doit-il se passer si le câble est coupé ?",
        expl: "En sécurité positive, l'état « sûr » est l'absence de courant : toute défaillance (fil coupé, alimentation perdue) est vue comme une alarme. Un contact ouvert en marche normale laisserait passer une coupure sans alarme.",
        ref: "NF EN 60204-1 §9.4 (fonctions de commande en cas de défaillance) ; NF EN 61511 (systèmes instrumentés de sécurité)." }; } },
    /* ------------------------- EIA · 3 Vérifier l'IA ------------------------- */
    { id: "e3-ia-tri", piste: "eia", niv: 3, titre: "Vérifier : courant triphasé", fiche: "verifier", gen(r) {
      const P = r.choix([4, 5.5, 7.5, 11, 15, 22]), c = 0.85, ok = P * 1000 / (Math.sqrt(3) * 400 * c);
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 1)} A`, calc: `I = ${nf(P * 1000)} / (√3 × 400 × 0,85)` },
        { cle: "r3", lib: "✘ Faux : √3 oublié", val: `${nf(P * 1000 / (400 * c), 1)} A`, calc: `I = ${nf(P * 1000)} / (400 × 0,85)` },
        { cle: "mono", lib: "✘ Faux : formule monophasée 230 V utilisée", val: `${nf(P * 1000 / (230 * c), 1)} A`, calc: `I = ${nf(P * 1000)} / (230 × 0,85)` }];
      return { ...ia(r, V, `Question : « courant d'un moteur triphasé 400 V absorbant <b>${nf(P, 1)} kW</b>, cos φ = 0,85 ? »`),
        indice: "≈ 1,7 A par kW absorbé en triphasé 400 V (cos φ = 0,85).", expl: `Valeur juste : I = P/(√3·U·cos φ) = <b>${nf(ok, 1)} A</b>.`, ref: "P = √3·U·I·cos φ." }; } },
    { id: "e3-ia-420", piste: "eia", niv: 3, titre: "Vérifier : mise à l'échelle 4–20 mA", fiche: "verifier", gen(r) {
      const E = r.choix([[0, 10, "bar"], [0, 16, "bar"], [0, 200, "°C"], [0, 6, "m"]]), I = r.pas(6, 18, 1), sp = E[1] - E[0], ok = E[0] + (I - 4) / 16 * sp;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} ${E[2]}`, calc: `x = (${nf(I)} − 4)/16 × ${nf(sp)}` },
        { cle: "zero", lib: "✘ Faux : décalage de 4 mA oublié (I/20)", val: `${nf(I / 20 * sp, 2)} ${E[2]}`, calc: `x = ${nf(I)}/20 × ${nf(sp)}` },
        { cle: "s20", lib: "✘ Faux : étendue divisée par 20 au lieu de 16", val: `${nf((I - 4) / 20 * sp, 2)} ${E[2]}`, calc: `x = (${nf(I)} − 4)/20 × ${nf(sp)}` }];
      return { ...ia(r, V, `Question : « transmetteur 0 – ${nf(E[1])} ${E[2]} en 4–20 mA : que vaut la mesure à <b>${nf(I)} mA</b> ? »`),
        indice: "4 mA → 0 ; 12 mA → 50 % ; 20 mA → 100 %.", expl: `Valeur juste : <b>${nf(ok, 2)} ${E[2]}</b> (${nf((I - 4) / 16 * 100, 1)} % de l'échelle).`, ref: "Signal 4–20 mA (NF EN 60381-1)." }; } },
    { id: "e3-ia-chute", piste: "eia", niv: 3, titre: "Vérifier : chute de tension", fiche: "verifier", gen(r) {
      const L = r.pas(30, 100, 10), S = r.choix([2.5, 4, 6]), I = r.choix([10, 16, 20]), ok = 2 * 0.0237 * L * I / S;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} V`, calc: `ΔU = 2 × 0,0237 × ${nf(L)} × ${nf(I)} / ${nf(S, 1)}` },
        { cle: "aller", lib: "✘ Faux : aller-retour oublié (L au lieu de 2L)", val: `${nf(ok / 2, 2)} V`, calc: `ΔU = 0,0237 × ${nf(L)} × ${nf(I)} / ${nf(S, 1)}` },
        { cle: "m2", lib: "✘ Faux : section en m² au lieu de mm² (résultat absurde)", val: `${nf(ok * 1e6, 0)} V`, calc: `ΔU = 2 × 0,0237 × ${nf(L)} × ${nf(I)} / ${nf(S / 1e6, 7)}` }];
      return { ...ia(r, V, `Question : « chute de tension en monophasé, cuivre, <b>${nf(L)} m</b>, <b>${nf(S, 1)} mm²</b>, <b>${nf(I)} A</b> ? » (câble PR, ρ<sub>1</sub> = 0,0237 Ω·mm²/m)`),
        indice: "Le courant fait l'aller et le retour.", expl: `Valeur juste : <b>${nf(ok, 2)} V</b> (${nf(ok / 230 * 100, 1)} % de 230 V).`, ref: "NF C 15-100-1:2024 §525, Tab. 52.24 (ρ₁ cuivre, PR 90 °C)." }; } },

    /* ------------------------- TUYAUTERIE / PROCÉDÉS (études procédés liquides & gaz) ------------------------- */
    { id: "f2-pompe", piste: "fluides", niv: 2, titre: "Puissance d'une pompe", fiche: "fluides", gen(r) {
      const Q = r.pas(10, 200, 10), H = r.pas(20, 120, 10), eta = r.choix([0.6, 0.7, 0.75]), rep = RHO_EAU * G * (Q / 3600) * H / eta / 1000;
      return { q: `Une pompe refoule <b>${nf(Q)} m³/h</b> d'eau sous une hauteur manométrique totale de <b>${nf(H)} m</b>, avec un rendement <b>η = ${nf(eta, 2)}</b>. Puissance absorbée sur l'arbre, en <b>kW</b> ?`,
        type: "num", rep, unite: "kW", tol: 0.03, indice: "P = ρ·g·Q·H/η, avec Q en m³/s.",
        expl: `P<sub>hyd</sub> = 1 000 × 9,81 × ${nf(Q / 3600, 5)} × ${nf(H)} = ${nf(RHO_EAU * G * Q / 3600 * H / 1000, 2)} kW ; P = P<sub>hyd</sub>/η = <b>${nf(rep, 2)} kW</b>. Le moteur est choisi au-dessus (marge, point de fonctionnement le plus chargé).`,
        ref: "Mécanique des fluides : puissance hydraulique P = ρ·g·Q·H ; hauteur et rendement : courbes du constructeur de la pompe." }; } },
    { id: "f2-reynolds", piste: "fluides", niv: 2, titre: "Régime d'écoulement (Reynolds)", fiche: "fluides", outil: "fluides/", gen(r) {
      const t = r.choix(TUBES), d = di(t), F = r.choix([["eau à 20 °C", 1.0], ["gazole à 20 °C", 5], ["fioul lourd chaud", 50], ["émulseur (viscosité apparente)", 30]]), V = r.choix([0.5, 1, 1.5, 2]), rep = V * d / F[1] * 1000;
      return { q: `<b>${F[0]}</b> (ν = ${nf(F[1])} mm²/s) dans un tube <b>DN ${t[0]}</b> (d = ${nf(d, 1)} mm) à <b>${nf(V, 1)} m/s</b>. Nombre de Reynolds Re ?`,
        type: "num", rep, unite: "", tol: 0.03, indice: "Re = V·d/ν, toutes les grandeurs en m et s (1 mm²/s = 10⁻⁶ m²/s).",
        expl: `Re = ${nf(V, 1)} × ${nf(d / 1000, 4)} / ${nf(F[1])}·10⁻⁶ = <b>${nf(rep, 0)}</b> : ${rep < 2000 ? "régime laminaire (Re < 2 000 environ)" : rep > 4000 ? "régime turbulent (Re > 4 000 environ)" : "zone de transition"}. Le régime change la loi de pertes de charge : c'est pourquoi un émulseur ou un fioul visqueux ne se calcule pas comme de l'eau.`,
        ref: "Nombre de Reynolds Re = V·d/ν ; seuils usuels ≈ 2 000 (laminaire) et ≈ 4 000 (turbulent) ; viscosités : H1." }; } },
    { id: "f3-ia-pompe", piste: "fluides", niv: 3, titre: "Vérifier : puissance de pompe", fiche: "verifier", gen(r) {
      const Q = r.pas(20, 150, 10), H = r.pas(30, 100, 10), eta = 0.7, ok = RHO_EAU * G * Q / 3600 * H / eta / 1000;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 1)} kW`, calc: `P = 1 000 × 9,81 × (${nf(Q)}/3 600) × ${nf(H)} / 0,7` },
        { cle: "h", lib: "✘ Faux : débit en m³/h non converti en m³/s (3 600 fois trop)", val: `${nf(ok * 3600, 0)} kW`, calc: `P = 1 000 × 9,81 × ${nf(Q)} × ${nf(H)} / 0,7` },
        { cle: "eta", lib: "✘ Faux : multiplié par le rendement au lieu de diviser", val: `${nf(ok * eta * eta, 1)} kW`, calc: `P = 1 000 × 9,81 × (${nf(Q)}/3 600) × ${nf(H)} × 0,7` }];
      return { ...ia(r, V, `Question : « puissance absorbée d'une pompe : <b>${nf(Q)} m³/h</b>, HMT <b>${nf(H)} m</b>, η = 0,7, eau ? »`),
        indice: "La puissance absorbée est toujours SUPÉRIEURE à la puissance hydraulique.", expl: `Valeur juste : <b>${nf(ok, 1)} kW</b>.`, ref: "P = ρ·g·Q·H/η." }; } },
    /* ------------------------- INSTALLATION GÉNÉRALE ------------------------- */
    { id: "ig1-echelle", piste: "ig", niv: 1, titre: "Échelle d'un plan", fiche: "installation", gen(r) {
      const e = r.choix([20, 50, 100, 200, 500]), c = r.pas(2, 30, 0.5), rep = c * e / 100;
      return { q: `Sur un plan à l'échelle <b>1:${nf(e)}</b>, une cote mesurée fait <b>${nf(c, 1)} cm</b>. Longueur réelle en <b>m</b> ?`, type: "num", rep, unite: "m", tol: 0.01,
        indice: "À l'échelle 1:n, 1 cm sur le plan = n cm en vrai.", expl: `${nf(c, 1)} cm × ${nf(e)} = ${nf(c * e)} cm = <b>${nf(rep, 2)} m</b>. Mesurer sur un plan reste un contrôle : la cote écrite fait foi.`,
        ref: "NF EN ISO 5455 (dessins techniques – échelles)." }; } },
    { id: "ig1-pente", piste: "ig", niv: 1, titre: "Pente d'une ligne", fiche: "installation", gen(r) {
      const p = r.choix([0.5, 1, 2, 3]), L = r.pas(5, 60, 5), rep = p / 100 * L * 1000;
      return { q: `Une ligne d'égouttage doit avoir une pente de <b>${nf(p, 1)} %</b> sur <b>${nf(L)} m</b>. Dénivelé entre les deux extrémités, en <b>mm</b> ?`, type: "num", rep, unite: "mm", tol: 0.01,
        indice: "1 % = 1 cm par mètre.", expl: `Δz = ${nf(p, 1)}/100 × ${nf(L)} m = ${nf(rep / 1000, 3)} m = <b>${nf(rep)} mm</b>. Attention : 1 % = 10 ‰ = 10 mm/m.`, ref: "Pente = dénivelé / longueur horizontale." }; } },
    { id: "ig1-ngf", piste: "ig", niv: 1, titre: "Niveaux NGF", fiche: "installation", gen(r) {
      const A = rd(r.pas(10, 40, 0.05), 2), L = r.pas(10, 80, 5), p = r.choix([0.5, 1, 1.5, 2]), B = rd(A - p / 100 * L, 3), rep = (A - B) / L * 100;
      return { q: `Le fil d'eau amont d'un caniveau est à <b>${nf(A, 3)} m NGF</b>, le fil d'eau aval à <b>${nf(B, 3)} m NGF</b>, à <b>${nf(L)} m</b> de distance. Pente en <b>%</b> ?`, type: "num", rep, unite: "%", tol: 0.02,
        indice: "Pente = (z amont − z aval) / L.", expl: `(${nf(A, 3)} − ${nf(B, 3)}) / ${nf(L)} = ${nf((A - B) / L, 4)} = <b>${nf(rep, 2)} %</b>.`, ref: "Nivellement général de la France (NGF) : altitudes du référentiel IGN." }; } },
    { id: "ig1-schemas", piste: "ig", niv: 1, titre: "PFD, P&ID, isométrique", fiche: "installation", gen(r) {
      const D = [["PFD (schéma de procédé)", "Les principaux équipements, les flux et les bilans matière et énergie, sans le détail des lignes"],
        ["P&ID (schéma tuyauterie et instrumentation)", "Toutes les lignes, les équipements, la robinetterie, les instruments et les boucles de régulation"],
        ["Isométrique", "Une ligne dessinée en perspective, cotée, avec la nomenclature de ses éléments, pour la préfabrication et le montage"],
        ["Plan d'implantation", "La position des équipements, des structures et des accès sur le terrain, vue en plan"]];
      const k = r.ent(0, D.length - 1);
      return { q: `Que représente un <b>${D[k][0]}</b> ?`, type: "qcm", choix: D.map((d) => d[1]), bonne: k, indice: "Du plus général (procédé) au plus détaillé (une seule ligne).",
        expl: `<b>${D[k][1]}</b>. Ordre habituel : PFD → P&ID → plans d'implantation et de cheminement → isométriques.`, ref: "NF EN ISO 10628-1 (schémas de procédé PFD et P&ID) ; ISO 6412-2 (représentation isométrique des tuyauteries)." }; } },
    { id: "ig2-dist3d", piste: "ig", niv: 2, titre: "Distance dans la maquette 3D", fiche: "installation", gen(r) {
      const P1 = [r.pas(0, 30, 0.5), r.pas(0, 20, 0.5), r.pas(0, 8, 0.25)], P2 = [r.pas(0, 30, 0.5), r.pas(0, 20, 0.5), r.pas(0, 8, 0.25)], d = P1.map((v, i) => P2[i] - v), rep = Math.hypot(...d);
      return { q: `Dans la maquette, une ligne va du point A (<b>${P1.map((v) => nf(v, 2)).join(" ; ")}</b>) au point B (<b>${P2.map((v) => nf(v, 2)).join(" ; ")}</b>), coordonnées x ; y ; z en m. Distance droite AB en <b>m</b> ?`,
        type: "num", rep, unite: "m", tol: 0.01, indice: "d = √(Δx² + Δy² + Δz²) : ne pas oublier Δz.",
        expl: `Δx = ${nf(d[0], 2)}, Δy = ${nf(d[1], 2)}, Δz = ${nf(d[2], 2)} ; d = √(${nf(d[0] ** 2, 2)} + ${nf(d[1] ** 2, 2)} + ${nf(d[2] ** 2, 2)}) = <b>${nf(rep, 2)} m</b>.`, ref: "Géométrie dans l'espace (repère de la maquette 3D)." }; } },
    { id: "ig2-clash", piste: "ig", niv: 2, titre: "Revue de maquette", fiche: "entraxes", gen(r) {
      return { q: "En revue de maquette, une ligne <b>calorifugée</b> DN 100 passe à 30 mm d'une poutre ; dans la maquette, le tube nu ne touche rien. Que faut-il vérifier ?",
        ...qcm(r, "L'encombrement réel : épaisseur du calorifuge, brides, jeux de montage et dilatation – le tube nu ne suffit pas", ["Rien : pas d'interférence dans la maquette, donc pas de problème", "Seulement la couleur du calorifuge", "Uniquement la pente de la ligne"]),
        indice: "Qu'est-ce qui est plus gros que le tube nu sur le chantier ?", expl: "Une détection d'interférences ne vaut que si la maquette porte les vrais encombrements (calorifuge, brides, supports) et les jeux de montage et de dilatation.",
        ref: "Référentiel « Entraxes entre tuyauteries » : E ≥ (D₁ + D₂)/2 + e<sub>cal</sub> + jeu." }; } },
    { id: "ig2-scan", piste: "ig", niv: 2, titre: "Scan laser 3D", fiche: "installation", gen(r) {
      return { q: "À quoi sert un <b>scan laser 3D</b> sur un site existant ?",
        ...qcm(r, "Relever l'existant (nuage de points) pour y intégrer la nouvelle unité et détecter les interférences avant le chantier", ["Calculer les contraintes dans les tuyauteries existantes", "Remplacer les plans d'exécution", "Mesurer l'épaisseur des tôles des réservoirs"]),
        indice: "On scanne ce qui existe déjà.", expl: "Le nuage de points sert de fond à la maquette : il évite les relevés manuels incomplets et les mauvaises surprises au montage. Il ne remplace ni le calcul ni les plans.", ref: "Pratique de l'installation générale (maquette 3D / BIM)." }; } },
    { id: "ig3-ia-echelle", piste: "ig", niv: 3, titre: "Vérifier : échelle", fiche: "verifier", gen(r) {
      const e = r.choix([50, 100, 200]), c = r.pas(3, 25, 0.5), ok = c * e / 100;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} m`, calc: `${nf(c, 1)} cm × ${nf(e)} / 100` },
        { cle: "x10", lib: "✘ Faux : 10 fois trop (cm pris pour des mm, ou mauvaise échelle)", val: `${nf(ok * 10, 1)} m`, calc: `${nf(c, 1)} × ${nf(e)} / 10` },
        { cle: "div", lib: "✘ Faux : divisé par l'échelle au lieu de multiplier", val: `${nf(c / e / 100, 5)} m`, calc: `${nf(c, 1)} / ${nf(e)} / 100` }];
      return { ...ia(r, V, `Question : « longueur réelle d'une cote de <b>${nf(c, 1)} cm</b> mesurée sur un plan au <b>1:${nf(e)}</b> ? »`), indice: "Ordre de grandeur : un équipement fait de quelques dizaines de cm à quelques dizaines de m.",
        expl: `Valeur juste : <b>${nf(ok, 2)} m</b>.`, ref: "NF EN ISO 5455." }; } },
    { id: "ig3-ia-dist", piste: "ig", niv: 3, titre: "Vérifier : longueur de ligne", fiche: "verifier", gen(r) {
      const dx = r.pas(3, 20, 0.5), dy = r.pas(2, 15, 0.5), dz = r.pas(2, 8, 0.5), ok = Math.hypot(dx, dy, dz);
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} m`, calc: `√(${nf(dx, 1)}² + ${nf(dy, 1)}² + ${nf(dz, 1)}²)` },
        { cle: "2d", lib: "✘ Faux : Δz oublié (distance en plan seulement)", val: `${nf(Math.hypot(dx, dy), 2)} m`, calc: `√(${nf(dx, 1)}² + ${nf(dy, 1)}²)` },
        { cle: "somme", lib: "✘ Faux : somme des écarts au lieu de la distance droite", val: `${nf(dx + dy + dz, 2)} m`, calc: `${nf(dx, 1)} + ${nf(dy, 1)} + ${nf(dz, 1)}` }];
      return { ...ia(r, V, `Question : « distance droite entre deux piquages distants de Δx = <b>${nf(dx, 1)} m</b>, Δy = <b>${nf(dy, 1)} m</b>, Δz = <b>${nf(dz, 1)} m</b> ? »`), indice: "Pythagore en 3D.",
        expl: `Valeur juste : <b>${nf(ok, 2)} m</b>. (La somme Δx + Δy + Δz est la longueur d'un cheminement à angles droits, pas la distance droite.)`, ref: "Géométrie dans l'espace." }; } },
    /* ------------------------- PROTECTION ANTI-INCENDIE ------------------------- */
    { id: "ig3-ia-pente", piste: "ig", niv: 3, titre: "Vérifier : pente", fiche: "verifier", gen(r) {
      const i = r.choix([0.5, 1, 1.5, 2]), Lg = r.pas(4, 30, 1), ok = i / 100 * Lg * 1000;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok)} mm`, calc: `${nf(i, 1)}/100 × ${nf(Lg)} m` },
        { cle: "pm", lib: "✘ Faux : % lu comme ‰ (10 fois trop faible)", val: `${nf(ok / 10, 1)} mm`, calc: `${nf(i, 1)}/1 000 × ${nf(Lg)} m` },
        { cle: "100", lib: "✘ Faux : pourcentage non divisé par 100", val: `${nf(ok * 100)} mm`, calc: `${nf(i, 1)} × ${nf(Lg)} m` }];
      return { ...ia(r, V, `Question : « dénivelé d'une ligne de <b>${nf(Lg)} m</b> posée à <b>${nf(i, 1)} %</b> de pente, en mm ? »`),
        indice: "1 % = 10 mm par mètre.", expl: `Valeur juste : <b>${nf(ok)} mm</b>.`, ref: "Pente = dénivelé / longueur horizontale." }; } },
    { id: "inc1-solution", piste: "incendie", niv: 1, titre: "Débit de solution moussante", fiche: "incendie", gen(r) {
      const D = r.pas(8, 40, 1), t = r.choix([4, 5, 6, 8]), S = PI * D * D / 4, rep = t * S;
      return { q: `Un bac de <b>${nf(D)} m</b> de diamètre doit recevoir une solution moussante avec un taux d'application de <b>${nf(t)} L/min/m²</b> (taux donné pour l'exercice). Débit de solution en <b>L/min</b> ?`,
        type: "num", rep, unite: "L/min", tol: 0.02, indice: "Q = taux × surface ; surface d'un disque = π·D²/4.",
        expl: `S = π × ${nf(D)}² / 4 = ${nf(S, 1)} m² ; Q = ${nf(t)} × ${nf(S, 1)} = <b>${nf(rep, 0)} L/min</b> (${nf(rep * 60 / 1000, 1)} m³/h).`,
        ref: "Le taux d'application dépend du scénario, du produit et de l'émulseur : arrêté du 3 octobre 2010 (liquides inflammables, art. 43-3 et annexes 5 et 6 : taux forfaitaires, par exemple 4 L/min/m² en application douce, 5 ou 8 L/min/m² en application indirecte, 7 ou 15 L/min/m² en application directe selon que le liquide est non miscible ou miscible à l'eau, sauf prescription préfectorale) et NF EN 13565-2." }; } },
    { id: "inc1-emulseur", piste: "incendie", niv: 1, titre: "Quantité d'émulseur", fiche: "incendie", gen(r) {
      const Q = r.pas(500, 6000, 250), x = r.choix([1, 3, 6]), t = r.choix([20, 30, 45, 60]), rep = Q * x / 100 * t;
      return { q: `Débit de solution moussante <b>${nf(Q)} L/min</b>, émulseur dosé à <b>${nf(x)} %</b>, durée d'application <b>${nf(t)} min</b>. Volume d'émulseur nécessaire en <b>L</b> ?`,
        type: "num", rep, unite: "L", tol: 0.02, indice: "Émulseur = débit de solution × taux de dosage × durée.",
        expl: `${nf(Q)} × ${nf(x / 100, 2)} = ${nf(Q * x / 100, 1)} L/min d'émulseur ; × ${nf(t)} min = <b>${nf(rep, 0)} L</b>. Le reste (${nf(100 - x)} %) est de l'eau.`, ref: "Dosage d'un émulseur (1 %, 3 % ou 6 %) : fiche du produit ; NF EN 13565-2." }; } },
    { id: "inc1-k", piste: "incendie", niv: 1, titre: "Débit d'un diffuseur : Q = K·√P", fiche: "incendie", gen(r) {
      const K = r.choix([57, 80, 115, 160, 200, 240]), P = r.pas(0.5, 7, 0.5), rep = K * Math.sqrt(P);
      return { q: `Un diffuseur a un coefficient <b>K = ${nf(K)} L/min/bar<sup>½</sup></b> et reçoit <b>${nf(P, 1)} bar</b>. Débit en <b>L/min</b> ?`, type: "num", rep, unite: "L/min", tol: 0.02,
        indice: "Q = K·√P.", expl: `Q = ${nf(K)} × √${nf(P, 1)} = ${nf(K)} × ${nf(Math.sqrt(P), 3)} = <b>${nf(rep, 1)} L/min</b>. Doubler la pression ne multiplie le débit que par √2 ≈ 1,41.`,
        ref: "NF EN 12845 (sprinkleurs : Q = K·√P) ; même loi pour les orifices, lances et diffuseurs (fiche du fabricant)." }; } },
    { id: "inc1-foison", piste: "incendie", niv: 1, titre: "Foisonnement d'une mousse", fiche: "incendie", gen(r) {
      const C = r.choix([[8, 0], [15, 0], [60, 1], [150, 1], [400, 2], [800, 2]]), choix = ["Bas foisonnement (≤ 20)", "Moyen foisonnement (20 à 200)", "Haut foisonnement (> 200)"];
      return { q: `Une mousse a un <b>foisonnement de ${nf(C[0])}</b> (volume de mousse / volume de solution). De quelle famille s'agit-il ?`, type: "qcm", choix, bonne: C[1],
        indice: "Les seuils sont 20 et 200.", expl: `<b>${choix[C[1]]}</b>. Bas foisonnement : mousse lourde projetée à distance (bacs, cuvettes) ; haut foisonnement : remplissage de volumes fermés.`,
        ref: "NF EN 1568-1 à -4 (émulseurs) et NF EN 13565-2 – seuils à vérifier sur les textes." }; } },
    { id: "inc2-reserve", piste: "incendie", niv: 2, titre: "Réserve d'eau incendie", fiche: "incendie", gen(r) {
      const Qr = r.pas(100, 600, 20), Qe = r.pas(60, 400, 20), x = r.choix([3, 6]), tr = r.choix([60, 120, 180]), te = r.choix([20, 30, 45]), rep = Qr * tr / 60 + Qe * (1 - x / 100) * te / 60;
      return { q: `Scénario : refroidissement <b>${nf(Qr)} m³/h pendant ${nf(tr)} min</b> et extinction <b>${nf(Qe)} m³/h de solution à ${nf(x)} % pendant ${nf(te)} min</b>. Volume d'<b>eau</b> nécessaire en <b>m³</b> ?`,
        type: "num", rep, unite: "m³", tol: 0.02, indice: "Volume = débit × durée (en heures) ; la solution contient (100 − x) % d'eau.",
        expl: `Refroidissement : ${nf(Qr)} × ${nf(tr / 60, 2)} = ${nf(Qr * tr / 60, 1)} m³ ; extinction : ${nf(Qe)} × ${nf(1 - x / 100, 2)} × ${nf(te / 60, 2)} = ${nf(Qe * (1 - x / 100) * te / 60, 1)} m³ ; total <b>${nf(rep, 1)} m³</b>.`,
        ref: "Débits et durées : réglementation ICPE du site et scénario retenu (à vérifier sur les textes) ; méthode du calcul des besoins en eau et émulseur." }; } },
    { id: "inc2-pression", piste: "incendie", niv: 2, titre: "Pression nécessaire à un diffuseur", fiche: "incendie", gen(r) {
      const K = r.choix([80, 115, 160, 200]), Q = rd(K * Math.sqrt(r.pas(1, 7, 0.5)) * r.pas(0.9, 1.1, 0.05), 0), rep = (Q / K) ** 2;
      return { q: `On veut <b>${nf(Q)} L/min</b> à un diffuseur de <b>K = ${nf(K)}</b> L/min/bar<sup>½</sup>. Pression nécessaire à l'entrée du diffuseur, en <b>bar</b> ?`, type: "num", rep, unite: "bar", tol: 0.02,
        indice: "P = (Q/K)².", expl: `P = (${nf(Q)}/${nf(K)})² = ${nf(Q / K, 3)}² = <b>${nf(rep, 2)} bar</b>. Ajouter ensuite les pertes de charge et la hauteur jusqu'à la pompe.`, ref: "NF EN 12845 (Q = K·√P)." }; } },
    { id: "inc2-nonfluore", piste: "incendie", niv: 2, titre: "Émulseurs non fluorés", fiche: "incendie", gen(r) {
      return { q: "Un site remplace son émulseur fluoré par un <b>émulseur non fluoré</b>. Pourquoi faut-il requalifier l'installation ?",
        ...qcm(r, "Plus visqueux et pseudo-plastique (non newtonien) : pertes de charge, aspiration, pompes et doseurs sont à revérifier", ["Il n'y a rien à requalifier : seul le produit change", "Parce qu'il gèle à 0 °C", "Parce qu'il faut des tuyauteries en inox"]),
        indice: "Comment le nouveau produit s'écoule-t-il ?", expl: "Les émulseurs sans fluor ont une viscosité plus élevée et dépendante du cisaillement : les pertes de charge, l'aspiration et le dosage changent. C'est un travail d'ingénierie hydraulique, pas un simple changement de produit.",
        ref: "Expertise FIP « Transition vers les émulseurs non fluorés » ; H1 (viscosité apparente des émulseurs) ; fiche technique du produit." }; } },
    { id: "inc3-ia-emul", piste: "incendie", niv: 3, titre: "Vérifier : émulseur", fiche: "verifier", gen(r) {
      const Q = r.pas(1000, 5000, 500), t = r.choix([30, 45, 60]), ok = Q * 0.03 * t;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 0)} L`, calc: `${nf(Q)} × 0,03 × ${nf(t)}` },
        { cle: "x10", lib: "✘ Faux : 3 % pris pour 0,3 (10 fois trop)", val: `${nf(ok * 10, 0)} L`, calc: `${nf(Q)} × 0,3 × ${nf(t)}` },
        { cle: "t", lib: "✘ Faux : durée oubliée (c'est un débit, pas un volume)", val: `${nf(Q * 0.03, 0)} L`, calc: `${nf(Q)} × 0,03` }];
      return { ...ia(r, V, `Question : « volume d'émulseur à 3 % pour <b>${nf(Q)} L/min</b> de solution pendant <b>${nf(t)} min</b> ? »`), indice: "Débit d'émulseur × durée.", expl: `Valeur juste : <b>${nf(ok, 0)} L</b>.`, ref: "Dosage de l'émulseur ; NF EN 13565-2." }; } },
    { id: "inc3-ia-k", piste: "incendie", niv: 3, titre: "Vérifier : Q = K·√P", fiche: "verifier", gen(r) {
      const K = r.choix([80, 115, 160]), P = r.pas(2, 7, 1), ok = K * Math.sqrt(P);
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 0)} L/min`, calc: `Q = ${nf(K)} × √${nf(P)}` },
        { cle: "p", lib: "✘ Faux : K·P au lieu de K·√P", val: `${nf(K * P, 0)} L/min`, calc: `Q = ${nf(K)} × ${nf(P)}` },
        { cle: "div", lib: "✘ Faux : K/√P", val: `${nf(K / Math.sqrt(P), 1)} L/min`, calc: `Q = ${nf(K)} / √${nf(P)}` }];
      return { ...ia(r, V, `Question : « débit d'un diffuseur K = <b>${nf(K)}</b> sous <b>${nf(P)} bar</b> ? »`), indice: "À 1 bar, Q = K ; plus de pression, un peu plus de débit.", expl: `Valeur juste : <b>${nf(ok, 0)} L/min</b>.`, ref: "NF EN 12845." }; } },
    { id: "inc3-ia-surface", piste: "incendie", niv: 3, titre: "Vérifier : surface d'un bac", fiche: "verifier", gen(r) {
      const D = r.pas(10, 40, 2), ok = PI * D * D / 4;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 1)} m²`, calc: `S = π × ${nf(D)}² / 4` },
        { cle: "x4", lib: "✘ Faux : π·D² (diamètre pris pour le rayon, 4 fois trop)", val: `${nf(ok * 4, 1)} m²`, calc: `S = π × ${nf(D)}²` },
        { cle: "perim", lib: "✘ Faux : périmètre π·D au lieu de la surface", val: `${nf(PI * D, 1)} m²`, calc: `S = π × ${nf(D)}` }];
      return { ...ia(r, V, `Question : « surface de liquide d'un bac de <b>${nf(D)} m</b> de diamètre ? »`), indice: "Un carré de D × D fait D² : le disque est un peu plus petit (≈ 0,79 D²).", expl: `Valeur juste : <b>${nf(ok, 1)} m²</b> (≈ 0,785 × D²).`, ref: "Surface d'un disque π·D²/4." }; } },
    /* ------------------------- RÉSERVOIRS DE STOCKAGE ------------------------- */
    { id: "res1-volume", piste: "reservoirs", niv: 1, titre: "Volume d'un réservoir", fiche: "reservoirs", gen(r) {
      const D = r.pas(5, 40, 1), H = r.pas(5, 20, 0.5), rep = PI * D * D / 4 * H;
      return { q: `Réservoir cylindrique vertical : diamètre <b>${nf(D)} m</b>, hauteur de liquide <b>${nf(H, 1)} m</b>. Volume de liquide en <b>m³</b> ?`, type: "num", rep, unite: "m³", tol: 0.01,
        indice: "V = π·D²/4 × H.", expl: `V = π × ${nf(D)}² / 4 × ${nf(H, 1)} = <b>${nf(rep, 0)} m³</b>.`, ref: "Géométrie ; capacité réelle : barèmage du réservoir." }; } },
    { id: "res1-masse", piste: "reservoirs", niv: 1, titre: "Masse de produit stocké", fiche: "reservoirs", outil: "fluides/", gen(r) {
      const V = r.pas(500, 20000, 500), F = r.choix([["gazole", 840], ["essence", 745], ["kérosène (Jet A1)", 800], ["eau", 1000]]), rep = V * F[1] / 1000;
      return { q: `Un réservoir contient <b>${nf(V)} m³</b> de <b>${F[0]}</b> (ρ = ${nf(F[1])} kg/m³). Masse de produit en <b>tonnes</b> ?`, type: "num", rep, unite: "t", tol: 0.01,
        indice: "m = ρ·V ; 1 t = 1 000 kg.", expl: `m = ${nf(F[1])} × ${nf(V)} = ${nf(F[1] * V)} kg = <b>${nf(rep, 0)} t</b>.`, ref: "ρ typiques à 15 °C (H1 – Propriétés des fluides pour la valeur à la température)." }; } },
    { id: "res1-fond", piste: "reservoirs", niv: 1, titre: "Pression au fond du réservoir", fiche: "reservoirs", gen(r) {
      const H = r.pas(5, 20, 0.5), F = r.choix([["gazole", 840], ["essence", 745], ["eau (épreuve hydraulique)", 1000]]), rep = F[1] * G * H / 1000;
      return { q: `Hauteur de <b>${F[0]}</b> (ρ = ${nf(F[1])} kg/m³) : <b>${nf(H, 1)} m</b>. Pression hydrostatique au fond en <b>kPa</b> ?`, type: "num", rep, unite: "kPa", tol: 0.02,
        indice: "P = ρ·g·h.", expl: `P = ${nf(F[1])} × 9,81 × ${nf(H, 1)} = ${nf(F[1] * G * H, 0)} Pa = <b>${nf(rep, 1)} kPa</b> (${nf(rep / 100, 2)} bar). C'est elle qui dimensionne la virole basse.`, ref: "Hydrostatique ; NF EN 14015 / API 650 (épaisseur des viroles)." }; } },
    { id: "res1-normes", piste: "reservoirs", niv: 1, titre: "Quelle norme ?", fiche: "reservoirs", gen(r) {
      const C = r.choix([["concevoir et construire un réservoir vertical neuf en acier soudé", 0], ["inspecter un réservoir en service et décider des réparations", 1]]);
      const choix = ["NF EN 14015 ou API 650", "EEMUA 159 ou API 653", "NF EN 1993-1-1 (bâtiments en acier)", "NF EN 13480-3 (tuyauteries)"];
      return { q: `Pour <b>${C[0]}</b>, quel référentiel utilise-t-on ?`, type: "qcm", choix, bonne: C[1], indice: "Construction neuve d'un côté, réservoir existant de l'autre.",
        expl: `<b>${choix[C[1]]}</b>. NF EN 14015 / API 650 : conception et construction ; EEMUA 159 / API 653 : inspection, maintenance, réparation des réservoirs existants (inspecteurs FIP certifiés EEMUA 159 TankAssessor®).`, ref: "NF EN 14015 ; API 650 ; API 653 ; EEMUA 159." }; } },
    { id: "res2-retention", piste: "reservoirs", niv: 2, titre: "Capacité de rétention", fiche: "reservoirs", gen(r) {
      const L = [r.pas(200, 3000, 100), r.pas(200, 3000, 100), r.pas(100, 1500, 100)], tot = L.reduce((a, b) => a + b, 0), rep = Math.max(Math.max(...L), tot / 2);
      return { q: `Trois réservoirs de <b>${L.map((v) => nf(v)).join(" m³, ")} m³</b> sont dans la même cuvette. Selon la règle générale « 100 % du plus grand réservoir ou 50 % du volume total, la plus grande des deux », quelle capacité de rétention minimale en <b>m³</b> ?`,
        type: "num", rep, unite: "m³", tol: 0.01, indice: "Calculer les deux valeurs et garder la plus grande.",
        expl: `Plus grand : ${nf(Math.max(...L))} m³ ; 50 % du total : ${nf(tot / 2)} m³ ; capacité minimale : <b>${nf(rep)} m³</b>.`,
        ref: "Arrêté du 3 octobre 2010, art. 20-1 (réservoirs aériens de liquides inflammables : 100 % du plus grand réservoir associé ou 50 % de la capacité totale, la plus grande des deux ; art. 20-2 : volume des eaux d'extinction en plus pour les réservoirs construits depuis le 16 mai 2011) ; même règle générale ICPE dans l'arrêté du 2 février 1998, art. 10." }; } },
    { id: "res2-hauteur", piste: "reservoirs", niv: 2, titre: "Hauteur d'une cuvette de rétention", fiche: "reservoirs", gen(r) {
      const a = r.pas(30, 80, 5), b = r.pas(30, 60, 5), D = r.pas(8, 20, 1), n = r.choix([1, 2]), V = r.pas(500, 3000, 100), Sn = a * b - n * PI * D * D / 4, rep = V / Sn;
      return { q: `Cuvette de <b>${nf(a)} m × ${nf(b)} m</b> contenant <b>${n} réservoir${n > 1 ? "s" : ""} de ${nf(D)} m</b> de diamètre. Capacité de rétention exigée <b>${nf(V)} m³</b>. Hauteur utile des murets en <b>m</b> (sans revanche) ?`,
        type: "num", rep, unite: "m", tol: 0.02, indice: "Surface nette = surface de la cuvette − emprise des réservoirs.",
        expl: `S<sub>nette</sub> = ${nf(a * b)} − ${n} × π × ${nf(D)}²/4 = ${nf(Sn, 1)} m² ; h = ${nf(V)} / ${nf(Sn, 1)} = <b>${nf(rep, 2)} m</b> (ajouter une revanche).`, ref: "Géométrie ; prescriptions ICPE du site (à vérifier)." }; } },
    { id: "res2-toit", piste: "reservoirs", niv: 2, titre: "Toit flottant", fiche: "reservoirs", gen(r) {
      return { q: "Pourquoi stocke-t-on souvent les <b>essences</b> dans des réservoirs à <b>toit flottant</b> ?",
        ...qcm(r, "Le toit repose sur le liquide : presque plus de ciel gazeux, donc moins d'évaporation et d'émissions de COV", ["Pour que le réservoir résiste mieux au séisme", "Pour stocker plus de volume dans le même diamètre", "Parce que l'essence est plus lourde que l'eau"]),
        indice: "Que se passe-t-il au-dessus d'un liquide volatil ?", expl: "Le toit flottant suit le niveau : il supprime l'essentiel de l'espace vapeur, réduit les pertes par respiration et le risque d'atmosphère explosive dans le ciel du réservoir.", ref: "Règle de l'art ; NF EN 14015 / API 650 (toits flottants)." }; } },
    { id: "res3-ia-volume", piste: "reservoirs", niv: 3, titre: "Vérifier : volume", fiche: "verifier", gen(r) {
      const D = r.pas(10, 30, 2), H = r.pas(8, 16, 1), ok = PI * D * D / 4 * H;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 0)} m³`, calc: `π × ${nf(D)}² / 4 × ${nf(H)}` },
        { cle: "r", lib: "✘ Faux : diamètre pris pour le rayon (4 fois trop)", val: `${nf(ok * 4, 0)} m³`, calc: `π × ${nf(D)}² × ${nf(H)}` },
        { cle: "l", lib: "✘ Faux : litres présentés comme des m³ (1 000 fois trop)", val: `${nf(ok * 1000, 0)} m³`, calc: `π × ${nf(D)}² / 4 × ${nf(H)} × 1 000` }];
      return { ...ia(r, V, `Question : « volume d'un réservoir de <b>${nf(D)} m</b> de diamètre rempli sur <b>${nf(H)} m</b> ? »`), indice: "≈ 0,8 × D² × H.", expl: `Valeur juste : <b>${nf(ok, 0)} m³</b>.`, ref: "V = π·D²/4·H." }; } },
    { id: "res3-ia-retention", piste: "reservoirs", niv: 3, titre: "Vérifier : rétention", fiche: "verifier", gen(r) {
      const L = [r.pas(1000, 3000, 500), r.pas(1000, 3000, 500), r.pas(500, 2000, 500)], tot = L.reduce((a, b) => a + b, 0), ok = Math.max(Math.max(...L), tot / 2);
      const alt = tot / 2 === ok ? Math.max(...L) : tot / 2;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok)} m³`, calc: `max(${nf(Math.max(...L))} ; ${nf(tot)}/2)` },
        { cle: "une", lib: "✘ Faux : une seule des deux règles appliquée (la plus petite valeur)", val: `${nf(alt)} m³`, calc: tot / 2 === ok ? `plus grand réservoir = ${nf(Math.max(...L))}` : `50 % × ${nf(tot)}` },
        { cle: "tot", lib: "✘ Faux : volume total (surdimensionné)", val: `${nf(tot)} m³`, calc: `${L.map((v) => nf(v)).join(" + ")}` }];
      return { ...ia(r, V, `Question : « capacité de rétention pour des réservoirs de <b>${L.map((v) => nf(v)).join(", ")} m³</b> (règle 100 % du plus grand / 50 % du total) ? »`), indice: "La plus grande des deux valeurs.",
        expl: `Valeur juste : <b>${nf(ok)} m³</b>.${alt === ok ? " (Ici les deux règles donnent la même valeur.)" : ""}`, ref: "Arrêté du 2 février 1998, art. 10 (à vérifier selon le régime du site)." }; } },
    /* ------------------------- INSPECTION ET SÛRETÉ ------------------------- */
    { id: "res3-ia-fond", piste: "reservoirs", niv: 3, titre: "Vérifier : pression au fond", fiche: "verifier", gen(r) {
      const H = r.pas(8, 20, 1), rho = r.pas(700, 1000, 20), ok = rho * G * H / 1e5;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} bar`, calc: `${nf(rho)} × 9,81 × ${nf(H)} / 10⁵` },
        { cle: "g", lib: "✘ Faux : g oublié (environ 10 fois trop faible)", val: `${nf(rho * H / 1e5, 3)} bar`, calc: `${nf(rho)} × ${nf(H)} / 10⁵` },
        { cle: "kpa", lib: "✘ Faux : kPa présentés comme des bars (100 fois trop)", val: `${nf(ok * 100, 1)} bar`, calc: `${nf(rho)} × 9,81 × ${nf(H)} / 1 000` }];
      return { ...ia(r, V, `Question : « pression hydrostatique au fond d'un réservoir rempli sur <b>${nf(H)} m</b> de produit à <b>${nf(rho)} kg/m³</b>, en bar ? »`),
        indice: "10 m d'eau ≈ 1 bar.", expl: `Valeur juste : <b>${nf(ok, 2)} bar</b>.`, ref: "Hydrostatique P = ρ·g·H ; NF EN 14015 / API 650." }; } },
    { id: "ins1-methodes", piste: "inspection", niv: 1, titre: "Méthodes d'analyse de risques", fiche: "surete", gen(r) {
      const D = [["HAZOP", "Examen systématique des dérives (débit, pression, température…) ligne par ligne, avec des mots-guides"], ["HAZID", "Identification des dangers en début de projet, de façon large, avant le détail des schémas"],
        ["LOPA", "Analyse semi-quantitative des couches de protection indépendantes pour un scénario"], ["SIL", "Niveau d'intégrité de sécurité exigé d'une fonction instrumentée de sécurité (1 à 4)"]];
      const k = r.ent(0, D.length - 1);
      return { q: `Que désigne <b>${D[k][0]}</b> ?`, type: "qcm", choix: D.map((d) => d[1]), bonne: k, indice: "HAZ = hazard (danger) ; OP = operability ; ID = identification ; LOPA = layers of protection.",
        expl: `<b>${D[k][0]}</b> : ${D[k][1]}.`, ref: "NF EN 61882 (HAZOP) ; NF EN 61511-1 et -3 (SIL, LOPA)." }; } },
    { id: "ins1-motguide", piste: "inspection", niv: 1, titre: "Mots-guides HAZOP", fiche: "surete", gen(r) {
      const C = r.choix([["Plus aucun débit dans la ligne (vanne fermée par erreur)", 0], ["Pression trop élevée en aval de la pompe", 1], ["Température trop basse : le fioul fige", 2], ["Écoulement en sens inverse vers la cuve", 3]]);
      const choix = ["PAS DE (absence)", "PLUS DE (augmentation)", "MOINS DE (diminution)", "INVERSE"];
      return { q: `En HAZOP, quel mot-guide décrit la dérive : « <b>${C[0]}</b> » ?`, type: "qcm", choix, bonne: C[1], indice: "Mot-guide + paramètre = dérive.", expl: `<b>${choix[C[1]]}</b>. On croise chaque mot-guide avec chaque paramètre (débit, pression, température, niveau…) puis on cherche causes, conséquences et barrières.`, ref: "NF EN 61882 (mots-guides)." }; } },
    { id: "ins1-sil", piste: "inspection", niv: 1, titre: "PFD et niveau SIL", fiche: "surete", gen(r) {
      const C = r.choix([[5e-2, 0], [2e-2, 0], [5e-3, 1], [2e-3, 1], [5e-4, 2], [2e-4, 2], [5e-5, 3]]), choix = ["SIL 1", "SIL 2", "SIL 3", "SIL 4"];
      return { q: `Une fonction instrumentée de sécurité (mode faible sollicitation) a une probabilité moyenne de défaillance à la sollicitation <b>PFD<sub>moy</sub> = ${ex10(C[0])}</b>. Quel SIL atteint-elle ?`,
        type: "qcm", choix, bonne: C[1], indice: "SIL 1 : 10⁻² à 10⁻¹ ; SIL 2 : 10⁻³ à 10⁻² ; SIL 3 : 10⁻⁴ à 10⁻³ ; SIL 4 : 10⁻⁵ à 10⁻⁴.",
        expl: `<b>${choix[C[1]]}</b> (facteur de réduction du risque RRF = 1/PFD ≈ ${nf(1 / C[0], 0)}).`, ref: "NF EN 61511-1, tableau 4 (mode faible sollicitation)." }; } },
    { id: "ins2-lopa", piste: "inspection", niv: 2, titre: "LOPA : fréquence résiduelle", fiche: "surete", gen(r) {
      const f = r.choix([0.1, 0.2, 0.5, 1]), p1 = 0.1, p2 = r.choix([0.1, 0.01]), rep = f * p1 * p2;
      return { q: `Événement initiateur : <b>${nf(f, 1)} /an</b>. Couches de protection indépendantes : alarme + action opérateur (PFD = <b>0,1</b>) et ${p2 === 0.01 ? "soupape" : "second capteur avec arrêt automatique"} (PFD = <b>${nf(p2, 2)}</b>). Fréquence de l'événement redouté en <b>/an</b> ?`,
        type: "num", rep, unite: "/an", tol: 0.01, indice: "Les probabilités de défaillance des couches indépendantes se MULTIPLIENT.",
        expl: `f = ${nf(f, 1)} × 0,1 × ${nf(p2, 2)} = <b>${nf(rep, 5)} /an</b> (soit ${ex10(rep)} /an), à comparer à la fréquence tolérable du site.`, ref: "NF EN 61511-3, annexe F (LOPA)." }; } },
    { id: "ins2-silreq", piste: "inspection", niv: 2, titre: "SIL exigé d'une fonction", fiche: "surete", gen(r) {
      const f = r.choix([0.2, 0.5]), ipl = r.choix([1, 0.1, 0.01]), cible = r.choix([1e-4, 1e-5]), pfd = cible / (f * ipl), k = pfd >= 0.1 ? 0 : pfd >= 1e-2 ? 1 : pfd >= 1e-3 ? 2 : pfd >= 1e-4 ? 3 : 4;
      const choix = ["Aucune fonction instrumentée de sécurité nécessaire (PFD exigée ≥ 0,1)", "SIL 1", "SIL 2", "SIL 3", "SIL 4"], exp = ex10;
      return { q: `Initiateur <b>${nf(f, 1)} /an</b>, autres couches de protection : PFD totale <b>${ipl === 1 ? "1 (aucune)" : nf(ipl, 2)}</b>, fréquence tolérable <b>${exp(cible)} /an</b>. Quel SIL faut-il demander à la fonction instrumentée ?`,
        type: "qcm", choix, bonne: k, indice: "PFD exigée = fréquence tolérable / (fréquence initiatrice × PFD des autres couches).",
        expl: `PFD exigée = ${exp(cible)} / (${nf(f, 1)} × ${nf(ipl, 2)}) = ${exp(pfd)} → <b>${choix[k]}</b>.`, ref: "NF EN 61511-1 tableau 4 ; NF EN 61511-3 (détermination du SIL)." }; } },
    { id: "ins2-vie", piste: "inspection", niv: 2, titre: "Durée de vie résiduelle", fiche: "surete", gen(r) {
      const e = r.pas(6, 12, 0.5), emin = r.pas(3, 5, 0.5), v = r.choix([0.1, 0.15, 0.2, 0.25]), rep = (e - emin) / v;
      return { q: `Une tôle mesure <b>${nf(e, 1)} mm</b> ; l'épaisseur minimale requise est <b>${nf(emin, 1)} mm</b> ; vitesse de corrosion mesurée <b>${nf(v, 2)} mm/an</b>. Durée de vie résiduelle en <b>années</b> ?`,
        type: "num", rep, unite: "ans", tol: 0.01, indice: "Durée = surépaisseur disponible / vitesse de corrosion.",
        expl: `(${nf(e, 1)} − ${nf(emin, 1)}) / ${nf(v, 2)} = <b>${nf(rep, 1)} ans</b>. L'intervalle d'inspection est pris plus court (souvent la moitié de la durée de vie résiduelle – à vérifier dans le code appliqué).`, ref: "API 653 / EEMUA 159 (réservoirs), API 570 (tuyauteries) – règles d'intervalle à vérifier sur les textes." }; } },
    { id: "ins3-ia-lopa", piste: "inspection", niv: 3, titre: "Vérifier : LOPA", fiche: "verifier", gen(r) {
      const f = r.choix([0.1, 0.5, 1]), ok = f * 0.1 * 0.01;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 5)} /an`, calc: `${nf(f, 1)} × 0,1 × 0,01` },
        { cle: "add", lib: "✘ Faux : PFD additionnées au lieu d'être multipliées", val: `${nf(f * 0.11, 4)} /an`, calc: `${nf(f, 1)} × (0,1 + 0,01)` },
        { cle: "une", lib: "✘ Faux : une seule couche de protection prise en compte", val: `${nf(f * 0.1, 3)} /an`, calc: `${nf(f, 1)} × 0,1` }];
      return { ...ia(r, V, `Question : « initiateur <b>${nf(f, 1)} /an</b>, deux couches indépendantes de PFD <b>0,1</b> et <b>0,01</b> : fréquence résiduelle ? »`), indice: "Chaque couche divise la fréquence.", expl: `Valeur juste : <b>${nf(ok, 5)} /an</b>.`, ref: "NF EN 61511-3 (LOPA)." }; } },
    { id: "ins3-ia-vie", piste: "inspection", niv: 3, titre: "Vérifier : durée de vie", fiche: "verifier", gen(r) {
      const e = r.pas(7, 12, 0.5), emin = r.pas(3, 5, 0.5), v = 0.2, ok = (e - emin) / v;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 1)} ans`, calc: `(${nf(e, 1)} − ${nf(emin, 1)}) / 0,2` },
        { cle: "tot", lib: "✘ Faux : épaisseur totale au lieu de la surépaisseur disponible", val: `${nf(e / v, 1)} ans`, calc: `${nf(e, 1)} / 0,2` },
        { cle: "um", lib: "✘ Faux : vitesse en µm/an lue comme des mm/an (1 000 fois trop peu)", val: `${nf(ok / 1000, 3)} ans`, calc: `(${nf(e, 1)} − ${nf(emin, 1)}) / 200` }];
      return { ...ia(r, V, `Question : « épaisseur mesurée <b>${nf(e, 1)} mm</b>, minimale <b>${nf(emin, 1)} mm</b>, corrosion <b>0,2 mm/an</b> : durée de vie résiduelle ? »`), indice: "On ne consomme que la surépaisseur.", expl: `Valeur juste : <b>${nf(ok, 1)} ans</b>.`, ref: "API 653 / API 570 (à vérifier)." }; } },
    /* ------------------------- MÉTROLOGIE LÉGALE ------------------------- */
    { id: "ins3-ia-rrf", piste: "inspection", niv: 3, titre: "Vérifier : réduction de risque exigée", fiche: "verifier", gen(r) {
      const fi = r.choix([0.1, 0.2, 0.5, 1]), p = r.choix([0.1, 0.01]), ft = r.choix([1e-4, 1e-5]), ok = fi * p / ft;
      const V = [{ cle: "ok", lib: OK, val: `RRF = ${nf(ok)}`, calc: `${nf(fi, 1)} × ${nf(p, 2)} / ${ex10(ft)}` },
        { cle: "couche", lib: "✘ Faux : couche de protection existante oubliée", val: `RRF = ${nf(fi / ft)}`, calc: `${nf(fi, 1)} / ${ex10(ft)}` },
        { cle: "inv", lib: "✘ Faux : rapport inversé (c'est une PFD, pas un facteur de réduction)", val: `RRF = ${ex10(ft / (fi * p))}`, calc: `${ex10(ft)} / (${nf(fi, 1)} × ${nf(p, 2)})` }];
      return { ...ia(r, V, `Question : « événement initiateur <b>${nf(fi, 1)} /an</b>, autre couche de protection de PFD <b>${nf(p, 2)}</b>, fréquence tolérable <b>${ex10(ft)} /an</b> : facteur de réduction de risque (RRF) exigé de la fonction de sécurité ? »`),
        indice: "RRF = fréquence sans la fonction / fréquence tolérable ; c'est un nombre > 1.", expl: `Valeur juste : <b>RRF = ${nf(ok)}</b> (PFD exigée = ${ex10(1 / ok)}).`, ref: "NF EN 61511-3 (détermination du SIL, LOPA)." }; } },
    { id: "met1-erreur", piste: "metrologie", niv: 1, titre: "Erreur relative d'un compteur", fiche: "metrologie", gen(r) {
      const Vr = r.pas(1000, 5000, 500), e = r.choix([-0.55, -0.4, -0.25, -0.15, -0.05, 0.05, 0.1, 0.2, 0.35, 0.5]), Vi = rd(Vr * (1 + e / 100), 1), rep = (Vi - Vr) / Vr * 100;
      return { q: `Lors d'un étalonnage, le compteur indique <b>${nf(Vi, 1)} L</b> ; l'étalon (jauge) donne <b>${nf(Vr)} L</b>. Erreur relative du compteur en <b>%</b> (signe compris) ?`,
        type: "num", rep, unite: "%", tolAbs: 0.01, indice: "Erreur = (indication − valeur de référence) / valeur de référence.",
        expl: `(${nf(Vi, 1)} − ${nf(Vr)}) / ${nf(Vr)} × 100 = <b>${nf(rep, 3)} %</b> : ${rep > 0 ? "le compteur compte en excès (le client paie plus que livré)" : rep < 0 ? "le compteur compte en défaut" : "erreur nulle"}.`, ref: "Vocabulaire international de métrologie (VIM) : erreur de mesure ; OIML R 117-1." }; } },
    { id: "met1-masse", piste: "metrologie", niv: 1, titre: "Volume et masse", fiche: "metrologie", outil: "fluides/", gen(r) {
      const V = r.pas(5000, 38000, 1000), rho = r.pas(740, 860, 5), rep = V / 1000 * rho / 1000;
      return { q: `Un camion est chargé de <b>${nf(V)} L</b> de produit de masse volumique <b>${nf(rho)} kg/m³</b> à la température de livraison. Masse livrée en <b>tonnes</b> ?`, type: "num", rep, unite: "t", tol: 0.005,
        indice: "1 000 L = 1 m³.", expl: `${nf(V / 1000, 1)} m³ × ${nf(rho)} kg/m³ = ${nf(V / 1000 * rho, 0)} kg = <b>${nf(rep, 3)} t</b>.`, ref: "m = ρ·V (ρ à la même température que V)." }; } },
    { id: "met1-textes", piste: "metrologie", niv: 1, titre: "Textes de la métrologie légale", fiche: "metrologie", gen(r) {
      const D = [["La directive MID (2014/32/UE)", "Les exigences pour mettre sur le marché les instruments de mesure (dont les ensembles de mesurage de liquides, annexe MI-005)"],
        ["La recommandation OIML R 117", "Les exigences techniques et métrologiques des ensembles de mesurage dynamique des liquides autres que l'eau"],
        ["Le module G de la MID", "L'évaluation de conformité par vérification à l'unité d'un instrument (ensemble fabriqué sur mesure)"],
        ["Un débitmètre Coriolis", "Un capteur qui mesure directement le débit massique (et la masse volumique) du produit"]];
      const k = r.ent(0, D.length - 1);
      return { q: `Que désigne <b>${D[k][0]}</b> ?`, type: "qcm", choix: D.map((d) => d[1]), bonne: k, indice: "MID : directive européenne ; OIML : organisation internationale de métrologie légale.",
        expl: `<b>${D[k][0]}</b> : ${D[k][1]}.`, ref: "Directive 2014/32/UE (MID), annexe MI-005 et module G ; OIML R 117-1." }; } },
    { id: "met2-emt", piste: "metrologie", niv: 2, titre: "Erreur maximale tolérée (EMT)", fiche: "metrologie", gen(r) {
      const emt = r.choix([0.3, 0.5]), e = r.choix([-0.8, -0.45, -0.2, 0.1, 0.25, 0.4, 0.7]), k = Math.abs(e) <= emt ? 0 : e > 0 ? 1 : 2;
      const choix = ["Conforme", "Non conforme : erreur en excès au-delà de l'EMT", "Non conforme : erreur en défaut au-delà de l'EMT"];
      return { q: `L'ensemble de mesurage a une EMT de <b>± ${nf(emt, 1)} %</b> (valeur donnée pour l'exercice). L'essai donne une erreur de <b>${e > 0 ? "+" : ""}${nf(e, 2)} %</b>. Verdict ?`, type: "qcm", choix, bonne: k,
        indice: "Comparer la valeur absolue de l'erreur à l'EMT, puis regarder le signe.", expl: `|${nf(e, 2)}| ${Math.abs(e) <= emt ? "≤" : ">"} ${nf(emt, 1)} % → <b>${choix[k]}</b>. Un écart hors EMT impose un réglage puis un nouvel essai avant toute utilisation transactionnelle.`,
        ref: "OIML R 117-1 (classes d'exactitude et EMT) ; MID annexe MI-005 – valeurs de l'EMT à vérifier selon la classe de l'ensemble." }; } },
    { id: "met2-v15", piste: "metrologie", niv: 2, titre: "Volume ramené à 15 °C", fiche: "metrologie", outil: "fluides/", gen(r) {
      const Vt = r.pas(10000, 38000, 1000), vcf = r.choix([0.9880, 0.9920, 0.9960, 1.0040, 1.0080]), rep = Vt * vcf;
      return { q: `Volume mesuré à la température de livraison : <b>${nf(Vt)} L</b>. Facteur de correction de volume <b>VCF = ${nf(vcf, 4)}</b> (tables du produit). Volume à 15 °C en <b>L</b> ?`, type: "num", rep, unite: "L", tol: 0.001,
        indice: "V₁₅ = V<sub>t</sub> × VCF.", expl: `V₁₅ = ${nf(Vt)} × ${nf(vcf, 4)} = <b>${nf(rep, 0)} L</b> (${vcf < 1 ? "produit livré plus chaud que 15 °C : il est dilaté" : "produit livré plus froid que 15 °C"}).`,
        ref: "API MPMS 11.1 / ASTM D1250 (tables 54) ; H1 – Propriétés des fluides." }; } },
    { id: "met2-duree", piste: "metrologie", niv: 2, titre: "Temps de chargement", fiche: "metrologie", gen(r) {
      const V = r.pas(20, 38, 1), Q = r.choix([60, 90, 120, 150, 180]), rep = V / Q * 60;
      return { q: `Un poste de chargement débite <b>${nf(Q)} m³/h</b>. Combien de <b>minutes</b> pour charger <b>${nf(V)} m³</b> (débit constant, sans démarrage ni fin à débit réduit) ?`, type: "num", rep, unite: "min", tol: 0.01,
        indice: "t = V/Q, en heures puis × 60.", expl: `t = ${nf(V)}/${nf(Q)} = ${nf(V / Q, 3)} h = <b>${nf(rep, 1)} min</b>. En réalité, démarrage et fin à petit débit allongent la durée.`, ref: "Q = V/t." }; } },
    { id: "met3-ia-erreur", piste: "metrologie", niv: 3, titre: "Vérifier : erreur de comptage", fiche: "verifier", gen(r) {
      const Vr = r.pas(2000, 5000, 500), e = r.choix([0.15, 0.25, 0.35]), Vi = Vr * (1 + e / 100), ok = e;
      const V = [{ cle: "ok", lib: OK, val: `+${nf(ok, 2)} %`, calc: `(${nf(Vi, 2)} − ${nf(Vr)}) / ${nf(Vr)} × 100` },
        { cle: "c", lib: "✘ Faux : multiplication par 100 oubliée (fraction affichée comme des %)", val: `+${nf(ok / 100, 4)} %`, calc: `(${nf(Vi, 2)} − ${nf(Vr)}) / ${nf(Vr)}` },
        { cle: "signe", lib: "✘ Faux : signe inversé (excès présenté comme un défaut)", val: `−${nf(ok, 2)} %`, calc: `(${nf(Vr)} − ${nf(Vi, 2)}) / ${nf(Vr)} × 100` }];
      return { ...ia(r, V, `Question : « compteur : <b>${nf(Vi, 2)} L</b>, étalon : <b>${nf(Vr)} L</b>. Erreur relative ? »`), indice: "Le compteur indique plus que l'étalon : erreur positive (en excès).", expl: `Valeur juste : <b>+${nf(ok, 2)} %</b> (en excès).`, ref: "VIM ; OIML R 117-1." }; } },
    { id: "met3-ia-v15", piste: "metrologie", niv: 3, titre: "Vérifier : volume à 15 °C", fiche: "verifier", gen(r) {
      const Vt = r.pas(20000, 38000, 1000), vcf = 0.9880, ok = Vt * vcf;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 0)} L`, calc: `${nf(Vt)} × 0,9880` },
        { cle: "div", lib: "✘ Faux : divisé par le VCF au lieu de multiplier", val: `${nf(Vt / vcf, 0)} L`, calc: `${nf(Vt)} / 0,9880` },
        { cle: "sans", lib: "✘ Faux : volume non corrigé", val: `${nf(Vt, 0)} L`, calc: `${nf(Vt)}` }];
      return { ...ia(r, V, `Question : « produit livré à 35 °C, <b>${nf(Vt)} L</b>, VCF = <b>0,9880</b> : volume à 15 °C ? »`), indice: "Chaud = dilaté : le volume à 15 °C est PLUS PETIT.", expl: `Valeur juste : <b>${nf(ok, 0)} L</b>.`, ref: "API MPMS 11.1 / ASTM D1250." }; } },
    /* ------------------------- SOLUTIONS SUR SKIDS ------------------------- */
    { id: "met3-ia-masse", piste: "metrologie", niv: 3, titre: "Vérifier : masse livrée", fiche: "verifier", gen(r) {
      const V = r.pas(10, 36, 1), rho = r.pas(720, 860, 10), ok = V * rho / 1000;
      const V2 = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} t`, calc: `${nf(V)} m³ × ${nf(rho)} kg/m³` },
        { cle: "div", lib: "✘ Faux : volume divisé par la masse volumique au lieu de multiplié", val: `${nf(V / (rho / 1000), 2)} t`, calc: `${nf(V)} / ${nf(rho / 1000, 2)}` },
        { cle: "l", lib: "✘ Faux : litres pris pour des m³ (1 000 fois trop)", val: `${nf(ok * 1000, 0)} t`, calc: `${nf(V * 1000)} × ${nf(rho)} / 1 000` }];
      return { ...ia(r, V2, `Question : « masse de <b>${nf(V)} m³</b> de produit à <b>${nf(rho)} kg/m³</b>, en tonnes ? »`),
        indice: "Un gazole pèse un peu moins que l'eau : la masse en t est un peu inférieure au volume en m³.", expl: `Valeur juste : <b>${nf(ok, 2)} t</b>.`, ref: "m = ρ·V." }; } },
    { id: "sk1-masse", piste: "skids", niv: 1, titre: "Masse d'un skid", fiche: "skids", gen(r) {
      const c = r.pas(800, 3000, 100), p = r.pas(200, 1500, 50), e = r.pas(100, 800, 50), t = r.pas(150, 900, 50), f = r.pas(50, 600, 50), rep = (c + p + e + t + f) * G / 1000;
      return { q: `Skid : châssis <b>${nf(c)} kg</b>, motopompe <b>${nf(p)} kg</b>, filtre et compteur <b>${nf(e)} kg</b>, tuyauterie <b>${nf(t)} kg</b>, fluide en service <b>${nf(f)} kg</b>. Poids en service en <b>kN</b> ?`,
        type: "num", rep, unite: "kN", tol: 0.02, indice: "Somme des masses × g.", expl: `Σm = ${nf(c + p + e + t + f)} kg ; P = Σm × 9,81 / 1 000 = <b>${nf(rep, 2)} kN</b>. Au levage, le skid est en général vide (sans fluide).`, ref: "NF EN 1991-1-1 (poids propres)." }; } },
    { id: "sk1-cdg", piste: "skids", niv: 1, titre: "Centre de gravité", fiche: "skids", gen(r) {
      const M = [[r.pas(800, 2000, 100), r.pas(2, 3, 0.1)], [r.pas(300, 1200, 50), r.pas(0.5, 1.5, 0.1)], [r.pas(200, 800, 50), r.pas(3.5, 5, 0.1)]], m = M.reduce((a, x) => a + x[0], 0), rep = M.reduce((a, x) => a + x[0] * x[1], 0) / m;
      return { q: `Le long d'un skid (origine à gauche) : châssis <b>${nf(M[0][0])} kg à ${nf(M[0][1], 1)} m</b>, pompe <b>${nf(M[1][0])} kg à ${nf(M[1][1], 1)} m</b>, compteur <b>${nf(M[2][0])} kg à ${nf(M[2][1], 1)} m</b>. Position du centre de gravité x<sub>G</sub> en <b>m</b> ?`,
        type: "num", rep, unite: "m", tol: 0.01, indice: "x<sub>G</sub> = Σ(m·x) / Σm.", expl: `Σm·x = ${nf(M.reduce((a, x) => a + x[0] * x[1], 0), 0)} kg·m ; Σm = ${nf(m)} kg ; x<sub>G</sub> = <b>${nf(rep, 2)} m</b>. Il fixe la position des points de levage et la répartition sur les appuis.`, ref: "Statique : barycentre des masses." }; } },
    { id: "sk1-def", piste: "skids", niv: 1, titre: "Conception d'un skid", fiche: "skids", gen(r) {
      return { q: "Pourquoi un skid est-il conçu en <b>maquette 3D</b> dès l'avant-projet ?",
        ...qcm(r, "Pour vérifier l'ergonomie, l'accès aux organes de maintenance et l'intégration dans l'unité avant fabrication", ["Parce que la 3D remplace le calcul des châssis", "Uniquement pour faire de belles images commerciales", "Parce que la réglementation interdit les plans 2D"]),
        indice: "Qui va utiliser et entretenir le skid ?", expl: "Un skid est un module compact : sans maquette, les vannes inaccessibles, les filtres impossibles à démonter ou les conflits avec l'unité apparaissent au montage, quand il est trop tard.", ref: "Expertise FIP « Solutions sur skids »." }; } },
    { id: "sk2-elingue", piste: "skids", niv: 2, titre: "Levage : effort dans une élingue", fiche: "skids", gen(r) {
      const M = r.pas(2, 20, 0.5), a = r.choix([15, 20, 30, 45, 60]), rep = M * G / 4 / Math.cos(a * PI / 180);
      return { q: `Un skid de <b>${nf(M, 1)} t</b> est levé par <b>4 élingues</b> inclinées de <b>${nf(a)}°</b> par rapport à la verticale. En supposant les 4 brins également tendus, effort dans une élingue en <b>kN</b> ?`,
        type: "num", rep, unite: "kN", tol: 0.02, indice: "T = (m·g/n) / cos α, α mesuré depuis la verticale.",
        expl: `T = ${nf(M * G, 1)} / 4 / cos ${nf(a)}° = <b>${nf(rep, 2)} kN</b>. Plus les brins sont inclinés, plus l'effort augmente (× 2 à 60°). Les normes de levage ne comptent en général que 3 brins sur 4 (système hyperstatique : les 4 brins ne sont jamais également tendus) – à vérifier dans NF EN 13414-1 / NF EN 818-4.`,
        ref: "Statique ; NF EN 13414-1 (élingues en câbles) et NF EN 818-4 (élingues en chaînes) – facteurs de mode d'élingage à vérifier." }; } },
    { id: "sk2-appuis", piste: "skids", niv: 2, titre: "Réactions sur les appuis", fiche: "skids", outil: "poutre/", gen(r) {
      const L = r.pas(3, 8, 0.5), W = r.pas(10, 80, 5), x = rd(L * r.pas(0.3, 0.7, 0.05), 2), rep = W * (L - x) / L;
      return { q: `Un skid de poids <b>${nf(W)} kN</b> repose sur deux longrines d'appui A et B distantes de <b>${nf(L, 1)} m</b> ; son centre de gravité est à <b>${nf(x, 2)} m</b> de A. Réaction sur l'appui <b>A</b> en <b>kN</b> ?`,
        type: "num", rep, unite: "kN", tol: 0.01, indice: "Moments autour de B : R<sub>A</sub>·L = W·(L − x).",
        expl: `R<sub>A</sub> = ${nf(W)} × (${nf(L, 1)} − ${nf(x, 2)}) / ${nf(L, 1)} = <b>${nf(rep, 2)} kN</b> ; R<sub>B</sub> = ${nf(W - rep, 2)} kN. L'appui le plus proche du centre de gravité est le plus chargé.`, ref: "Statique (équilibre des moments)." }; } },
    { id: "sk2-atex", piste: "skids", niv: 2, titre: "Skid en zone ATEX", fiche: "eia", gen(r) {
      const C = r.choix([["zone 1", "Catégorie 2 ou 1 (2G / 1G)"], ["zone 2", "Catégorie 3, 2 ou 1 (3G / 2G / 1G)"], ["zone 0", "Catégorie 1 seulement (1G)"]]);
      const choix = ["Catégorie 1 seulement (1G)", "Catégorie 2 ou 1 (2G / 1G)", "Catégorie 3, 2 ou 1 (3G / 2G / 1G)", "N'importe quel matériel IP65"];
      return { q: `Un skid de comptage est installé en <b>${C[0]}</b> (gaz). Quelle catégorie de matériel électrique et mécanique faut-il ?`, type: "qcm", choix, bonne: choix.indexOf(C[1]),
        indice: "Plus la zone est dangereuse (0), plus la catégorie doit être élevée (1).", expl: `<b>${C[1]}</b>. Un indice IP ne rend pas un matériel utilisable en ATEX.`, ref: "Directive 1999/92/CE annexe II ; directive 2014/34/UE ; NF EN IEC 60079-14." }; } },
    { id: "sk3-ia-cdg", piste: "skids", niv: 3, titre: "Vérifier : centre de gravité", fiche: "verifier", gen(r) {
      const M = [[r.pas(1000, 2000, 100), 2.5], [r.pas(300, 900, 100), 1], [r.pas(200, 600, 100), 4.5]], m = M.reduce((a, x) => a + x[0], 0), ok = M.reduce((a, x) => a + x[0] * x[1], 0) / m;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} m`, calc: `Σ(m·x)/Σm` },
        { cle: "moy", lib: "✘ Faux : moyenne des positions sans tenir compte des masses", val: `${nf(2.6667, 2)} m`, calc: `(2,5 + 1 + 4,5) / 3` },
        { cle: "sm", lib: "✘ Faux : Σ(m·x) non divisé par la masse totale", val: `${nf(ok * m, 0)} m`, calc: `Σ(m·x)` }];
      return { ...ia(r, V, `Question : « centre de gravité : <b>${nf(M[0][0])} kg à 2,5 m</b>, <b>${nf(M[1][0])} kg à 1 m</b>, <b>${nf(M[2][0])} kg à 4,5 m</b> ? »`), indice: "Le centre de gravité est attiré par la masse la plus lourde et reste entre les extrêmes.",
        expl: `Valeur juste : <b>${nf(ok, 2)} m</b>.`, ref: "Barycentre des masses." }; } },
    { id: "sk3-ia-elingue", piste: "skids", niv: 3, titre: "Vérifier : élingues", fiche: "verifier", gen(r) {
      const M = r.pas(4, 16, 1), a = r.choix([30, 45, 60]), ok = M * G / 4 / Math.cos(a * PI / 180);
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 1)} kN`, calc: `${nf(M * G, 1)} / 4 / cos ${a}°` },
        { cle: "cos", lib: "✘ Faux : angle oublié (comme si les brins étaient verticaux)", val: `${nf(M * G / 4, 1)} kN`, calc: `${nf(M * G, 1)} / 4` },
        { cle: "mult", lib: "✘ Faux : multiplié par cos α au lieu de diviser", val: `${nf(M * G / 4 * Math.cos(a * PI / 180), 1)} kN`, calc: `${nf(M * G, 1)} / 4 × cos ${a}°` }];
      return { ...ia(r, V, `Question : « skid de <b>${nf(M)} t</b>, 4 élingues à <b>${a}°</b> de la verticale : effort par élingue ? »`), indice: "Incliner les brins AUGMENTE l'effort.", expl: `Valeur juste : <b>${nf(ok, 1)} kN</b>.`, ref: "Statique ; NF EN 13414-1 (à vérifier)." }; } },
    { id: "sk3-ia-appuis", piste: "skids", niv: 3, titre: "Vérifier : réactions d'appui", fiche: "verifier", gen(r) {
      const Lg = r.pas(4, 8, 1), W = r.pas(20, 80, 5), x = Lg * r.choix([0.3, 0.35, 0.4, 0.6, 0.65, 0.7]), ok = W * (Lg - x) / Lg;
      const V = [{ cle: "ok", lib: OK, val: `R<sub>A</sub> = ${nf(ok, 1)} kN`, calc: `${nf(W)} × (${nf(Lg)} − ${nf(x, 2)}) / ${nf(Lg)}` },
        { cle: "inv", lib: "✘ Faux : bras de levier pris depuis le mauvais appui (c'est R<sub>B</sub>)", val: `R<sub>A</sub> = ${nf(W * x / Lg, 1)} kN`, calc: `${nf(W)} × ${nf(x, 2)} / ${nf(Lg)}` },
        { cle: "moitie", lib: "✘ Faux : moitié du poids, centre de gravité ignoré", val: `R<sub>A</sub> = ${nf(W / 2, 1)} kN`, calc: `${nf(W)} / 2` }];
      return { ...ia(r, V, `Question : « skid de <b>${nf(W)} kN</b> sur deux appuis A et B distants de <b>${nf(Lg)} m</b>, centre de gravité à <b>${nf(x, 2)} m</b> de A : réaction en A ? »`),
        indice: "L'appui le plus proche du centre de gravité est le plus chargé.", expl: `Valeur juste : <b>${nf(ok, 1)} kN</b> (R<sub>B</sub> = ${nf(W - ok, 1)} kN).`, ref: "Statique (équilibre des moments)." }; } },
  ];

  /* ---------- instance, vérification ---------- */
  function instancier(id, graine = graineAlea()) {
    const X = EXOS.find((e) => e.id === id); if (!X) return null;
    const o = X.gen(rng(graine));
    return { id, piste: X.piste, niv: X.niv, titre: X.titre, fiche: X.fiche, outil: o.outil || X.outil || (PISTES.find((p) => p.id === X.piste) || {}).outil, graine, ...o };
  }
  const lireNombre = (s) => { const t = String(s ?? "").replace(/\s| | /g, "").replace(",", "."); if (!/^[-+]?(\d+\.?\d*|\.\d+)(e[-+]?\d+)?$/i.test(t)) return NaN; return parseFloat(t); };
  function verifier(inst, saisie) {
    if (inst.type === "qcm") return +saisie === inst.bonne;
    const v = lireNombre(saisie); if (!isFinite(v)) return false;
    if (inst.tolAbs != null) return Math.abs(v - inst.rep) <= inst.tolAbs + 1e-9;
    return Math.abs(v - inst.rep) <= (inst.tol ?? 0.02) * Math.max(Math.abs(inst.rep), 1e-9) + 1e-9;
  }
  const exos = (piste, niv) => EXOS.filter((e) => e.piste === piste && e.niv === niv);

  /* ---------- progression (par utilisateur, dans ce navigateur) ---------- */
  const CLE = "calculettes.formation";
  const RANGS = [[0, "Débutant"], [100, "Apprenti"], [300, "Compagnon"], [600, "Confirmé"], [1000, "Prêt pour l'IA"]];
  const etatVide = () => ({ xp: 0, boites: {}, meilleur: {}, jours: [], hist: [], badges: {}, metier: "", expertise: "" });
  const utilisateur = () => { try { return (typeof calcSession === "function" && (calcSession() || {}).u) || "anonyme"; } catch (e) { return "anonyme"; } };
  function lireTout() { try { return JSON.parse(localStorage.getItem(CLE)) || { u: {} }; } catch (e) { return { u: {} }; } }
  function lire(u = utilisateur()) { const T = lireTout(); return Object.assign(etatVide(), (T.u || {})[u] || {}); }
  function ecrire(etat, u = utilisateur()) { const T = lireTout(); T.u = T.u || {}; T.u[u] = etat; try { localStorage.setItem(CLE, JSON.stringify(T)); } catch (e) { } }
  function effacer(u = utilisateur()) { const T = lireTout(); if (T.u) delete T.u[u]; try { localStorage.setItem(CLE, JSON.stringify(T)); } catch (e) { } }
  const cleNiv = (piste, niv) => piste + "-" + niv;
  const rang = (xp) => { let k = 0; RANGS.forEach((x, i) => { if (xp >= x[0]) k = i; }); return { nom: RANGS[k][1], min: RANGS[k][0], max: (RANGS[k + 1] || [null])[0], i: k }; };
  /* niveau ouvert : le niveau 1 de chaque piste est ouvert ; le suivant s'ouvre quand tous les précédents sont validés (4/5) */
  const ouvert = (etat, piste, niv) => niv === 1 || ((etat.meilleur[cleNiv(piste, niv - 1)] || 0) >= SEUIL && ouvert(etat, piste, niv - 1));
  const valide = (etat, piste, niv) => (etat.meilleur[cleNiv(piste, niv)] || 0) >= SEUIL;
  const permisIA = (etat) => valide(etat, "socle", 3) && PISTES.filter((p) => p.groupe !== "socle").some((p) => valide(etat, p.id, 3));
  /* série : tirage pondéré par la boîte de Leitner (les questions ratées reviennent plus souvent) */
  function serie(etat, piste, niv, n = SERIE, graine = graineAlea()) {
    const r = rng(graine), L = exos(piste, niv); if (!L.length) return [];
    const res = []; let pool = [];
    while (res.length < n) {
      if (!pool.length) pool = L.slice();
      const w = pool.map((e) => 6 - Math.min(5, Math.max(1, etat.boites[e.id] || 1)));
      let x = r() * w.reduce((a, b) => a + b, 0), k = 0; while (k < pool.length - 1 && x >= w[k]) { x -= w[k]; k++; }
      res.push(instancier(pool[k].id, (r() * 2 ** 31) >>> 0)); pool.splice(k, 1);
    }
    return res;
  }
  const aujourdhui = () => new Date().toISOString().slice(0, 10);
  /* jours d'affilée avec au moins une série terminée (jusqu'à aujourd'hui ou hier) */
  function serieJours(etat) {
    const J = new Set(etat.jours || []); let d = new Date(); let n = 0;
    if (!J.has(d.toISOString().slice(0, 10))) d.setDate(d.getDate() - 1);
    while (J.has(d.toISOString().slice(0, 10))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  /* enregistre une réponse : points, boîte de Leitner */
  function noterReponse(etat, inst, juste, indice) {
    const b = etat.boites[inst.id] || 1; etat.boites[inst.id] = juste ? Math.min(5, b + 1) : 1;
    const pts = juste ? (indice ? 5 : 10) * inst.niv : 0; etat.xp += pts; return pts;
  }
  /* fin de série : meilleur score, jour, historique, badges */
  function finSerie(etat, piste, niv, score, n) {
    const k = cleNiv(piste, niv), avant = valide(etat, piste, niv); etat.meilleur[k] = Math.max(etat.meilleur[k] || 0, score);
    const j = aujourdhui(); if (!etat.jours.includes(j)) etat.jours = [...etat.jours, j].slice(-400);
    etat.hist = [...etat.hist, { d: new Date().toISOString(), piste, niv, score, n }].slice(-100);
    const nouveaux = [];
    if (!avant && valide(etat, piste, niv)) { const b = "niv:" + k; if (!etat.badges[b]) { etat.badges[b] = j; nouveaux.push(b); } }
    if (score === n) { const b = "sansfaute:" + k; if (!etat.badges[b]) { etat.badges[b] = j; nouveaux.push(b); } }
    if (permisIA(etat) && !etat.badges.permis) { etat.badges.permis = j; nouveaux.push("permis"); }
    if (serieJours(etat) >= 5 && !etat.badges.assidu) { etat.badges.assidu = j; nouveaux.push("assidu"); }
    return nouveaux;
  }
  const etoiles = (score) => score >= 5 ? 3 : score >= 4 ? 2 : score >= 3 ? 1 : 0;
  function libBadge(b) {
    if (b === "permis") return "🎓 Permis IA : bases validées (socle + un métier ou une expertise au niveau « Vérifier l'IA »)";
    if (b === "assidu") return "🔥 Assidu : 5 jours d'entraînement d'affilée";
    const [t, k] = b.split(":"), [p, n] = k.split("-"), P = PISTES.find((x) => x.id === p) || { nom: p, ic: "" }, N = NIVEAUX[+n - 1] || { nom: n };
    return t === "niv" ? `${P.ic} ${P.nom} – niveau ${n} « ${N.nom} » validé` : `⭐ Sans faute : ${P.nom} – niveau ${n}`;
  }

  return { PISTES, GROUPES, NIVEAUX, EXOS, SERIE, SEUIL, TUBES, PROFILS_F, RANGS, rng, nf, instancier, verifier, lireNombre, exos, serie,
    lire, ecrire, effacer, utilisateur, rang, ouvert, valide, permisIA, noterReponse, finSerie, serieJours, etoiles, libBadge, cleNiv, CLE };
})();
if (typeof module !== "undefined") module.exports = FORM;
