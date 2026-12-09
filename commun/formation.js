/* =====================================================================
   F1 – PARCOURS JUNIOR (formation, entraînement ludique) — moteur commun
   ---------------------------------------------------------------------
   But : apprendre et garder les bases (unités, ordres de grandeur, formules
   simples, lecture des normes) avant de travailler avec l'IA, et s'entraîner
   à VÉRIFIER un résultat produit par une IA ou un logiciel (anti-« deskilling »).
   Pistes : socle commun, fluides (tuyauterie, process), structure, EIA
   (électricité, instrumentation, automatisme).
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
  const nf = (x, d = 2) => (typeof x === "number" && isFinite(x)) ? x.toLocaleString("fr-FR", { minimumFractionDigits: 0, maximumFractionDigits: d }) : "—";
  const rd = (x, d) => Math.round(x * 10 ** d) / 10 ** d;
  const PI = Math.PI, G = 9.81, E_ACIER = 210000, ALPHA = 12e-6, RHO_EAU = 1000, RHO_ACIER = 7850;

  /* ---------- petites bases (valeurs reprises des bases du site ; recoupées dans les tests du manuel) ---------- */
  // tubes ASME B36.10M, schedule 40 (= STD jusqu'au DN 250) : [DN, diamètre extérieur (mm), épaisseur (mm)] — commun/data/tuyauterie.js
  const TUBES = [[50, 60.3, 3.91], [80, 88.9, 5.49], [100, 114.3, 6.02], [150, 168.3, 7.11], [200, 219.1, 8.18]];
  // profilés : [nom, masse (kg/m), I_y (cm⁴), W_el,y (cm³)] — commun/data/profils.js
  const PROFILS_F = [["IPE 160", 15.8, 869.3, 108.7], ["IPE 200", 22.4, 1943, 194.3], ["IPE 240", 30.7, 3892, 324.3], ["IPE 300", 42.2, 8356, 557.1],
    ["HEA 160", 30.4, 1673, 220.1], ["HEA 200", 42.3, 3692, 388.6], ["HEA 240", 60.3, 7763, 675.1]];
  const di = (t) => t[1] - 2 * t[2];                                       // diamètre intérieur (mm)

  /* ---------- pistes et niveaux ---------- */
  const PISTES = [
    { id: "socle", nom: "Socle commun", ic: "🧭", sous: "Unités, ordres de grandeur, lecture des Eurocodes, réflexe de vérification", fiche: "verifier" },
    { id: "fluides", nom: "Fluides", ic: "💧", sous: "Tuyauterie et process : volumes, pressions, débits, dilatation, supports", fiche: "supportage", outil: "portee-tuyauterie/" },
    { id: "structure", nom: "Structure", ic: "🏗️", sous: "Charges, combinaisons, poutres, contraintes, flèches, escaliers", fiche: "combinaisons", outil: "poutre/" },
    { id: "eia", nom: "EIA", ic: "⚡", sous: "Électricité, instrumentation, automatisme : Ohm, puissances, 4–20 mA, IP, ATEX", fiche: "eia" },
  ];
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
      const L = r.pas(20, 100, 10), S = r.choix([1.5, 2.5, 4, 6]), I = r.choix([6, 10, 16, 20]), rho = 0.0225, rep = 2 * rho * L * I / S;
      return { q: `Circuit monophasé 230 V, câble cuivre de <b>${nf(L)} m</b> (longueur simple), section <b>${nf(S, 1)} mm²</b>, courant <b>${nf(I)} A</b>, charge résistive. Chute de tension ΔU en <b>V</b> ? (ρ = 0,0225 Ω·mm²/m ; réactance négligée)`,
        type: "num", rep, unite: "V", tol: 0.02, indice: "Monophasé : le courant fait l'aller ET le retour : ΔU = 2·ρ·L·I/S.",
        expl: `ΔU = 2 × 0,0225 × ${nf(L)} × ${nf(I)} / ${nf(S, 1)} = <b>${nf(rep, 2)} V</b>, soit ${nf(rep / 230 * 100, 1)} % de 230 V (limites usuelles : 3 % éclairage, 5 % autres usages – à vérifier sur la NF C 15-100 §525 selon l'alimentation).`,
        ref: "NF C 15-100 §525 et guide UTE C 15-105 (méthode de calcul des chutes de tension, ρ du cuivre en service = 0,0225 Ω·mm²/m) – valeurs à vérifier sur le texte." }; } },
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
      const L = r.pas(30, 100, 10), S = r.choix([2.5, 4, 6]), I = r.choix([10, 16, 20]), ok = 2 * 0.0225 * L * I / S;
      const V = [{ cle: "ok", lib: OK, val: `${nf(ok, 2)} V`, calc: `ΔU = 2 × 0,0225 × ${nf(L)} × ${nf(I)} / ${nf(S, 1)}` },
        { cle: "aller", lib: "✘ Faux : aller-retour oublié (L au lieu de 2L)", val: `${nf(ok / 2, 2)} V`, calc: `ΔU = 0,0225 × ${nf(L)} × ${nf(I)} / ${nf(S, 1)}` },
        { cle: "m2", lib: "✘ Faux : section en m² au lieu de mm² (résultat absurde)", val: `${nf(ok * 1e6, 0)} V`, calc: `ΔU = 2 × 0,0225 × ${nf(L)} × ${nf(I)} / ${nf(S / 1e6, 7)}` }];
      return { ...ia(r, V, `Question : « chute de tension en monophasé, cuivre, <b>${nf(L)} m</b>, <b>${nf(S, 1)} mm²</b>, <b>${nf(I)} A</b> ? » (ρ = 0,0225 Ω·mm²/m)`),
        indice: "Le courant fait l'aller et le retour.", expl: `Valeur juste : <b>${nf(ok, 2)} V</b> (${nf(ok / 230 * 100, 1)} % de 230 V).`, ref: "Guide UTE C 15-105 (à vérifier sur le texte)." }; } },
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
  const etatVide = () => ({ xp: 0, boites: {}, meilleur: {}, jours: [], hist: [], badges: {}, metier: "" });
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
  const permisIA = (etat) => valide(etat, "socle", 3) && ["fluides", "structure", "eia"].some((p) => valide(etat, p, 3));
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
    if (b === "permis") return "🎓 Permis IA : bases validées (socle + un métier au niveau « Vérifier l'IA »)";
    if (b === "assidu") return "🔥 Assidu : 5 jours d'entraînement d'affilée";
    const [t, k] = b.split(":"), [p, n] = k.split("-"), P = PISTES.find((x) => x.id === p) || { nom: p, ic: "" }, N = NIVEAUX[+n - 1] || { nom: n };
    return t === "niv" ? `${P.ic} ${P.nom} – niveau ${n} « ${N.nom} » validé` : `⭐ Sans faute : ${P.nom} – niveau ${n}`;
  }

  return { PISTES, NIVEAUX, EXOS, SERIE, SEUIL, TUBES, PROFILS_F, RANGS, rng, nf, instancier, verifier, lireNombre, exos, serie,
    lire, ecrire, effacer, utilisateur, rang, ouvert, valide, permisIA, noterReponse, finSerie, serieJours, etoiles, libBadge, cleNiv, CLE };
})();
if (typeof module !== "undefined") module.exports = FORM;
