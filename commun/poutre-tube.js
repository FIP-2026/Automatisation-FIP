/* =====================================================================
   POUTRE EN I, H OU U SOUDÉE SUR UNE FACE D'UN POTEAU EN TUBE CARRÉ OU RECTANGULAIRE (4.07), sans raidisseur (AS2, nœud N-TM), objet PTU
   ---------------------------------------------------------------------
   Appelé par PSO.calculer / PSO.geo quand le poteau est un tube (SHS, RHS). Poutre perpendiculaire au poteau, centrée sur la face chargée,
   soudée en bout par des cordons d'angle des deux côtés des ailes et de l'âme.
   Efforts au nu de la face du poteau, au centre de gravité de la poutre : NEd (> 0 traction), VEd, MEd (> 0 aile haute tendue) ;
   s0 : contrainte de compression maximale du poteau au nœud (N/mm², §7.2.1 (3), formule (7.1)).

   NF EN 1993-1-8 §7.5.2.1 (7), Tab. 7.13 : chaque aile de la poutre est un plat transversal de largeur b1, d'épaisseur t1, sur la face de largeur b0.
     β = b1/b0 ; n = s0/f_y0 (÷ γ_M5) ; k_m = 1,3·(1 − n) ≤ 1,0 (compression), 1,0 sinon
     ruine de la face          (β ≤ 0,85)          k_m·f_y0·t0²·(2 + 2,8·β)/√(1 − 0,9·β)/γ_M5
     écrasement des parois     (b1 ≥ b0 − 2·t0)    k_m·f_y0·t0·(2·t1 + 10·t0)/γ_M5
     poinçonnement             (b1 ≤ b0 − 2·t0)    f_y0·t0/√3·(2·t1 + 2·b_e,p)/γ_M5,  b_e,p = 10/(b0/t0)·b1 ≤ b1
     largeur efficace de l'aile                    f_y1·t1·b_eff/γ_M5,  b_eff = 10/(b0/t0)·(f_y0·t0)/(f_y1·t1)·b1 ≤ b1
     N_plat = le plus petit ; M_ip,Rd = N_plat·(h1 − t1) ; N_Rd = κ·N_plat, κ = 2 si η = h1/b0 ≥ 2·√(1 − β), interpolé entre 1 et 2 sinon
     §7.5.2.1 (5), (7.4) : N/N_Rd + M/M_ip,Rd ≤ 1
   Domaine : 0,5 ≤ β ≤ 1 et b0/t0 ≤ 30 (Tab. 7.13), h0/t0 ≤ 35 et 0,5 ≤ h0/b0 ≤ 2 (Tab. 7.8), t0 ≥ 2,5 mm (§7.1.1 (5)), section de classe 1 ou 2.
   Hors du domaine, une ligne « domaine » passe au-dessus de 100 % : le nœud n'est jamais déclaré vérifié.
   Compléments (méthode FIP) : cisaillement des parois latérales entre les deux ailes (M/(h1 − t1), aire A·h0/(b0 + h0) de NF EN 1993-1-1 §6.2.6 (3)) ;
     effort tranchant rendu à la face par les deux côtés de l'âme ; cordons d'aile vérifiés sur la seule largeur efficace.
   Cordons : pleine résistance des parois de la poutre demandée (§7.3.1 (4), §4.10 (5)) ; plus petits, alerte.
   Poutre en U : le Tab. 7.13 vise les profilés en I ou H et les plats ; l'aile d'un U centré est traitée comme un plat : MÉTHODE FIP, À VÉRIFIER.
   ===================================================================== */
