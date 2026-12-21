/* =====================================================================
   ATTACHE ARTICULÉE DE POUTRE (AS2, nœud N-DC, 3.53), objet ATT
   ---------------------------------------------------------------------
   About d'une poutre en I ou H attaché par son âme sur un support (âme d'une poutre porteuse, semelle ou âme d'un poteau), effort tranchant V_Ed seul :
     « plat »  : plat d'âme (gousset) soudé sur le support par deux cordons d'angle, boulonné sur l'âme de la poutre ;
     « corn »  : cornières d'âme (deux, ou une seule) boulonnées sur l'âme de la poutre et sur le support ;
     « pab »   : platine d'about partielle soudée sur l'âme de la poutre, boulonnée sur le support.
   Grugeage (échancrure) de la poutre en haut, en bas ou les deux (poutre sur poutre à semelles alignées).

   Position de la rotule (choix FIP, enveloppe prudente – cohérent avec l'éclissage 3.50) : l'attache est vérifiée pour les deux positions possibles de l'articulation.
     boulons sur l'âme de la poutre (plat, cornières) : rotule au nu du support, moment V·e sur le groupe (e : du nu du support au centre du groupe), répartition polaire élastique ;
     soudure du plat sur le support : rotule sur les boulons, moment V·e sur les cordons ;
     boulons sur le support (cornières, platine partielle) : cisaillement V/n avec la résistance réduite à 0,8·F_v,Rd, qui couvre la traction due à l'excentrement
       (recommandations CNC2M N0175 §2.2 (4), qui renvoient aux recommandations n°126 de la CECM : valeur 0,8 non lue sur le texte, à vérifier) ;
     cisaillement de la section brute des pièces d'attache divisé par 1,27 (même renvoi, à vérifier) ;
     section grugée : moment V·(jeu + longueur du grugeage) à la fin du grugeage.

   Vérifications : boulons au cisaillement et pression diamétrale (NF EN 1993-1-8 Tab. 3.4 ; effort oblique : interaction quadratique des composantes, CNC2M §2.1 (5)),
     pièces d'attache : cisaillement brut et net (NF EN 1993-1-1 §6.2.6), cisaillement de bloc (NF EN 1993-1-8 §3.10.2, groupe excentré), flexion élastique (§6.2.1 (5), réduction §6.2.8) ;
     âme de la poutre : cisaillement de bloc (CNC2M §2.2 (1) : épaisseur de l'âme seule), section grugée au cisaillement (âme seule, choix prudent) et en flexion élastique ;
     soudures : méthode directionnelle (NF EN 1993-1-8 §4.5.3.2), gorge de pleine résistance (CNC2M clause 3 (4)) ;
     paroi du support : pression diamétrale, cisaillement local de part et d'autre de l'attache ;
     critères d'articulation (CNC2M Tab. 6) : ductilité t_p/d ≤ 0,36·√(f_ub/f_y), rotation disponible avant contact de la semelle inférieure avec le support.
   Non traités : effort normal (traction d'ancrage, tronçon en T des cornières et de la platine), moment, boulons précontraints, attache soudée des deux côtés.

   Unités : N, mm, MPa. Cotes verticales z comptées depuis le dessus de la poutre ; cotes horizontales x depuis le nu du support. Dépend de commun/acier.js et commun/assemblages.js (ASM).
   ===================================================================== */
