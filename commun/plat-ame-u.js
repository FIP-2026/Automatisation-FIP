/* =====================================================================
   POUTRE EN U ATTACHÉE PAR UN PLAT D'ÂME SUR LA SEMELLE D'UN POTEAU EN U (AS2, nœud N-DC, 3.74), objet PAU
   ---------------------------------------------------------------------
   Attache articulée : plat (gousset) soudé par deux cordons d'angle sur la semelle du poteau, au droit de son âme, et boulonné
   sur l'âme de la poutre. Les deux U ont leurs ailes du même côté. Effort tranchant V_Ed seul.
     « int » : plat entre les ailes de la poutre, contre la face intérieure de son âme (dos des deux U alignés) ;
     « ext » : plat contre le dos de la poutre (plat au nu du dos du poteau, poutre décalée de l'épaisseur du plat).

   Dans le plan de l'âme : moteur de l'attache articulée (ATT, 3.53), inchangé : rotule en enveloppe (boulons sous V et V·e,
     soudure sous V et V·e), cisaillement, bloc, flexion du plat, pression diamétrale, critères d'articulation.
   Hors du plan (méthode FIP, 3.74) : l'effort de la poutre passe par son centre de gravité, à y_s du dos de l'âme (convention
     des assemblages de U, 3.69 à 3.73). Il est repris dans le plan de joint (plan de cisaillement des boulons), à e_i du centre
     de gravité, et dans l'axe du plat, à e_p :
       couple V·e_i entre l'âme et le plat : traction des boulons et appui des pièces, par deux modèles en plaques (moteur CBFEM d'AN1) :
         A – âme de la poutre tenue par ses deux ailes (corps indéformable), appuyée sur le plat supposé indéformable ;
         B – plat encastré sur sa soudure (corps indéformable), appuyé sur l'âme supposée indéformable ;
         traction de calcul = enveloppe des deux modèles × K_MOD (1,10, coefficient de modèle FIP des assemblages de U) ;
         déformation plastique de l'âme et du plat ≤ 5 % (NF EN 1993-1-5 annexe C) ;
       couple V·e_p dans le plat (torsion) : interaction plastique d'une section rectangulaire, borne inférieure
         M/M_pl + (V/V_pl + T/T_pl)² ≤ 1, T_pl = f_y/√3·t_p²/2·(h_p − t_p/3) (torsion plastique d'une section rectangulaire, mécanique des matériaux : la NF EN 1993-1-1 §6.2.7 (1) et (6), relue en 3.89, pose T_Ed ≤ T_Rd sans donner T_Rd d'un plat ; méthode FIP) ;
       cordons du plat : le couple V·e_p s'ajoute en cisaillement longitudinal de sens opposé dans les deux cordons,
         bras de levier z_w = t_p + 2·√2·a/3 ; méthode directionnelle (NF EN 1993-1-8 §4.5.3.2), sans coefficient de modèle ;
         alerte si la gorge n'a pas la pleine résistance et travaille à plus de 70 % (règle des cordons des assemblages de U, validée par l'utilisateur en 3.73).
   Poteau : cisaillement local de l'âme seule au droit du plat (une section de hauteur h_p).
   Non vérifiés ici : la torsion de la poutre (effort hors de son centre de cisaillement : valeur indicative de Saint-Venant donnée en alerte),
     la flexion et la torsion du poteau, l'effort normal. Prédimensionnement – non valable pour exécution.

   Unités : N, mm, MPa. Dépend de commun/assemblages.js (ASM), commun/attache.js (ATT) et commun/cbfem.js (CBFEM, non modifié).
   ===================================================================== */