const PTU = (() => {
  const estT = (p) => !!p && (p.f === "SHS" || p.f === "RHS"), estU = (p) => !!p && /^UP/.test(p.f || "");
  const R3 = Math.sqrt(3), R2 = Math.SQRT2, taux = (Ed, Rd) => (Rd > 0 ? Ed / Rd : Ed > 0 ? Infinity : 0);
  const vg = (v, n = 1) => v.toFixed(n).replace(".", ",");
  const ysU = (p) => (p.ys > 0 ? p.ys * 10 : (p.b * p.b * p.tf + (p.h - 2 * p.tf) * p.tw * p.tw / 2) / (2 * p.b * p.tf + (p.h - 2 * p.tf) * p.tw));
  /* gorge qui donne aux deux cordons la résistance de la paroi (épaisseur t) */
  const gorgePR = (nu, t) => { const a = ASM.acier(nu, t), fw = a.fu / (a.betaW * ASM.GAMMA.M2); return t * a.fy * R2 / (2 * fw * ASM.GAMMA.M0); };
  const gorges = (pb, nu) => ({ af: Math.max(3, Math.ceil(gorgePR(nu, pb.tf) - 0.05)), aw: Math.max(3, Math.ceil(gorgePR(nu, pb.tw) - 0.05)) });

  function geo(o) {
    const pb = o.poutre, pc = o.poteau, af = +o.af || 0, aw = +o.aw || 0;
    if (!pb || !pc || !(pb.h > 0 && pb.b > 0 && pb.tf > 0 && pb.tw > 0) || estT(pb)) return { err: "poutre sur poteau en tube : la poutre doit être un profilé en I, H ou U." };
    if (Math.abs(+o.alpha || 0) > 0.01) return { err: "poteau en tube : poutre perpendiculaire au poteau seulement (NF EN 1993-1-8 Tab. 7.13, plats transversaux) ; mettre la pente à 0." };
    if (!(af > 0) || !(aw > 0)) return { err: "gorges des cordons des ailes et de l'âme de la poutre à renseigner (valeurs positives)." };
    const face = o.face === "h" ? "h" : "b", b0 = face === "h" ? pc.h : pc.b, h0 = face === "h" ? pc.b : pc.h, t0 = pc.t || pc.tf;
    if (pb.b > b0 + 0.01) return { err: `la poutre (ailes de ${vg(pb.b, 0)} mm) est plus large que la face du tube (${vg(b0, 0)} mm) : elle déborde du poteau.` };
    const u = estU(pb), A = pb.A * 100, ys = u ? (o.ys > 0 ? +o.ys : ysU(pb)) : pb.b / 2, hwd = pb.h - 2 * pb.tf - 2 * (pb.r || 0);
    if (!(hwd > 0)) return { err: "profilé trop petit : pas de partie droite de l'âme pour les cordons." };
    return { tub: true, u, pb, pc, af, aw, face, b0, h0, t0, r0: pc.r || 0, z: pb.h - pb.tf, zc: pb.h - pb.tf, A, Af: pb.b * pb.tf, hwd, lw: hwd, beta: pb.b / b0, eta: pb.h / b0, ys, ey: u ? Math.max(0, ys - pb.tw / 2) : 0,
      yG: u ? pb.b / 2 - ys : 0, al: 0, ca: 1, sa: 0, Avb: pb.Avz > 0 ? pb.Avz * 100 : pb.h * pb.tw, Av0: pc.A * 100 * h0 / (b0 + h0) };
  }

  /* limites du domaine : [libellé, valeur, limite, taux > 1 si dépassé, référence] */
  function domaine(G, fy0) {
    const e = Math.sqrt(235 / fy0), c = Math.max(G.b0, G.h0) - 3 * G.t0;                              // partie droite de la paroi : b − 3·t (NF EN 1993-1-1 Tab. 5.2)
    return [["β = b₁/b₀ ≥ 0,50", G.beta, 0.5, 0.5 / G.beta, "NF EN 1993-1-8 Tab. 7.13"], ["b₀/t₀ ≤ 30", G.b0 / G.t0, 30, G.b0 / G.t0 / 30, "NF EN 1993-1-8 Tab. 7.13"], ["h₀/t₀ ≤ 35", G.h0 / G.t0, 35, G.h0 / G.t0 / 35, "NF EN 1993-1-8 Tab. 7.8"],
      ["h₀/b₀ ≤ 2", G.h0 / G.b0, 2, G.h0 / G.b0 / 2, "NF EN 1993-1-8 Tab. 7.8"], ["h₀/b₀ ≥ 0,5", G.h0 / G.b0, 0.5, 0.5 * G.b0 / G.h0, "NF EN 1993-1-8 Tab. 7.8"], ["t₀ ≥ 2,5 mm", G.t0, 2.5, 2.5 / G.t0, "NF EN 1993-1-8 §7.1.1 (5)"],
      ["classe 1 ou 2 : c/t₀ ≤ 38·ε", c / G.t0, 38 * e, c / G.t0 / (38 * e), "NF EN 1993-1-1 Tab. 5.2 (paroi comprimée)"]].map(([n, v, lim, u, ref]) => ({ n, v, lim, u, ref, ok: u <= 1 + 1e-9 }));
  }

  /* résistance d'une aile de la poutre traitée comme un plat transversal (Tab. 7.13) */
  function plat(G, fy0, fy1, s0) {
    const { b0, t0, beta } = G, b1 = G.pb.b, t1 = G.pb.tf, g5 = ASM.GAMMA.M5, n = Math.max(0, s0 || 0) / fy0 / g5, km = n > 0 ? Math.min(1, Math.max(0, 1.3 * (1 - n))) : 1;
    const bep = Math.min(b1, 10 / (b0 / t0) * b1), beff = Math.min(b1, 10 / (b0 / t0) * (fy0 * t0) / (fy1 * t1) * b1), L = [];
    if (beta <= 0.85) L.push({ k: "face", n: "ruine de la face du tube", N: km * fy0 * t0 * t0 * (2 + 2.8 * beta) / Math.sqrt(1 - 0.9 * beta) / g5 });
    if (b1 >= b0 - 2 * t0) L.push({ k: "parois", n: "écrasement des parois latérales", N: km * fy0 * t0 * (2 * t1 + 10 * t0) / g5 });
    if (b1 <= b0 - 2 * t0) L.push({ k: "poinc", n: "poinçonnement de la face", N: fy0 * t0 / R3 * (2 * t1 + 2 * bep) / g5 });
    L.push({ k: "beff", n: "largeur efficace de l'aile de la poutre", N: fy1 * t1 * beff / g5 });
    const min = L.reduce((p, q) => (q.N < p.N ? q : p)), lim = 2 * Math.sqrt(Math.max(0, 1 - beta)), kappa = lim > 0 ? 1 + Math.min(1, G.eta / lim) : 2;
    return { n, km, bep, beff, modes: L, min, N: min.N, kappa, NRd: kappa * min.N, MRd: min.N * G.z };
  }

  function calculer(o) {
    const G = geo(o); if (G.err) return { err: G.err };
    const { pb, pc, af, aw, z, b0, t0 } = G, nuB = o.nuB || "S235", nuC = o.nuC || nuB, gM0 = ASM.GAMMA.M0, gM2 = ASM.GAMMA.M2;
    const acF = ASM.acier(nuB, pb.tf), acW = ASM.acier(nuB, pb.tw), ac0 = ASM.acier(nuC, t0), N = o.NEd || 0, V = Math.abs(o.VEd || 0), M = o.MEd || 0;
    const p = plat(G, ac0.fy, acF.fy, o.s0), alertes = [], info = [], lignes = [], T = {}, cordons = [];
    const ligne = (cle, nom, ref, Ed, Rd, un) => { const u = taux(Ed, Rd); T[cle] = u; lignes.push({ cle, n: nom, ref, Ed, Rd, u, un: un || "N" }); return u; };
    const Fh = M / z + N / 2, Fb = -M / z + N / 2, Fmax = Math.max(Math.abs(Fh), Math.abs(Fb)), Mx = V * G.ey, QT = Mx / z;
    const dom = domaine(G, ac0.fy); dom.filter((d) => !d.ok).forEach((d, i) => { ligne("dom" + i, `Hors du domaine de la norme : ${d.n}`, d.ref, d.u, 1, "r");
      alertes.push(`Hors du domaine de validité (${d.ref}) : ${d.n}, ici ${vg(d.v, 2)}. La norme ne donne pas de résistance pour ce nœud : le taux affiché ne vaut pas vérification.`); });

    /* nœud : interaction (7.4) */
    const uN = taux(Math.abs(N), p.NRd), uM = taux(Math.abs(M), p.MRd);
    if (Fmax > 1) { ligne("noeud", `Nœud soudé sur le tube : N/N_Rd + M/M_ip,Rd (${p.min.n})`, `NF EN 1993-1-8 §7.5.2.1 (5), formule (7.4), et Tab. 7.13${G.u ? " (aile du U traitée comme un plat transversal : méthode FIP, à vérifier)" : ""} : N_plat = ${vg(p.N / 1e3)} kN, M_ip,Rd = ${vg(p.MRd / 1e6, 2)} kN·m, N_Rd = ${vg(p.NRd / 1e3)} kN, k_m = ${vg(p.km, 2)}`, uN + uM, 1, "r");
      ligne("pan", "Parois latérales du tube : cisaillement entre les deux ailes de la poutre", `NF EN 1993-1-1 §6.2.6 : A·h₀/(b₀ + h₀)·f_y/(√3·γ_M0) = ${vg(G.Av0, 0)} mm² ; effort M/(h₁ − t₁), effort tranchant du poteau non déduit (méthode FIP)`, Math.abs(M) / z, G.Av0 * ac0.fy / (R3 * gM0));
      ligne("aile", "Aile de la poutre : effort du moment repris par les ailes seules", "NF EN 1993-1-1 §6.2.3, §6.2.4 : b·t_f·f_y/γ_M0", Fmax, G.Af * acF.fy / gM0); }
    if (V > 1) { ligne("vFace", "Face du tube : effort tranchant de part et d'autre de l'âme de la poutre", "Méthode FIP, NF EN 1993-1-1 §6.2.6 : 2·l_w·t₀·f_y0/(√3·γ_M0)", V, 2 * G.lw * t0 * ac0.fy / (R3 * gM0));
      ligne("cisB", "Âme de la poutre : effort tranchant", `NF EN 1993-1-1 §6.2.6 : A_v·f_y/(√3·γ_M0), A_v = ${vg(G.Avb, 0)} mm²`, V, G.Avb * acW.fy / (R3 * gM0)); }

    /* cordons (méthode directionnelle) : ailes sur la largeur efficace, âme sous l'effort tranchant */
    const fwd = (a1) => { const ac = a1.fu <= ac0.fu ? a1 : ac0; return { fw: ac.fu / (ac.betaW * gM2), fp: 0.9 * ac.fu / gM2 }; };
    const cordon = (nom, a, l, n1, t1, lim) => { const sw = Math.sqrt(2 * n1 * n1 + 3 * t1 * t1) / a, sp = n1 / (R2 * a), c = { nom, grp: "poutre", a, k: 2, l, n1, v1: 0, t1, sw, sp, fw: lim.fw, u: Math.max(taux(sw, lim.fw), taux(sp, lim.fp)), sPerp: sp, tPar: t1 / a }; cordons.push(c); return c; };
    const cF = [["haute", Fh], ["basse", Fb]].map(([k, F]) => cordon(`Aile ${k} de la poutre`, af, 2 * p.beff, Math.abs(F) / (2 * p.beff), QT / (2 * pb.b), fwd(acF)));
    const cW = cordon("Âme de la poutre", aw, 2 * G.lw, 0, V / (2 * G.lw), fwd(acW)), cM = cF[0].u >= cF[1].u ? cF[0] : cF[1];
    if (Fmax > 1 || QT > 1) { T.sAile = cM.u; lignes.push({ cle: "sAile", n: `Cordons des ailes de la poutre (a = ${vg(af, af % 1 ? 1 : 0)} mm, des deux côtés) : ${cM.nom.toLowerCase()}`, ref: `NF EN 1993-1-8 §4.5.3.2 (4.1) ; effort concentré sur la largeur efficace b_eff = ${vg(p.beff)} mm (Tab. 7.13, §4.10)`, Ed: cM.sw, Rd: cM.fw, u: cM.u, un: "s" }); }
    if (V > 1) { T.sAme = cW.u; lignes.push({ cle: "sAme", n: `Cordons de l'âme de la poutre (a = ${vg(aw, aw % 1 ? 1 : 0)} mm, des deux côtés)`, ref: "NF EN 1993-1-8 §4.5.3.2 (4.1) ; effort tranchant", Ed: cW.sw, Rd: cW.fw, u: cW.u, un: "s" }); }

    /* dispositions */
    const aF = gorgePR(nuB, pb.tf), aW = gorgePR(nuB, pb.tw);
    if (af < 3 || aw < 3) alertes.push("Gorge a < 3 mm (NF EN 1993-1-8 §4.5.2 (2)).");
    if (af < aF - 0.05) alertes.push(`Cordons des ailes a = ${vg(af)} mm : ils ne donnent pas la résistance de l'aile de la poutre (a ≥ ${vg(aF)} mm), demandée sur un profil creux (NF EN 1993-1-8 §7.3.1 (4), §4.10 (5)).`);
    if (aw < aW - 0.05) alertes.push(`Cordons de l'âme a = ${vg(aw)} mm : ils ne donnent pas la résistance de l'âme de la poutre (a ≥ ${vg(aW)} mm), demandée sur un profil creux (NF EN 1993-1-8 §7.3.1 (4)).`);
    if (af > t0 + 0.01) info.push(`Gorge des ailes (${vg(af)} mm) plus grande que l'épaisseur du tube (${vg(t0)} mm) : risque de percer la paroi, mode opératoire de soudage à qualifier par l'atelier.`);
    if (b0 - pb.b < 2 * G.r0 + 2 * af && b0 - pb.b >= 0) info.push(`La poutre arrive sur les angles arrondis du tube (rayon ${vg(G.r0)} mm) : préparation des bords à prévoir en rive.`);
    if (G.u) info.push(`Poutre en U : le Tab. 7.13 vise les profilés en I ou H et les plats transversaux. Méthode FIP : chaque aile du U, centrée sur la face, est traitée comme un plat (à vérifier ; export Nastran à l'appui).`);
    if (G.u && V > 1) info.push(`Poutre en U centrée sur la face : son centre de gravité est à ${vg(Math.abs(G.yG))} mm de l'axe du tube ; torsion du poteau V·y = ${vg(V * Math.abs(G.yG) / 1e4, 0)} daN·m, non vérifiée ici ; couple V·e_y = ${vg(Mx / 1e4, 0)} daN·m repris le long des cordons des ailes.`);
    info.push(`Contrainte de compression du poteau au nœud prise en compte : σ₀ = ${vg(Math.max(0, o.s0 || 0), 0)} N/mm², k_m = ${vg(p.km, 2)} (NF EN 1993-1-8 §7.2.1 (3), Tab. 7.13).`);
    info.push("Essais Nastran du 30/12/2026 (trois nœuds, acier sans écrouissage) : le dernier équilibre trouvé est à 96 … 100 % de M_ip,Rd. La formule n'a pas de marge cachée : le taux est limité à 90 % (règle FIP, pas une exigence de la NF EN 1993-1-8).");
    info.push("Tube continu de part et d'autre du nœud (domaine du Tab. 7.13) : un tube arrêté au niveau de la poutre, ouvert ou fermé par une platine, n'est pas couvert.");
    info.push("Non vérifiés ici : le poteau et la poutre eux-mêmes, le moment hors plan M_z, l'effort V_y et la torsion de la poutre, la fatigue. Rigidité en rotation non calculée : un nœud sur tube mince sans raidisseur est souple, ne pas le compter comme un encastrement parfait sans vérifier les flèches.");
    return { geo: G, plat: p, dom, taux: T, uLim: ASM.LIM_TUBE, uMax: Math.max(0, ...Object.values(T).filter((v) => !isNaN(v))), lignes, alertes, info, dispo: [], cordons, raid: [], ailes: [{ cote: "haut", F: Fh }, { cote: "bas", F: Fb }], Fh, Fb, Fmax, Nw: 0, Mx, QT, ey: G.ey, uN, uM, aPR: { af: aF, aw: aW } };
  }
  return { estT, estU, geo, domaine, plat, calculer, gorgePR, gorges, ysU };
})();
if (typeof module !== "undefined") module.exports = PTU;
