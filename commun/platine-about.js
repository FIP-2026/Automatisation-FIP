/* =====================================================================
   PLATINE D'ABOUT BOULONNÉE POUTRE – POTEAU ET CONTINUITÉ DE POUTRE (phase 4 d'AS2, nœuds N-AP), objet PLAB
   ---------------------------------------------------------------------
   Méthode des composantes de la NF EN 1993-1-8 §6.2 (extraits vérifiés sur le texte : §6.2.4 Tab. 6.2,
   §6.2.6.1 à 6.2.6.8, Tab. 6.3 à 6.6, §6.2.7.2) et annexe nationale (clause 6.2.7.2 (9), répartition
   triangulaire). Assemblage d'une poutre en I ou H sur la semelle d'un poteau en I ou H, deux boulons par
   rangée, platine affleurante ou débordante, raidisseurs de poteau facultatifs, poutre inclinée.
   Une ou deux poutres (β du Tab. 5.4), jarret à semelle sous la poutre, moment des deux signes (géométrie retournée).
   Rigidité : coefficients du Tab. 6.11 (vérifiés sur le texte, §6.3) utilisés pour la répartition élastique des efforts
   entre rangées ; rigidité initiale S_j,ini restituée (continuité de poutre : 3.31 ; poutre – poteau : 3.54 ; valeur prudente en continuité : 3.59). Avec un jarret ou en continuité de poutre, le taux retient aussi la répartition élastique
   (pas de redistribution plastique entre rangées : décision FIP, plus sévère que le moment résistant).
   Continuité de poutre (faîtage, joint de poutre : o.continu) : deux platines d'about identiques boulonnées face à face, sans poteau ; les composantes du poteau
   disparaissent (Tab. 6.10 : k_5 des deux platines et k_10), la rigidité initiale S_j,ini = E·z_eq²·k_eq (6.27, 6.29, 6.31) est restituée ; âme de poteau traversée facultative (o.inter).
   Continuité de poutre en U par deux platines d'about face à face, gousset de débord dans le plan de l'âme (3.68, PLAB.calculerU avec continu).
   Poutre en U sur la semelle d'un poteau en U, une ou deux files de boulons (3.69, PLAB.calculerU : second modèle en plaques, celui de la semelle du poteau ; calculer avec colModele).
   Poutre en U (UPN, UPE) sur la semelle d'un poteau en I ou H (3.66, PLAB.calculerU) : composantes de la norme côté poteau, modèle en plaques de la platine
   (moteur CBFEM d'AN1) côté poutre, la méthode des composantes étant réservée aux profilés en I ou H.
   Unités : N, mm, MPa. Dépend de commun/acier.js et commun/assemblages.js (ASM) ; commun/cbfem.js pour le modèle en plaques (PLAB.ef, PLAB.calculerU).
   ===================================================================== */