const ATT = (() => {
  const R3 = Math.sqrt(3), R2 = Math.SQRT2, INF = Infinity;
  const K_BS = 0.8, K_VP = 1.27;                    // CECM n°126 (par CNC2M §2.2 (4)) – à vérifier sur le texte
  const fr = (v, n) => v.toFixed(n).replace(".", ",");
  const taux = (Ed, Rd) => (Rd > 0 ? Ed / Rd : Ed > 0 ? Infinity : 0);

  /* section de la poutre au droit d'un grugeage : dn (haut), dnb (bas), en mm ; congés négligés (prudent).
     un seul grugeage : té (âme + semelle restante) ; deux : âme seule. Av : âme seule (choix prudent). */
  function sectionGrugee(pb, dn, dnb) {
    const h = pb.h, b = pb.b, tf = pb.tf, tw = pb.tw;
    if (dn > 0 && dnb > 0) { const hn = h - dn - dnb; return { hn, A: tw * hn, Av: tw * hn, I: tw * hn ** 3 / 12, W: tw * hn * hn / 6, zg: hn / 2, deux: true }; }
    const hn = h - (dn > 0 ? dn : dnb), hw = hn - tf, Aw = tw * hw, Af = b * tf, A = Aw + Af, zg = (Af * tf / 2 + Aw * (tf + hw / 2)) / A;   // zg depuis la face extérieure de la semelle restante
    const I = b * tf ** 3 / 12 + Af * (zg - tf / 2) ** 2 + tw * hw ** 3 / 12 + Aw * (tf + hw / 2 - zg) ** 2;
    return { hn, A, Av: tw * hw, I, W: I / Math.max(zg, hn - zg), zg, deux: false };
  }
  /* rotation disponible avant contact de la semelle inférieure de la poutre avec le support (CNC2M Tab. 6, cornières et plat : rotation autour du centre des boulons de l'âme) :
     z : du nu du support au centre des boulons ; g : jeu ; hp : hauteur de la pièce ; he : du bas de la pièce au dessous de la poutre. Infinity : pas de contact. */
  function rotation(z, g, hp, he) { const v = hp / 2 + he, R = Math.hypot(z - g, v); return z >= R ? INF : Math.asin(z / R) - Math.atan((z - g) / v); }

  /* o : { poutre (h, b, tw, tf, r en mm), nuB, nuP (pièces d'attache, défaut nuB), boulon, classe, filete (défaut vrai), mode : 'plat' | 'corn' | 'pab', jeu (about de la poutre – nu du support, mm),
           sup : null | { t (épaisseur de la paroi), nu, deux (même attache de l'autre côté de la paroi, sur les mêmes boulons ou au droit de la même section) },
           gr : null | { ln, dn } (grugeage haut : longueur depuis l'about, profondeur depuis le dessus), grb : idem en bas,
           z1 (du dessus de la poutre à la première rangée de boulons),
           plat  : tp, hp, bp, a (gorge des deux cordons), nr, nc, p1 (entraxe vertical), p2 (entraxe horizontal), xb (du nu du support à la première colonne) ;
           corn  : tc, hc (longueur des cornières), la (aile sur l'âme), ls (aile sur le support), nb (1 ou 2 cornières), nr, nc, p1, p2, xb, nrs (rangées sur le support, par cornière), p1s, ws (trusquinage : du dos de la cornière à la file) ;
           pab   : tp, hp, bp, a (gorge sur l'âme), nrs (rangées, deux files), p1s, w (écartement des files) ;
           VEd (N), NEd (N, non vérifié : signalé) } */
  function calculer(o) {
    const pb = o.poutre, mode = o.mode;
    if (!pb) return { err: "profilé de la poutre manquant." };
    if (!["plat", "corn", "pab"].includes(mode)) return { err: "type d'attache inconnu." };
    const B = ASM.boulon(o.boulon), cl = ASM.classe(o.classe), d = B.d, d0 = B.d0, fub = cl.fub, gM0 = ASM.GAMMA.M0, gM2 = ASM.GAMMA.M2;
    const nuB = o.nuB || "S235", nuP = o.nuP || nuB, filete = o.filete !== false, Fv1 = ASM.FvRd(o.boulon, o.classe, filete);
    const h = pb.h, b = pb.b, tf = pb.tf, tw = pb.tw, acW = ASM.acier(nuB, tw), V = Math.abs(o.VEd || 0), sup = o.sup && o.sup.t > 0 ? o.sup : null, acS = sup ? ASM.acier(sup.nu || nuB, sup.t) : null;
    const pab = mode === "pab", corn = mode === "corn", plat = mode === "plat", ent = (v) => Math.max(1, Math.round(v || 1));
    const tP = corn ? o.tc : o.tp, hP = corn ? o.hc : o.hp, acP = ASM.acier(nuP, tP || 1), g = pab ? (o.tp || 0) : Math.max(0, o.jeu || 0);
    const gr = o.gr && o.gr.dn > 0 && o.gr.ln > 0 ? o.gr : null, grb = o.grb && o.grb.dn > 0 && o.grb.ln > 0 ? o.grb : null, dn = gr ? gr.dn : 0, dnb = grb ? grb.dn : 0;
    const zHaut = gr ? dn : tf, zBas = h - (grb ? dnb : tf);                                  // bords de l'âme au droit de l'attache (libres si la poutre est grugée)
    const alertes = [], info = [], dispo = [], lignes = [], T = {}, boulons = [];
    const ligne = (cle, n, ref, Ed, Rd, un) => { const u = taux(Ed, Rd); T[cle] = u; lignes.push({ cle, n, ref, Ed, Rd, u, un: un || "N" }); return u; };
    const oblique = (cle, n, q, r) => { const u = Math.hypot(q.H / r.x, q.Vv / r.z); T[cle] = u; lignes.push({ cle, n, ref: "NF EN 1993-1-8 Tab. 3.4 ; interaction des composantes, recommandations CNC2M N0175 §2.1 (5)", Ed: q.F, Rd: u > 0 ? q.F / u : Math.min(r.x, r.z), u, un: "N" }); return u; };
    if (!(tP > 0 && hP > 0 && o.z1 > 0)) return { err: "attache : épaisseur, hauteur de la pièce et position de la première rangée de boulons à renseigner." };
    if (gr && grb && h - dn - dnb < 3 * d0) return { err: "grugeages haut et bas : il ne reste pas assez d'âme." };
    if ((gr && dn <= tf) || (grb && dnb <= tf)) return { err: `grugeage : la profondeur doit dépasser l'épaisseur de la semelle (${tf} mm).` };

    /* pression diamétrale selon x (horizontal) et z (vertical) d'un groupe nc × nr : eh pince horizontale, ev pince verticale (Infinity : pas de bord libre), ph et pv entraxes */
    const fb = (t, fu, eh, ev, nc, nr, ph, pv) => { const lim = Math.min(fub / fu, 1);
      const abx = Math.min(eh / (3 * d0), nc > 1 ? ph / (3 * d0) - 0.25 : INF, lim), k1x = Math.min(2.8 * ev / d0 - 1.7, nr > 1 ? 1.4 * pv / d0 - 1.7 : INF, 2.5);
      const abz = Math.min(ev / (3 * d0), nr > 1 ? pv / (3 * d0) - 0.25 : INF, lim), k1z = Math.min(2.8 * eh / d0 - 1.7, nc > 1 ? 1.4 * ph / d0 - 1.7 : INF, 2.5);
      return { x: Math.max(0, k1x) * abx * fu * d * t / gM2, z: Math.max(0, k1z) * abz * fu * d * t / gM2, abx, k1x, abz, k1z }; };
    /* deux cordons d'angle de gorge a et de longueur L sous V (parallèle) et M (flexion dans le plan des cordons) : σ_w = √(2·σ_n² + 3·τ_//²), σ_⊥ = σ_n/√2 */
    const cordons = (a, L, Vw, Mw, fu, bw) => { const tau = Vw / (2 * a * L), sn = 6 * Mw / (2 * a * L * L), sw = Math.sqrt(2 * sn * sn + 3 * tau * tau), fw = fu / (bw * gM2);
      return { tau, sn, sw, fw, sp: sn / R2, spR: 0.9 * fu / gM2, u: Math.max(sw / fw, sn / R2 / (0.9 * fu / gM2)) }; };
    const aPR = (t, ac, fuMin) => t * ac.fy * ac.betaW * gM2 / (R2 * fuMin * gM0);              // gorge de pleine résistance de deux cordons d'angle (CNC2M clause 3 (4))

    const R = { mode, g, gr, grb, zHaut, zBas, V };
    let zp, eP, zDer, e = 0;                                                                   // dessus de la pièce, pince verticale de la pièce, dernière rangée, excentrement

    /* ================= boulons sur l'âme de la poutre (plat, cornières) ================= */
    if (!pab) {
      const nr = ent(o.nr), nc = ent(o.nc), nw = nr * nc, p1 = nr > 1 ? o.p1 : 0, p2 = nc > 1 ? o.p2 : 0, xb = o.xb, m = corn ? (o.nb === 1 ? 1 : 2) : 1, bP = corn ? o.la : o.bp;
      if (!(xb > 0 && bP > 0 && (nr < 2 || p1 > 0) && (nc < 2 || p2 > 0))) return { err: "boulons sur l'âme : position, entraxes et largeur de la pièce doivent être positifs." };
      if (nw < 2) return { err: "boulons sur l'âme : au moins deux boulons (un boulon seul ne reprend pas le moment d'excentrement)." };
      eP = (hP - (nr - 1) * p1) / 2; zp = o.z1 - eP; zDer = o.z1 + (nr - 1) * p1;
      const ehW = xb - g, ehP = bP - xb - (nc - 1) * p2, evH = o.z1 - zHaut, evB = zBas - zDer;
      if (eP <= d0 / 2) return { err: "les rangées de boulons sortent de la pièce d'attache (hauteur insuffisante)." };
      if (ehW <= d0 / 2) return { err: `boulons hors de l'âme : la première colonne (x = ${xb} mm) doit être à plus d'un demi-trou de l'about de la poutre (jeu ${g} mm).` };
      if (ehP <= d0 / 2) return { err: `boulons hors de la pièce d'attache : largeur ${bP} mm insuffisante pour ${nc} colonne${nc > 1 ? "s" : ""} à partir de x = ${xb} mm.` };
      if (evH <= d0 / 2 || evB <= d0 / 2) return { err: `boulons hors de l'âme : rangées entre z = ${o.z1} et ${zDer} mm pour une âme utile de ${zHaut} à ${zBas} mm (depuis le dessus de la poutre).` };
      const xs = Array.from({ length: nc }, (_, j) => (j - (nc - 1) / 2) * p2), zs = Array.from({ length: nr }, (_, i) => (i - (nr - 1) / 2) * p1);
      const Ip = nr * xs.reduce((s, x) => s + x * x, 0) + nc * zs.reduce((s, x) => s + x * x, 0); e = xb + (nc - 1) * p2 / 2; const Mt = V * e;
      const eff = (x, zz) => { const H = Mt * Math.abs(zz) / Ip, Vv = V / nw + Mt * Math.abs(x) / Ip; return { H, Vv, F: Math.hypot(H, Vv) }; };
      const mx = eff(xs[nc - 1], zs[nr - 1]), Rv = m * Fv1;
      const bW = fb(tw, acW.fu, ehW, Math.min(gr ? evH : INF, grb ? evB : INF), nc, nr, p2, p1), bPc = fb(m * tP, acP.fu, ehP, eP, nc, nr, p2, p1);
      ligne("bV", `Boulons sur l'âme : cisaillement du boulon le plus chargé (${nw} boulon${nw > 1 ? "s" : ""}, ${m} plan${m > 1 ? "s" : ""})`, `NF EN 1993-1-8 Tab. 3.4 ; rotule au nu du support : moment V·e, e = ${e.toFixed(0)} mm, répartition polaire`, mx.F, Rv);
      oblique("bBw", "Boulons sur l'âme : pression diamétrale sur l'âme de la poutre (effort oblique)", mx, bW);
      oblique("bBp", `Boulons sur l'âme : pression diamétrale sur ${corn ? (m > 1 ? "les cornières" : "la cornière") : "le plat"} (effort oblique)`, mx, bPc);
      /* pièce : cisaillement, bloc, flexion (section verticale au droit des boulons ; deux cornières : m sections) */
      const Ag = m * tP * hP, VplP = Ag * acP.fy / (K_VP * R3 * gM0), nTr = corn ? Math.max(nr, ent(o.nrs)) : nr, VnetP = m * tP * (hP - nTr * d0) * acP.fu / (R3 * gM2), WelP = m * tP * hP * hP / 6;
      const VplP0 = Ag * acP.fy / (R3 * gM0), rho = V > 0.5 * VplP0 ? Math.min(1, (2 * V / VplP0 - 1) ** 2) : 0, sig = Mt / WelP;
      const blocP = m * ASM.bloc({ excentre: true, fu: acP.fu, fy: acP.fy, Ant: tP * Math.max(0, ehP + (nc - 1) * p2 - (nc - 0.5) * d0), Anv: tP * Math.max(0, hP - eP - (nr - 0.5) * d0) });
      const nomP = corn ? (m > 1 ? "Cornières" : "Cornière") : "Plat d'âme";
      if (V > 0) { ligne("pV", `${nomP} : cisaillement (sections brute et nette)`, `NF EN 1993-1-1 §6.2.6 : min(A·f_y/(${String(K_VP).replace(".", ",")}·√3·γ_M0) ; A_net·f_u/(√3·γ_M2)) ; facteur ${String(K_VP).replace(".", ",")} : CECM n°126 (à vérifier)`, V, Math.min(VplP, VnetP));
        ligne("pBloc", `${nomP} : cisaillement de bloc${corn ? " (aile sur l'âme)" : ""}`, "NF EN 1993-1-8 §3.10.2 (3.10)", V, blocP);
        ligne("pM", `${nomP} : flexion sous V·e (contrainte élastique)`, "NF EN 1993-1-1 §6.2.1 (5)" + (rho > 0 ? ` ; §6.2.8 : V > 0,5·V_pl, ρ = ${fr(rho, 2)}` : ""), sig, (1 - rho) * acP.fy / gM0, "MPa"); }
      /* âme de la poutre : cisaillement de bloc (plan cisaillé le long de la colonne la plus éloignée de l'about, du bord haut de l'âme à la dernière rangée ; plan tendu de la dernière rangée à l'about) */
      const AntW = tw * Math.max(0, ehW + (nc - 1) * p2 - (nc - 0.5) * d0), AnvW = tw * Math.max(0, zDer - (gr ? zHaut : zHaut + (pb.r || 0)) - (nr - 0.5) * d0), blocW = ASM.bloc({ excentre: true, fu: acW.fu, fy: acW.fy, Ant: AntW, Anv: AnvW });
      if (V > 0) ligne("wBloc", "Âme de la poutre : cisaillement de bloc", "NF EN 1993-1-8 §3.10.2 (3.10)" + (gr ? " ; poutre grugée" : " ; CNC2M N0175 §2.2 (1) : épaisseur de l'âme seule, hauteur comptée sous le congé (3.89)"), V, blocW);
      const dp = ASM.dispositions({ e1: Math.min(eP, gr ? evH : INF, grb ? evB : INF), e2: Math.min(ehW, ehP), p1, p2, d0, t: Math.min(tw, tP), n: nr, nr: nc });
      dispo.push({ grp: "Boulons sur l'âme de la poutre", ...dp });
      if (!gr && zp < tf + (pb.r || 0) - 2) alertes.push(`${nomP} : le haut de la pièce (z = ${zp.toFixed(0)} mm) touche la semelle ou le congé de la poutre (${(tf + (pb.r || 0)).toFixed(0)} mm) ; descendre les boulons ou réduire la hauteur.`);
      if (!grb && zp + hP > h - tf - (pb.r || 0) + 2) alertes.push(`${nomP} : le bas de la pièce touche la semelle inférieure ou son congé ; remonter les boulons ou réduire la hauteur.`);
      if (zp < -0.01) alertes.push(`${nomP} : la pièce dépasse au-dessus de la poutre (${(-zp).toFixed(0)} mm).`);
      if (plat && e > tP / 0.15) info.push(`Plat d'âme long : e = ${e.toFixed(0)} mm > t_p/0,15 = ${(tP / 0.15).toFixed(0)} mm ; le déversement du plat n'est pas vérifié (critère des recommandations n°126 de la CECM, à vérifier) : épaissir le plat ou rapprocher les boulons du support.`);
      if (m === 1) info.push(`${corn ? "Cornière" : "Plat"} d'un seul côté de l'âme (simple cisaillement) : l'excentrement hors plan (demi-épaisseurs de l'âme et de la pièce) n'est pas calculé ; la poutre doit être maintenue en torsion (plancher, solives).`);
      R.ame = { nr, nc, nw, m, p1, p2, xb, e, Mt, Ip, mx, Rv, bW, bP: bPc, ehW, ehP, evH, evB, eP, blocW, AntW, AnvW, blocP, VplP, VnetP, WelP, sig, rho, xs, zs };
      xs.forEach((x) => zs.forEach((zz) => { const q = eff(x, zz); boulons.push({ grp: "ame", x: e + x, z: o.z1 + (nr - 1) * p1 / 2 + zz, F: q.F, H: q.H, Vv: q.Vv, u: Math.max(taux(q.F, Rv), Math.hypot(q.H / bW.x, q.Vv / bW.z), Math.hypot(q.H / bPc.x, q.Vv / bPc.z)) }); }));
    }

    /* ================= boulons sur le support (cornières, platine partielle) ================= */
    if (corn || pab) {
      const nrs = ent(o.nrs), m = corn ? (o.nb === 1 ? 1 : 2) : 2, ns = m * nrs, p1s = nrs > 1 ? o.p1s : 0;
      if (nrs > 1 && !(p1s > 0)) return { err: "boulons sur le support : entraxe vertical à renseigner." };
      const eS = (hP - (nrs - 1) * p1s) / 2, e2 = corn ? o.ls - o.ws : (o.bp - o.w) / 2, p2s = corn ? (m > 1 ? tw + 2 * o.ws : 0) : o.w, yb = corn ? tw / 2 + o.ws : o.w / 2;
      if (pab) { eP = eS; zp = o.z1 - eS; zDer = o.z1 + (nrs - 1) * p1s; }
      if (eS <= d0 / 2) return { err: "les rangées de boulons sur le support sortent de la pièce (hauteur insuffisante)." };
      if (!(e2 > d0 / 2)) return { err: corn ? `cornières : trusquinage w_s = ${o.ws} mm trop grand pour l'aile de ${o.ls} mm.` : `platine : écartement w = ${o.w} mm trop grand pour la largeur ${o.bp} mm.` };
      if (corn && o.ws - tP < 0.9 * d) alertes.push(`Boulons sur le support trop près de l'aile sur l'âme (${(o.ws - tP).toFixed(0)} mm entre l'axe et la face de l'aile) : place insuffisante pour la rondelle et la clé ; augmenter le trusquinage.`);
      if (pab) { if (o.w - d0 <= tw + 2 * (o.a || 0) * R2) return { err: `platine : écartement w = ${o.w} mm trop petit, les trous tombent sur l'âme et ses cordons.` };
        if (zp < zHaut - 0.01 || zp + hP > zBas + 0.01) return { err: `platine partielle : elle doit tenir sur l'âme de la poutre (de z = ${zHaut} à ${zBas} mm) ; elle va de ${zp.toFixed(0)} à ${(zp + hP).toFixed(0)} mm.` };
        if ((o.w - tw) / 2 - (o.a || 0) * R2 < 0.9 * d + 0.01) alertes.push("Platine partielle : boulons proches de l'âme, place insuffisante pour la rondelle et la clé ; augmenter l'écartement w."); }
      const F1 = V / ns, RvS = K_BS * Fv1, bq = ASM.FbRd({ e1: eS, p1: nrs > 1 ? p1s : 1e9, e2, p2: pab ? o.w : 0, d0, d, t: tP, fu: acP.fu, fub, kt: 1 }), FbP = nrs > 1 ? Math.min(bq.vR, bq.vI) : bq.vR;
      ligne("sV", `Boulons sur le support : cisaillement (${ns} boulons, résistance réduite à ${String(K_BS).replace(".", ",")}·F_v,Rd)`, `NF EN 1993-1-8 Tab. 3.4 ; réduction pour l'excentrement : CNC2M N0175 §2.2 (4), CECM n°126 (valeur ${String(K_BS).replace(".", ",")} à vérifier)`, F1, RvS);
      ligne("sBp", `Boulons sur le support : pression diamétrale sur ${corn ? (m > 1 ? "les cornières" : "la cornière") : "la platine"}`, "NF EN 1993-1-8 Tab. 3.4", F1, FbP);
      let FbS = null;
      if (sup) { const lim = Math.min(fub / acS.fu, 1), ab = Math.min(nrs > 1 ? p1s / (3 * d0) - 0.25 : INF, lim), k1 = Math.min(p2s > 0 ? 1.4 * p2s / d0 - 1.7 : INF, 2.5); FbS = Math.max(0, k1) * ab * acS.fu * d * sup.t / gM2;
        ligne("sBs", `Boulons sur le support : pression diamétrale sur la paroi du support (${String(sup.t).replace(".", ",")} mm)` + (sup.deux ? ", attache des deux côtés" : ""), "NF EN 1993-1-8 Tab. 3.4 (paroi sans bord libre)", (sup.deux ? 2 : 1) * F1, FbS); }
      if (corn) { const blocS = m * ASM.bloc({ excentre: true, fu: acP.fu, fy: acP.fy, Ant: tP * Math.max(0, e2 - d0 / 2), Anv: tP * Math.max(0, hP - eS - (nrs - 0.5) * d0) });
        if (V > 0) ligne("sBloc", `${m > 1 ? "Cornières" : "Cornière"} : cisaillement de bloc (aile sur le support)`, "NF EN 1993-1-8 §3.10.2 (3.10)", V, blocS); R.blocS = blocS; }
      if (pab) { const Ag = 2 * hP * tP, VplP = Ag * acP.fy / (K_VP * R3 * gM0), VnetP = 2 * tP * (hP - nrs * d0) * acP.fu / (R3 * gM2), blocP = 2 * ASM.bloc({ excentre: true, fu: acP.fu, fy: acP.fy, Ant: tP * Math.max(0, e2 - d0 / 2), Anv: tP * Math.max(0, hP - eS - (nrs - 0.5) * d0) });
        const sig = V * Math.max(0, o.w - tw) / 4 / (tP * hP * hP / 6), VwRd = tw * hP * acW.fy / (R3 * gM0);
        if (V > 0) { ligne("pV", "Platine partielle : cisaillement (sections brute et nette, de part et d'autre de l'âme)", `NF EN 1993-1-1 §6.2.6 : min(A·f_y/(${String(K_VP).replace(".", ",")}·√3·γ_M0) ; A_net·f_u/(√3·γ_M2)) ; facteur ${String(K_VP).replace(".", ",")} : CECM n°126 (à vérifier)`, V, Math.min(VplP, VnetP));
          ligne("pBloc", "Platine partielle : cisaillement de bloc", "NF EN 1993-1-8 §3.10.2 (3.10)", V, blocP);
          ligne("pM", "Platine partielle : flexion dans son plan entre l'âme et les files de boulons (contrainte élastique)", "NF EN 1993-1-1 §6.2.1 (5) : M = V·(w − t_w)/4", sig, acP.fy / gM0, "MPa");
          ligne("wV", "Âme de la poutre : cisaillement sur la hauteur de la platine", "NF EN 1993-1-1 §6.2.6 : t_w·h_p·f_y/(√3·γ_M0)", V, VwRd); }
        const a = o.a || 0, fuMin = Math.min(acW.fu, acP.fu), bw = Math.max(acW.betaW, acP.betaW), c = a > 0 ? cordons(a, hP, V, 0, fuMin, bw) : null, apr = aPR(tw, acW, fuMin);
        if (!(a > 0)) return { err: "platine partielle : gorge des cordons sur l'âme à renseigner." };
        ligne("soud", `Soudure de la platine sur l'âme : deux cordons a = ${a} mm sur ${hP.toFixed(0)} mm`, "NF EN 1993-1-8 §4.5.3.2 : √3·τ_// ≤ f_u/(β_w·γ_M2)", c.sw, c.fw, "MPa");
        if (a < apr - 0.05) alertes.push(`Soudure de la platine sur l'âme : a = ${a} mm < ${fr(apr, 1)} mm (${fr((apr / tw), 2)}·t_w), gorge de pleine résistance demandée pour une attache articulée par platine (recommandations CNC2M N0175, Tab. 6 et clause 3 (4)).`);
        R.pab = { VplP, VnetP, blocP, sig, VwRd, cord: c, aPR: apr }; }
      const dp = ASM.dispositions({ e1: eS, e2, p1: p1s, p2: pab ? o.w : 0, d0, t: Math.min(tP, sup ? sup.t : INF), n: nrs, nr: pab ? 2 : 1 });
      dispo.push({ grp: "Boulons sur le support", ...dp });
      /* critère de ductilité (CNC2M Tab. 6, NF EN 1993-1-8 (6.32)) */
      const lim = 0.36 * Math.sqrt(fub / acP.fy), duct = tP / d <= lim + 1e-9;
      R.sup = { nrs, m, ns, p1s, eS, e2, p2s, yb, F1, RvS, FbP, FbS, duct, limDuct: lim };
      (duct ? info : alertes).push(`Critère de ductilité${corn ? " (lecture du tableau à vérifier pour les cornières)" : ""} : t_p/d = ${fr((tP / d), 2)} ${duct ? "≤" : ">"} 0,36·√(f_ub/f_y) = ${fr(lim, 2)} (recommandations CNC2M N0175 Tab. 6 ; NF EN 1993-1-8 (6.32))${duct ? "." : " : pièce trop épaisse pour se déformer avant les boulons ; réduire l'épaisseur ou augmenter le diamètre."}`);
      for (let s = m > 1 ? -1 : 1; s <= 1; s += 2) for (let i = 0; i < nrs; i++) boulons.push({ grp: "sup", y: s * yb, z: zp + eS + i * p1s, F: F1, u: Math.max(taux(F1, RvS), taux(F1, FbP), FbS != null ? taux((sup.deux ? 2 : 1) * F1, FbS) : 0) });
    }

    /* ================= soudure du plat d'âme sur le support ================= */
    if (plat) { const a = o.a || 0; if (!(a > 0)) return { err: "plat d'âme : gorge des cordons sur le support à renseigner." };
      const fuMin = Math.min(acP.fu, acS ? acS.fu : INF), bw = Math.max(acP.betaW, acS ? acS.betaW : 0), c = cordons(a, hP, V, V * e, fuMin, bw), apr = aPR(tP, acP, fuMin);
      ligne("soud", `Soudure du plat sur le support : deux cordons a = ${a} mm sur ${hP.toFixed(0)} mm`, `NF EN 1993-1-8 §4.5.3.2 ; rotule sur les boulons : V et M = V·e, e = ${e.toFixed(0)} mm`, c.sw, c.fw, "MPa");
      if (c.sp / c.spR > c.sw / c.fw) { T.soud = c.sp / c.spR; lignes[lignes.length - 1] = { ...lignes[lignes.length - 1], Ed: c.sp, Rd: c.spR, u: T.soud, ref: "NF EN 1993-1-8 §4.5.3.2 : σ_⊥ ≤ 0,9·f_u/γ_M2 ; rotule sur les boulons" }; }
      if (a < apr - 0.05) alertes.push(`Soudure du plat sur le support : a = ${a} mm < ${fr(apr, 1)} mm (${fr((apr / tP), 2)}·t_p), gorge de pleine résistance (recommandations CNC2M N0175, clause 3 (4)) : la soudure peut rompre avant que le plat ne se déforme ; l'augmenter pour une attache ductile.`);
      R.plat = { cord: c, aPR: apr }; }

    /* ================= section grugée de la poutre ================= */
    if (gr || grb) { const sg = sectionGrugee(pb, dn, dnb), ln = Math.max(gr ? gr.ln : 0, grb ? grb.ln : 0), Mg = V * (g + ln), VplG = sg.Av * acW.fy / (R3 * gM0);
      const nTr = R.ame ? R.ame.nr : 0, dansGr = R.ame ? R.ame.xb + (R.ame.nc - 1) * R.ame.p2 <= g + ln : false, VnetG = dansGr ? Math.max(0, sg.Av - nTr * d0 * tw) * acW.fu / (R3 * gM2) : INF;
      const rho = V > 0.5 * VplG ? Math.min(1, (2 * V / VplG - 1) ** 2) : 0;
      if (V > 0) { ligne("gV", `Poutre grugée : cisaillement de la section réduite (âme seule, ${sg.Av.toFixed(0)} mm²)`, "NF EN 1993-1-1 §6.2.6 : min(A_v·f_y/(√3·γ_M0) ; A_v,net·f_u/(√3·γ_M2)) ; aire de l'âme seule (choix prudent)", V, Math.min(VplG, VnetG));
        ligne("gM", `Poutre grugée : flexion à la fin du grugeage (section ${sg.deux ? "rectangulaire" : "en té"}, contrainte élastique)`, `NF EN 1993-1-1 §6.2.1 (5) : M = V·(jeu + l_n) = V × ${(g + ln).toFixed(0)} mm` + (rho > 0 ? ` ; §6.2.8 : ρ = ${fr(rho, 2)}` : ""), Mg / sg.W, (1 - rho) * acW.fy / gM0, "MPa"); }
      if (ln > h + 0.01 || Math.max(dn, dnb) > h / 2 + 0.01) alertes.push(`Grugeage hors du domaine FIP (longueur ≤ h = ${h} mm, profondeur ≤ h/2) : la stabilité locale de l'âme grugée n'est pas calculée.`);
      else info.push("Grugeage : la stabilité locale de l'âme grugée (voilement du bord libre comprimé) n'est pas calculée ; domaine FIP limité à une longueur ≤ h et une profondeur ≤ h/2, poutre maintenue latéralement par le plancher.");
      if (R.ame && !dansGr) info.push("Les boulons de l'âme dépassent la longueur du grugeage : vérifier que la pièce d'attache ne bute pas contre la semelle.");
      R.grug = { ...sg, ln, Mg, VplG, VnetG, rho }; }

    /* ================= paroi du support ================= */
    if (sup) { const k = sup.deux ? 2 : 1, VsRd = 2 * hP * sup.t * acS.fy / (R3 * gM0);
      if (V > 0) ligne("supV", `Paroi du support (${String(sup.t).replace(".", ",")} mm) : cisaillement local de part et d'autre de l'attache` + (sup.deux ? " (attache des deux côtés)" : ""), "NF EN 1993-1-1 §6.2.6 : deux sections de hauteur h_p, 2·h_p·t·f_y/(√3·γ_M0)", k * V, VsRd);
      if (plat && !sup.deux) info.push(`Plat soudé d'un seul côté de la paroi : le support reçoit le moment V·e = ${(V * e / 1e4).toFixed(0)} daN·m (torsion d'une poutre porteuse, flexion locale d'une âme de poteau), à reprendre par ailleurs (solive en vis-à-vis, plancher) ou à vérifier dans la note du support.`);
      R.supV = VsRd;
    } else info.push("Paroi du support non renseignée : pression diamétrale et cisaillement local du support non vérifiés.");

    /* ================= critères d'articulation et informations ================= */
    const he = h - (zp + hP), phi = pab ? (he > 0 ? tP / he : INF) : rotation(e, g, hP, he);
    R.rot = { phi, he };
    info.push(`Rotation disponible avant contact de la semelle inférieure avec le support : φ_max = ${isFinite(phi) ? (phi * 1000).toFixed(0) + " mrad" : "sans contact"} (recommandations CNC2M N0175 Tab. 6${pab ? " : t_p/h_e" : ", lecture à vérifier"}) ; à comparer à la rotation d'extrémité de la poutre supposée articulée, à l'ELU.`);
    if (hP < 0.5 * (h - 2 * tf)) info.push(`Hauteur de l'attache ${hP.toFixed(0)} mm inférieure à la moitié de la hauteur de l'âme (${(0.5 * (h - 2 * tf)).toFixed(0)} mm) : maintien en torsion de l'about de la poutre faible ; une attache plus haute est conseillée.`);
    const epsW = Math.sqrt(235 / acW.fy); if ((h - 2 * tf) / tw > 72 * epsW) alertes.push(`Âme de la poutre élancée (h_w/t_w = ${((h - 2 * tf) / tw).toFixed(0)} > 72·ε = ${(72 * epsW).toFixed(0)}) : répartition de l'effort tranchant sur l'attache à adapter (recommandations CNC2M N0175 §2.2 (5)), non traitée.`);
    if (o.NEd) alertes.push("Effort normal dans la poutre : non vérifié par ce type (traction d'ancrage, flexion des cornières ou de la platine) ; seul l'effort tranchant est justifié.");
    info.push("Position de la rotule (enveloppe prudente, choix FIP) : " + (plat ? "boulons calculés avec la rotule au nu du support (moment V·e sur le groupe) et soudure avec la rotule sur les boulons (moment V·e sur les cordons)" : corn ? "boulons de l'âme calculés avec la rotule au nu du support (moment V·e sur le groupe) et boulons sur le support avec la résistance au cisaillement réduite à 0,8·F_v,Rd" : "boulons sur le support avec la résistance au cisaillement réduite à 0,8·F_v,Rd") + " ; section grugée fléchie depuis le nu du support. La somme dépasse ce qu'une seule position de la rotule demande.");
    info.push("Boulons non précontraints (catégorie A). Non traités dans cette version : effort normal et moment, boulons précontraints, attache soudée des deux côtés, plat traversant.");
    const uMax = Math.max(0, ...Object.values(T));
    return { ...R, zp, hP, tP, eP, zDer, e, taux: T, uMax, lignes, alertes, info, dispo, boulons, d0, d, Fv1 };
  }
  return { calculer, sectionGrugee, rotation, K_BS, K_VP };
})();
if (typeof module !== "undefined") module.exports = ATT;
