/* =====================================================================
   BARRE EN U ATTACHÉE PAR SES AILES SUR DEUX CORNIÈRES SOUDÉES SUR L'ÂME D'UNE POUTRE EN U (AS2, nœud N-AU, 3.71), objet ACO
   ---------------------------------------------------------------------
   Suspente, potelet ou console en U (UPN, UPE) posé dos à dos contre l'âme d'une poutre porteuse en U, les deux barres à 90°.
   Deux cornières, une de chaque côté de la barre : une aile soudée à plat sur l'âme de la poutre (cordons d'angle sur son pourtour),
   l'autre aile, saillante, boulonnée sur la face extérieure d'une aile de la barre (une file de boulons le long de la barre).
   Boulons non précontraints (catégorie A, NF EN 1993-1-8 §3.4.1), un plan de cisaillement par cornière. Les âmes ne sont pas boulonnées.

   Repère de la barre attachée : x le long de la barre, du bout vers la barre courante ; origine au centre des boulons.
   Efforts de la combinaison, donnés au centre de gravité de la barre attachée, au droit du centre des boulons :
     NEd (N > 0 : traction, la barre tire hors de l'attache), VEd (perpendiculaire aux ailes de la barre, donc le long de la poutre),
     MEd (moment dans le plan des âmes), FyEd (perpendiculaire aux âmes, > 0 : la barre est tirée hors de l'âme de la poutre).

   Méthode FIP (3.71), équilibre simple et valeurs prudentes :
     effort le long de la barre dans chaque cornière : N/2 ± M/h (h : hauteur de la barre, distance entre les deux plans de cisaillement) ;
     effort perpendiculaire aux âmes : V_y/2 par cornière ; excentrement de N entre le centre de gravité de la barre (y_s) et la file de boulons (y_b) :
       moment (N/2)·(y_s − y_b) dans le plan de chaque aile, repris par la file (efforts en travers ± m·x_i/Σx²) ;
     effort V_z perpendiculaire aux ailes : traction des boulons de la cornière tirée ; la rotation de la barre concentre cette traction sur un boulon :
       tout V_z sur un seul boulon (valeur prudente) ; l'autre cornière est en appui (non comptée).
   Boulon : cisaillement, pression diamétrale sur l'aile de la cornière et sur l'aile de la barre selon le sens de l'effort (Tab. 3.4, interaction des
     composantes : recommandations CNC2M N0175 §2.1 (5)), traction, poinçonnement, interaction traction – cisaillement.
   Aile saillante de la cornière et aile de la barre sous la traction du boulon : flexion en console depuis le congé, sans effet de levier
     (transposition du tronçon en T, Tab. 6.2, mode 1 sans effet de levier : F = M_pl/m par côté ; longueur efficace d'une rangée d'extrémité prise seule, Tab. 6.4).
   Aile saillante de la cornière : cisaillement (sections brute et nette), cisaillement de bloc (3.10) ; aile de la barre : cisaillement de bloc ;
     barre tendue : section nette des deux ailes seules (choix FIP prudent : NF EN 1993-1-1 §6.2.3 (5) et NF EN 1993-1-8 §3.10.3 (1) demandent de tenir compte d'une attache non symétrique sans donner de règle pour ce cas).
   Cordons des cornières (§4.5.3.2, méthode directionnelle) : seul le cordon du talon (le long de l'aile saillante) est compté (valeur prudente :
     l'aile soudée, mince, ne mobilise guère le cordon opposé) : cisaillement longitudinal F_x/(a·L), contrainte normale du moment F_x·y_b
     (répartition élastique sur la longueur) et de V_y/2, cisaillement transversal de la traction du boulon (pointe élastique d'une plaque en
     console : 2·T/(π·y_b) par unité de longueur).
   Rigidité (indicative) : composantes k_11 et k_12 du Tab. 6.11 (ASM.rigAttache) par cornière, S_j = K·h²/2.
   Non vérifiés ici : l'âme de la poutre porteuse (flexion locale sous les cornières), les deux barres (flexion, cisaillement, torsion), le moment M_z
   et la torsion de la barre attachée. Prédimensionnement – non valable pour exécution.
   ===================================================================== */