const PLAB = (() => {
  const R2 = Math.SQRT2, E = 210000;
  /* coefficient α de la Fig. 6.11 (abaque de la norme, sans formule) : expression analytique des courbes, résolue par dichotomie.
     λ1 = m/(m + e), λ2 = m2/(m + e) ; courbe α : λ1 = λ1,lim + (1 − λ1,lim)·((λ2,lim − λ2)/λ2,lim)^(α/√2) pour λ2 < λ2,lim, λ1 = λ1,lim sinon ;
     λ1,lim = 1,25/(α − 2,75), λ2,lim = α·λ1,lim/2. Contrôlée sur l'abaque : asymptotes des 9 courbes exactes, points relevés sur α = 8, 2π et 4,45 à moins de 0,03 près. */
  function alpha(l1, l2) {
    const lam1 = (a) => { const L1 = 1.25 / (a - 2.75), L2 = a * L1 / 2; return l2 >= L2 ? L1 : L1 + (1 - L1) * Math.pow((L2 - l2) / L2, a / Math.SQRT2); };
    if (l1 >= lam1(4.45)) return 4.45; if (l1 <= lam1(8)) return 8;
    let lo = 4.45, hi = 8; for (let k = 0; k < 60; k++) { const mid = (lo + hi) / 2; if (lam1(mid) > l1) lo = mid; else hi = mid; }
    return (lo + hi) / 2;
  }
  /* tronçon en T tendu (Tab. 6.2, méthode 1, effet de levier présumé) : F_T,1 = 4·M_pl,1/m ; F_T,2 = (2·M_pl,2 + n·ΣF_t)/(m + n) ; F_T,3 = ΣF_t */
  function tronconT(l1, l2, m, n, t, fy, sFt) {
    const M1 = 0.25 * l1 * t * t * fy, M2 = 0.25 * l2 * t * t * fy, F1 = 4 * M1 / m, F2 = (2 * M2 + n * sFt) / (m + n), F3 = sFt, F = Math.min(F1, F2, F3);
    return { F, mode: F === F1 ? 1 : F === F2 ? 2 : 3, F1, F2, F3, l1, l2 };
  }
  /* facteur de réduction ω (Tab. 6.3) pour l'interaction avec le cisaillement du panneau d'âme */
  function omega(beta, beff, twc, Avc) {
    const w1 = 1 / Math.sqrt(1 + 1.3 * (beff * twc / Avc) ** 2), w2 = 1 / Math.sqrt(1 + 5.2 * (beff * twc / Avc) ** 2);
    return beta <= 0.5 ? 1 : beta < 1 ? w1 + 2 * (1 - beta) * (1 - w1) : beta === 1 ? w1 : beta < 2 ? w1 + (beta - 1) * (w2 - w1) : w2;
  }

  /* o = { poutre:{h,b,tw,tf,r,Wply (cm³)}, angle (°), poteau:{h,b,tw,tf,r,Avz (cm²)}, nuB, nuC, nuP,
           platine:{bp, hp, tp, haut (débord au-dessus de la face extérieure de la semelle tendue)}, w (entraxe horizontal),
           rangees:[x…] (mm le long de la platine depuis la face extérieure de la semelle tendue, > 0 vers la semelle comprimée, < 0 en partie débordante),
           boulon, classe, af, aw (gorges semelles / âme), raid:{t, c, ts, a} (raidisseurs du poteau : zone tendue, zone comprimée),
           beta (1 : une poutre ; 0 : deux poutres équilibrées ; 2 : moments opposés – Tab. 5.4), MEd (N·mm, > 0 : semelle supérieure tendue), VEd (N), kwc,
           jarret:{h (hauteur sous la poutre au droit de la platine), l (longueur), b, tf, tw} : jarret à semelle sous la poutre (zone comprimée),
           continu (vrai : continuité de poutre par deux platines d'about identiques, sans poteau ; poteau, raid et beta sans objet), inter (épaisseur d'une âme de poteau traversée entre les deux platines),
           Lb (facultatif : longueur d'allongement des boulons imposée, pour un recoupement ; par défaut épaisseurs serrées + 8 mm + 0,75·d),
           sansPlatine (3.66, usage interne de calculerU : composantes de la platine d'about et de l'âme de la poutre ignorées, k_5 infini ; restent les composantes du poteau,
           la zone comprimée, les boulons et les soudures) } */
  function calculer(o) {
    if ((o.MEd || 0) < 0) return inverse(o);
    const sansP = !!o.sansPlatine;                                                         // poutre en U (calculerU) : composantes de la platine ignorées ; en continuité (3.68) il ne reste que la semelle comprimée de la poutre
    const cont = !!o.continu, pb = o.poutre, pc = cont ? null : o.poteau, pl = o.platine, cosA = Math.cos((o.angle || 0) * Math.PI / 180), gM0 = ASM.GAMMA.M0, gM1 = ASM.GAMMA.M1;
    const colM = !cont && !!o.colModele;                                                    // poteau en U (3.69, calculerU) : composantes du poteau remplacées par le modèle en plaques de sa semelle ; restent le panneau d'âme (6.7) et la zone comprimée de la poutre
    const hb = pb.h / cosA, tfb = pb.tf / cosA, J = o.jarret && o.jarret.h > 0 ? o.jarret : null, phiJ = J ? Math.atan2(J.h, Math.max(J.l, 1)) : 0, tfj = J ? J.tf / Math.cos(phiJ) : 0, hTot = hb + (J ? J.h : 0);
    const zc = J ? hTot - tfj / 2 : hb - tfb / 2;                                          // hauteurs mesurées le long de la platine ; centre de compression à mi-épaisseur de la semelle comprimée (de la poutre, ou du jarret)
    const acB = ASM.acier(o.nuB || "S235", pb.tf), acP = ASM.acier(o.nuP || o.nuB || "S235", pl.tp), acC = cont ? acP : ASM.acier(o.nuC || o.nuB || "S235", pc.tf);
    const Bt = ASM.boulon(o.boulon), FtRd = ASM.FtRd(o.boulon, o.classe), sFt = 2 * FtRd, d0 = Bt.d0, raid = cont ? {} : o.raid || {}, beta = cont ? 0 : o.beta ?? 1, inter = cont ? Math.max(0, o.inter || 0) : 0, af = o.af || 0, aw = o.aw || 0, w = o.w;
    const ep = (pl.bp - w) / 2, ec = cont ? ep : (pc.b - w) / 2, emin = Math.min(ep, ec), mp = (w - pb.tw) / 2 - 0.8 * aw * R2, mc = cont ? mp : (w - pc.tw) / 2 - 0.8 * pc.r, Avc = cont ? 0 : colM && !(pc.Avz > 0) ? pc.A * 100 - 2 * pc.b * pc.tf + (pc.tw + pc.r) * pc.tf : pc.Avz * 100;   // continuité : la pièce en vis-à-vis est la platine identique
    const alertes = [], info = [];
    if ((mp <= 0 && !sansP) || (!cont && !colM && mc <= 0)) return { err: "Entraxe horizontal w trop faible : les boulons tombent dans le congé ou la soudure d'âme (m ≤ 0)." };
    // rangées tendues, de la plus éloignée du centre de compression à la plus proche
    const X = [...o.rangees].sort((a, b) => a - b), iInt1 = X.findIndex((x) => x > tfb);
    const dansSemelle = (x) => (x >= 0 && x <= tfb) || (J && x >= hb - tfb && x <= hb) || x >= hTot - (J ? tfj : tfb);   // rangée dans une semelle ou au-delà de la semelle comprimée : non comptée en traction
    const rows = X.map((x, k) => ({ x, k, h: zc - x, type: x < 0 ? "deb" : k === iInt1 ? "int1" : "int", jar: !!J && x > hb })).filter((r) => r.h > 0 && !dansSemelle(r.x));
    if (!rows.length) return { err: "Aucune rangée de boulons tendue." };
    const pas = (i, j) => Math.abs(rows[i].x - rows[j].x);
    // ---- longueurs efficaces, rangée isolée ----
    const zRaid = tfb / 2, ts = raid.ts || 0, as = raid.a || 0;                           // raidisseur de la zone tendue : dans l'axe de la semelle tendue
    rows.forEach((r, i) => {
      // platine d'about (Tab. 6.6)
      if (r.type === "deb") { const mx = -r.x - 0.8 * af * R2, ex = pl.haut + r.x; r.P = { m: mx, n: Math.min(ex, 1.25 * mx), mx, ex,
        cp: Math.min(2 * Math.PI * mx, Math.PI * mx + w, Math.PI * mx + 2 * ep), nc: Math.min(4 * mx + 1.25 * ex, ep + 2 * mx + 0.625 * ex, 0.5 * pl.bp, 0.5 * w + 2 * mx + 0.625 * ex) }; if (mx <= 0 || ex <= 0) r.geoKO = true; }
      else if (r.type === "int1") { const m2 = r.x - tfb - 0.8 * af * R2, al = alpha(mp / (mp + ep), m2 / (mp + ep)); r.P = { m: mp, n: Math.min(emin, 1.25 * mp), m2, al, cp: 2 * Math.PI * mp, nc: al * mp }; if (m2 <= 0) r.geoKO = true; }
      else { const m = r.jar ? (w - J.tw) / 2 - 0.8 * aw * R2 : mp; r.P = { m, n: Math.min(emin, 1.25 * m), cp: 2 * Math.PI * m, nc: 4 * m + 1.25 * ep }; if (m <= 0) r.geoKO = true; }
      if (sansP) r.geoKO = false;                                                          // poutre en U : positions des boulons contrôlées par calculerU (distance aux parois)
      if (cont || colM) { r.C = null; return; }
      // semelle du poteau (Tab. 6.4 non raidie ; Tab. 6.5 : rangée adjacente à un raidisseur)
      const adj = raid.t && (r.type === "deb" ? i === rows.findIndex((q) => q.type === "deb" && q.x === Math.max(...rows.filter((z) => z.type === "deb").map((z) => z.x))) : r.type === "int1");
      if (adj) { const m2 = Math.abs(r.x - zRaid) - ts / 2 - 0.8 * as * R2, al = alpha(mc / (mc + ec), Math.max(m2, 0.1) / (mc + ec)); r.C = { m: mc, n: Math.min(emin, 1.25 * mc), m2, al, adj: true, cp: 2 * Math.PI * mc, nc: al * mc }; }
      else r.C = { m: mc, n: Math.min(emin, 1.25 * mc), cp: 2 * Math.PI * mc, nc: 4 * mc + 1.25 * ec };
    });
    if (rows.some((r) => r.geoKO)) return { err: "Rangée de boulons trop proche de la semelle de la poutre ou du bord de la platine (m ≤ 0)." };
    const leff = (S) => ({ l1: Math.min(S.nc, S.cp), l2: S.nc });
    // ---- résistance d'une rangée isolée ----
    const Fmax = sFt;
    rows.forEach((r) => {
      const lp = leff(r.P), lc = cont || colM ? null : leff(r.C);
      r.comp = { plat: sansP ? { F: Infinity, mode: 0, F1: Infinity, F2: Infinity, F3: sFt, l1: 0, l2: 0 } : tronconT(lp.l1, lp.l2, r.P.m, r.P.n, pl.tp, acP.fy / gM0, sFt) };
      if (!cont && !colM) r.comp.sem = tronconT(lc.l1, lc.l2, r.C.m, r.C.n, pc.tf, acC.fy / gM0, sFt);
      if (!cont && !colM && !r.C.adj) r.comp.amePot = omega(beta, lc.l1, pc.tw, Avc) * lc.l1 * pc.tw * acC.fy / gM0;                   // âme du poteau tendue (6.15) ; rangée adjacente à un raidisseur : reprise par le raidisseur
      if (r.type === "int" && !sansP) r.comp.amePou = lp.l1 * (r.jar ? J.tw : pb.tw) * acB.fy / gM0;                           // âme de la poutre (ou du jarret) tendue (6.22)
      r.Find = Math.min(r.comp.plat.F, r.comp.sem ? r.comp.sem.F : Infinity, r.comp.amePot ?? Infinity, r.comp.amePou ?? Infinity);
    });
    // ---- groupes de rangées (côté poteau et côté platine) ----
    const groupable = (i, j, cote) => {                                                                             // pas de groupe à travers la semelle de la poutre (platine) ni à travers un raidisseur (poteau)
      for (let k = i; k < j; k++) { const a = rows[k], b = rows[k + 1]; if ((a.type === "deb") !== (b.type === "deb") && (cote === "P" || raid.t)) return false; if (a.jar !== b.jar && cote === "P") return false; }
      return true; };
    /* part d'une rangée dans un groupe (Tab. 6.4 à 6.6, colonnes « partie d'un groupe ») : av, ap = rangée voisine du groupe avant / après (indice ou −1).
       Rangée intérieure : 2p et p ; rangée d'extrémité : π·m + p et 2m + 0,625e + 0,5p, ou 0,5p + α·m − (2m + 0,625e) pour la première rangée sous une semelle ou un raidisseur. */
    const part = (k, cote, av, ap) => { const S = rows[k][cote], m = S.m, e = cote === "P" ? ep : ec;
      if (av < 0 && ap < 0) return null;
      if (av >= 0 && ap >= 0) { const p = (pas(k, av) + pas(k, ap)) / 2; return { cp: 2 * p, nc: p }; }
      const p = pas(k, ap >= 0 ? ap : av);
      return { cp: Math.PI * m + p, nc: S.al && ap >= 0 ? 0.5 * p + S.al * m - (2 * m + 0.625 * e) : 2 * m + 0.625 * e + 0.5 * p }; };
    const partMax = (k, cote) => part(k, cote, k > 0 && groupable(k - 1, k, cote) ? k - 1 : -1, k < rows.length - 1 && groupable(k, k + 1, cote) ? k + 1 : -1);   // dans le plus grand groupe possible
    /* groupe des rangées i..j contiguës. Deux lectures des tableaux pour un sous-groupe, on garde la plus sévère (3.33) :
       a) le sous-groupe pris seul, ses rangées i et j étant des rangées d'extrémité (lecture littérale) ;
       b) la somme des parts que les rangées ont dans le plus grand groupe possible (une rangée intérieure de ce groupe garde p même en bout de sous-groupe) :
          lecture d'un logiciel du commerce par la méthode des composantes, plus sévère sur la note de comparaison N-CP 1. */
    const groupe = (i, j, cote) => {
      let cpA = 0, ncA = 0, cpB = 0, ncB = 0; const S0 = rows[i][cote];
      for (let k = i; k <= j; k++) { const A = part(k, cote, k > i ? k - 1 : -1, k < j ? k + 1 : -1), B = partMax(k, cote); cpA += A.cp; ncA += A.nc; cpB += B.cp; ncB += B.nc; }
      const cp = Math.min(cpA, cpB), nc = Math.min(ncA, ncB), l1 = Math.min(nc, cp), l2 = nc, n = j - i + 1;
      const T = tronconT(l1, l2, S0.m, S0.n, cote === "P" ? pl.tp : pc.tf, (cote === "P" ? acP.fy : acC.fy) / gM0, n * sFt);
      let F = T.F;
      if (cote === "C") F = Math.min(F, omega(beta, l1, pc.tw, Avc) * l1 * pc.tw * acC.fy / gM0);
      else if (rows.slice(i, j + 1).some((r) => r.type === "int")) F = Math.min(F, l1 * pb.tw * acB.fy / gM0);
      return F;
    };
    // ---- zone comprimée et panneau d'âme ----
    const McRd = pb.Wply * 1000 * acB.fy / gM0;
    const FcFb = J ? J.b * J.tf * ASM.acier(o.nuB || "S235", J.tf).fy / gM0 * Math.cos(phiJ) : McRd / (hb - tfb);   // semelle et âme de poutre comprimées (6.21) ; avec jarret : semelle du jarret seule (composante normale à la platine, prudent)
    let FcWc = Infinity, VwpRd = Infinity, beffC = 0, dwc = 0, lamP = 0, rho = 1, bs = 0;
    if (!cont) {
      const sp = Math.min(2 * pl.tp, pl.tp + Math.max(0, pl.hp - pl.haut - hTot)), kwc = o.kwc ?? 1; beffC = (J ? tfj : tfb) + 2 * R2 * af + 5 * (pc.tf + pc.r) + sp; dwc = pc.h - 2 * (pc.tf + pc.r);
      lamP = 0.932 * Math.sqrt(beffC * dwc * acC.fy / (E * pc.tw * pc.tw)); rho = lamP <= 0.72 ? 1 : (lamP - 0.2) / (lamP * lamP); const om = omega(beta, beffC, pc.tw, Avc);
      FcWc = Math.min(om * kwc * beffC * pc.tw * acC.fy / gM0, om * kwc * rho * beffC * pc.tw * acC.fy / gM1);      // âme du poteau comprimée (6.9)
      bs = Math.max(0, (pc.b - pc.tw) / 2 - pc.r);
      if (raid.c) FcWc += 2 * bs * ts * acC.fy / gM0;                                                               // raidisseurs de la zone comprimée : section ajoutée (simplifié, voilement du raidisseur non vérifié)
      VwpRd = 0.9 * acC.fy * Avc / (Math.sqrt(3) * gM0);                                                           // panneau d'âme (6.7), domaine d/t_w ≤ 69·ε
      if (raid.t && raid.c) { const ds = zc - tfb / 2, MplFc = 0.25 * pc.b * pc.tf * pc.tf * acC.fy, MplSt = 0.25 * (2 * bs) * ts * ts * acC.fy; VwpRd += Math.min(4 * MplFc / ds, (2 * MplFc + 2 * MplSt) / ds); }   // (6.8)
      if (dwc / pc.tw > 69 * Math.sqrt(235 / acC.fy)) alertes.push("Âme du poteau élancée (d/t_w > 69·ε) : résistance du panneau d'âme hors du domaine du §6.2.6.1.");
      if (colM) { FcWc = Infinity; VwpRd = 0.9 * acC.fy * Avc / (Math.sqrt(3) * gM0); }                              // poteau en U : âme et raidisseurs vérifiés par le modèle en plaques ; panneau d'âme (6.7) avec l'aire de cisaillement du U, sans le complément (6.8)
    }
    const Flim = o.sansLimC ? Infinity : Math.min(FcFb, FcWc, !cont && beta > 0 ? VwpRd / beta : Infinity), limite = Flim === FcFb ? (J ? "semelle du jarret comprimée" : "semelle et âme de la poutre comprimées") : Flim === FcWc ? "âme du poteau comprimée" : "panneau d'âme du poteau en cisaillement";
    // ---- assemblage (§6.2.7.2 (6) à (8)) ----
    let cum = 0, parCompression = false;
    rows.forEach((r, j) => {
      let F = r.Find, gouv = F === r.comp.plat.F ? "platine d'about en flexion (mode " + r.comp.plat.mode + ")" : r.comp.sem && F === r.comp.sem.F ? "semelle du poteau en flexion (mode " + r.comp.sem.mode + ")" : F === r.comp.amePot ? "âme du poteau tendue" : "âme de la poutre tendue";
      for (let i = 0; i < j; i++) (sansP ? (cont || colM ? [] : ["C"]) : cont ? ["P"] : ["C", "P"]).forEach((cote) => { if (!groupable(i, j, cote)) return; const Fg = groupe(i, j, cote) - rows.slice(i, j).reduce((s, q) => s + q.F, 0);
        if (Fg < F) { F = Math.max(0, Fg); gouv = "groupe des rangées " + (i + 1) + " à " + (j + 1) + (cote === "C" ? " (poteau)" : " (platine" + (cont ? ", âme de la poutre" : "") + ")"); } });
      if (Flim - cum < F) { F = Math.max(0, Flim - cum); gouv = limite; parCompression = true; }
      r.F = F; r.gouv = gouv; cum += F;
    });
    const moment = (F) => rows.reduce((s, r, k) => s + F[k] * r.h, 0), FA = rows.map((r) => r.F), MA = moment(FA);
    // (9) et annexe nationale : répartition triangulaire dans les rangées centrales (6.26a/NA, 6.26b/NA) ; moment résistant = minimum des répartitions
    const iInt = rows.findIndex((r) => r.type === "int1"), centrales = rows.map((r, k) => k).filter((k) => rows[k].type === "int"), fragile = rows.some((r) => r.F > 1.9 * FtRd);
    const tri = (kx) => rows.map((r, k) => (k > kx && r.type !== "deb" ? Math.min(r.F, rows[kx].F * r.h / rows[kx].h) : r.F));
    let MRd = MA, FR = FA, repartition = "plastique (chaque rangée à sa résistance)";
    const exige = fragile || parCompression || hTot > 600;
    if (exige) { const cand = [];
      if (centrales.length) cand.push(["triangulaire à partir de la première rangée centrale (6.26a/NA)", tri(centrales[0])]);
      if (iInt >= 0) cand.push(["triangulaire à partir de la rangée sous la semelle tendue (6.26b/NA)", tri(iInt)]);
      cand.forEach(([lib, F]) => { const M = moment(F); if (M < MRd - 1e-6) { MRd = M; FR = F; repartition = lib; } }); }
    // ---- boulons : efforts sous M_Ed (répartition élastique linéaire autour du centre de compression, indicative, sans effet de levier) ----
    const MEd = Math.abs(o.MEd || 0), VEd = Math.abs(o.VEd || 0), sh2 = rows.reduce((s, r) => s + r.h * r.h, 0);
    rows.forEach((r, k) => { r.FRd = FR[k]; r.FtEd = MEd * r.h / sh2 / 2; });
    // ---- répartition élastique : efforts des rangées répartis selon leur rigidité (Tab. 6.11, vérifié sur le texte : k_3 = 0,7·b_eff,t,wc·t_wc/d_c – attache boulonnée, raidie ou non ;
    //      k_4 = 0,9·l_eff·t_fc³/m³ ; k_5 = 0,9·l_eff·t_p³/m³ (m = m_x en partie débordante) ; k_10 = 1,6·A_s/L_b ; l_eff : plus petite longueur efficace de la rangée, isolée ou comme partie d'un groupe ;
    //      k_eff,r = 1/Σ(1/k_i), éq. 6.30). L_b : épaisseurs serrées + rondelles et demi-hauteurs de tête et d'écrou prises forfaitairement à 8 mm + 0,75·d.
    //      Continuité de poutre (Tab. 6.10) : k_5 de la platine de gauche, k_5 de la platine de droite (identiques) et k_10.
    //      Taux = effort élastique / résistance de la rangée isolée. Comparable au taux des boulons d'un calcul élasto-plastique en plaques.
    //      Deux répartitions quand le poteau est raidi en zone tendue : k_3 du Tab. 6.11 (formule conservée pour une attache boulonnée raidie) et k_3 = ∞ pour la rangée adjacente au raidisseur
    //      (le raidisseur reprend la traction de l'âme : rangée plus raide, donc plus chargée ; hypothèse FIP recoupée sur les notes de comparaison). On retient, rangée par rangée, la plus sévère.
    const Lb = o.Lb > 0 ? o.Lb : (cont ? 2 * pl.tp + inter : pl.tp + pc.tf) + 8 + 0.75 * Bt.d, k10 = 1.6 * Bt.As / Lb;
    const lGroupe = (k, cote) => { const B = partMax(k, cote); return B ? Math.min(B.cp, B.nc) : Infinity; };       // part de la rangée k dans le groupe qu'elle forme avec ses voisines
    const lRig = (k, cote) => Math.min(leff(rows[k][cote]).l1, lGroupe(k, cote));
    const repartir = (rigide) => { const K = rows.map((r, i) => { const k5 = sansP ? Infinity : 0.9 * lRig(i, "P") * pl.tp ** 3 / r.P.m ** 3;
        if (cont || colM) { r.k = { k5, k10 }; return 1 / (2 / k5 + 1 / k10); }
        const lc = lRig(i, "C"), k4 = 0.9 * lc * pc.tf ** 3 / r.C.m ** 3, k3 = rigide && r.C.adj ? Infinity : 0.7 * lc * pc.tw / dwc;
        if (!rigide) r.k = { k3, k4, k5, k10 };
        return 1 / (1 / k5 + 1 / k4 + 1 / k3 + 1 / k10); }), skh2 = rows.reduce((s2, r, k) => s2 + K[k] * r.h * r.h, 0);
      return { K, F: rows.map((r, k) => MEd * K[k] * r.h / skh2) }; };
    const elN = repartir(false), elR = !cont && !colM && rows.some((r) => r.C.adj) ? repartir(true) : elN;
    rows.forEach((r, k) => { r.kEff = elN.K[k]; r.kEffR = elR.K[k]; r.FElN = elN.F[k]; r.FElR = elR.F[k]; r.FEl = Math.max(elN.F[k], elR.F[k]); r.uEl = r.Find > 0 ? r.FEl / r.Find : Infinity; });
    const uEl = Math.max(...rows.map((r) => r.uEl)), uElN = Math.max(...rows.map((r) => (r.Find > 0 ? r.FElN / r.Find : Infinity)));
    // rigidité en rotation (§6.3.3.1) : z_eq = Σk_eff·h²/Σk_eff·h (6.31), k_eq = Σk_eff·h/z_eq (6.29) ; continuité de poutre : S_j,ini = E·z_eq²·k_eq (6.27 avec μ = 1 et le seul k_eq, Tab. 6.10).
    //      Poutre – poteau (3.54, Tab. 6.10 : k_1, k_2, k_eq ; texte du Tab. 6.11 relu) : S_j,ini = E·z_eq²/(1/k_1 + 1/k_2 + 1/k_eq), avec
    //        k_1 = 0,38·A_vc/(β·z_eq) (panneau d'âme cisaillé ; β = 0, moments égaux et opposés : k_1 hors de la liste du Tab. 6.10) ;
    //        k_2 = 0,7·b_eff,c,wc·t_wc/d_c (âme comprimée), infini avec des raidisseurs en zone comprimée.
    //      Choix FIP (prudent) : des raidisseurs transversaux ne raidissent pas le panneau d'âme en cisaillement, k_1 reste fini. Le Tab. 6.11 écrit « attache raidie : k_1 = ∞ » :
    //      cette lecture littérale est restituée à part (SjLit) quand le poteau est raidi en zones tendue et comprimée ; elle classe « rigide » un nœud que le calcul en plaques
    //      de comparaison trouve semi-rigide (cas N-RG 2 du manuel). Décision à confirmer par l'utilisateur.
    //      Continuité de poutre (3.59) : sur six notes de comparaison en plaques (N-CP 4 à 7, 9 et 10 du manuel), la formule du Tab. 6.10 donne 2,8 à 3,8 fois leur rigidité
    //      et classe « rigide » trois nœuds que les notes trouvent semi-rigides. La valeur de la norme reste restituée (Sj) ; une valeur prudente SjPr = Sj/4 (borne des notes,
    //      arrondie) l'accompagne pour le classement, qui n'est alors jamais moins sévère que les notes. Choix FIP validé par l'utilisateur le 10/12/2026 (« on garde la valeur prudente », 3.61).
    const skh = rows.reduce((s2, r) => s2 + r.kEff * r.h, 0), zeq = rows.reduce((s2, r) => s2 + r.kEff * r.h * r.h, 0) / skh, keq = skh / zeq, mu = MRd > 0 && MEd > 2 / 3 * MRd ? Math.pow(1.5 * Math.min(MEd / MRd, 1), 2.7) : 1;        // rapport de rigidité μ (6.28a/b), ψ = 2,7 pour une platine d'about boulonnée (Tab. 6.8)
    const k1 = cont ? Infinity : beta > 0 ? 0.38 * Avc / (beta * zeq) : Infinity, k2 = cont || colM || raid.c ? Infinity : 0.7 * beffC * pc.tw / dwc, sj = (a, b) => E * zeq * zeq / (1 / a + 1 / b + 1 / keq);
    const rig = { Lb, k10, zeq, keq, mu, k1, k2, Sj: sj(k1, k2), SjLit: !cont && raid.t && raid.c && isFinite(k1) ? sj(Infinity, k2) : null, kNotes: cont ? 4 : null, SjPr: cont ? sj(k1, k2) / 4 : null };   // S_j sous M_Ed = S_j,ini/μ
    // ---- effort tranchant : boulons non tendus à pleine résistance ; boulons d'une rangée tendue réduits par l'interaction traction – cisaillement du Tab. 3.4,
    //      F_v,Rd·(1 − F_t,Ed/(1,4·F_t,Rd)), avec l'effort de traction de la rangée sous M_Ed (le plus grand de la répartition plastique F_tr,Rd·M_Ed/M_j,Rd et de la répartition élastique),
    //      sans descendre sous 0,4/1,4 (boulon à sa pleine résistance en traction : §6.2.2 (2) NOTE). Réduction appliquée aussi à la pression diamétrale (prudent).
    //      Âme de poteau traversée (continuité) : elle reçoit l'effort tranchant des deux poutres, pression diamétrale vérifiée sur la moitié de son épaisseur.
    const fuMin = Math.min(acP.fu, acC.fu), tMin = cont ? (inter > 0 ? Math.min(pl.tp, inter / 2) : pl.tp) : Math.min(pl.tp, pc.tf), FvRd = ASM.FvRd(o.boulon, o.classe, true), toutes = X.map((x) => ({ x }));
    toutes.forEach((b, k) => { const haut = k === 0, bas = k === X.length - 1, e1 = bas ? pl.hp - pl.haut - b.x : Infinity, p1 = Math.min(k > 0 ? b.x - X[k - 1] : Infinity, k < X.length - 1 ? X[k + 1] - b.x : Infinity);
      const Fb = ASM.FbRd({ e1: isFinite(e1) ? e1 : 1e9, p1: isFinite(p1) ? p1 : 1e9, e2: ep, p2: w > 1 ? w : 1e9, d0, d: Bt.d, t: tMin, fu: fuMin, fub: ASM.classe(o.classe).fub, kt: 1 });
      b.FbRd = Math.min(isFinite(e1) ? Fb.vR : Infinity, isFinite(p1) ? Fb.vI : Infinity, Fb.k1r * Math.min(ASM.classe(o.classe).fub / fuMin, 1) * fuMin * Bt.d * tMin / ASM.GAMMA.M2); b.k1 = Fb.k1r; const k0 = rows.findIndex((q) => q.x === b.x), q = k0 < 0 ? null : rows[k0];
      b.FtEd = q ? Math.min(sFt, Math.max(MRd > 0 ? FR[k0] * Math.min(1, MEd / MRd) : 0, q.FEl)) : 0; b.tendu = b.FtEd > 0; b.red = q ? Math.max(0.4 / 1.4, 1 - b.FtEd / (1.4 * sFt)) : 1; b.Fv = Math.min(FvRd, b.FbRd) * b.red; });
    const VRd = toutes.reduce((s, b) => s + 2 * b.Fv, 0);
    // ---- soudures de la poutre sur la platine (§4.5.3.2) : semelle tendue (effort M/(h − t_f)), âme (effort tranchant) ----
    const fw = ASM.limSoudure(o.nuB || "S235"), FflEd = MEd / (zc - tfb / 2), lsem = 2 * pb.b - pb.tw, FwSem = af > 0 ? af * lsem * fw / R2 : 0, lame = 2 * (pb.h - 2 * pb.tf - 2 * pb.r), FwAme = aw > 0 ? aw * lame * fw / Math.sqrt(3) : 0;
    // ---- soudures au droit des rangées tendues (3.49 ; recommandations CNC2M N0175, §4.3.6 (3) et (5)) : la méthode suppose des cordons à pleine résistance (§4.3.1 (1), clause 3 (4) :
    //      a/t ≥ f_y·β_w·γ_M2/(√2·f_u·γ_M0)) ; sinon les cordons qui attachent la section tendue de la rangée (Tab. 12) doivent en reprendre la traction. Rangée extérieure : cordon extérieur de la semelle
    //      (section b·t_f/2). Rangée intérieure : cordon intérieur de la semelle seul (prudent) et cordons d'âme sur p_0 + p_1/2. Rangée centrale : cordons d'âme sur (p_r−1 + p_r)/2 avec la contrainte
    //      ultime réduite par le cisaillement longitudinal de V_Ed, τ// = V_Ed/(2·a_w·(h − 2·t_fb − p_0 − 0,5·p_1)). Traction de la rangée : celle retenue pour les boulons (sous M_Ed). ----
    const awPR = pb.tw * acB.fy / ASM.GAMMA.M0 * R2 / (2 * fw), afPR = pb.tf * acB.fy / ASM.GAMMA.M0 * R2 / (2 * fw), kI = rows.findIndex((q) => q.type !== "deb"), qI = kI < 0 ? null : rows[kI];
    const p0I = qI ? Math.max(0, qI.x - tfb) : 0, p1I = qI && kI < rows.length - 1 ? rows[kI + 1].x - qI.x : 2 * p0I, LV = Math.max(0, hb - 2 * tfb - p0I - 0.5 * p1I), tauV = aw > 0 && LV > 0 ? VEd / (2 * aw * LV) : Infinity;
    const soudTr = rows.map((q, k) => { const F = Math.min(sFt, Math.max(MRd > 0 ? FR[k] * Math.min(1, MEd / MRd) : 0, q.FEl)); if (!(F > 0)) return null;
      const pP = k > 0 ? q.x - rows[k - 1].x : null, pS = k < rows.length - 1 ? rows[k + 1].x - q.x : null; let Fw, lib, plein, l = 0;
      if (q.type === "deb") { Fw = af * pb.b * fw / R2; plein = af >= afPR - 0.05; lib = "rangée extérieure : cordon extérieur de la semelle"; }
      else if (k === kI) { l = p0I + 0.5 * p1I; Fw = (af * Math.max(0, pb.b - pb.tw - 2 * pb.r) + 2 * aw * l) * fw / R2; plein = af >= afPR - 0.05 && aw >= awPR - 0.05; lib = "rangée intérieure : cordon intérieur de la semelle et cordons d'âme"; }
      else { l = ((pP ?? pS ?? 0) + (pS ?? pP ?? 0)) / 2; Fw = 2 * aw * l * Math.sqrt(Math.max(0, fw * fw - 3 * tauV * tauV)) / R2; plein = aw >= awPR - 0.05; lib = "rangée centrale : cordons d'âme"; }
      return { k, x: q.x, type: q.type, F, Fw, l, plein, lib, u: plein ? 0 : Fw > 0 ? F / Fw : Infinity }; }).filter(Boolean);
    const soudTrMax = soudTr.reduce((a, b) => (!a || b.u > a.u ? b : a), null);
    // ---- règles de conception ----
    const tDuct = 0.36 * Bt.d * Math.sqrt(ASM.classe(o.classe).fub / acP.fy), tDuctC = 0.36 * Bt.d * Math.sqrt(ASM.classe(o.classe).fub / acC.fy);   // §6.4.2 (2) b) : la platine ou la semelle du poteau
    if (cont) { if (pl.tp > tDuct) info.push(`Capacité de rotation (§6.4.2 (2), éq. 6.32) : la platine (${pl.tp} mm > ${tDuct.toFixed(1)} mm) ne respecte pas t ≤ 0,36·d·√(f_ub/f_y) : ne pas compter sur une rotule plastique dans l'assemblage.`); }
    else if (pl.tp > tDuct && pc.tf > tDuctC) info.push(`Capacité de rotation (§6.4.2 (2), éq. 6.32) : ni la platine (${pl.tp} mm > ${tDuct.toFixed(1)} mm) ni la semelle du poteau (${pc.tf} mm > ${tDuctC.toFixed(1)} mm) ne respectent t ≤ 0,36·d·√(f_ub/f_y) : ne pas compter sur une rotule plastique dans l'assemblage.`);
    if (fragile && !(sansP && (cont || colM))) info.push("Au moins une rangée dépasse 1,9·F_t,Rd (ruine par les boulons) : répartition triangulaire des rangées centrales examinée (annexe nationale, clause 6.2.7.2 (9)).");
    if (ep < 1.2 * d0) alertes.push(`Pince latérale de la platine e = ${ep} mm < 1,2·d_0 = ${(1.2 * d0).toFixed(0)} mm (Tab. 3.3).`);
    if (w > 1 && w < 2.4 * d0) alertes.push(`Entraxe horizontal w = ${w} mm < 2,4·d_0 = ${(2.4 * d0).toFixed(0)} mm (Tab. 3.3).`);
    for (let k = 1; k < X.length; k++) if (X[k] - X[k - 1] < 2.2 * d0 && !(X[k - 1] < 0 && X[k] > 0)) alertes.push(`Entraxe vertical ${(X[k] - X[k - 1]).toFixed(0)} mm < 2,2·d_0 = ${(2.2 * d0).toFixed(0)} mm (Tab. 3.3).`);
    const awTendue = MEd > 0 && rows.some((q) => q.type !== "deb" && (q.F > 0 || (sansP && cont)));                 // rangée tendue dans la hauteur de la poutre
    if (awTendue && aw > 0 && aw < awPR - 0.05) alertes.push(`Soudure d'âme en zone tendue : a_w = ${aw} mm < ${awPR.toFixed(1)} mm (${(awPR / pb.tw).toFixed(2)}·t_w), gorge de pleine résistance (recommandations CNC2M, clause 3 (4)) : cordons vérifiés au droit de chaque rangée tendue (CNC2M §4.3.6 ; taux ${((soudTrMax ? soudTrMax.u : 0) * 100).toFixed(0)} %). Porter la gorge à ${(Math.ceil(awPR * 2 - 0.1) / 2).toFixed(1).replace(/\.0$/, "")} mm sur la zone tendue si une rotule plastique est attendue dans la poutre (clause 3 (1)).`);
    if (J) { info.push(`Jarret : centre de compression dans la semelle du jarret (bras de levier ${(zc - (rows[0] ? rows[0].x : 0)).toFixed(0)} mm pour la première rangée) ; résistance de la zone comprimée limitée à la semelle du jarret ; l'âme de la poutre au droit de l'extrémité du jarret est à vérifier en compression transversale (§6.2.6.7 (3)).`);
      if (phiJ > Math.PI / 4 + 1e-9) alertes.push(`Jarret incliné de ${(phiJ * 180 / Math.PI).toFixed(0)}° sur la poutre : la norme limite l'angle à 45° (§6.2.6.7 (2)).`); }
    if (cont) { info.push(sansP ? "Continuité de poutre : deux platines d'about identiques boulonnées face à face ; même moment de part et d'autre." : "Continuité de poutre : deux platines d'about identiques boulonnées face à face ; même moment de part et d'autre ; composantes du poteau sans objet (Tab. 6.10 : platines en flexion et boulons tendus).");
      if (inter > 0) info.push(`Âme de poteau traversée (${inter} mm) : comptée dans la longueur de serrage des boulons ; pression diamétrale vérifiée sur cette âme pour l'effort tranchant des deux poutres (demi-épaisseur par poutre) ; un déséquilibre de moments entre les deux poutres fléchit l'âme hors de son plan : non couvert.`); }
    if ((o.angle || 0) !== 0) info.push("Poutre inclinée : hauteur et épaisseur de semelle mesurées le long de la platine (h/cos α) ; composante de l'effort normal de la poutre non prise en compte.");
    const elG = !!J || cont;                                                                                        // critère FIP : avec un jarret ou en continuité de poutre, le taux retient aussi la répartition élastique (le moment résistant seul y est moins sévère qu'un calcul en plaques sur les cas de comparaison)
    if (elG && !sansP) info.push((J ? "Jarret" : "Continuité de poutre") + " : le taux retient aussi la répartition élastique des efforts entre rangées (rangée la plus sollicitée, sans redistribution plastique), qui peut être plus sévère que le moment résistant du §6.2.7.2 (critère FIP).");
    else if (uEl > 1 && MRd > 0 && MEd / MRd <= 1) info.push(`Répartition élastique : la rangée la plus sollicitée atteint ${(uEl * 100).toFixed(0)} % de sa résistance ; le moment résistant suppose une redistribution plastique vers les autres rangées (admise par le §6.2.7.2).`);
    const taux = { el: uEl, elTab: uElN, M: MRd > 0 ? MEd / MRd : Infinity, V: VRd > 0 ? VEd / VRd : Infinity, soudSem: FwSem > 0 ? FflEd / FwSem : (FflEd > 0 ? Infinity : 0), soudAme: FwAme > 0 ? VEd / FwAme : (VEd > 0 ? Infinity : 0), soudTr: soudTrMax ? soudTrMax.u : 0 };
    return { continu: cont, inter, rig, rows, MRd, MA, repartition, exigeTriangulaire: exige, VRd, FtRd, FvRd, boulons: toutes, zc, hb, tfb, hTot, jarret: J ? { phi: phiJ, tfj } : null,
      comp: { FcFb, FcWc, VwpRd, Flim, limite, beffC, rho, lamP, dwc, eps: Math.sqrt(235 / acC.fy), fyC: acC.fy, fyB: acB.fy, fyP: acP.fy, mp, mc, ep, ec, bs }, soud: { FflEd, FwSem, FwAme, awPR, afPR, awTendue, tr: soudTr, trMax: soudTrMax, tauV, LV }, tDuct, tDuctC, taux, elGouverne: elG, uMax: Math.max(taux.M, taux.V, taux.soudSem, taux.soudAme, taux.soudTr, elG ? taux.el : 0), alertes, info };
  }
  /* moment négatif (semelle basse tendue) : même calcul sur la géométrie retournée haut ↔ bas ; les cotes des rangées sont rendues dans le repère d'origine (xInv : cote retournée).
     Avec un jarret (alors en zone tendue) : jarret négligé, rangées repérées depuis la semelle basse de la poutre, celles de la hauteur du jarret traitées comme une partie débordante (prudent). */
  function inverse(o, fn) {
    const hb = o.poutre.h / Math.cos((o.angle || 0) * Math.PI / 180), J = o.jarret && o.jarret.h > 0 ? o.jarret : null, pl = o.platine, raid = o.raid || {};
    const gU = o.u && o.u.gousset ? { ...o.u, gousset: { ...o.u.gousset, haut: !!o.u.gousset.bas, bas: !!o.u.gousset.haut } } : o.u;   // poutre en U : gousset de débord retourné avec la platine
    const r = (fn || calculer)({ ...o, MEd: -o.MEd, jarret: null, u: gU, platine: { ...pl, haut: pl.hp - pl.haut - hb }, rangees: o.rangees.map((x) => hb - x), raid: { ...raid, t: J ? false : raid.c, c: raid.t } });   // continuité : raid sans objet
    if (r.err) return r;
    r.inverse = true; [...r.rows, ...r.boulons, ...(r.parTr || [])].forEach((q) => { q.xInv = q.x; q.x = hb - q.x; });
    if (r.colU && r.colU.ame) { r.colU.ame.xInv = r.colU.ame.x; r.colU.ame.x = hb - r.colU.ame.x; }
    if (r.geoU) { r.geoU = geoU(o); if (r.mod && r.mod.gous) r.mod.gous.forEach((g) => { g.cote = g.cote === "haut" ? "bas" : "haut"; }); }   // poutre en U : géométrie et côté des goussets dans le repère d'origine
    r.info.unshift("Moment négatif : semelle basse de la poutre tendue ; rangées comptées depuis la semelle basse" + (J ? " ; jarret en zone tendue négligé, rangées situées dans sa hauteur traitées comme une partie débordante (prudent)" : "") + ".");
    return r;
  }
  /* POTEAU SOUS POUTRE (tête de poteau, 3.35) : platine de tête soudée au poteau, boulonnée sous la semelle inférieure d'une poutre continue, âme du poteau
     dans le plan de la poutre. Rôles de la norme inversés : le poteau est la barre attachée (platine d'about, rangées repérées le long de la poutre depuis la face
     extérieure de la semelle 1 du poteau), la poutre est la barre support (sa semelle inférieure est le tronçon en T en vis-à-vis, son âme est tendue ou comprimée
     transversalement, raidisseurs facultatifs sous les deux semelles du poteau, panneau d'âme de la poutre en cisaillement).
     Effort normal (N > 0 traction) et moment du poteau (M > 0 tend le côté 1) : équilibre de deux efforts, un par côté, comme pour un pied de poteau (§6.2.8.3, Tab. 6.7,
     texte relu en 3.89 ; transposition FIP à la tête de poteau) ; un côté est tendu (somme des résistances F_tr,Rd des rangées situées de ce côté de l'axe du poteau, répartition du §6.2.7.2 et de l'annexe
     nationale, appliquée au centre de ces résistances) ou comprimé (centre de la semelle du poteau ; résistance min(semelle et âme du poteau comprimées, 6.21 ;
     âme de la poutre en compression transversale, 6.9, raidisseur compris)). Le taux de chaque côté est l'effort sur la résistance ; à excentricité e = M/N constante,
     il vaut M_Ed/M_j,Rd du Tab. 6.7. Panneau d'âme de la poutre : V_wp,Ed = |M|/z + |N|/2 (5.3 transposée, signes cumulés : prudent).
     Soudures du poteau sur la platine : la compression passe par les cordons (contact non compté, prudent) ; longueur utile en compression limitée à la largeur d'appui
     (semelle de la poutre si elle est raidie, largeur efficace du §4.10 (4.6a) sinon, texte relu en 3.89).
     o = { poteau, poutre (profilés), nuP (poteau), nuB (poutre), nuPl (platine), platine:{bp (en travers de la poutre), hp (le long de la poutre), tp, haut (débord côté 1)},
           w, rangees, boulon, classe, af, aw (gorges des semelles et de l'âme du poteau), raid:{ts, a} ou null, NEd (N), MEd (N·mm), VEd (N), Mb (N·mm : moment de la poutre
           sur l'appui, pour k_wc), Lb } */
  function tete(o) {
    const pc = o.poteau, pb = o.poutre, h = pc.h, zC = (h - pc.tf) / 2;
    const acB = ASM.acier(o.nuB || "S235", pb.tf), sigCom = Math.abs(o.Mb || 0) * (pb.h / 2 - pb.tf - pb.r) / (pb.Iy * 1e4);
    const kwc = sigCom <= 0.7 * acB.fy ? 1 : Math.max(0, 1.7 - sigCom / acB.fy);                                          // §6.2.6.2 (2) : contrainte de compression longitudinale de l'âme de la poutre
    const base = { poutre: pc, poteau: pb, nuB: o.nuP, nuC: o.nuB, nuP: o.nuPl || o.nuP, platine: o.platine, w: o.w, rangees: o.rangees, boulon: o.boulon, classe: o.classe, af: o.af, aw: o.aw,
      raid: o.raid ? { t: true, c: true, ts: o.raid.ts, a: o.raid.a } : {}, beta: 1, kwc, sansLimC: true, VEd: 0, Lb: o.Lb };
    const S = [calculer({ ...base, MEd: 1 }), calculer({ ...base, MEd: -1 })];                                             // S[0] : côté 1 tendu (côté 2 comprimé) ; S[1] : côté 2 tendu
    const errS = S.find((s) => s.err && !/Aucune rangée/.test(s.err)); if (errS) return errS;
    if (S.every((s) => s.err)) return { err: "Aucune rangée de boulons hors de l'axe du poteau." };
    const C = [0, 1].map((i) => { const R = S[i], Rc = S[1 - i];                                                           // côté i : traction par R, compression par l'autre calcul
      const rows = R.err ? [] : R.rows.map((r) => ({ r, d: i === 0 ? h / 2 - r.x : r.x - h / 2 })).filter((q) => q.d > 1e-6);
      const FT = rows.reduce((s, q) => s + q.r.FRd, 0), zT = FT > 0 ? rows.reduce((s, q) => s + q.r.FRd * q.d, 0) / FT : zC;
      const cm = (Rc.err ? R : Rc).comp, FC = Math.min(cm.FcFb, cm.FcWc);                                                  // pas de rangée de l'autre côté : zone comprimée du calcul de ce côté (débord de platine près)
      return { i, rows, FT, zT, FC, cm, limC: FC === cm.FcFb ? "semelle et âme du poteau comprimées" : "âme de la poutre en compression transversale" + (o.raid ? " (raidisseur compris)" : "") }; });
    const cmRef = (S[0].err ? S[1] : S[0]).comp;
    const MEd = o.MEd || 0, NEd = o.NEd || 0, VEd = Math.abs(o.VEd || 0);
    // équilibre : F1 + F2 = N ; F1·u1 + F2·u2 = M (u > 0 côté 1) ; on retient la combinaison tendu / comprimé cohérente avec les signes, sinon la plus défavorable
    const taux = (c, F) => (F > 1e-9 ? (c.FT > 0 ? F / c.FT : Infinity) : F < -1e-9 ? -F / c.FC : 0);
    let sol = null; const cand = [];
    for (const t1 of ["T", "C"]) for (const t2 of ["T", "C"]) { const u1 = t1 === "T" ? C[0].zT : zC, u2 = -(t2 === "T" ? C[1].zT : zC), z = u1 - u2, F1 = (MEd - NEd * u2) / z, F2 = (NEd * u1 - MEd) / z;
      const ok = (t1 === "T" ? F1 >= -1e-6 : F1 <= 1e-6) && (t2 === "T" ? F2 >= -1e-6 : F2 <= 1e-6), u = Math.max(taux(C[0], F1), taux(C[1], F2)); cand.push({ t1, t2, z, F1, F2, ok, u }); }
    const coh = cand.filter((q) => q.ok); sol = (coh.length ? coh : cand).reduce((a, q) => (q.u > a.u ? q : a));
    C[0].F = sol.F1; C[1].F = sol.F2; C[0].etat = sol.t1; C[1].etat = sol.t2; C.forEach((c) => { c.u = taux(c, c.F); c.rows.forEach((q) => { q.FEd = c.F > 0 && c.FT > 0 ? c.F * q.r.FRd / c.FT : 0; }); });
    const uC = Math.max(C[0].u, C[1].u), MjRd = Math.abs(MEd) > 0 && uC > 0 ? Math.abs(MEd) / uC : null;
    const NcRd = C[0].FC + C[1].FC, NtRd = C[0].FT > 0 && C[1].FT > 0 ? Math.min(C[0].FT * (C[0].zT + C[1].zT) / C[1].zT, C[1].FT * (C[0].zT + C[1].zT) / C[0].zT) : 0;
    // panneau d'âme de la poutre
    const VwpEd = Math.abs(MEd) / sol.z + Math.abs(NEd) / 2, VwpRd = cmRef.VwpRd;
    // effort tranchant du poteau : boulons, interaction traction – cisaillement par rangée (comme en poutre – poteau)
    const B = (S[0].err ? S[1] : S[0]).boulons, FvRd = (S[0].err ? S[1] : S[0]).FvRd, sFt = 2 * (S[0].err ? S[1] : S[0]).FtRd, tous = C.flatMap((c) => c.rows);
    B.forEach((b) => { const q = tous.find((z) => Math.abs(z.r.x - b.x) < 1e-6); b.FtEd = q ? Math.min(sFt, q.FEd) : 0; b.tendu = b.FtEd > 0; b.red = b.tendu ? Math.max(0.4 / 1.4, 1 - b.FtEd / (1.4 * sFt)) : 1; b.Fv = Math.min(FvRd, b.FbRd) * b.red; });
    const VRd = B.reduce((s, b) => s + 2 * b.Fv, 0);
    // soudures du poteau sur la platine (§4.5.3.2, méthode directionnelle pour un effort normal au cordon)
    //    longueur utile en compression : largeur de la semelle de la poutre si elle est raidie sous la semelle du poteau, sinon largeur efficace b_eff = t_w + 2·r + 7·k·t_f
    //    d'un plat soudé sur une semelle non raidie (§4.10 (2), éq. (4.6a) à (4.6d), relue en 3.89 ; s = r pour un laminé, √2·a pour une PRS), k = (t_f,poutre/t_f,poteau)·(f_y,poutre/f_y,poteau) ≤ 1
    const fyPc = ASM.acier(o.nuP || "S235", pc.tf).fy, kS = Math.min(1, pb.tf / pc.tf * acB.fy / fyPc), bAppui = o.raid ? pb.b : Math.min(pb.b, pb.tw + 2 * pb.r + 7 * kS * pb.tf);
    const fw = ASM.limSoudure(o.nuP || "S235"), R2s = Math.SQRT2, Ffl = C.map((c) => Math.abs(c.F)), Lt = 2 * pc.b - pc.tw, Lc = 2 * Math.min(pc.b, bAppui) - pc.tw;
    const FwFl = C.map((c) => (o.af > 0 ? o.af * (c.F >= 0 ? Lt : Lc) * fw / R2s : 0)), lame = 2 * (pc.h - 2 * pc.tf - 2 * pc.r), FwAme = o.aw > 0 ? o.aw * lame * fw / Math.sqrt(3) : 0;
    const t = { c1: C[0].u, c2: C[1].u, wp: VwpRd > 0 ? VwpEd / VwpRd : Infinity, V: VRd > 0 ? VEd / VRd : Infinity,
      soudFl: Math.max(...C.map((c, k) => (FwFl[k] > 0 ? Ffl[k] / FwFl[k] : Ffl[k] > 0 ? Infinity : 0))), soudAme: FwAme > 0 ? VEd / FwAme : VEd > 0 ? Infinity : 0 };
    // règles de conception
    const alertes = [...new Set(S.filter((s) => !s.err).flatMap((s) => s.alertes.filter((a) => /^(Pince|Entraxe)/.test(a))))], info = [];
    const dwb = pb.h - 2 * (pb.tf + pb.r), epsB = Math.sqrt(235 / acB.fy);
    if (dwb / pb.tw > 69 * epsB) alertes.push("Âme de la poutre élancée (d/t_w > 69·ε) : panneau d'âme hors du domaine du §6.2.6.1.");
    if (kwc < 1) info.push(`Âme de la poutre comprimée longitudinalement par le moment de la poutre sur l'appui (σ_com,Ed = ${sigCom.toFixed(0)} MPa > 0,7·f_y) : k_wc = ${kwc.toFixed(2)} (§6.2.6.2 (2)).`);
    if (!o.raid) info.push("Pas de raidisseur dans la poutre sous les semelles du poteau : l'âme de la poutre reprend seule la compression (§6.2.6.2) et la traction (§6.2.6.3) ; raidisseurs recommandés au droit d'un appui (stabilité de la poutre).");
    if (pc.b > pb.b) info.push(`Semelles du poteau (${pc.b} mm) plus larges que la semelle de la poutre (${pb.b} mm) : la platine travaille en console au-delà ; longueur utile des cordons en compression limitée à la largeur d'appui sur la poutre.`);
    if (C.some((c) => c.etat === "T" && !c.rows.length)) alertes.push("Côté tendu sans rangée de boulons : le moment ou l'effort de traction ne peut pas être repris.");
    const tDuct = 0.36 * ASM.boulon(o.boulon).d * Math.sqrt(ASM.classe(o.classe).fub / (S[0].err ? S[1] : S[0]).comp.fyP);
    return { tete: true, S, cotes: C, sol, z: sol.z, zC, MjRd, NcRd, NtRd, VwpEd, VwpRd, VRd, FvRd, FtRd: sFt / 2, boulons: B, kwc, sigCom, comp: cmRef, tDuct,
      soud: { Ffl, FwFl, FwAme, Lt, Lc }, taux: t, uMax: Math.max(t.c1, t.c2, t.wp, t.V, t.soudFl, t.soudAme), alertes, info };
  }
  /* ---------- POUTRE EN U SUR PLATINE D'ABOUT, SUR LA SEMELLE D'UN POTEAU EN I OU H (3.66, première configuration du nœud N-AU) ----------
     La méthode des composantes de la norme vise les profilés en I ou H (§6.2 : tronçons en T symétriques de part et d'autre de l'âme). Pour un U, dont l'âme est
     en rive et dont les boulons se trouvent derrière l'âme, entre les ailes ou au-delà de leur bout, aucune longueur efficace n'est donnée. Méthode FIP :
       a) côté poteau : composantes de la norme inchangées (calculer avec sansPlatine : semelle du poteau en flexion, âme du poteau tendue ou comprimée, panneau d'âme,
          semelle et âme de la poutre comprimées par M_c,Rd/(h − t_f), groupes de rangées côté poteau), deux boulons par rangée symétriques par rapport à l'âme du poteau ;
       b) côté poutre : modèle en plaques de la platine (moteur CBFEM d'AN1 : plaque élasto-plastique, contact unilatéral sur la semelle du poteau, boulons en traction
          seule, parois du U indéformables soudées sur la platine). Chaque boulon est un ressort qui compte, en série, sa tige (E·A_s/L_b) et la souplesse du poteau
          au droit de sa rangée (Tab. 6.11 : semelle en flexion k_4 et âme tendue k_3, moitié de la rangée par boulon) ; poteau raidi en zone tendue : deux lectures de k_3
          (Tab. 6.11, et k_3 infini pour la rangée voisine du raidisseur), enveloppe des deux calculs. Le modèle donne la traction de chaque boulon, effet de levier sur la
          platine compris, la déformation plastique de la platine, les efforts des cordons et la rotation. Tractions de calcul = tractions du modèle × K_MOD_U = 1,10
          (coefficient de modèle FIP : l'effet de levier côté poteau et la déformation des parois de la poutre ne sont pas dans le modèle) ;
       c) vérifications : moment résistant côté poteau (M_Ed/M_j,Rd) ; traction du boulon le plus chargé (≤ F_t,Rd) ; rangée du poteau la plus sollicitée (somme des
          tractions des deux boulons de la rangée, effet de levier compris : prudent, ≤ résistance de la rangée isolée côté poteau) ; déformation plastique de la platine
          ≤ 5 % (NF EN 1993-1-5 annexe C, comme AN1) ; effort tranchant avec le couple dû à son excentrement (répartition polaire, interaction du Tab. 3.4 avec la traction
          du modèle) ; soudures : formules de la platine d'about (semelle tendue, âme, rangées tendues : les longueurs de cordon d'un U sont celles d'un I de mêmes b, t_w, r, à
          l'avantage de la sécurité) et cordons de la semelle tendue et de l'âme sous les efforts du modèle (CBFEM.cordons : redistribution plastique le long du cordon,
          moment transmis par la platine, effort de la théorie des poutres ; méthode d'AN1).
     Rigidité : sécante sous M_Ed, S_j = M_Ed/(θ_modèle + θ_panneau) (rotation du modèle en plaques ; panneau d'âme et âme comprimée du poteau : k_1 et k_2 du Tab. 6.11) ;
     valeur prudente S_j/4 pour le classement (une note de comparaison : 3,5 fois moins raide que le modèle ; même diviseur qu'en continuité de poutre ; validé par l'utilisateur le 10/12/2026).
     Excentrement de l'effort tranchant : distance du groupe de boulons (axe de la platine) au plan de l'âme ou au centre de cisaillement du U
     (e_s = 3·b_1²·t_f/(6·b_1·t_f + h_1·t_w) derrière l'axe de l'âme, parois minces), la plus grande des deux (prudent).
     Non couverts : pente, jarret, effort normal, torsion propre de la poutre, U attaché par son âme ou sur l'âme du poteau.
     CONTINUITÉ DE POUTRE EN U (3.68, o.continu : deux platines identiques face à face, deuxième configuration du nœud N-AU) : il n'y a plus de poteau ; tout repose sur le
     modèle en plaques. Plan de symétrie entre les deux platines : contact sur toute la platine (k_c = E/t_p), boulon = demi-tige E·A_s/(L_b/2). Vérifications : semelle et
     âme de la poutre comprimées (6.21 : M_Ed ≤ M_c,Rd), boulon le plus tendu (modèle × 1,10), déformation plastique de la platine, effort tranchant avec le couple V·e,
     soudures (formules ; cordons des rangées tendues du CNC2M §4.3.6 avec la traction du modèle ; cordons sous les efforts du modèle), gousset. Rigidité sécante :
     S_j = M_Ed/(2·θ_modèle) (rotation relative des deux poutres), valeur prudente S_j/4.
     GOUSSET DE DÉBORD (3.68, o.u.gousset = { t, h, l, a, haut, bas }) : plat dans le plan de l'âme, soudé sur la partie débordante de la platine (hauteur h le long de la
     platine depuis la face extérieure de la semelle ; par défaut tout le débord) et sous la semelle (longueur l le long de la poutre). Dans le modèle : paroi indéformable
     de plus. Vérifications (efforts du modèle, × 1,10 côté tendu comme les boulons) : cordons sur la platine (méthode d'AN1), cordons sur la semelle (effort F du gousset en
     cisaillement longitudinal F/l et moment F·d en 4·M/l², d : distance de la résultante à la semelle), contrainte du plat au pied (q/t ≤ f_y). Voilement du gousset non vérifié.
     o : données de calculer() avec poutre en U {h, b, tw, tf, r, Wply}, u:{dos (distance du bord de la platine au dos de l'âme, mm ; par défaut U centré), gousset},
         sansModele (vrai : composantes du poteau et géométrie seulement, pour les vues). */
  const CACHE_U = new Map(), estU = (p) => !!p && /^UP/.test(p.f || ""), K_MOD_U = 1.10;   // coefficient de modèle sur les tractions des boulons du modèle en plaques (FIP, calé sur la note de comparaison N-AU 1 : 75,2 kN à la note pour 71,0 kN au modèle ; confirmé par l'utilisateur le 10/12/2026)
  function geoU(o) {
    const pb = o.poutre, pl = o.platine, dos = o.u && o.u.dos != null && isFinite(o.u.dos) ? +o.u.dos : (pl.bp - pb.b) / 2, y0 = -pl.bp / 2 + dos;
    const b1 = pb.b - pb.tw / 2, h1 = pb.h - pb.tf, es = 3 * b1 * b1 * pb.tf / (6 * b1 * pb.tf + h1 * pb.tw);
    // goussets de débord (plan de l'âme) : x0, x1 = cotes le long de la platine (repère des rangées), du pied sur la semelle au bout libre
    //   yg : axe du gousset = axe de l'âme, ramené dans la platine si le gousset, plus épais que l'âme, dépasserait de sa rive (gousset alors au nu de la rive)
    const g = o.u && o.u.gousset && o.u.gousset.t > 0 ? o.u.gousset : null, gous = [];
    if (g) { const dH = pl.haut, dB = pl.hp - pl.haut - pb.h, yg = Math.max(y0 + pb.tw / 2, -pl.bp / 2 + g.t / 2);
      if (g.haut && dH > 1) gous.push({ cote: "haut", x0: 0, x1: -Math.min(g.h > 0 ? g.h : dH, dH), t: g.t, l: g.l > 0 ? g.l : 0, a: g.a || 0, yg });
      if (g.bas && dB > 1) gous.push({ cote: "bas", x0: pb.h, x1: pb.h + Math.min(g.h > 0 ? g.h : dB, dB), t: g.t, l: g.l > 0 ? g.l : 0, a: g.a || 0, yg }); }
    // files de boulons (3.69) : deux files symétriques à ± w/2, ou une seule dans l'axe de la platine (w = 0) ; poteau en U : semelle centrée sur la platine, âme du même côté que celle de la poutre
    const ys = o.w > 1 ? [-o.w / 2, o.w / 2] : [0], pc = !o.continu && estU(o.poteau) ? o.poteau : null, col = pc ? { y0: -pc.b / 2, yw: -pc.b / 2 + pc.tw / 2, yt: pc.b / 2 } : null;
    return { dos, y0, yw: y0 + pb.tw / 2, yt: y0 + pb.b, es, yCis: y0 + pb.tw / 2 - es, gous, ys, col };
  }
  /* modèle en plaques de la platine d'un U ; R : résultat de calculer({ …o, sansPlatine }) (rigidités des rangées côté poteau, mêmes cotes que o) ; rigide : k_3 infini près d'un raidisseur */
  function modeleU(o, R, rigide) {
    const cont = !!o.continu, pb = o.poutre, pc = cont ? null : o.poteau, pl = o.platine, Bt = ASM.boulon(o.boulon), G = geoU(o), xc = pl.hp / 2 - pl.haut, X = (x) => x - xc;
    const parois = [{ a: [X(pb.tf / 2), G.yw], b: [X(pb.tf / 2), G.yt], t: pb.tf }, { a: [X(pb.h - pb.tf / 2), G.yw], b: [X(pb.h - pb.tf / 2), G.yt], t: pb.tf }, { a: [X(pb.tf / 2), G.yw], b: [X(pb.h - pb.tf / 2), G.yw], t: pb.tw }];
    G.gous.forEach((g) => parois.push({ a: [X(g.cote === "haut" ? pb.tf / 2 : pb.h - pb.tf / 2), g.yg], b: [X(g.x1), g.yg], t: g.t }));   // gousset de débord : paroi indéformable dans le plan de l'âme, de l'axe de la semelle au bout du gousset
    const Lb = R.rig.Lb, kB = E * Bt.As / (cont ? Lb / 2 : Lb), B = [];                         // continuité : demi-tige (plan de symétrie)
    [...o.rangees].sort((a, b) => a - b).forEach((x) => { if (!(X(x) > -pl.hp / 2 && X(x) < pl.hp / 2)) return; const q = cont ? null : R.rows.find((r) => Math.abs(r.x - x) < 1e-6); let ka = kB;
      if (q && q.k && q.k.k4) { const k3 = rigide && q.C && q.C.adj ? Infinity : q.k.k3; ka = 1 / (1 / kB + 2 / (E * q.k.k4) + 2 / (E * k3)); }
      G.ys.forEach((y) => B.push({ x, y, ka })); });
    const kS = cont ? E / pl.tp : E / pc.tf, bS = cont ? Infinity : pc.b / 2, fy = ASM.acier(o.nuP || o.nuB || "S235", pl.tp).fy;   // continuité : contact sur toute la platine (plan de symétrie), comme le modèle des isovaleurs (3.36)
    return { xc, Lb, kS, bS, B, parois, G, inp: { plaque: { lx: pl.hp, ly: pl.bp, t: pl.tp, fy }, A: B.map((b) => ({ x: X(b.x), y: b.y })), ka: B.map((b) => b.ka), kc: (x, y) => (Math.abs(y) <= bS + 1e-6 ? kS : 0), dw: ASM.dm(o.boulon), parois, comb: { N: 0, Mx: 0, My: o.MEd || 0 } } };
  }
  /* modèle en plaques de la semelle d'un poteau en U (3.69). La plaque est la semelle du poteau (largeur b_c, longueur de la platine + 1,5·b_c de part et d'autre) ; le « profilé »
     indéformable qui la charge est le poteau lui-même : son âme (une ligne de liaison le long de la rive, rotation libre : l'âme mince d'un U n'encastre pas la semelle) et ses
     raidisseurs (lignes en travers de la semelle, la semelle étant continue de part et d'autre) ; l'appui de contact est la platine d'about, supposée indéformable (k_c = E/t_p sur son
     emprise) ; boulons : tige seule. Le moment de la poutre est appliqué au poteau ; aucune torsion n'est transmise (rotation du poteau autour de son axe libre : prudent). */
  function modeleC(o, R) {
    const pb = o.poutre, pc = o.poteau, pl = o.platine, Bt = ASM.boulon(o.boulon), G = geoU(o), xc = pl.hp / 2 - pl.haut, X = (x) => x - xc, raid = o.raid || {}, ts = raid.ts || 0;
    const lx = pl.hp + 3 * pc.b, parois = [{ a: [-lx / 2, G.col.yw], b: [lx / 2, G.col.yw], t: pc.tw, lib: "âme" }];
    if (raid.t && ts > 0) parois.push({ a: [X(pb.tf / 2), G.col.yw], b: [X(pb.tf / 2), G.col.yt], t: ts, lib: "raidisseur de la zone tendue" });
    if (raid.c && ts > 0) parois.push({ a: [X(pb.h - pb.tf / 2), G.col.yw], b: [X(pb.h - pb.tf / 2), G.col.yt], t: ts, lib: "raidisseur de la zone comprimée" });
    const kB = E * Bt.As / R.rig.Lb, B = [], kS = E / pl.tp, fy = ASM.acier(o.nuC || o.nuB || "S235", pc.tf).fy;
    [...o.rangees].sort((a, b) => a - b).forEach((x) => { if (X(x) > -pl.hp / 2 && X(x) < pl.hp / 2) G.ys.forEach((y) => B.push({ x, y, ka: kB })); });
    return { xc, Lb: R.rig.Lb, kS, bS: "poteau", B, parois, G, inp: { plaque: { lx, ly: pc.b, t: pc.tf, fy }, A: B.map((b) => ({ x: X(b.x), y: b.y })), ka: B.map((b) => b.ka), kc: (x, y) => (Math.abs(x) <= pl.hp / 2 + 1e-6 && Math.abs(y) <= pl.bp / 2 + 1e-6 ? kS : 0), dw: ASM.dm(o.boulon), parois, faces: 1, comb: { N: 0, Mx: 0, My: o.MEd || 0 } } };
  }
  function lancerU(M) {
    const cle = JSON.stringify([M.inp.plaque, M.inp.A, M.inp.ka, M.inp.parois, M.inp.comb, M.inp.dw, M.kS, M.bS, M.inp.faces || 0]);
    if (!CACHE_U.has(cle)) { if (CACHE_U.size > 60) CACHE_U.clear(); let F; try { F = CBFEM.calculer(M.inp); } catch (e) { F = { err: e.message }; } CACHE_U.set(cle, F); }
    return CACHE_U.get(cle);
  }
  function calculerU(o) {
    if ((o.MEd || 0) < 0) return inverse(o, calculerU);
    const cont = !!o.continu, pb = o.poutre, pc = cont ? null : o.poteau, pl = o.platine;
    if (!cont && !pc) return { err: "Poutre en U : seules la platine d'about sur la semelle d'un poteau et la continuité de poutre sont disponibles." };
    const colU = !cont && estU(pc), raidC = o.raid || {};
    if (colU && !(raidC.t && raidC.c && raidC.ts > 0)) return { err: "Poteau en U : des raidisseurs du poteau sont nécessaires au droit des deux semelles de la poutre (la semelle d'un U, tenue par une âme en rive, n'est pas couverte sans raidisseur)." };
    const R = calculer({ ...o, angle: 0, jarret: null, sansPlatine: true, colModele: colU, deux: colU ? false : o.deux, beta: colU ? 1 : o.beta });
    if (R.err) return R;
    const Bt = ASM.boulon(o.boulon), d0 = Bt.d0, G = geoU(o), af = o.af || 0, aw = o.aw || 0, FtRd = R.FtRd, MEd = Math.abs(o.MEd || 0), VEd = Math.abs(o.VEd || 0), X = [...o.rangees].sort((a, b) => a - b);
    // positions des boulons par rapport aux parois du U (rectangles : semelles et âme) : m = distance au nu de la paroi − 0,8·a·√2
    const rect = [[0, pb.tf, G.y0, G.yt, af, "semelle"], [pb.h - pb.tf, pb.h, G.y0, G.yt, af, "semelle"], [pb.tf, pb.h - pb.tf, G.y0, G.y0 + pb.tw, aw, "âme"]];
    G.gous.forEach((g) => rect.push([Math.min(g.x0, g.x1), Math.max(g.x0, g.x1), g.yg - g.t / 2, g.yg + g.t / 2, g.a, "gousset"]));
    let mMin = Infinity, mLib = "";
    for (const x of X) for (const y of G.ys) {
      for (const [xa, xb, ya, yb, a, lib] of rect) { const dx = Math.max(xa - x, 0, x - xb), dy = Math.max(ya - y, 0, y - yb), m = Math.hypot(dx, dy) - 0.8 * a * R2; if (m < mMin) { mMin = m; mLib = lib; } } }
    if (mMin <= d0 / 2 - 0.8 * Math.max(af, aw) * R2) return { err: "Poutre en U : un boulon tombe dans une paroi de la poutre ou dans son cordon (" + mLib + ") ; modifier l'entraxe w, la position du U sur la platine ou les rangées." };
    if (G.dos < -1e-6 || G.yt > pl.bp / 2 + 1e-6) return { err: "Poutre en U : le profilé dépasse de la platine (position du dos de l'âme, largeur de la platine)." };
    if (colU) { const yMin = G.col.y0 + pc.tw + 0.8 * pc.r + d0 / 2, yMax = G.col.yt - d0 / 2;
      if (G.ys.some((y) => y < yMin - 1e-6 || y > yMax + 1e-6)) return { err: "Poteau en U : un boulon tombe dans l'âme ou le congé du poteau, ou hors de sa semelle ; réduire l'entraxe w (0 : une seule file dans l'axe de la platine)." }; }
    const alertes = [...R.alertes], info = [...R.info];
    const res = { ...R, u: true, geoU: G, alertes, info, mMin }, X0 = (M, x) => x - M.xc;
    if (colU) { info.unshift("Poutre en U sur la semelle d'un poteau en U : hors du domaine de la méthode des composantes (profilés en I ou H). Deux modèles en plaques (moteur d'AN1) : la platine d'about, appuyée sur la semelle du poteau ; la semelle du poteau, tenue par son âme et ses raidisseurs, appuyée sur la platine. Tractions des boulons : enveloppe des deux modèles. Panneau d'âme du poteau par la formule de la norme (6.7). Méthode FIP qualifiée sur une note de comparaison (manuel) : prédimensionnement.");
      if (G.ys.some((y) => G.col.yt - y < 1.2 * d0 - 1e-6)) alertes.push(`Pince transversale sur la semelle du poteau inférieure à 1,2·d_0 (${(1.2 * d0).toFixed(0)} mm).`);
      if (pl.bp > pc.b + 1e-6) info.push(`Platine plus large que la semelle du poteau (${pl.bp} mm pour ${pc.b} mm) : appui compté sur la largeur de la semelle.`);
      if (o.deux) alertes.push("Poteau en U : une seule poutre (la seconde poutre est ignorée)."); }
    else info.unshift(cont ? "Poutre en U : hors du domaine de la méthode des composantes (profilés en I ou H). Les deux platines sont vérifiées par le modèle en plaques (moteur d'AN1, plan de symétrie entre les platines) : tractions des boulons avec l'effet de levier, déformation plastique de la platine, cordons ; la poutre par sa semelle et son âme comprimées (6.21). Méthode FIP qualifiée sur une note de comparaison (manuel) : prédimensionnement."
      : "Poutre en U : hors du domaine de la méthode des composantes (profilés en I ou H). Côté poteau, composantes de la norme ; côté poutre, modèle en plaques de la platine (moteur d'AN1) : tractions des boulons avec l'effet de levier, déformation plastique de la platine, cordons. Méthode FIP qualifiée sur une note de comparaison (manuel) : prédimensionnement.");
    const gDem = o.u && o.u.gousset && o.u.gousset.t > 0 ? o.u.gousset : null;
    if (gDem && ((gDem.haut && !G.gous.some((g) => g.cote === "haut")) || (gDem.bas && !G.gous.some((g) => g.cote === "bas")))) alertes.push("Gousset de débord demandé d'un côté où la platine ne déborde pas : ignoré.");
    G.gous.forEach((g) => { const hg = Math.abs(g.x1 - g.x0), eps = Math.sqrt(235 / ASM.acier(o.nuP || o.nuB || "S235", g.t).fy); if (hg / g.t > 14 * eps) alertes.push(`Gousset de débord ${g.cote} élancé (h/t = ${(hg / g.t).toFixed(1).replace(".", ",")} > 14·ε = ${(14 * eps).toFixed(1).replace(".", ",")}, bord libre) : voilement non vérifié.`);
      if (!(g.l > 0)) alertes.push(`Gousset de débord ${g.cote} : longueur le long de la poutre non renseignée, cordons sur la semelle non vérifiés.`);
      { const aPR = g.t * ASM.acier(o.nuP || o.nuB || "S235", g.t).fy / ASM.GAMMA.M0 * R2 / (2 * ASM.limSoudure(o.nuP || o.nuB || "S235")); if (g.a > 0 && g.a < aPR - 0.05) alertes.push(`Cordons du gousset de débord ${g.cote} : a = ${g.a} mm < ${aPR.toFixed(1).replace(".", ",")} mm, gorge de pleine résistance : le modèle donne l'effort moyen des cordons, pas la pointe en bout de gousset ; les notes de comparaison trouvent ces cordons plastifiés localement.`); } });
    if (mMin < 0.9 * Bt.d) alertes.push(`Boulon très proche d'une paroi de la poutre (${mLib}, m = ${mMin.toFixed(0)} mm) : place insuffisante pour la rondelle et la clé.`);
    if ((o.angle || 0) !== 0) alertes.push("Poutre en U inclinée : la pente n'est pas prise en compte (calcul fait pour une poutre perpendiculaire au poteau).");
    if (o.jarret && o.jarret.h > 0) alertes.push("Jarret sous une poutre en U : non couvert, le jarret est ignoré.");
    const dansSem = X.filter((x) => (x >= 0 && x <= pb.tf) || (x >= pb.h - pb.tf && x <= pb.h));
    if (dansSem.length && !cont && !colU) alertes.push("Rangée au niveau d'une semelle de la poutre : ses boulons sont dans le modèle en plaques, mais la rangée n'est pas comptée dans les composantes du poteau.");
    // excentrement de l'effort tranchant par rapport au groupe de boulons (axe de la platine)
    const nY = G.ys.length, xg = X.reduce((a, b) => a + b, 0) / X.length, eV = Math.max(Math.abs(G.yw), Math.abs(G.yCis)), Ip = nY === 2 ? X.reduce((s, x) => s + 2 * ((x - xg) ** 2 + (o.w / 2) ** 2), 0) : X.reduce((s, x) => s + (x - xg) ** 2, 0);
    const fw = ASM.limSoudure(o.nuB || "S235");
    let mod = null, colRes = null;
    if (!o.sansModele && MEd > 1e3) {
      if (typeof CBFEM === "undefined") return { err: "Poutre en U : moteur en plaques (commun/cbfem.js) non chargé." };
      const variantes = [false, ...(R.rows.some((r) => r.C && r.C.adj) ? [true] : [])].map((rigide) => { const M = modeleU(o, R, rigide), F = lancerU(M); return { rigide, M, F }; });
      const errF = variantes.find((v) => v.F.err); if (errF) return { err: "Modèle en plaques de la platine : " + errF.F.err };
      const nB = variantes[0].M.B.length, TA = Array.from({ length: nB }, (_, i) => Math.max(...variantes.map((v) => v.F.T[i])));
      // poteau en U (3.69) : modèle en plaques de la semelle du poteau ; tractions des boulons = enveloppe des deux modèles
      if (colU) { const MC = modeleC(o, R), FC = lancerU(MC); if (FC.err) return { err: "Modèle en plaques de la semelle du poteau : " + FC.err };
        if (!FC.conv) alertes.push("Modèle en plaques de la semelle du poteau : calcul non convergé (semelle ou boulons au-delà de leur résistance) ; résultats à ne pas retenir.");
        const acC = ASM.acier(o.nuC || o.nuB || "S235", pc.tf), fyC = acC.fy / ASM.GAMMA.M0, fwC = ASM.limSoudure(o.nuC || o.nuB || "S235"), aS = raidC.a || 0, ts = raidC.ts, lwA = Math.max(1, pc.h - 2 * (pc.tf + pc.r));
        const CC = CBFEM.cordons(FC, MC.parois.length, false, MC.parois, { fy: acC.fy });
        // raidisseurs : cordons sur la semelle (méthode d'AN1), cordons sur l'âme (cisaillement de la résultante), contrainte du plat ; × K_MOD_U côté tendu
        const raids = MC.parois.map((w, i) => ({ w, i })).filter((z) => z.i > 0).map(({ w, i }) => { const C = CC.find((c) => c.type === "paroi" && c.i === i) || { F: 0, q: 0, dm: 0, L: 0 }, km = C.F > 0 ? K_MOD_U : 1, F = Math.abs(C.F) * km, q = C.q * km, dm = C.dm * km;
          const q1 = aS > 0 ? CBFEM.effortCordon(q, dm, ts, aS, 2) : 0, swS = aS > 0 ? CBFEM.sigmaSoudure(q1, 0, 1, aS) : Infinity, vA = F / lwA, swA = aS > 0 ? CBFEM.sigmaSoudure(0, vA, 2, aS) : Infinity, sig = q / ts, fyS = ASM.acier(o.nuC || o.nuB || "S235", ts).fy / ASM.GAMMA.M0;
          const r = { lib: w.lib, i, t: ts, a: aS, L: C.L, lwA, F, tendu: C.F > 0, q, dm, q1, swS, vA, swA, sig, fy: fyS, fw: fwC, uS: swS / fwC, uA: swA / fwC, uT: sig / fyS }; r.u = Math.max(r.uS, r.uA, r.uT); return r; });
        // âme du poteau : effort linéique local de la ligne d'âme, moyenné sur 5·(t_fc + r) (diffusion à 2,5 pour 1 dans la semelle et le congé, comme b_eff de 6.2.6.2), contre t_wc·f_y
        const W = FC.lin.filter((z) => z.raid == null && z.iw === 0).sort((a, b) => a.x - b.x), lA = 5 * (pc.tf + pc.r); let ame = { q: 0, x: 0, tendu: false };
        W.forEach((z0) => { let Fz = 0, L = 0; W.forEach((z) => { if (Math.abs(z.x - z0.x) <= lA / 2 + 1e-9) { Fz += z.q * z.ds; L += z.ds; } }); const q = L > 0 ? Fz / lA : 0, qd = Math.abs(q) * (q > 0 ? K_MOD_U : 1); if (qd > ame.q) ame = { q: qd, x: z0.x + MC.xc, tendu: q > 0 }; });
        ame.l = lA; ame.Rd = pc.tw * fyC; ame.u = ame.Rd > 0 ? ame.q / ame.Rd : Infinity;
        colRes = { T: Array.from(FC.T), epl: FC.eplMax, theta: Math.abs(FC.rot[1]), thetaX: Math.abs(FC.rot[0]), conv: FC.conv, raids, ame, F: FC, inp: MC.inp, xc: MC.xc, parois: MC.parois, B: MC.B, kS: MC.kS, fy: acC.fy };
        const afPRs = ts * acC.fy / ASM.GAMMA.M0 * R2 / (2 * fwC); if (aS > 0 && aS < afPRs - 0.05) alertes.push(`Cordons des raidisseurs du poteau : a = ${aS} mm < ${afPRs.toFixed(1).replace(".", ",")} mm, gorge de pleine résistance : le modèle ne compte que les efforts perpendiculaires à la semelle (pas le flux de cisaillement du panneau d'âme) ; la note de comparaison trouve ces cordons deux fois plus chargés.`); }
      const T0 = TA.map((t, i) => (colRes ? Math.max(t, colRes.T[i] || 0) : t)), T = T0.map((t) => t * K_MOD_U);
      const gov = variantes.reduce((a, v) => (Math.max(...v.F.T) > Math.max(...a.F.T) ? v : a));
      // cordons du modèle (méthode d'AN1) : semelle tendue (paroi 0) et âme (paroi 2) ; effort tranchant sur les cordons d'âme
      const lw = pb.h - 2 * pb.tf, vAme = aw > 0 ? VEd / (2 * lw) : 0, acB = ASM.acier(o.nuB || "S235", pb.tf);
      const cord = [0, 2].map((i) => { const a = i === 0 ? af : aw; let best = null;
        variantes.forEach((v) => { const C = CBFEM.cordons(v.F, 3, false, v.M.parois, { fy: acB.fy, N: 0, Mx: 0, My: MEd }).find((c) => c.type === "paroi" && c.i === i); if (!C || !(a > 0)) return;
          const q = Math.max(C.q, C.qbt), q1 = CBFEM.effortCordon(q, C.dm, C.t, a, 2), sw = CBFEM.sigmaSoudure(q1, i === 2 ? vAme : 0, 1, a); if (!best || sw > best.sw) best = { i, a, L: C.L, F: C.F, q, dm: C.dm, q1, sw, fw, u: sw / fw, lib: i === 0 ? "semelle tendue" : "âme" }; });
        return best || { i, a, sw: 0, fw, u: a > 0 ? 0 : Infinity, lib: i === 0 ? "semelle tendue" : "âme" }; });
      // goussets de débord (3.68) : parois 3 et suivantes ; efforts du modèle (× K_MOD_U côté tendu), cordons sur la platine (méthode d'AN1), cordons sur la semelle, contrainte du plat
      const fyG = (g) => ASM.acier(o.nuP || o.nuB || "S235", g.t).fy;
      const gous = G.gous.map((g, k) => { const i = 3 + k, hg = Math.abs(g.x1 - g.x0); let best = null;
        variantes.forEach((v) => { const C = CBFEM.cordons(v.F, v.M.parois.length, false, v.M.parois, { fy: fyG(g) }).find((c) => c.type === "paroi" && c.i === i); if (!C) return;
          const P = v.F.lin.filter((z) => z.raid == null && z.iw === i), xs = X0(v.M, g.cote === "haut" ? 0 : pb.h), Fz = P.reduce((s2, z) => s2 + z.q * z.ds, 0), Mz = P.reduce((s2, z) => s2 + z.q * z.ds * Math.abs(z.x - xs), 0);
          const km = Fz > 0 ? K_MOD_U : 1, F = Math.abs(Fz) * km, d = Math.abs(Fz) > 1 ? Math.min(hg, Math.abs(Mz / Fz)) : hg / 2, q = C.q * km, dm = C.dm * km;
          const q1 = g.a > 0 ? CBFEM.effortCordon(q, dm, g.t, g.a, 2) : 0, swP = g.a > 0 ? CBFEM.sigmaSoudure(q1, 0, 1, g.a) : Infinity;                     // cordons du gousset sur la platine
          const vS = g.l > 0 ? F / g.l : 0, qS = g.l > 0 ? 4 * F * d / (g.l * g.l) : 0, swS = g.l > 0 && g.a > 0 ? CBFEM.sigmaSoudure(qS, vS, 2, g.a) : 0;         // cordons du gousset sur la semelle : cisaillement longitudinal et moment F·d
          const sig = q / g.t, r = { ...g, i, hg, F, tendu: Fz > 0, d, q, dm, q1, swP, vS, qS, swS, sig, fy: fyG(g), fw, uP: swP / fw, uS: swS / fw, uT: sig / fyG(g) }; r.u = Math.max(r.uP, r.uS, r.uT);
          if (!best || r.u > best.u) best = r; });
        return best; }).filter(Boolean);
      const theta = Math.max(...variantes.map((v) => Math.abs(v.F.rot[1]))), epl = Math.max(...variantes.map((v) => v.F.eplMax));
      if (variantes.some((v) => !v.F.conv)) alertes.push("Modèle en plaques de la platine : calcul non convergé (platine ou boulons au-delà de leur résistance) ; résultats à ne pas retenir.");
      mod = { T, T0, TA, TC: colRes ? colRes.T : null, kMod: K_MOD_U, Tmax: Math.max(...T), epl, theta, cord, gous, variantes: variantes.map((v) => ({ rigide: v.rigide, T: Array.from(v.F.T), epl: v.F.eplMax, theta: Math.abs(v.F.rot[1]), conv: v.F.conv })), F: gov.F, inp: gov.M.inp, xc: gov.M.xc, parois: gov.M.parois, B: gov.M.B, kS: gov.M.kS, bS: gov.M.bS };
    }
    // boulons : traction du modèle, cisaillement avec le couple V·e (répartition polaire), interaction du Tab. 3.4
    const FvRd = R.FvRd; let uV = 0, VRd = 0, uCol = 0, rowCol = null, bV = null;
    R.boulons.forEach((b, k) => { const T = G.ys.map((y, j) => (mod ? mod.T[nY * k + j] || 0 : 0)); b.T = T; b.FtEd = T.reduce((a, t) => a + t, 0); b.tendu = b.FtEd > 1; b.red2 = T.map((t) => Math.max(0.4 / 1.4, 1 - t / (1.4 * FtRd)));
      b.FvRd2 = b.red2.map((r) => Math.min(FvRd, b.FbRd) * r); b.red = Math.min(...b.red2); b.Fv = Math.min(...b.FvRd2); VRd += b.FvRd2.reduce((a, v) => a + v, 0);
      b.FvEd2 = G.ys.map((dy) => { const dx = b.x - xg, Mt = VEd * eV, n = nY * X.length; return Ip > 0 ? Math.hypot(VEd / n + Mt * Math.abs(dy) / Ip, Mt * dx / Ip) : VEd / n; });
      b.FvRd2.forEach((r, j) => { const u = r > 0 ? b.FvEd2[j] / r : (b.FvEd2[j] > 0 ? Infinity : 0); if (!bV || u > uV) { uV = u; bV = { x: b.x, j, Ed: b.FvEd2[j], Rd: r }; } });
      const q = R.rows.find((r) => Math.abs(r.x - b.x) < 1e-6); if (q) { q.T = T; q.FMod = b.FtEd; q.uMod = q.Find > 0 ? b.FtEd / q.Find : Infinity; if (q.uMod > uCol) { uCol = q.uMod; rowCol = q; } } });
    // continuité (3.68) : les rangées n'ont pas de résistance de composante ; cordons au droit des rangées tendues (CNC2M §4.3.6) avec la traction de calcul du modèle
    let soudTrU = R.taux.soudTr;
    if (cont || colU) { R.rows.forEach((q) => { q.Find = null; q.FRd = null; q.F = null; q.uMod = null; q.gouv = "modèle en plaques"; });
      R.soud.tr.forEach((t) => { const b = R.boulons.find((z) => Math.abs(z.x - t.x) < 1e-6); t.F = mod && b ? b.FtEd : 0; t.u = t.plein ? 0 : t.Fw > 0 ? t.F / t.Fw : (t.F > 0 ? Infinity : 0); });
      R.soud.trMax = R.soud.tr.reduce((a, b) => (!a || b.u > a.u ? b : a), null); soudTrU = R.soud.trMax ? R.soud.trMax.u : 0; uCol = 0; rowCol = null; }
    // parois de la poutre tendues au droit des rangées (3.68) : transposition de l'âme de la poutre tendue (6.22), absente des composantes d'un U. Section qui revient à la rangée :
    //   celle des cordons des rangées tendues (CNC2M Tab. 12) : demi-épaisseur de la semelle sur b (rangée extérieure) ; demi-épaisseur de la semelle sur b − t_w − 2·r et âme sur
    //   p_0 + p_1/2 (première rangée intérieure) ; âme sur le pas moyen, réduite par le cisaillement de V_Ed (rangée centrale). Traction de calcul du modèle ; gousset non compté (prudent).
    const fyB = R.comp.fyB / ASM.GAMMA.M0, tauW = R.soud.LV > 0 ? VEd / (pb.tw * R.soud.LV) : 0, kVw = Math.sqrt(Math.max(0, 1 - 3 * tauW * tauW / (fyB * fyB)));
    const parTr = mod ? R.soud.tr.map((t) => { const b = R.boulons.find((z) => Math.abs(z.x - t.x) < 1e-6), F = b ? b.FtEd : 0;
      const Rw = t.type === "deb" ? pb.b * pb.tf / 2 * fyB : /^rangée intérieure/.test(t.lib) ? (pb.tf / 2 * Math.max(0, pb.b - pb.tw - 2 * pb.r) + pb.tw * t.l) * fyB : pb.tw * t.l * kVw * fyB;
      return { k: t.k, x: t.x, type: t.type, l: t.l, F, Rw, u: Rw > 0 ? F / Rw : (F > 0 ? Infinity : 0) }; }) : [], parMax = parTr.reduce((a, b) => (!a || b.u > a.u ? b : a), null);
    res.parTr = parTr; res.parMax = parMax;
    if (MEd > 1e3 && af > 0 && af < R.soud.afPR - 0.05) alertes.push(`Cordons des semelles : a_f = ${af} mm < ${R.soud.afPR.toFixed(1).replace(".", ",")} mm (${(R.soud.afPR / pb.tf).toFixed(2).replace(".", ",")}·t_f), gorge de pleine résistance (recommandations CNC2M, clause 3 (4)) : le modèle, à parois indéformables, ne voit pas la pointe d'effort des cordons au droit des boulons proches de l'âme ; les notes de comparaison trouvent ces cordons plastifiés localement. Porter la gorge à ${(Math.ceil(R.soud.afPR * 2 - 0.1) / 2).toFixed(1).replace(/\.0$/, "").replace(".", ",")} mm côté tendu.`);
    // rigidité sécante sous M_Ed : rotation du modèle + panneau d'âme et âme comprimée du poteau (k_1, k_2 de la formule de la norme) ; continuité : rotation relative des deux poutres = 2·θ du modèle
    const g0 = R.rig, z = R.zc - R.tfb / 2, thM = mod ? (cont ? 2 : 1) * mod.theta + (colRes ? colRes.theta : 0) : null, thP = mod && !cont ? MEd * (1 / g0.k1 + 1 / g0.k2) / (E * z * z) : 0, Sj = mod && thM + thP > 0 ? MEd / (thM + thP) : null;
    res.rig = { Lb: g0.Lb, k10: g0.k10, k1: g0.k1, k2: g0.k2, z, thetaMod: thM, thetaPan: thP, theta: mod ? thM + thP : null, Sj, kNotes: 4, SjPr: Sj ? Sj / 4 : null, mu: 1, secante: true };
    res.limM = R.comp.limite; res.mod = mod; res.colU = colU ? colRes || {} : null; res.VRd = VRd; res.eV = eV; res.rowCol = rowCol; res.bV = bV;
    info.push(`Effort tranchant excentré de ${eV.toFixed(0)} mm par rapport au groupe de boulons (plan de l'âme à ${Math.abs(G.yw).toFixed(0)} mm, centre de cisaillement du U à ${Math.abs(G.yCis).toFixed(0)} mm de l'axe de la platine : le plus défavorable) : couple V·e repris par les boulons (répartition polaire). La torsion propre de la poutre (charge hors du centre de cisaillement) est à vérifier à part.`);
    if (mod && mod.epl > 0.0005) info.push(`Platine plastifiée localement sous la combinaison (déformation plastique ${(mod.epl * 100).toFixed(1).replace('.', ',')} %, limite 5 %).`);
    // continuité : pas de moment résistant de composantes ; semelle et âme de la poutre comprimées (6.21), M_c,Rd = F_c,fb,Rd·(h − t_f)
    const McRd = R.comp.FcFb * (R.hb - R.tfb); if (cont) { res.MRd = McRd; res.McRd = McRd; res.repartition = null; }
    const t0 = R.taux, taux = { M: cont ? (McRd > 0 ? MEd / McRd : Infinity) : t0.M, boul: mod ? mod.Tmax / FtRd : 0, col: uCol, plat: mod ? mod.epl / 0.05 : 0, V: Math.max(VRd > 0 ? VEd / VRd : (VEd > 0 ? Infinity : 0), uV), soudSem: t0.soudSem, soudAme: t0.soudAme, soudTr: soudTrU, soudMod: mod ? Math.max(...mod.cord.map((c) => c.u)) : 0, gous: mod && mod.gous.length ? Math.max(...mod.gous.map((g) => g.u)) : 0, paroi: parMax ? parMax.u : 0, el: cont ? 0 : t0.el,
      semC: colRes ? colRes.epl / 0.05 : 0, raidC: colRes && colRes.raids.length ? Math.max(...colRes.raids.map((r) => r.u)) : 0, ameC: colRes ? colRes.ame.u : 0 };
    res.taux = taux; res.elGouverne = false; res.uV = uV;
    res.uMax = Math.max(taux.M, taux.boul, taux.col, taux.plat, taux.V, taux.soudSem, taux.soudAme, taux.soudTr, taux.soudMod, taux.gous, taux.paroi, taux.semC, taux.raidC, taux.ameC);
    return res;
  }
  /* paramètre de transformation β (Tab. 5.4, valeurs approchées) : une poutre 1 ; deux poutres : moments égaux 0, de même signe 1, de signes opposés 2 */
  /* ---------- modèle en plaques de la platine (3.36) : isovaleurs, indicatif et hors taux ----------
     Moteur CBFEM d'AN1 (commun/cbfem.js, à charger par la page) : platine MITC4 élasto-plastique (von Mises, f_y de la platine) ;
     barre attachée (poutre ; poteau en tête de poteau) indéformable, soudée sur la platine (lignes moyennes de ses parois, jarret compris) ;
     appui de contact unilatéral sur la pièce en vis-à-vis, limité à sa largeur (semelle du poteau ; semelle inférieure de la poutre en tête de
     poteau ; continuité : plan de symétrie entre les deux platines, contact sur toute la platine) ; boulons en traction seule.
     À VÉRIFIER (calage sur les notes de comparaison, manuel) : raideur de contact k_c = E/t_f de la semelle en vis-à-vis (continuité : E/t_p) ;
     raideur d'un boulon E·A_s/L_b (L_b de la méthode des composantes ; continuité : demi-longueur, par symétrie).
     o : données de calculer() ou de tete() ; efforts : MEd (N·mm, convention du type), NEd (N, tête de poteau seulement, > 0 traction).
     Retour : { F (résultats CBFEM), inp, xc (abscisse du centre de la platine dans le repère des rangées), boulons:[{x, y, T}], Lb, ka, kc } ou { err }. */
  function ef(o) {
    if (typeof CBFEM === "undefined") return { err: "Moteur en plaques (commun/cbfem.js) non chargé." };
    if (o.u && !o.tete) {                                                                    // poutre en U (3.66 ; continuité 3.68) : modèle de calculerU (ressorts des boulons avec la souplesse du poteau, lecture du Tab. 6.11), géométrie réelle
      const R = calculer({ ...o, angle: 0, jarret: null, sansPlatine: true, colModele: !o.continu && estU(o.poteau) }); if (R.err) return R;
      const M = modeleU(o, R, false), F = lancerU(M); if (F.err) return { err: F.err };
      return { F, inp: M.inp, xc: M.xc, Lb: M.Lb, ka: M.B.length ? M.B[0].ka : 0, kc: M.kS, bS: M.bS, boulons: M.B.map((b, i) => ({ x: b.x, y: b.y, T: F.T[i] })), parois: M.parois };
    }
    const tt = !!o.tete, cont = !tt && !!o.continu, pl = o.platine, E = 210000;
    const A = tt ? o.poteau : o.poutre, S = tt ? o.poutre : cont ? null : o.poteau;
    const cosA = tt ? 1 : Math.cos((o.angle || 0) * Math.PI / 180), hb = A.h / cosA, tfb = A.tf / cosA;
    const J = !tt && o.jarret && o.jarret.h > 0 ? o.jarret : null, tfj = J ? J.tf / Math.cos(Math.atan2(J.h, Math.max(J.l, 1))) : 0, hTot = hb + (J ? J.h : 0);
    const xc = pl.hp / 2 - pl.haut, X = (x) => x - xc;
    const parois = [{ a: [X(tfb / 2), -A.b / 2], b: [X(tfb / 2), A.b / 2], t: tfb }, { a: [X(hb - tfb / 2), -A.b / 2], b: [X(hb - tfb / 2), A.b / 2], t: tfb }, { a: [X(tfb / 2), 0], b: [X(hb - tfb / 2), 0], t: A.tw }];
    if (J) parois.push({ a: [X(hb - tfb / 2), 0], b: [X(hTot - tfj / 2), 0], t: J.tw }, { a: [X(hTot - tfj / 2), -J.b / 2], b: [X(hTot - tfj / 2), J.b / 2], t: tfj });
    const Bt = ASM.boulon(o.boulon), inter = cont ? Math.max(0, o.inter || 0) : 0;
    const Lb = o.Lb > 0 ? o.Lb : (cont ? 2 * pl.tp + inter : pl.tp + S.tf) + 8 + 0.75 * Bt.d, ka = E * Bt.As / (cont ? Lb / 2 : Lb);
    const B = []; [...o.rangees].sort((a, b) => a - b).forEach((x) => { if (X(x) > -pl.hp / 2 && X(x) < pl.hp / 2) [-1, 1].forEach((s) => B.push({ x, y: s * o.w / 2 })); });
    if (!B.length) return { err: "Aucun boulon sur la platine." };
    const kS = cont ? E / pl.tp : E / S.tf, bS = cont ? Infinity : S.b / 2, kc = cont ? kS : (x, y) => (Math.abs(y) <= bS + 1e-6 ? kS : 0);
    const N = tt ? o.NEd || 0 : 0, My = (o.MEd || 0) - N * X(hb / 2);
    const fy = ASM.acier(o.nuPl || o.nuP || o.nuB || "S235", pl.tp).fy;
    const inp = { plaque: { lx: pl.hp, ly: pl.bp, t: pl.tp, fy }, A: B.map((b) => ({ x: X(b.x), y: b.y })), ka, kc, dw: ASM.dm(o.boulon), parois, comb: { N, Mx: 0, My } };
    let F; try { F = CBFEM.calculer(inp); } catch (e) { return { err: e.message }; }
    return { F, inp, xc, Lb, ka, kc: kS, bS, boulons: B.map((b, i) => ({ ...b, T: F.T[i] })), parois };
  }
  function betaTab(M1, M2) { if (M2 == null) return 1; if (Math.abs(M1 - M2) <= 1e-6 * Math.max(Math.abs(M1), Math.abs(M2), 1)) return 0; return M1 * M2 > 0 ? 1 : 2; }
  return { alpha, tronconT, omega, betaTab, calculer, calculerU, geoU, tete, ef };
})();
if (typeof module !== "undefined") module.exports = PLAB;
