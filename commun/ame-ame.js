/* =====================================================================
   BARRE EN U ATTACHÉE ÂME CONTRE ÂME SUR UNE POUTRE EN U (AS2, nœud N-AU, 3.70), objet AMA
   ---------------------------------------------------------------------
   Suspente, potelet ou console en U (UPN, UPE) dont l'âme est boulonnée à plat sur l'âme d'une poutre porteuse en U, les deux barres à 90° :
   boulons non précontraints (catégorie A, NF EN 1993-1-8 §3.4.1), un plan de cisaillement. Ni platine ni soudure.

   Repère de la barre attachée : x le long de la barre, du bout vers la barre courante ; y en travers de son âme ; origine au centre du groupe de boulons.
   Efforts de la combinaison, donnés au centre de gravité de la barre attachée, au droit du centre du groupe :
     NEd (N > 0 : traction de la barre, qui la tire hors de l'attache), VEd (dans le plan des âmes, perpendiculaire à la barre),
     MEd (moment dans le plan des âmes), FyEd (perpendiculaire aux âmes, > 0 : la barre est tirée hors de l'âme de la poutre).

   Dans le plan des âmes : répartition polaire élastique autour du centre du groupe (I_p = Σ(x² + y²)) ; cisaillement du boulon (Tab. 3.4) ;
     pression diamétrale sur chacune des deux âmes selon le sens de l'effort (pince en bout de la barre attachée seulement si le boulon pousse vers le bout ;
     les semelles ne sont pas des bords libres), effort oblique : interaction quadratique des composantes (recommandations CNC2M N0175 §2.1 (5)).
   Hors du plan des âmes (méthode FIP, 3.70) : l'effort de la barre passe par son centre de gravité, à la distance y_s du plan de joint (dos de l'âme) :
     il donne les moments N·y_s et V·y_s, qui tendent les boulons même sans effort perpendiculaire aux âmes (recouvrement simple, excentré).
     Deux modèles en plaques (moteur CBFEM d'AN1), comme pour la poutre en U sur poteau en U (3.69) :
       A – âme de la barre attachée : plaque encastrée sur ses deux semelles (corps indéformable), appuyée sur l'âme de la poutre supposée indéformable ;
       B – âme de la poutre porteuse : plaque encastrée sur ses deux semelles, appuyée sur l'âme de la barre attachée supposée indéformable.
     Traction de calcul de chaque boulon = enveloppe des deux modèles × K_MOD (1,10, coefficient de modèle FIP des assemblages de U, validé le 10/12/2026) ;
     déformation plastique des deux âmes ≤ 5 % (NF EN 1993-1-5 annexe C).
   Boulon : traction (Tab. 3.4), poinçonnement de l'âme la plus mince, interaction traction – cisaillement.
   Barre attachée tendue : section nette de l'âme seule (les semelles ne sont pas attachées : choix FIP prudent : NF EN 1993-1-1 §6.2.3 (5) et NF EN 1993-1-8 §3.10.3 (1) demandent de tenir compte d'une attache non symétrique sans donner de règle pour ce cas), cisaillement de bloc (3.9).
   Rigidité (indicative) : composantes k_11 et k_12 du Tab. 6.11 (ASM.rigAttache), recouvrement simple.
   Non vérifiés ici : la poutre porteuse et la barre attachée (flexion, cisaillement, torsion : les efforts ne passent pas par les centres de cisaillement des U),
   le voilement des âmes. Prédimensionnement – non valable pour exécution.
   ===================================================================== */