const ACO = (() => {
  const estU = (p) => !!p && /^UP/.test(p.f || "");
  const taux = (Ed, Rd) => (Rd > 0 ? Ed / Rd : Ed > 0 ? Infinity : 0);
  const vg = (v, n = 1) => v.toFixed(n).replace(".", ",");
  /* distance du dos de l'âme au centre de gravité d'un U (catalogue : ys en cm si présent ; sinon section en trois rectangles) */
  const ysU = (p) => (p.ys > 0 ? p.ys * 10 : (2 * p.b * p.tf * p.b / 2 + (p.h - 2 * p.tf) * p.tw * p.tw / 2) / (2 * p.b * p.tf + (p.h - 2 * p.tf) * p.tw));
  /* longueur efficace d'un boulon d'extrémité de file pris seul (un seul boulon tendu), console sans effet de levier : Tab. 6.4, rangée d'extrémité, modes circulaires et non circulaires */
  const leff = (m, e, e1) => Math.min(2 * Math.PI * m, Math.PI * m + 2 * e1, 4 * m + 1.25 * e, 2 * m + 0.625 * e + e1);

  /* o : { poutre (barre attachée, U), support (poutre porteuse, U), nuB, nuS (défaut nuB), nuC (cornières, défaut nuB), boulon, classe, filete (défaut vrai),
           nb (boulons par cornière, ≥ 2), p1, e1 (pince en bout de la barre), yb (du plan de joint – dos de l'âme de la barre – à la file de boulons),
           la (aile saillante, boulonnée), ls (aile soudée), ta, ra (congé, défaut ta), La (longueur des cornières, centrées sur les boulons), a (gorge),
           dz (centre des boulons par rapport à la mi-hauteur de l'âme de la poutre), ys (mm, facultatif), NEd, VEd, MEd (N, N·mm), FyEd (N) } */
  function geo(o) {
    const pa = o.poutre, ps = o.support;
    if (!pa || !ps) return { err: "profilé de la barre attachée ou de la poutre porteuse manquant." };
    if (!estU(pa) || !estU(ps)) return { err: "attache par cornières sur les ailes : la barre attachée et la poutre porteuse doivent être des profilés en U (UPN, UPE)." };
    const n = Math.round(o.nb || 0), p1 = +o.p1 || 0, e1 = +o.e1 || 0, yb = +o.yb || 0, la = +o.la || 0, ls = +o.ls || 0, ta = +o.ta || 0, La = +o.La || 0, a = +o.a || 0, dz = +o.dz || 0, ra = o.ra > 0 ? +o.ra : ta;
    if (n < 2) return { err: "au moins deux boulons par cornière sont nécessaires (un seul boulon par aile laisse la barre tourner autour de la ligne des deux boulons)." };
    if (!(p1 > 0) || !(e1 > 0) || !(yb > 0)) return { err: "entraxe p1, pince e1 et position y_b de la file de boulons à renseigner (valeurs positives)." };
    if (!(la > 0) || !(ls > 0) || !(ta > 0) || !(La > 0) || !(a > 0)) return { err: "cornières : ailes, épaisseur, longueur et gorge des cordons à renseigner (valeurs positives)." };
    const B = ASM.boulon(o.boulon), d0 = B.d0, e1a = (La - (n - 1) * p1) / 2, e2a = la - yb, e2f = pa.b - yb;
    if (e1a < d0 / 2 + 1) return { err: `cornières trop courtes : ${vg(La, 0)} mm pour ${n} boulons à l'entraxe de ${vg(p1, 0)} mm (trous hors de la cornière) : allonger les cornières ou réduire l'entraxe.` };
    const mC = yb - ta - 0.8 * ra, mF = yb - pa.tw - 0.8 * (pa.r || 0);
    if (e2a < d0 / 2 + 1 || mC <= 0) return { err: `file de boulons hors de la partie plane de l'aile saillante des cornières (y_b = ${vg(yb, 0)} mm pour une aile de ${vg(la, 0)} mm, épaisseur ${vg(ta, 0)} mm) : revoir y_b ou la cornière.` };
    if (e2f < d0 / 2 + 1 || mF <= 0) return { err: `file de boulons hors de la partie plane de l'aile de la barre attachée (y_b = ${vg(yb, 0)} mm pour une aile de ${vg(pa.b, 0)} mm, âme et congé ${vg(pa.tw + (pa.r || 0), 0)} mm) : revoir y_b.` };
    const xs = Array.from({ length: n }, (_, i) => (i - (n - 1) / 2) * p1), Sx2 = xs.reduce((s, x) => s + x * x, 0), xBout = -(e1 + (n - 1) * p1 / 2), rond = ASM.dm(o.boulon) / 2 + 2;
    return { pa, ps, n, p1, e1, yb, la, ls, ta, ra, La, a, dz, xs, Sx2, xBout, d0, d: B.d, B, e1a, e2a, e2f, mC, mF, hs: pa.h, rond,
      jeuC: yb - ta - ra, jeuF: yb - pa.tw - (pa.r || 0), ysA: o.ys > 0 ? +o.ys : ysU(pa), nTot: 2 * n };
  }

  function calculer(o) {
    const G = geo(o); if (G.err) return { err: G.err };
    const { pa, ps, n, p1, e1, yb, la, ls, ta, La, a, d0, d, e1a, e2a, e2f, mC, mF, hs } = G, cl = ASM.classe(o.classe), fub = cl.fub, gM0 = ASM.GAMMA.M0, gM2 = ASM.GAMMA.M2;
    const nuB = o.nuB || "S235", nuS = o.nuS || nuB, nuC = o.nuC || nuB, filete = o.filete !== false, FvRd = ASM.FvRd(o.boulon, o.classe, filete), FtRd = ASM.FtRd(o.boulon, o.classe);
    const acF = ASM.acier(nuB, pa.tf), acC = ASM.acier(nuC, ta), acS = ASM.acier(nuS, ps.tw), tMin = Math.min(ta, pa.tf), BpRd = ASM.BpRd(ASM.dm(o.boulon), tMin, ta <= pa.tf ? acC.fu : acF.fu);
    const N = o.NEd || 0, V = o.VEd || 0, M = o.MEd || 0, Fy = Math.max(0, o.FyEd || 0);
    const alertes = [], info = [], dispo = [], lignes = [], T = {};
    const ligne = (cle, nom, ref, Ed, Rd, un) => { const u = taux(Ed, Rd); T[cle] = u; lignes.push({ cle, n: nom, ref, Ed, Rd, u, un: un || "N" }); return u; };
    const INF = Infinity, lim = (fu) => Math.min(fub / fu, 1), pos = (v) => Math.max(0, v);

    /* ---- efforts des deux cornières (s = +1, −1) et de leurs boulons, dans le plan des ailes de la barre ---- */
    const sT = Math.abs(V) > 1 ? (V > 0 ? -1 : 1) : 0, Tb = Math.abs(V) > 1 ? Math.abs(V) : 0;   // cornière tirée par V_z ; tout V_z sur un boulon (prudent)
    /* pression diamétrale sur l'aile saillante de la cornière : le boulon la pousse dans le sens de l'effort (fx, fy) */
    const fbC = (i, fx, fy) => { const ax = Math.min(fx > 0 ? (i === n - 1 ? e1a / (3 * d0) : p1 / (3 * d0) - 0.25) : (i === 0 ? e1a / (3 * d0) : p1 / (3 * d0) - 0.25), lim(acC.fu)), k1x = Math.min(2.8 * e2a / d0 - 1.7, 2.5);
      const ay = Math.min(fy > 0 ? e2a / (3 * d0) : INF, lim(acC.fu)), k1y = Math.min(i === 0 || i === n - 1 ? 2.8 * e1a / d0 - 1.7 : INF, 1.4 * p1 / d0 - 1.7, 2.5);
      return { x: pos(k1x) * pos(ax) * acC.fu * d * ta / gM2, y: pos(k1y) * pos(ay) * acC.fu * d * ta / gM2 }; };
    /* aile de la barre : le boulon la pousse dans le sens opposé (−fx, −fy) ; pince en bout seulement vers le bout de la barre ; vers l'âme : pas de bord libre */
    const fbF = (i, fx, fy) => { const ax = Math.min(fx > 0 ? (i === 0 ? e1 / (3 * d0) : p1 / (3 * d0) - 0.25) : (i < n - 1 ? p1 / (3 * d0) - 0.25 : INF), lim(acF.fu)), k1x = Math.min(2.8 * e2f / d0 - 1.7, 2.5);
      const ay = Math.min(fy < 0 ? e2f / (3 * d0) : INF, lim(acF.fu)), k1y = Math.min(i === 0 ? 2.8 * e1 / d0 - 1.7 : INF, 1.4 * p1 / d0 - 1.7, 2.5);
      return { x: pos(k1x) * pos(ax) * acF.fu * d * pa.tf / gM2, y: pos(k1y) * pos(ay) * acF.fu * d * pa.tf / gM2 }; };
    const corn = [1, -1].map((s) => ({ s, Fx: N / 2 + s * M / hs, Fy: Fy / 2, m: (N / 2) * (G.ysA - yb), T: s === sT ? Tb : 0 }));
    const boulons = [];
    corn.forEach((c) => G.xs.forEach((x, i) => { const fx = c.Fx / n, fy = c.Fy / n + (G.Sx2 > 0 ? c.m * x / G.Sx2 : 0), Fv = Math.hypot(fx, fy), RC = fbC(i, fx, fy), RF = fbF(i, fx, fy);
      boulons.push({ s: c.s, i, x, fx, fy, Fv, FbC: RC, FbF: RF, uV: taux(Fv, FvRd), uBc: Math.hypot(fx / RC.x, fy / RC.y), uBf: Math.hypot(fx / RF.x, fy / RF.y), Ft: 0, uT: 0, uVT: taux(Fv, FvRd) }); }));
    const mx = (k, L = boulons) => L.reduce((p, b) => (b[k] > p[k] ? b : p), L[0]);
    if (Tb > 0) { const b = mx("Fv", boulons.filter((q) => q.s === sT)); b.Ft = Tb; b.uT = taux(Tb, Math.min(FtRd, BpRd)); b.uVT = ASM.interactionVT(b.Fv, FvRd, b.Ft, FtRd); }
    const bV = mx("Fv"), bBc = mx("uBc"), bBf = mx("uBf");
    ligne("cis", `Cisaillement du boulon le plus chargé (${n} boulons par cornière, un plan de cisaillement${filete ? ", partie filetée" : ""})`, "NF EN 1993-1-8 Tab. 3.4 ; effort le long de la barre N/2 ± M/h par cornière, h : hauteur de la barre", bV.Fv, FvRd);
    T.pdC = bBc.uBc; lignes.push({ cle: "pdC", n: "Pression diamétrale sur l'aile saillante de la cornière", ref: "Tab. 3.4 ; pinces de la cornière selon le sens de l'effort ; interaction des composantes, recommandations CNC2M N0175 §2.1 (5)", Ed: bBc.Fv, Rd: bBc.uBc > 0 ? bBc.Fv / bBc.uBc : Math.min(bBc.FbC.x, bBc.FbC.y), u: T.pdC, un: "N" });
    T.pdF = bBf.uBf; lignes.push({ cle: "pdF", n: "Pression diamétrale sur l'aile de la barre attachée", ref: "Tab. 3.4 ; pince en bout si le boulon pousse vers le bout de la barre ; interaction des composantes, CNC2M §2.1 (5)", Ed: bBf.Fv, Rd: bBf.uBf > 0 ? bBf.Fv / bBf.uBf : Math.min(bBf.FbF.x, bBf.FbF.y), u: T.pdF, un: "N" });

    /* ---- traction : boulon, poinçonnement, interaction, ailes en flexion ---- */
    const lC = leff(mC, e2a, e1a), lF = leff(mF, e2f, e1), TRdC = 0.25 * lC * ta * ta * acC.fy / gM0 / mC, TRdF = 0.25 * lF * pa.tf * pa.tf * acF.fy / gM0 / mF;
    if (Tb > 0) {
      const bT = mx("Ft");
      ligne("tr", "Traction du boulon de la cornière tirée (tout V_z sur un boulon, valeur prudente)", "Tab. 3.4 ; la rotation de la barre concentre la traction sur un boulon ; l'autre cornière, en appui, n'est pas comptée", bT.Ft, FtRd);
      ligne("poin", "Poinçonnement de l'aile la plus mince sous la tête du boulon", "Tab. 3.4 : B_p,Rd = 0,6·π·d_m·t·f_u/γ_M2", bT.Ft, BpRd);
      T.vt = bT.uVT; lignes.push({ cle: "vt", n: "Interaction traction – cisaillement du boulon tendu", ref: "Tab. 3.4 : F_v,Ed/F_v,Rd + F_t,Ed/(1,4·F_t,Rd) ≤ 1", Ed: bT.uVT, Rd: 1, u: bT.uVT, un: "" });
      ligne("flC", "Aile saillante de la cornière en flexion sous la traction du boulon", `Transposition du Tab. 6.2 (mode 1 sans effet de levier) : 0,25·l_eff·t²·f_y/(γ_M0·m), m = ${vg(mC)} mm, l_eff = ${vg(lC, 0)} mm`, bT.Ft, TRdC);
      ligne("flF", "Aile de la barre attachée en flexion sous la traction du boulon", `Transposition du Tab. 6.2 (mode 1 sans effet de levier) : m = ${vg(mF)} mm, l_eff = ${vg(lF, 0)} mm`, bT.Ft, TRdF);
    }

    /* ---- aile saillante de la cornière et aile de la barre : cisaillement, cisaillement de bloc, section nette ---- */
    const FxMax = Math.max(...corn.map((c) => Math.abs(c.Fx))), FxBout = Math.max(0, ...corn.map((c) => c.Fx));
    if (FxMax > 1) {
      const VplC = La * ta * acC.fy / Math.sqrt(3) / gM0, VnC = (La - n * d0) * ta * acC.fu / Math.sqrt(3) / gM2;
      ligne("cisC", "Aile saillante de la cornière : cisaillement le long de la file (sections brute et nette)", "NF EN 1993-1-1 §6.2.6 : A_v·f_y/(√3·γ_M0) ; section nette : A_v,net·f_u/(√3·γ_M2)", FxMax, Math.min(VplC, VnC));
      const AnvC = ta * pos(e1a + (n - 1) * p1 - (n - 0.5) * d0), AntC = ta * pos(e2a - d0 / 2);
      ligne("blC", "Aile saillante de la cornière : cisaillement de bloc", "NF EN 1993-1-8 §3.10.2 (3.10), file excentrée : 0,5·f_u·A_nt/γ_M2 + f_y·A_nv/(√3·γ_M0)", FxMax, ASM.bloc({ fu: acC.fu, fy: acC.fy, Ant: AntC, Anv: AnvC, excentre: true }));
    }
    if (FxBout > 1) { const Anv = pa.tf * pos(e1 + (n - 1) * p1 - (n - 0.5) * d0), Ant = pa.tf * pos(e2f - d0 / 2);
      ligne("blF", "Aile de la barre attachée : cisaillement de bloc vers le bout de la barre", "NF EN 1993-1-8 §3.10.2 (3.10), file excentrée", FxBout, ASM.bloc({ fu: acF.fu, fy: acF.fy, Ant, Anv, excentre: true })); }
    if (N > 0) { const Anet = 2 * pa.tf * (pa.b - d0), NuRd = 0.9 * Anet * acF.fu / gM2;
      ligne("net", "Barre attachée tendue : section nette des deux ailes", "NF EN 1993-1-1 §6.2.3 : 0,9·A_net·f_u/γ_M2 ; seules les ailes, attachées, sont comptées (choix FIP prudent ; §6.2.3 (5) et NF EN 1993-1-8 §3.10.3 (1))", N, NuRd); }

    /* ---- cordons des cornières : cordon du talon seul (méthode directionnelle, §4.5.3.2) ---- */
    const acW = acC.fu <= acS.fu ? acC : acS, fw = acW.fu / (acW.betaW * gM2), fPerp = 0.9 * acW.fu / gM2;
    const soud = corn.map((c) => { const tau = Math.abs(c.Fx) / (a * La), nM = 6 * Math.abs(c.Fx) * yb / (a * La * La), nV = c.Fy / (a * La), nn = nM + nV, v = c.T > 0 ? 2 * c.T / (Math.PI * yb * a) : 0;
      const sw = Math.sqrt(2 * (nn * nn + v * v) + 2 * nn * v + 3 * tau * tau), sp = (nn + v) / Math.SQRT2;
      return { s: c.s, tau, nM, nV, n: nn, v, sw, sp, u: Math.max(taux(sw, fw), taux(sp, fPerp)) }; });
    const sM = soud.reduce((p, q) => (q.u > p.u ? q : p), soud[0]);
    if (sM.sw > 0.5) { T.soud = sM.u; lignes.push({ cle: "soud", n: `Cordons des cornières (a = ${vg(a, a % 1 ? 1 : 0)} mm) : cordon du talon, méthode directionnelle`, ref: "§4.5.3.2 (4.1) ; seul le cordon le long de l'aile saillante est compté (valeur prudente) ; moment F_x·y_b réparti élastiquement, pointe de la traction du boulon", Ed: sM.sw, Rd: sM.u > 0 ? sM.sw / sM.u : fw, u: sM.u, un: "MPa" }); }

    /* ---- dispositions constructives et alertes ---- */
    const D1 = ASM.dispositions({ e1: e1a, e2: e2a, p1, p2: 99, d0, t: ta, n, nr: 1 }), D2 = ASM.dispositions({ e1, e2: e2f, p1, p2: 99, d0, t: pa.tf, n, nr: 1 });
    dispo.push({ grp: "Aile saillante des cornières", ...D1 }, { grp: "Aile de la barre attachée", ...D2 });
    if (a < 3) alertes.push(`Gorge des cordons a = ${vg(a)} mm < 3 mm (NF EN 1993-1-8 §4.5.2 (2)).`);
    if (a > 0.7 * ta + 0.05) alertes.push(`Gorge des cordons a = ${vg(a)} mm > 0,7·t = ${vg(0.7 * ta)} mm : non réalisable sur le chant de l'aile soudée de la cornière.`);
    if (G.jeuC < G.rond) alertes.push(`File de boulons proche du congé des cornières (${vg(G.jeuC, 0)} mm entre l'axe du boulon et le congé) : place insuffisante pour la rondelle et la clé.`);
    if (G.jeuF < G.rond) alertes.push(`File de boulons proche du congé de la barre attachée (${vg(G.jeuF, 0)} mm entre l'axe du boulon et le congé) : place insuffisante pour la rondelle et la clé.`);
    const platS = ps.h / 2 - ps.tf - (ps.r || 0), dep = Math.abs(G.dz) + La / 2 - platS;
    if (dep > 0.5) alertes.push(`Les cornières (${vg(La, 0)} mm) dépassent de ${vg(dep, 0)} mm la partie plane de l'âme de la poutre porteuse (${vg(2 * platS, 0)} mm entre les congés) : cordons d'extrémité dans les congés, à raccourcir ou à vérifier.`);
    { const sp = soud.find((q) => q.s === sT); if (Tb > 0 && sp && sp.u > 0.7) alertes.push(`Cordons de la cornière tirée chargés à ${vg(sp.u * 100, 0)} % avec un boulon tendu : le modèle en plaques de la note de comparaison trouve une pointe locale plus forte au droit de ce boulon (début de plastification du cordon : 98 % pour 72 % par ce calcul, manuel) ; augmenter la gorge ou allonger les cornières.`); }
    if (ps.tw < ta) alertes.push(`Âme de la poutre porteuse (${vg(ps.tw)} mm) plus mince que les cornières (${vg(ta)} mm) : sa flexion locale sous les cornières n'est pas vérifiée ici.`);
    if ((o.FyEd || 0) < -1) info.push("V_y < 0 : la barre appuie sur l'âme de la poutre (contact âme contre âme) ; cet effort ne passe pas par les cornières et n'est pas compté.");
    if (Tb > 0) info.push("V_z, perpendiculaire aux ailes de la barre : repris en traction par les boulons de la cornière tirée ; la rotation de la barre concentre cette traction sur un boulon (tout V_z sur un boulon, valeur prudente) ; l'appui sur l'autre cornière n'est pas compté.");
    info.push("Cordons : cordon d'angle sur tout le pourtour de l'aile soudée, y compris le long du talon (à souder avant la pose de la barre, arasé). L'aile soudée, mince, charge surtout le cordon du talon : le calcul ne compte que lui (valeur prudente). Sans cordon au talon, ce calcul ne s'applique pas.");
    info.push("Attache de deux profilés en U par cornières : hors du domaine des méthodes de composantes (NF EN 1993-1-8 §6.2, profilés en I ou H). Méthode FIP qualifiée sur une note de comparaison (manuel) : prédimensionnement.");
    info.push("Non vérifiés ici : la flexion locale de l'âme de la poutre porteuse sous les cornières, la flexion, le cisaillement et la torsion des deux barres, le moment M_z et la torsion de la barre attachée.");

    /* ---- rigidité (indicative) : composantes du Tab. 6.11 par cornière ; rotation : deux cornières à ± h/2 ---- */
    const rg = ASM.rigAttache({ d, d0, n, fub, plans: 1, excentre: false, plats: [{ t: ta, e: e1a, p: p1, fu: acC.fu }, { t: pa.tf, e: e1, p: p1, fu: acF.fu }] });
    const FbMin = Math.min(...[0, n - 1].map((i) => Math.min(fbC(i, 1, 0).x, fbC(i, -1, 0).x, fbF(i, 1, 0).x, fbF(i, -1, 0).x)));
    const rig = { ...rg, Sj: rg.K * hs * hs / 2, SjPr: rg.Kpr * hs * hs / 2, MRdB: hs * n * Math.min(FvRd, FbMin) };

    const uMax = Math.max(0, ...Object.values(T).filter((v) => !isNaN(v)));
    return { geo: G, taux: T, uMax, lignes, alertes, info, dispo, boulons, corn, soud, sT, Tb, rig, FvRd, FtRd, BpRd, TRdC, TRdF, lC, lF, fw, d0, d, n, ysA: G.ysA };
  }

  return { calculer, geo, estU, ysU };
})();
if (typeof module !== "undefined") module.exports = ACO;