const PAU = (() => {
  const E = 210000, K_MOD = 1.10, K_AL = 0.70, R3 = Math.sqrt(3), R2 = Math.SQRT2, CACHE = new Map();
  const estU = (p) => !!p && /^UP/.test(p.f || "");
  const fr = (v, n) => v.toFixed(n).replace(".", ",");
  const taux = (Ed, Rd) => (Rd > 0 ? Ed / Rd : Ed > 0 ? Infinity : 0);
  /* centre de gravité (depuis le dos de l'âme) et centre de cisaillement (depuis l'axe de l'âme, côté dos) d'un U ; inertie de torsion */
  const ysU = (p) => (p.ys > 0 ? p.ys * 10 : (2 * p.b * p.tf * p.b / 2 + (p.h - 2 * p.tf) * p.tw * p.tw / 2) / (2 * p.b * p.tf + (p.h - 2 * p.tf) * p.tw));
  const ecU = (p) => { const b = p.b - p.tw / 2, h = p.h - p.tf; return 3 * b * b * p.tf / (6 * b * p.tf + h * p.tw); };
  const ItU = (p) => (p.It > 0 ? p.It * 1e4 : (2 * p.b * p.tf ** 3 + (p.h - 2 * p.tf) * p.tw ** 3) / 3);

  /* modèles en plaques : couple Ti (N·mm, > 0) entre l'âme et le plat ; sens : +1 si les boulons du bas sont tendus ; traction dans l'ordre de bl */
  function modeles(o, r, bl, Ti, sens) {
    const pb = o.poutre, B = ASM.boulon(o.boulon), tp = r.tP, hp = r.hP, bp = o.bp, g = r.g, zp = r.zp, dw = ASM.dm(o.boulon);
    const ka = E * B.As / (pb.tw + tp + 8 + 0.75 * B.d), fyW = ASM.acier(o.nuB || "S235", pb.tw).fy, fyP = ASM.acier(o.nuP || o.nuB || "S235", tp).fy;
    /* A : âme de la poutre, de l'about à l_ext au-delà des boulons ; x depuis le nu du support, y vers le haut depuis la mi-hauteur de la poutre */
    const xDer = Math.max(...bl.map((q) => q.x)), xFar = xDer + Math.max(1.25 * pb.h, 200), lxA = xFar - g, xcA = (xFar + g) / 2, yF = (pb.h - pb.tf) / 2, yH = pb.h / 2 - zp, yB = pb.h / 2 - zp - hp;
    const inA = { plaque: { lx: lxA, ly: pb.h, t: pb.tw, fy: fyW }, A: bl.map((q) => ({ x: q.x - xcA, y: pb.h / 2 - q.z })), ka: bl.map(() => ka), dw,
      kc: (x, y) => (x + xcA <= bp && y <= yH && y >= yB ? E / tp : 0),
      parois: [{ a: [-lxA / 2, -yF], b: [lxA / 2, -yF], t: pb.tf }, { a: [-lxA / 2, yF], b: [lxA / 2, yF], t: pb.tf }],
      comb: { N: 0, Mx: -sens * Ti, My: 0 } };
    /* B : plat prolongé de 2·t_p derrière la soudure et tenu sur deux lignes (encastrement) ; y vers le haut depuis la mi-hauteur du plat */
    const dl = 2 * tp, lxB = bp + dl, xcB = (bp - dl) / 2, zc = zp + hp / 2;
    const inB = { plaque: { lx: lxB, ly: hp, t: tp, fy: fyP }, A: bl.map((q) => ({ x: q.x - xcB, y: zc - q.z })), ka: bl.map(() => ka), dw,
      kc: (x) => (x + xcB >= g ? E / pb.tw : 0),
      parois: [{ a: [-xcB, -hp / 2], b: [-xcB, hp / 2], t: tp }, { a: [-dl - xcB, -hp / 2], b: [-dl - xcB, hp / 2], t: tp }],
      comb: { N: 0, Mx: -sens * Ti, My: 0 } };
    const lancer = (inp, nom) => { const cle = nom + JSON.stringify([inp.plaque, inp.A, inp.ka[0], inp.parois, inp.comb, g, bp, zp, hp, tp, pb.tw]); let R = CACHE.get(cle); if (!R) { R = CBFEM.calculer(inp); if (CACHE.size > 60) CACHE.clear(); CACHE.set(cle, R); } return R; };
    const RA = lancer(inA, "A"), RB = lancer(inB, "B"), TA = Array.from(RA.T), TB = Array.from(RB.T), T0 = TA.map((t, i) => Math.max(t, TB[i]));
    return { TA, TB, T0, T: T0.map((t) => t * K_MOD), kMod: K_MOD, eplA: RA.eplMax, eplB: RB.eplMax, conv: RA.conv && RB.conv, A: { F: RA, inp: inA, xc: xcA }, B: { F: RB, inp: inB, xc: xcB } };
  }

  /* o : entrée de ATT.calculer (mode « plat », sans grugeage) + { poteau (U), nuC (défaut nuB), cote : 'int' | 'ext', ys (mm, facultatif), sansModele } ;
     VEd > 0 : vers le bas. Retour : celui de ATT.calculer, complété (lignes, taux, uMax, boulons[].Ft, u : détail du complément hors plan). */
  function calculer(o) {
    const pb = o.poutre, pc = o.poteau;
    if (!pb || !pc) return { err: "profilé de la poutre ou du poteau manquant." };
    if (!estU(pb) || !estU(pc)) return { err: "plat d'âme entre deux U : la poutre et le poteau doivent être des profilés en U (UPN, UPE)." };
    if (o.mode !== "plat") return { err: "poutre en U sur poteau en U : seul le plat d'âme soudé sur la semelle du poteau est traité (ni cornières, ni platine d'about partielle)." };
    if ((o.gr && o.gr.dn > 0) || (o.grb && o.grb.dn > 0)) return { err: "poutre en U sur la semelle d'un poteau en U : pas de grugeage (la poutre s'arrête devant la semelle du poteau)." };
    if (typeof ATT === "undefined") return { err: "moteur de l'attache articulée indisponible." };
    const nuB = o.nuB || "S235", nuP = o.nuP || nuB, nuC = o.nuC || nuB, ext = o.cote === "ext";
    const r = ATT.calculer({ ...o, gr: null, grb: null, sup: { t: pc.tf, nu: nuC, deux: false } });
    if (r.err) return r;
    const tw = pb.tw, tp = r.tP, hp = r.hP, a = o.a, V = r.V, W = r.ame, gM0 = ASM.GAMMA.M0, gM2 = ASM.GAMMA.M2;
    const acP = ASM.acier(nuP, tp), acW = ASM.acier(nuB, tw), acC = ASM.acier(nuC, pc.tw), FtRd = ASM.FtRd(o.boulon, o.classe), tMin = Math.min(tw, tp), BpRd = ASM.BpRd(ASM.dm(o.boulon), tMin, tw <= tp ? acW.fu : acP.fu);
    const ys = o.ys > 0 ? +o.ys : ysU(pb), ei = ext ? ys : ys - tw, ep = ext ? ys + tp / 2 : ys - tw - tp / 2, Ti = V * Math.abs(ei), Tp = V * Math.abs(ep);
    const yPlat = ext ? tp / 2 : tw + tp / 2, sens = ((o.VEd || 0) < 0 ? -1 : 1) * (ext ? -1 : 1) * (ei < 0 ? -1 : 1);
    const T = r.taux, lignes = r.lignes, alertes = r.alertes, bl = r.boulons.filter((q) => q.grp === "ame");
    const ligne = (cle, n, ref, Ed, Rd, un) => { const u = taux(Ed, Rd); T[cle] = u; const l = { cle, n, ref, Ed, Rd, u, un: un || "N" }, i = lignes.findIndex((x) => x.cle === cle); if (i >= 0) lignes[i] = l; else lignes.push(l); return u; };
    /* messages de l'attache des poutres en I sans objet ici */
    r.info = r.info.filter((x) => !/simple cisaillement|d'un seul côté de la paroi/.test(x));
    const info = r.info;

    /* ---- poteau : l'effort entre dans l'âme, au droit du plat ---- */
    { const i = lignes.findIndex((x) => x.cle === "supV"); if (i >= 0) lignes.splice(i, 1); delete T.supV;
      const VcRd = hp * pc.tw * acC.fy / (R3 * gM0); r.supV = VcRd;
      if (V > 0) ligne("supV", `Âme du poteau (${fr(pc.tw, 1)} mm) : cisaillement local au droit du plat`, "NF EN 1993-1-1 §6.2.6 : une section de hauteur h_p, h_p·t_w·f_y/(√3·γ_M0) ; la semelle n'est pas comptée (choix FIP prudent)", V, VcRd);
      if (yPlat > pc.tw + (pc.r || 0) + 0.01) alertes.push(`Le plat (axe à ${fr(yPlat, 1)} mm du dos du poteau) tombe au-delà du congé de l'âme du poteau (${fr(pc.tw + (pc.r || 0), 1)} mm) : la semelle du poteau fléchit localement, ce qui n'est pas vérifié ; hors du domaine de la méthode.`);
      if (W && W.e > 0) info.push(`Le poteau reçoit l'effort V au nu de sa semelle, avec le moment V·e = ${(V * W.e / 1e4).toFixed(0)} daN·m si la rotule se forme sur les boulons : à reprendre dans la note du poteau.`); }

    /* ---- hors du plan : traction des boulons (modèles en plaques) ---- */
    let mod = null;
    if (Ti > 1 && bl.length && !o.sansModele && typeof CBFEM !== "undefined") {
      mod = modeles(o, r, bl, Ti, sens);
      if (!mod.conv) return { err: "modèle en plaques de l'âme ou du plat : pas de convergence (couple d'excentrement trop fort pour l'âme ou le plat : ruine plastique). Réduire l'effort, épaissir le plat ou ajouter des rangées de boulons.", geo: r };
      bl.forEach((q, k) => { q.Ft = mod.T[k]; q.FtA = mod.TA[k]; q.FtB = mod.TB[k]; q.uT = taux(q.Ft, Math.min(FtRd, BpRd)); q.uVT = ASM.interactionVT(q.F, W.Rv, q.Ft, FtRd); q.u = Math.max(q.u, q.uT, q.uVT); });
      const bT = bl.reduce((m, q) => (q.Ft > m.Ft ? q : m), bl[0]), bI = bl.reduce((m, q) => (q.uVT > m.uVT ? q : m), bl[0]);
      ligne("tr", `Boulons sur l'âme : traction du boulon le plus tendu (enveloppe des deux modèles en plaques × ${fr(K_MOD, 2)})`, `NF EN 1993-1-8 Tab. 3.4 ; couple d'excentrement V·e_i, e_i = ${fr(Math.abs(ei), 1)} mm ; coefficient de modèle FIP des assemblages de U`, bT.Ft, FtRd);
      ligne("poin", "Boulons sur l'âme : poinçonnement de la pièce la plus mince sous la tête du boulon", "Tab. 3.4 : B_p,Rd = 0,6·π·d_m·t·f_u/γ_M2", bT.Ft, BpRd);
      T.vt = bI.uVT; lignes.push({ cle: "vt", n: "Boulons sur l'âme : interaction traction – cisaillement du boulon le plus sollicité", ref: "Tab. 3.4 : F_v,Ed/F_v,Rd + F_t,Ed/(1,4·F_t,Rd) ≤ 1 ; cisaillement de l'enveloppe de la rotule", Ed: bI.uVT, Rd: 1, u: bI.uVT, un: "" });
      T.eplA = mod.eplA / 0.05; lignes.push({ cle: "eplA", n: "Déformation plastique de l'âme de la poutre (modèle en plaques)", ref: "NF EN 1993-1-5 annexe C : limite de 5 % ; âme tenue par ses ailes, appuyée sur le plat", Ed: mod.eplA * 100, Rd: 5, u: T.eplA, un: "%" });
      T.eplB = mod.eplB / 0.05; lignes.push({ cle: "eplB", n: "Déformation plastique du plat (modèle en plaques)", ref: "NF EN 1993-1-5 annexe C : limite de 5 % ; plat encastré sur sa soudure, appuyé sur l'âme", Ed: mod.eplB * 100, Rd: 5, u: T.eplB, un: "%" });
    } else if (Ti > 1 && !o.sansModele) alertes.push("Modèle en plaques indisponible : traction des boulons due à l'excentrement de la poutre en U non vérifiée.");

    /* ---- plat : flexion, cisaillement et torsion (borne inférieure plastique d'une section rectangulaire) ---- */
    const MplRd = tp * hp * hp / 4 * acP.fy / gM0, VplRd = tp * hp * acP.fy / (R3 * gM0), TplRd = acP.fy / (R3 * gM0) * tp * tp / 2 * (hp - tp / 3), Mp = W ? W.Mt : 0;
    const uPT = Mp / MplRd + (V / VplRd + Tp / TplRd) ** 2;
    if (V > 0) { T.pT = uPT; lignes.push({ cle: "pT", n: "Plat d'âme : flexion, cisaillement et torsion (interaction plastique)", ref: `M/M_pl + (V/V_pl + T/T_pl)² ≤ 1 ; couple V·e_p, e_p = ${fr(Math.abs(ep), 1)} mm ; T_pl = f_y/√3·t_p²/2·(h_p − t_p/3) : méthode FIP (torsion plastique d'un rectangle ; NF EN 1993-1-1 §6.2.7 (1) : T_Ed ≤ T_Rd, sans formule pour un plat)`, Ed: uPT, Rd: 1, u: uPT, un: "" }); }

    /* ---- cordons du plat : V, M = V·e (rotule sur les boulons) et couple de torsion V·e_p ---- */
    let soud = null;
    if (a > 0 && V > 0) { const L = hp, zw = tp + 2 * R2 * a / 3, sn = 6 * Mp / (2 * a * L * L), tV = V / (2 * a * L), tT = Tp / (L * zw * a), tau = tV + tT, sw = Math.sqrt(2 * sn * sn + 3 * tau * tau), fw = acP.fu / (acP.betaW * gM2), sp = sn / R2, spR = 0.9 * acP.fu / gM2;
      const apr = tp * acP.fy * acP.betaW * gM2 / (R2 * acP.fu * gM0);
      soud = { a, L, zw, sn, tV, tT, tau, sw, fw, sp, spR, u: Math.max(sw / fw, sp / spR), apr };
      if (sp / spR > sw / fw) ligne("soud", `Soudure du plat sur la semelle du poteau : deux cordons a = ${a} mm sur ${hp.toFixed(0)} mm`, "NF EN 1993-1-8 §4.5.3.2 : σ_⊥ ≤ 0,9·f_u/γ_M2 ; rotule sur les boulons", sp, spR, "MPa");
      else ligne("soud", `Soudure du plat sur la semelle du poteau : deux cordons a = ${a} mm sur ${hp.toFixed(0)} mm`, `NF EN 1993-1-8 §4.5.3.2 ; rotule sur les boulons : V, M = V·e et couple V·e_p en cisaillement longitudinal opposé dans les deux cordons (bras ${fr(zw, 1)} mm)`, sw, fw, "MPa");
      if (a < apr - 0.05 && soud.u > K_AL) alertes.push(`Soudure du plat : gorge inférieure à la pleine résistance (${fr(apr, 1)} mm) et cordons à ${(soud.u * 100).toFixed(0)} % en calcul élastique (plus de ${(K_AL * 100).toFixed(0)} %) : un calcul en plaques y trouve des pointes plus fortes (flexion locale du plat sous la traction des boulons, non comptée ici ; écart relevé à la qualification : manuel technique, N-DC 4). Augmenter la gorge.`); }

    /* ---- torsion de la poutre : non vérifiée, valeur indicative ---- */
    const ec = ecU(pb), dSC = ys - tw / 2 + ec, Tsc = V * dSC, It = ItU(pb), tauSV = Tsc * Math.max(pb.tf, tw) / It, tauRd = ASM.acier(nuB, pb.tf).fy / (R3 * gM0);
    info.push(`Efforts hors du plan : l'effort de la poutre passe par son centre de gravité, à y_s = ${fr(ys, 1)} mm du dos de l'âme ; plat ${ext ? "contre le dos de la poutre" : "entre les ailes de la poutre"} : couple d'excentrement V·e_i = ${(Ti / 1e4).toFixed(0)} daN·m entre l'âme et le plat (e_i = ${fr(Math.abs(ei), 1)} mm), V·e_p = ${(Tp / 1e4).toFixed(0)} daN·m dans le plat et ses cordons (e_p = ${fr(Math.abs(ep), 1)} mm).`);
    if (V > 0) (tauSV > tauRd ? alertes : info).push(`Torsion de la poutre, non vérifiée ici : l'effort passe à ${fr(dSC, 0)} mm du centre de cisaillement du U (couple ${(Tsc / 1e4).toFixed(0)} daN·m dans la barre ; contrainte de Saint-Venant indicative ${tauSV.toFixed(0)} N/mm² pour f_y/√3 = ${tauRd.toFixed(0)} N/mm²). La poutre doit être maintenue en torsion (plancher, solives, entretoises)` + (tauSV > tauRd ? " ; sans maintien, elle plastifie en torsion et la traction des boulons calculée ici est sous-estimée (écart relevé à la qualification : manuel technique, N-DC 4)." : "."));
    info.push("Plat d'âme entre deux profilés en U : hors du domaine des recommandations sur les attaches de poutres en I ou H. Méthode FIP qualifiée sur une note de comparaison (manuel technique, N-DC 4) : prédimensionnement.");
    info.push("Non vérifiés ici : la flexion et la torsion du poteau (l'effort entre par sa semelle, hors de son centre de cisaillement), la flexion locale du plat et de ses cordons sous la traction des boulons, l'effort normal de la poutre.");

    r.uMax = Math.max(0, ...Object.values(T).filter((v) => !isNaN(v)));
    r.u = { cote: ext ? "ext" : "int", ys, ei, ep, Ti, Tp, yPlat, sens, mod, FtRd, BpRd, MplRd, VplRd, TplRd, uPT, soud, ec, dSC, Tsc, It, tauSV, tauRd, kMod: K_MOD };
    return r;
  }

  return { calculer, estU, ysU, ecU, ItU, K_MOD, K_AL };
})();
if (typeof module !== "undefined") module.exports = PAU;