const AMA = (() => {
  const E = 210000, K_MOD = 1.10, CACHE = new Map();
  const estU = (p) => !!p && /^UP/.test(p.f || "");
  const taux = (Ed, Rd) => (Rd > 0 ? Ed / Rd : Ed > 0 ? Infinity : 0);
  /* distance du dos de l'âme au centre de gravité d'un U (catalogue : ys en cm si présent ; sinon section en trois rectangles) */
  const ysU = (p) => (p.ys > 0 ? p.ys * 10 : (2 * p.b * p.tf * p.b / 2 + (p.h - 2 * p.tf) * p.tw * p.tw / 2) / (2 * p.b * p.tf + (p.h - 2 * p.tf) * p.tw));

  /* o : { poutre (barre attachée, U), support (poutre porteuse, U), nuB, nuS (défaut nuB), boulon, classe, filete (défaut vrai),
           nr (rangées le long de la barre), nc (files en travers), p1, p2, e1 (pince en bout de la barre), dz (centre du groupe par rapport à la mi-hauteur de l'âme de la poutre,
           > 0 vers la barre courante), ys (mm, facultatif), NEd, VEd, MEd (N, N·mm), FyEd (N), sansModele } */
  function geo(o) {
    const pa = o.poutre, ps = o.support;
    if (!pa || !ps) return { err: "profilé de la barre attachée ou de la poutre porteuse manquant." };
    if (!estU(pa) || !estU(ps)) return { err: "attache âme contre âme : la barre attachée et la poutre porteuse doivent être des profilés en U (UPN, UPE)." };
    const nr = Math.max(1, Math.round(o.nr || 0)), nc = Math.max(1, Math.round(o.nc || 0)), p1 = nr > 1 ? +o.p1 || 0 : 0, p2 = nc > 1 ? +o.p2 || 0 : 0, e1 = +o.e1 || 0, dz = +o.dz || 0;
    if (nr * nc < 2) return { err: "au moins deux boulons sont nécessaires (une attache à un seul boulon est un mécanisme)." };
    if ((nr > 1 && !(p1 > 0)) || (nc > 1 && !(p2 > 0)) || !(e1 > 0)) return { err: "entraxes p1, p2 et pince e1 à renseigner (valeurs positives)." };
    const B = ASM.boulon(o.boulon), d0 = B.d0;
    const xs = Array.from({ length: nr }, (_, i) => (i - (nr - 1) / 2) * p1), ys = Array.from({ length: nc }, (_, j) => (j - (nc - 1) / 2) * p2);
    const bl = []; xs.forEach((x, i) => ys.forEach((y, j) => bl.push({ x, y, i, j })));
    const Ip = bl.reduce((a, b) => a + b.x * b.x + b.y * b.y, 0), xBout = -(e1 + (nr - 1) * p1 / 2);
    /* place : boulons entre les congés des deux âmes (rondelle), groupe dans la hauteur de l'âme de la poutre */
    const platA = pa.h / 2 - pa.tf - (pa.r || 0), platS = ps.h / 2 - ps.tf - (ps.r || 0), yMax = (nc - 1) * p2 / 2, xMaxS = Math.max(Math.abs(xs[0] + dz), Math.abs(xs[nr - 1] + dz));
    const jeuA = platA - yMax, jeuS = platS - xMaxS, rond = ASM.dm(o.boulon) / 2 + 2;
    if (jeuA < d0 / 2) return { err: `les boulons sortent de la partie plane de l'âme de la barre attachée (${(2 * platA).toFixed(0)} mm entre les congés) : réduire l'entraxe p2 ou le nombre de files.` };
    if (jeuS < d0 / 2) return { err: `les boulons sortent de la partie plane de l'âme de la poutre porteuse (${(2 * platS).toFixed(0)} mm entre les congés) : réduire l'entraxe p1, le nombre de rangées ou le décalage.` };
    return { pa, ps, nr, nc, p1, p2, e1, dz, xs, ys, bl, Ip, xBout, d0, d: B.d, B, jeuA, jeuS, rond, ysA: o.ys > 0 ? +o.ys : ysU(pa), n: nr * nc };
  }

  /* ---- modèles en plaques : efforts hors du plan des âmes (N, mm) ; T dans l'ordre de G.bl ---- */
  function modeles(o, G, F) {
    const { pa, ps } = G, As = G.B.As, Lb = pa.tw + ps.tw + 8 + 0.75 * G.d, ka = E * As / Lb, fyA = ASM.acier(o.nuB || "S235", pa.tw).fy, fyS = ASM.acier(o.nuS || o.nuB || "S235", ps.tw).fy;
    const Ma = F.N * G.ysA, Mv = F.V * G.ysA;   // moments d'excentrement : N tend les boulons du côté du bout (N > 0), V ceux du côté opposé à son sens
    /* A : âme de la barre attachée, du bout à l_ext au-delà du groupe ; semelles = corps indéformable (deux faces : encastrement) */
    const lExt = Math.max(1.25 * pa.h, 200), xFar = G.xs[G.nr - 1] + lExt, lxA = xFar - G.xBout, xcA = (xFar + G.xBout) / 2, yFA = (pa.h - pa.tf) / 2, kSA = E / ps.tw, hS = ps.h / 2;
    const inA = { plaque: { lx: lxA, ly: pa.h, t: pa.tw, fy: fyA }, A: G.bl.map((b) => ({ x: b.x - xcA, y: b.y })), ka: G.bl.map(() => ka), dw: ASM.dm(o.boulon),
      kc: (x, y) => (Math.abs(x + xcA + G.dz) <= hS ? kSA : 0),
      parois: [{ a: [-lxA / 2, -yFA], b: [lxA / 2, -yFA], t: pa.tf }, { a: [-lxA / 2, yFA], b: [lxA / 2, yFA], t: pa.tf }],
      comb: { N: F.Fy, Mx: -Mv, My: Ma + F.Fy * xcA } };
    /* B : âme de la poutre porteuse (x_B = y le long de la poutre, y_B = x + dz en travers de son âme) ; appui sur l'emprise de la barre attachée */
    const lExtS = Math.max(1.25 * ps.h, 200), lxB = pa.h + 2 * lExtS, yFS = (ps.h - ps.tf) / 2, kSB = E / pa.tw, hA = pa.h / 2;
    const inB = { plaque: { lx: lxB, ly: ps.h, t: ps.tw, fy: fyS }, A: G.bl.map((b) => ({ x: b.y, y: b.x + G.dz })), ka: G.bl.map(() => ka), dw: ASM.dm(o.boulon),
      kc: (x, y) => (Math.abs(x) <= hA && y >= G.xBout + G.dz ? kSB : 0),
      parois: [{ a: [-lxB / 2, -yFS], b: [lxB / 2, -yFS], t: ps.tf }, { a: [-lxB / 2, yFS], b: [lxB / 2, yFS], t: ps.tf }],
      comb: { N: F.Fy, Mx: -Ma + F.Fy * G.dz, My: Mv } };
    const lancer = (inp, nom) => { const cle = nom + JSON.stringify([inp.plaque, inp.A, inp.ka[0], inp.parois, inp.comb, G.dz, G.xBout, pa.h, ps.h, pa.tw, ps.tw]); let r = CACHE.get(cle); if (!r) { r = CBFEM.calculer(inp); if (CACHE.size > 60) CACHE.clear(); CACHE.set(cle, r); } return r; };
    const RA = lancer(inA, "A"), RB = lancer(inB, "B");
    const TA = Array.from(RA.T), TB = Array.from(RB.T), T0 = TA.map((t, i) => Math.max(t, TB[i]));
    return { Lb, ka, Ma, Mv, TA, TB, T0, T: T0.map((t) => t * K_MOD), kMod: K_MOD, eplA: RA.eplMax, eplB: RB.eplMax, conv: RA.conv && RB.conv, A: { F: RA, inp: inA, xc: xcA }, B: { F: RB, inp: inB } };
  }

  function calculer(o) {
    const G = geo(o); if (G.err) return { err: G.err };
    const { pa, ps, nr, nc, p1, p2, e1, d0, d, n } = G, cl = ASM.classe(o.classe), fub = cl.fub, gM0 = ASM.GAMMA.M0, gM2 = ASM.GAMMA.M2;
    const nuB = o.nuB || "S235", nuS = o.nuS || nuB, filete = o.filete !== false, FvRd = ASM.FvRd(o.boulon, o.classe, filete), FtRd = ASM.FtRd(o.boulon, o.classe);
    const acA = ASM.acier(nuB, pa.tw), acS = ASM.acier(nuS, ps.tw), tMin = Math.min(pa.tw, ps.tw), fuMin = pa.tw <= ps.tw ? acA.fu : acS.fu, BpRd = ASM.BpRd(ASM.dm(o.boulon), tMin, fuMin);
    const N = o.NEd || 0, V = o.VEd || 0, M = o.MEd || 0, Fy = o.FyEd || 0;
    const alertes = [], info = [], dispo = [], lignes = [], T = {};
    const ligne = (cle, nom, ref, Ed, Rd, un) => { const u = taux(Ed, Rd); T[cle] = u; lignes.push({ cle, n: nom, ref, Ed, Rd, u, un: un || "N" }); return u; };

    /* ---- dans le plan des âmes : part de chaque boulon (effort appliqué à la barre attachée) ---- */
    const INF = Infinity, lim = (fu) => Math.min(fub / fu, 1);
    /* pression diamétrale sur l'âme de la barre attachée : le boulon pousse l'âme dans le sens opposé à la part d'effort (−fx, −fy) */
    const fbA = (b, fx, fy) => { const versBout = -fx < 0, ax = Math.min(versBout ? (b.i === 0 ? e1 / (3 * d0) : p1 / (3 * d0) - 0.25) : (b.i < nr - 1 ? p1 / (3 * d0) - 0.25 : INF), lim(acA.fu));
      const k1x = Math.min(nc > 1 ? 1.4 * p2 / d0 - 1.7 : INF, 2.5), ay = Math.min(nc > 1 ? p2 / (3 * d0) - 0.25 : INF, lim(acA.fu)), k1y = Math.min(b.i === 0 ? 2.8 * e1 / d0 - 1.7 : INF, nr > 1 ? 1.4 * p1 / d0 - 1.7 : INF, 2.5);
      return { x: Math.max(0, k1x) * Math.max(0, ax) * acA.fu * d * pa.tw / gM2, y: Math.max(0, k1y) * Math.max(0, ay) * acA.fu * d * pa.tw / gM2 }; };
    /* âme de la poutre porteuse : pas de bord libre (semelles de part et d'autre, âme continue) */
    const fbS = () => { const ax = Math.min(nr > 1 ? p1 / (3 * d0) - 0.25 : INF, lim(acS.fu)), k1x = Math.min(nc > 1 ? 1.4 * p2 / d0 - 1.7 : INF, 2.5), ay = Math.min(nc > 1 ? p2 / (3 * d0) - 0.25 : INF, lim(acS.fu)), k1y = Math.min(nr > 1 ? 1.4 * p1 / d0 - 1.7 : INF, 2.5);
      return { x: Math.max(0, k1x) * Math.max(0, ax) * acS.fu * d * ps.tw / gM2, y: Math.max(0, k1y) * Math.max(0, ay) * acS.fu * d * ps.tw / gM2 }; };
    const RS = fbS();
    const boulons = G.bl.map((b) => { const fx = N / n - (G.Ip > 0 ? M * b.y / G.Ip : 0), fy = V / n + (G.Ip > 0 ? M * b.x / G.Ip : 0), Fv = Math.hypot(fx, fy), RA = fbA(b, fx, fy);
      const uBa = Math.hypot(fx / RA.x, fy / RA.y), uBs = Math.hypot(fx / RS.x, fy / RS.y);
      return { ...b, fx, fy, Fv, FbA: RA, FbS: RS, uV: taux(Fv, FvRd), uBa, uBs, Ft: 0, uT: 0, uVT: 0 }; });
    const mx = (k) => boulons.reduce((a, b) => (b[k] > a[k] ? b : a), boulons[0]);
    const bV = mx("Fv"), bBa = mx("uBa"), bBs = mx("uBs");
    ligne("cis", `Cisaillement du boulon le plus chargé (${n} boulons, un plan de cisaillement${filete ? ", partie filetée" : ""})`, "NF EN 1993-1-8 Tab. 3.4 ; répartition polaire autour du centre du groupe", bV.Fv, FvRd);
    T.pdA = bBa.uBa; lignes.push({ cle: "pdA", n: "Pression diamétrale sur l'âme de la barre attachée (effort oblique)", ref: "Tab. 3.4 ; pince en bout si le boulon pousse vers le bout ; interaction des composantes, recommandations CNC2M N0175 §2.1 (5)", Ed: bBa.Fv, Rd: bBa.uBa > 0 ? bBa.Fv / bBa.uBa : Math.min(bBa.FbA.x, bBa.FbA.y), u: T.pdA, un: "N" });
    T.pdS = bBs.uBs; lignes.push({ cle: "pdS", n: "Pression diamétrale sur l'âme de la poutre porteuse (effort oblique)", ref: "Tab. 3.4 ; pas de bord libre (semelles, âme continue) ; interaction des composantes, CNC2M §2.1 (5)", Ed: bBs.Fv, Rd: bBs.uBs > 0 ? bBs.Fv / bBs.uBs : Math.min(RS.x, RS.y), u: T.pdS, un: "N" });

    /* ---- hors du plan des âmes : modèles en plaques ---- */
    let mod = null;
    const hors = Math.abs(Fy) > 1 || Math.abs(N) > 1 || Math.abs(V) > 1;
    if (hors && !o.sansModele && typeof CBFEM !== "undefined") {
      mod = modeles(o, G, { N, V, Fy });
      if (!mod.conv) return { err: "modèle en plaques des âmes : pas de convergence (âme trop mince pour l'effort perpendiculaire ou l'excentrement : ruine plastique). Réduire l'effort, rapprocher les boulons des semelles ou choisir un profilé à âme plus épaisse.", geo: G };
      boulons.forEach((b, k) => { b.Ft = mod.T[k]; b.FtA = mod.TA[k]; b.FtB = mod.TB[k]; b.uT = taux(b.Ft, Math.min(FtRd, BpRd)); b.uVT = ASM.interactionVT(b.Fv, FvRd, b.Ft, FtRd); });
      const bT = mx("Ft"), bI = mx("uVT");
      ligne("tr", `Traction du boulon le plus tendu (enveloppe des deux modèles en plaques × ${String(K_MOD.toFixed(2)).replace(".", ",")})`, "Tab. 3.4 ; effet de levier et excentrement y_s compris ; coefficient de modèle FIP, validé le 10/12/2026", bT.Ft, FtRd);
      ligne("poin", "Poinçonnement de l'âme la plus mince sous la tête du boulon", "Tab. 3.4 : B_p,Rd = 0,6·π·d_m·t·f_u/γ_M2", bT.Ft, BpRd);
      T.vt = bI.uVT; lignes.push({ cle: "vt", n: "Interaction traction – cisaillement du boulon le plus sollicité", ref: "Tab. 3.4 : F_v,Ed/F_v,Rd + F_t,Ed/(1,4·F_t,Rd) ≤ 1", Ed: bI.uVT, Rd: 1, u: bI.uVT, un: "" });
      T.eplA = mod.eplA / 0.05; lignes.push({ cle: "eplA", n: "Déformation plastique de l'âme de la barre attachée (modèle en plaques)", ref: "NF EN 1993-1-5 annexe C : limite de 5 % ; âme encastrée sur ses semelles, appuyée sur l'âme de la poutre", Ed: mod.eplA * 100, Rd: 5, u: T.eplA, un: "%" });
      T.eplB = mod.eplB / 0.05; lignes.push({ cle: "eplB", n: "Déformation plastique de l'âme de la poutre porteuse (modèle en plaques)", ref: "NF EN 1993-1-5 annexe C : limite de 5 % ; âme encastrée sur ses semelles, appuyée sur l'âme de la barre attachée", Ed: mod.eplB * 100, Rd: 5, u: T.eplB, un: "%" });
      info.push(`Efforts hors du plan des âmes : l'effort de la barre attachée passe par son centre de gravité, à y_s = ${G.ysA.toFixed(1).replace(".", ",")} mm du plan de joint ; moments d'excentrement N·y_s et V·y_s repris par la traction des boulons et l'appui des âmes (deux modèles en plaques, enveloppe).`);
    } else if (hors && !o.sansModele) alertes.push("Modèle en plaques indisponible : traction des boulons (excentrement du recouvrement, effort perpendiculaire aux âmes) non vérifiée.");

    /* ---- barre attachée tendue : section nette de l'âme, cisaillement de bloc ---- */
    if (N > 0) {
      const hw = pa.h - 2 * pa.tf, Anet = pa.tw * (hw - nc * d0), NuRd = 0.9 * Anet * acA.fu / gM2;
      ligne("net", "Barre attachée tendue : section nette de l'âme", "NF EN 1993-1-1 §6.2.3 : 0,9·A_net·f_u/γ_M2 ; seule l'âme, attachée, est comptée (choix FIP prudent ; §6.2.3 (5) et NF EN 1993-1-8 §3.10.3 (1))", N, NuRd);
      if (nc > 1) { const Ant = pa.tw * (nc - 1) * (p2 - d0), Anv = 2 * pa.tw * Math.max(0, e1 + (nr - 1) * p1 - (nr - 0.5) * d0);
        ligne("bloc", "Barre attachée tendue : cisaillement de bloc de l'âme", "NF EN 1993-1-8 §3.10.2 (3.9) : f_u·A_nt/γ_M2 + f_y·A_nv/(√3·γ_M0)", N, ASM.bloc({ fu: acA.fu, fy: acA.fy, Ant, Anv })); }
    }

    /* ---- dispositions constructives (Tab. 3.3) ---- */
    const D3 = ASM.dispositions({ e1, e2: 99, p1: nr > 1 ? p1 : 99, p2: nc > 1 ? p2 : 99, d0, t: tMin, n: nr, nr: nc });
    if (nc > 1 && p2 > Math.min(14 * tMin, 200)) D3.maxi.push(`p<sub>2</sub> &gt; min(14t ; 200) = ${Math.min(14 * tMin, 200).toFixed(0)} mm`);
    dispo.push({ grp: "Boulons des deux âmes", ...D3 });
    if (G.jeuA < G.rond) alertes.push(`Boulons proches des congés de la barre attachée (${G.jeuA.toFixed(0)} mm entre l'axe du boulon et le congé) : place insuffisante pour la rondelle et la clé.`);
    if (G.jeuS < G.rond) alertes.push(`Boulons proches des congés de la poutre porteuse (${G.jeuS.toFixed(0)} mm entre l'axe du boulon et le congé) : place insuffisante pour la rondelle et la clé.`);
    if (nr === 1 || nc === 1) info.push("Une seule " + (nr === 1 ? "rangée" : "file") + " de boulons : le moment dans le plan des âmes n'est repris que par le couple des efforts de cette ligne de boulons ; autour de cette ligne, les moments d'excentrement ne sont repris que par l'appui des âmes (effet de levier, modèles en plaques).");
    info.push("Recouvrement simple de deux profilés en U : hors du domaine des méthodes de composantes (NF EN 1993-1-8 §6.2, profilés en I ou H). Méthode FIP qualifiée sur une note de comparaison (manuel) : prédimensionnement.");
    info.push("Non vérifiés ici : la flexion, le cisaillement et la torsion de la poutre porteuse et de la barre attachée (les efforts ne passent pas par les centres de cisaillement des U), le voilement des âmes.");

    /* ---- rigidité (indicative) : composantes du Tab. 6.11, recouvrement simple ---- */
    const rg = ASM.rigAttache({ d, d0, n, fub, plans: 1, excentre: true, plats: [{ t: pa.tw, e: e1, p: p1, fu: acA.fu }, { t: ps.tw, e: 1e9, p: p1, fu: acS.fu }] });
    const rig = { ...rg, Sj: G.Ip > 0 ? rg.K / n * G.Ip : 0, SjPr: G.Ip > 0 ? rg.Kpr / n * G.Ip : 0 };

    const uMax = Math.max(0, ...Object.values(T).filter((v) => !isNaN(v)));
    return { geo: G, taux: T, uMax, lignes, alertes, info, dispo, boulons, mod, rig, FvRd, FtRd, BpRd, d0, d, n, Ip: G.Ip, ysA: G.ysA, kMod: K_MOD };
  }

  return { calculer, geo, estU, ysU, K_MOD };
})();
if (typeof module !== "undefined") module.exports = AMA;
