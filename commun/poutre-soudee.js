/* =====================================================================
   POUTRE EN U SOUDÉE SUR LA SEMELLE D'UN POTEAU EN U (3.73) OU EN I / H (3.76), RAIDISSEURS (AS2, nœud N-TM), objet PSO
   ---------------------------------------------------------------------
   Traverse ou console en U (UPN, UPE) soudée en bout sur la face extérieure d'une aile d'un poteau (montant) en U : angle de portique soudé,
   traverse sur montant d'un support. Les deux âmes sont du même côté (dos des deux U dans le même plan). La poutre peut être en pente
   (angle α entre son axe et la perpendiculaire au poteau). Cordons d'angle des deux côtés des ailes et de l'âme de la poutre.
   Le poteau est raidi au droit des deux ailes de la poutre (obligatoire) : plat entre les ailes du poteau, soudé sur l'âme et sur les deux ailes,
   ou platine de tête du poteau ; cordons des deux côtés ou d'un seul.

   Efforts de la combinaison, dans le repère de la poutre, au nu de la semelle du poteau, donnés au centre de gravité de la poutre :
     NEd (N > 0 : traction), VEd (dans le plan de l'âme), MEd (M > 0 : aile haute tendue).

   Méthode FIP (3.73) : la norme ne donne pas de méthode de composantes pour deux profilés en U (§6.2 : profilés en I ou H).
   Équilibre simple, puis formules de la norme :
     ailes de la poutre : F = M/(h − t_f) ± N·A_f/A (tout le moment par les ailes) ; âme : V, N·A_w/A ;
     cordons des ailes (§4.5.3.2) : effort réparti sur les deux cordons (extérieur : b ; intérieur : b − t_w − r), composantes normale et
       tangente à la face du poteau (pente), couple de torsion V·e_y de l'effort tranchant (qui passe par le centre de gravité du U, hors du plan
       de l'âme) repris par un cisaillement le long des cordons des deux ailes ;
     cordons de l'âme : effort tranchant, part de N, et contrainte de flexion élastique de l'âme à ses extrémités (compatibilité, valeur prudente) ;
     raidisseur : TOUT l'effort de l'aile entre dans le raidisseur par son cordon sur l'aile chargée du poteau (valeur prudente : la part qui
       passe directement dans l'âme du poteau n'est pas comptée) ; il le rend à l'âme du poteau par cisaillement le long de son cordon d'âme ;
       le moment F·e_s (e_s : du nu de l'âme au milieu du cordon d'entrée) est repris par un couple de cisaillements Q = F·e_s/h_s le long de ses
       deux cordons d'aile ;
     panneau d'âme du poteau : V_wp,Ed = F (β = 1), V_wp,Rd = 0,9·f_y·A_vc/(√3·γ_M0) (6.7), aire de cisaillement du U, sans le complément (6.8) ;
     poutre : aile (b·t_f·f_y/γ_M0) et cisaillement de l'âme.
   Non vérifiés ici : le poteau et la poutre eux-mêmes (flexion, effort normal, torsion, déversement), le voilement, la fatigue ;
   rigidité en rotation non calculée. Prédimensionnement – non valable pour exécution.

   Poteau en I ou H (3.76, N-TM 2) : la poutre en U est soudée sur une semelle du poteau, raidi des deux côtés de son âme dans le plan de chaque aile
   de la poutre (obligatoire). Position de la poutre en travers de la semelle (o.pos) : 'g' centre de gravité de la poutre dans l'axe du poteau
   (défaut : les axes des barres se coupent) ; 'a' âme de la poutre dans l'axe du poteau ; 'c' poutre centrée sur la semelle. Les cordons de la
   poutre sont calculés comme ci-dessus. Raidisseurs : l'aile de la poutre apporte un effort linéique f = F·cos α/b ; chaque raidisseur reçoit la
   part de l'aile qui lui fait face, comptée depuis le nu de l'âme du poteau (F_i = f·l_i ; la part au droit de l'âme va directement à l'âme) ;
   son cordon sur la semelle chargée reprend max(f ; F_i/l) par mm (l'effort passe droit à travers la semelle, sans étalement : valeur prudente),
   plus le cisaillement Q_i = F_i·e_i/h_s (e_i : du nu de l'âme au milieu de la partie en vis-à-vis) ; cordon d'âme : F_i en cisaillement ;
   cordon de la semelle opposée : Q_i. Panneau d'âme : (6.7) avec l'aire de cisaillement du profilé et le complément (6.8) des raidisseurs.
   Poteau en tube carré ou rectangulaire (4.07) : poutre en I, H ou U, sans raidisseur, voir commun/poutre-tube.js (objet PTU).
   Les ailes de la poutre, décalées de l'âme du poteau, tordent localement le poteau entre les raidisseurs (F·y_f) : affiché, non vérifié.
   ===================================================================== */
const PSO = (() => {
  const estU = (p) => !!p && /^UP/.test(p.f || "");
  const estT = (p) => !!p && (p.f === "SHS" || p.f === "RHS");   // poteau en tube carré ou rectangulaire (4.07) : calcul par PTU (commun/poutre-tube.js)
  const estH = (p) => !!p && !estU(p) && !estT(p) && p.h > 0 && p.b > 0 && p.tw > 0 && p.tf > 0;   // poteau en I ou H (laminé ou PRS), 3.76
  const taux = (Ed, Rd) => (Rd > 0 ? Ed / Rd : Ed > 0 ? Infinity : 0);
  const vg = (v, n = 1) => v.toFixed(n).replace(".", ",");
  const R3 = Math.sqrt(3), R2 = Math.SQRT2;
  /* distance du dos de l'âme au centre de gravité d'un U (ailes d'épaisseur constante, congés négligés ; comme l'éclissage, 3.72) */
  const ysU = (p) => (p.ys > 0 ? p.ys * 10 : (p.b * p.b * p.tf + (p.h - 2 * p.tf) * p.tw * p.tw / 2) / (2 * p.b * p.tf + (p.h - 2 * p.tf) * p.tw));
  /* aire de cisaillement d'un U chargé parallèlement à l'âme : catalogue, ou NF EN 1993-1-1 §6.2.6 (3) b), texte relu en 3.89 */
  const AvU = (p) => (p.Avz > 0 ? p.Avz * 100 : p.A * 100 - 2 * p.b * p.tf + (p.tw + (p.r || 0)) * p.tf);

  /* o : { poutre (U), poteau (U, ou I / H depuis la 3.76 avec pos : 'g' | 'a' | 'c'), nuB (poutre), nuC (poteau, défaut nuB), nuR (raidisseurs, défaut nuB), alpha (pente, degrés),
           af, aw (gorges des cordons des ailes et de l'âme de la poutre),
           rh, rb : raidisseurs du poteau au droit de l'aile haute et de l'aile basse { ts, a (gorge sur les ailes du poteau), aa (gorge sur l'âme du poteau, défaut a), dbl (cordons des deux côtés, défaut vrai) },
           ys (mm, facultatif), NEd, VEd (N), MEd (N·mm) } */
  function geo(o) {
    const pb = o.poutre, pc = o.poteau;
    if (!pb || !pc) return { err: "profilé de la poutre ou du poteau manquant." };
    if (estT(pc)) return PTU.geo(o);
    const colH = estH(pc);
    if (!estU(pb) || (!estU(pc) && !colH)) return { err: "poutre soudée sur poteau : la poutre doit être un profilé en U (UPN, UPE) et le poteau un profilé en U ou, depuis la version 3.76, en I ou H ; une poutre en I ou H soudée sur un poteau n'est pas couverte dans cette version." };
    const al = +o.alpha || 0, af = +o.af || 0, aw = +o.aw || 0;
    if (Math.abs(al) > 30.001) return { err: `pente de la poutre ${vg(Math.abs(al), 0)}° > 30° : hors du domaine (cordons d'angle entre deux pièces à 60° – 120°, NF EN 1993-1-8 §4.3.2.1).` };
    if (pb.b > pc.b + 0.01) return { err: `la poutre (ailes de ${vg(pb.b, 0)} mm) est plus large que l'aile du poteau (${vg(pc.b, 0)} mm) : elle ne tient pas sur la semelle du poteau.` };
    if (!(af > 0) || !(aw > 0)) return { err: "gorges des cordons des ailes et de l'âme de la poutre à renseigner (valeurs positives)." };
    const R = [["haut", o.rh], ["bas", o.rb]].map(([cote, r]) => (r && r.ts > 0 && r.a > 0 ? { cote, ts: +r.ts, a: +r.a, aa: r.aa > 0 ? +r.aa : +r.a, k: r.dbl === false ? 1 : 2 } : null));
    if (colH && R.some((r) => !r)) return { err: "poteau en I ou H : raidisseurs obligatoires dans cette version, des deux côtés de l'âme, au droit des deux ailes de la poutre (épaisseur et gorge à renseigner) ; sans eux, la semelle du poteau fléchit sous l'aile d'un U placé hors de son axe : cas non couvert." };
    if (R.some((r) => !r)) return { err: "poteau en U : raidisseurs obligatoires au droit des deux ailes de la poutre (épaisseur et gorge à renseigner) ; sans eux, une aile tenue par une seule âme en rive n'a pas de résistance établie." };
    const ca = Math.cos(al * Math.PI / 180), sa = Math.abs(Math.sin(al * Math.PI / 180));
    const z = pb.h - pb.tf, Af = pb.b * pb.tf, A = pb.A * 100, Aw = Math.max(0, A - 2 * Af);
    const lfe = pb.b, lfi = Math.max(0, pb.b - pb.tw - (pb.r || 0)), Slf = lfe + lfi, hwd = pb.h - 2 * pb.tf - 2 * (pb.r || 0), lw = hwd / ca;
    const lsf = colH ? (pc.b - pc.tw) / 2 - (pc.r || 0) : pc.b - pc.tw - (pc.r || 0), lsw = pc.h - 2 * (pc.tf + (pc.r || 0)), hs = pc.h - pc.tf, es = (pc.r || 0) + lsf / 2, bs = colH ? (pc.b - pc.tw) / 2 : pc.b - pc.tw;
    if (!(hwd > 0) || !(lsf > 0) || !(lsw > 0)) return { err: "profilé trop petit : pas de partie droite de l'âme ou de l'aile pour les cordons." };
    const ys = o.ys > 0 ? +o.ys : ysU(pb), ey = Math.max(0, ys - pb.tw / 2);
    if (colH) {   // 3.76 : position de la poutre en travers de la semelle du poteau (y depuis l'axe du poteau ; dos de l'âme de la poutre en y1, bouts des ailes en y2)
      const pos = o.pos === "a" || o.pos === "c" ? o.pos : "g", y1 = pos === "a" ? -pb.tw / 2 : pos === "c" ? -pb.b / 2 : -ys, y2 = y1 + pb.b;
      if (y1 < -pc.b / 2 - 0.01 || y2 > pc.b / 2 + 0.01) return { err: `la poutre (ailes de ${vg(pb.b, 0)} mm) déborde de la semelle du poteau (${vg(pc.b, 0)} mm) dans cette position : choisir « poutre centrée sur la semelle » ou un poteau plus large.` };
      const Avc = pc.Avz > 0 ? pc.Avz * 100 : pc.A * 100 - 2 * pc.b * pc.tf + (pc.tw + 2 * (pc.r || 0)) * pc.tf;
      return { pb, pc, al, ca, sa, af, aw, R, z, Af, A, Aw, lfe, lfi, Slf, hwd, lw, lsf, lsw, hs, es, bs, ys, ey, Avc, Avb: AvU(pb), zc: z / ca, colH: true, H: { pos, y1, y2, yf: y1 + pb.b / 2, yG: y1 + ys } };
    }
    return { pb, pc, al, ca, sa, af, aw, R, z, Af, A, Aw, lfe, lfi, Slf, hwd, lw, lsf, lsw, hs, es, bs, ys, ey, Avc: AvU(pc), Avb: AvU(pb), zc: z / ca };
  }

  function calculer(o) {
    if (estT(o.poteau)) return PTU.calculer(o);
    const G = geo(o); if (G.err) return { err: G.err };
    const { pb, pc, ca, sa, af, aw, R, z, Af, A, Aw, Slf, lw, lsf, lsw, hs, es } = G, gM0 = ASM.GAMMA.M0, gM2 = ASM.GAMMA.M2;
    const nuB = o.nuB || "S235", nuC = o.nuC || nuB, nuR = o.nuR || nuB;
    const acBf = ASM.acier(nuB, pb.tf), acBw = ASM.acier(nuB, pb.tw), acCf = ASM.acier(nuC, pc.tf), acCw = ASM.acier(nuC, pc.tw);
    const N = o.NEd || 0, V = Math.abs(o.VEd || 0), M = o.MEd || 0;
    const alertes = [], info = [], lignes = [], cordons = [], T = {};
    const ligne = (cle, nom, ref, Ed, Rd, un) => { const u = taux(Ed, Rd); T[cle] = u; lignes.push({ cle, n: nom, ref, Ed, Rd, u, un: un || "N" }); return u; };
    /* soudure d'angle : acier le plus faible des deux pièces assemblées ; n1, v1, t1 : efforts par mm d'un cordon (normal à la face d'appui,
       tangent à cette face et perpendiculaire au cordon, le long du cordon) ; méthode directionnelle, cordon le plus chargé de la paire */
    const fwd = (a1, a2) => { const ac = a1.fu <= a2.fu ? a1 : a2; return { fw: ac.fu / (ac.betaW * gM2), fp: 0.9 * ac.fu / gM2, ac }; };
    const cordon = (nom, grp, a, k, l, n1, v1, t1, lim) => { const sw = Math.sqrt(2 * (n1 * n1 + v1 * v1) + 2 * n1 * v1 + 3 * t1 * t1) / a, sp = (n1 + v1) / (R2 * a), u = Math.max(taux(sw, lim.fw), taux(sp, lim.fp));
      const c = { nom, grp, a, k, l, n1, v1, t1, sw, sp, fw: lim.fw, u, sPerp: sp, tPar: t1 / a }; cordons.push(c); return c; };

    /* ---- efforts des ailes et de l'âme de la poutre ---- */
    const Fh = M / z + N * Af / A, Fb = -M / z + N * Af / A, Nw = N * Aw / A, Mx = V * G.ey, QT = Mx / z;
    const ailes = [{ cote: "haut", F: Fh }, { cote: "bas", F: Fb }], Fmax = Math.max(Math.abs(Fh), Math.abs(Fb));

    /* ---- cordons de la poutre sur la semelle du poteau ---- */
    const limF = fwd(acBf, acCf), limW = fwd(acBw, acCf);
    const cF = ailes.map((q) => cordon(`Aile ${q.cote === "haut" ? "haute" : "basse"} de la poutre`, "poutre", af, 2, Slf, Math.abs(q.F) * ca / Slf, Math.abs(q.F) * sa / Slf, QT / Slf, limF));
    const sigB = Math.abs(M) * (G.hwd / 2) / (pb.Iy * 1e4);   // contrainte de flexion élastique à l'extrémité de la partie droite de l'âme
    const cW = cordon("Âme de la poutre", "poutre", aw, 2, lw, (Math.abs(Nw) * ca + V * sa) / (2 * lw) + sigB * pb.tw / 2, 0, (V * ca + Math.abs(Nw) * sa) / (2 * lw), limW);
    const cFm = cF[0].u >= cF[1].u ? cF[0] : cF[1];
    if (Fmax > 1 || QT > 1) { T.sAile = cFm.u; lignes.push({ cle: "sAile", n: `Cordons des ailes de la poutre (a = ${vg(af, af % 1 ? 1 : 0)} mm, des deux côtés) : ${cFm.nom.toLowerCase()}`, ref: "NF EN 1993-1-8 §4.5.3.2 (4.1) ; F = M/(h − t_f) ± N·A_f/A réparti sur les deux cordons ; pente et couple V·e_y compris", Ed: cFm.sw, Rd: cFm.u > 0 ? cFm.sw / cFm.u : limF.fw, u: cFm.u, un: "MPa" }); }
    if (cW.sw > 0.5) { T.sAme = cW.u; lignes.push({ cle: "sAme", n: `Cordons de l'âme de la poutre (a = ${vg(aw, aw % 1 ? 1 : 0)} mm, des deux côtés)`, ref: "§4.5.3.2 (4.1) ; effort tranchant, part de N et contrainte de flexion élastique de l'âme à ses extrémités (valeur prudente)", Ed: cW.sw, Rd: cW.u > 0 ? cW.sw / cW.u : limW.fw, u: cW.u, un: "MPa" }); }

    /* ---- raidisseurs du poteau : tout l'effort de l'aile par le cordon d'entrée (valeur prudente) ---- */
    const raidH = () => { const H = G.H, out = [], cotes = [{ c2: "ame", lib: "côté de l'âme de la poutre", a: -pc.b / 2, b: -pc.tw / 2 }, { c2: "ailes", lib: "côté des bouts d'ailes de la poutre", a: pc.tw / 2, b: pc.b / 2 }];
      R.forEach((r, i) => cotes.forEach((s) => { const Fa = Math.abs(ailes[i].F) * ca, fl = Fa / pb.b, u1 = Math.max(H.y1, s.a), u2 = Math.min(H.y2, s.b), li = Math.max(0, u2 - u1), F = fl * li, ei = li > 0 ? Math.abs((u1 + u2) / 2) - pc.tw / 2 : 0, Q = F * ei / hs, nE = li > 0 ? Math.max(fl, F / lsf) : 0;
        const acR = ASM.acier(nuR, r.ts), lE = fwd(acR, acCf), lA = fwd(acR, acCw), nomR = `${r.cote}, ${s.lib}`, nom = `Raidisseur ${nomR}`;
        const cE = cordon(`${nom} : cordon sur l'aile chargée du poteau`, r.cote, r.a, r.k, lsf, nE / r.k, 0, Q / (r.k * lsf), lE);
        const cA = cordon(`${nom} : cordon sur l'âme du poteau`, r.cote, r.aa, r.k, lsw, 0, 0, F / (r.k * lsw), lA);
        const cO = cordon(`${nom} : cordon sur l'aile opposée du poteau`, r.cote, r.a, r.k, lsf, 0, 0, Q / (r.k * lsf), lE);
        const sN = nE / r.ts, sT = R3 * F / (lsw * r.ts), sPl = Math.max(sN, sT), fyR = acR.fy / gM0, aPR = pb.tf * acBf.fy / gM0 * R2 / (r.k * lE.fw);   // gorge qui transmet l'effort linéique plastique de l'aile de la poutre
        out.push({ ...r, i, c2: s.c2, lib: s.lib, nomR, li, ei, fl, F, Q, acR, cE, cA, cO, sN, sT, sPl, fyR, uPl: taux(sPl, fyR), aPR, elanc: G.bs / r.ts, elLim: 14 * Math.sqrt(235 / acR.fy) }); }));
      return out; };
    const raid = G.colH ? raidH() : R.map((r, i) => { const F = Math.abs(ailes[i].F) * ca, Q = F * es / hs, acR = ASM.acier(nuR, r.ts), lE = fwd(acR, acCf), lA = fwd(acR, acCw), nom = `Raidisseur ${r.cote}`;
      const cE = cordon(`${nom} : cordon sur l'aile chargée du poteau`, r.cote, r.a, r.k, lsf, F / (r.k * lsf), 0, Q / (r.k * lsf), lE);
      const cA = cordon(`${nom} : cordon sur l'âme du poteau`, r.cote, r.aa, r.k, lsw, 0, 0, F / (r.k * lsw), lA);
      const cO = cordon(`${nom} : cordon sur l'aile opposée du poteau`, r.cote, r.a, r.k, lsf, 0, 0, Q / (r.k * lsf), lE);
      const sN = F / (lsf * r.ts), sT = R3 * F / (lsw * r.ts), sPl = Math.max(sN, sT), fyR = acR.fy / gM0;
      const FplB = pb.b * pb.tf * acBf.fy / gM0, aPR = FplB * R2 / (r.k * lsf * lE.fw);   // gorge qui transmet la résistance plastique de l'aile de la poutre
      return { ...r, i, nomR: r.cote, F, Q, acR, cE, cA, cO, sN, sT, sPl, fyR, uPl: taux(sPl, fyR), aPR, elanc: G.bs / r.ts, elLim: 14 * Math.sqrt(235 / acR.fy) }; });
    const pire = (k) => raid.reduce((p, q) => (q[k].u > p[k].u ? q : p), raid[0]);
    if (Fmax > 1) {
      const rE = pire("cE"), rA = pire("cA"), rO = pire("cO"), rP = raid.reduce((p, q) => (q.uPl > p.uPl ? q : p), raid[0]), cs = (r, a = r.a) => `a = ${vg(a, a % 1 ? 1 : 0)} mm, ${r.k === 2 ? "des deux côtés" : "d'un seul côté"}`;
      T.rEnt = rE.cE.u; lignes.push({ cle: "rEnt", n: `Raidisseur ${rE.nomR} : cordon sur l'aile chargée du poteau (${cs(rE)})`, ref: G.colH ? "§4.5.3.2 (4.1) ; méthode FIP : effort linéique de l'aile de la poutre f = F·cos α/b transmis droit à travers la semelle, sans étalement (valeur prudente), plus le cisaillement Q = F_i·e_i/h_s" : "§4.5.3.2 (4.1) ; méthode FIP : tout l'effort de l'aile de la poutre entre dans le raidisseur par ce cordon (valeur prudente), plus le cisaillement Q = F·e_s/h_s", Ed: rE.cE.sw, Rd: rE.cE.sw / rE.cE.u, u: rE.cE.u, un: "MPa" });
      T.rAme = rA.cA.u; lignes.push({ cle: "rAme", n: `Raidisseur ${rA.nomR} : cordon sur l'âme du poteau (${cs(rA, rA.aa)})`, ref: G.colH ? "§4.5.3.2 (4.1) ; la part F_i de l'aile en vis-à-vis du raidisseur est rendue à l'âme du poteau par cisaillement le long du cordon : σ_w = √3·F_i/(k·a·l_w)" : "§4.5.3.2 (4.1) ; l'effort de l'aile est rendu à l'âme du poteau par cisaillement le long du cordon : σ_w = √3·F/(k·a·l_w)", Ed: rA.cA.sw, Rd: rA.cA.sw / rA.cA.u, u: rA.cA.u, un: "MPa" });
      T.rOpp = rO.cO.u; lignes.push({ cle: "rOpp", n: `Raidisseur ${rO.nomR} : cordon sur l'aile opposée du poteau (${cs(rO)})`, ref: G.colH ? "§4.5.3.2 (4.1) ; couple Q = F_i·e_i/h_s qui ramène l'effort au nu de l'âme du poteau" : "§4.5.3.2 (4.1) ; couple Q = F·e_s/h_s qui ramène l'effort dans le plan de l'âme du poteau", Ed: rO.cO.sw, Rd: rO.cO.sw / rO.cO.u, u: rO.cO.u, un: "MPa" });
      T.rPlat = rP.uPl; lignes.push({ cle: "rPlat", n: `Raidisseur ${rP.nomR} (${vg(rP.ts, rP.ts % 1 ? 1 : 0)} mm) : contrainte du plat`, ref: G.colH ? "NF EN 1993-1-1 §6.2.1 : max(f ; F_i/l)/t_s à l'entrée, √3·F_i/(l_w·t_s) le long de l'âme ≤ f_y/γ_M0" : "NF EN 1993-1-1 §6.2.1 : F/(l·t_s) à l'entrée, √3·F/(l_w·t_s) le long de l'âme ≤ f_y/γ_M0", Ed: rP.sPl, Rd: rP.fyR, u: rP.uPl, un: "MPa" });
    }

    /* ---- panneau d'âme du poteau, ailes et âme de la poutre ---- */
    const Vwp0 = 0.9 * acCw.fy * G.Avc / (R3 * gM0), MplFc = 0.25 * pc.b * pc.tf * pc.tf * acCf.fy / gM0, tsMin = Math.min(...R.map((r) => r.ts)), MplSt = 0.25 * (2 * G.bs) * tsMin * tsMin * ASM.acier(nuR, tsMin).fy / gM0;
    const VwpAdd = G.colH ? Math.min(4 * MplFc / G.zc, (2 * MplFc + 2 * MplSt) / G.zc) : 0;   // (6.8) : poteau en I ou H raidi en zone tendue et en zone comprimée (3.76)
    const VwpRd = G.colH ? Vwp0 + VwpAdd : 0.9 * acCw.fy * G.Avc / (R3 * gM0), FfRd = pb.b * pb.tf * acBf.fy / gM0, VbRd = G.Avb * acBw.fy / (R3 * gM0);
    if (Fmax > 1) {
      if (G.colH) ligne("pan", "Panneau d'âme du poteau en cisaillement", `NF EN 1993-1-8 §6.2.6.1 (6.7) : 0,9·f_y·A_vc/(√3·γ_M0) = ${vg(Vwp0 / 10, 0)} daN, A_vc = ${vg(G.Avc, 0)} mm², plus le complément (6.8) des raidisseurs ${vg(VwpAdd / 10, 0)} daN ; β = 1 (effort tranchant du poteau non déduit, prudent)`, Fmax * ca, VwpRd);
      else ligne("pan", "Panneau d'âme du poteau en cisaillement", `NF EN 1993-1-8 §6.2.6.1 (6.7) : 0,9·f_y·A_vc/(√3·γ_M0), A_vc = ${vg(G.Avc, 0)} mm² (aire de cisaillement du U) ; β = 1, sans le complément (6.8) des raidisseurs`, Fmax * ca, VwpRd);
      ligne("aile", "Aile de la poutre : effort du moment repris par les ailes seules", "NF EN 1993-1-1 §6.2.3, §6.2.4 : b·t_f·f_y/γ_M0", Fmax, FfRd);
    }
    if (V > 1) ligne("cisB", "Âme de la poutre : effort tranchant", `NF EN 1993-1-1 §6.2.6 : A_v·f_y/(√3·γ_M0), A_v = ${vg(G.Avb, 0)} mm²`, V, VbRd);

    /* ---- dispositions constructives et alertes ---- */
    const g1 = (a) => vg(a, a % 1 ? 1 : 0), gorge = (a, tmin, quoi) => { if (a < 3) alertes.push(`${quoi} : gorge a = ${g1(a)} mm < 3 mm (NF EN 1993-1-8 §4.5.2 (2)).`); if (a > 0.7 * tmin + 0.25) alertes.push(`${quoi} : gorge a = ${g1(a)} mm > 0,7·t = ${vg(0.7 * tmin)} mm (pièce la plus mince : ${vg(tmin)} mm).`); };
    gorge(af, Math.min(pb.tf, pc.tf), "Cordons des ailes de la poutre"); gorge(aw, Math.min(pb.tw, pc.tf), "Cordons de l'âme de la poutre");
    const labR = (r) => (G.colH ? `Raidisseurs ${r.cote === "haut" ? "hauts" : "bas"}` : `Raidisseur ${r.cote}`), plR = G.colH ? "s" : "";   // poteau en I ou H : deux raidisseurs par niveau, alertes communes dites une fois
    raid.forEach((r) => { gorge(r.a, Math.min(r.ts, pc.tf), `${labR(r)}, cordons sur les ailes du poteau`); gorge(r.aa, Math.min(r.ts, pc.tw), `${labR(r)}, cordon sur l'âme du poteau`);
      if (r.ts < pb.tf - 0.01) alertes.push(`${labR(r)} (${vg(r.ts)} mm) plus mince${plR} que l'aile de la poutre (${vg(pb.tf)} mm) : prendre au moins la même épaisseur.`);
      if (r.elanc > r.elLim + 0.01) alertes.push(`${labR(r)} élancé${plR} : b/t = ${vg(r.elanc)} > 14·ε = ${vg(r.elLim)} ; voilement du plat non vérifié.`);
      if (r.k === 1 && ailes[r.i].F > 1) alertes.push(`${labR(r)} : cordon d'un seul côté au droit d'une aile tendue : excentrement local du cordon, traction au talon (NF EN 1993-1-8 §4.12 (1) et (2), Fig. 4.9 b) ; préférer des cordons des deux côtés.`);
      if (G.colH && (!(r.li > 0) || raid.some((q) => q.i === r.i && (q.cE.u > r.cE.u || (q.cE.u === r.cE.u && raid.indexOf(q) < raid.indexOf(r)))))) return;   // poteau en I ou H : pleine résistance signalée pour le raidisseur le plus chargé du niveau
      if (r.a < r.aPR - 0.05) { const m = `Raidisseur ${r.nomR} : son cordon sur l'aile chargée du poteau (a = ${g1(r.a)} mm) ne transmet pas la résistance plastique de l'aile de la poutre (il faudrait a ≥ ${vg(r.aPR)} mm)`;
        if (r.cE.u > 0.7) alertes.push(`${m} et il est chargé à ${vg(r.cE.u * 100, 0)} % : s'il plastifie, l'effort se reporte vers l'âme du poteau et charge en pointe les cordons de la poutre (écart relevé à la qualification : manuel technique, ${G.colH ? "N-TM 1 et N-TM 2" : "N-TM 1"}) ; augmenter la gorge.`);
        else info.push(`${m} : acceptable tant que ce cordon reste peu chargé (${vg(r.cE.u * 100, 0)} %).`); } });
    if (G.colH) { const H = G.H, Tl = Fmax * ca * Math.abs(H.yf);
      info.push(`Poutre en U sur la semelle d'un poteau en I ou H : ${H.pos === "a" ? "âme de la poutre dans l'axe du poteau" : H.pos === "c" ? "poutre centrée sur la semelle" : "centre de gravité de la poutre dans l'axe du poteau"} ; dos de l'âme de la poutre à ${vg(Math.abs(H.y1))} mm de l'axe du poteau${H.y1 < -0.05 ? " (du côté opposé aux ailes)" : ""}, bouts des ailes à ${vg(H.y2)} mm ; raidisseurs des deux côtés de l'âme du poteau.`);
      if (Tl > 1e3 && Math.abs(H.yf) > 0.5) info.push(`Les ailes de la poutre sont décalées de ${vg(Math.abs(H.yf))} mm par rapport à l'âme du poteau : entre les deux niveaux de raidisseurs, le poteau est tordu localement (au plus F·y_f = ${vg(Tl / 1e4, 0)} daN·m, repris par la flexion de ses semelles dans leur plan). Non vérifié ici : à examiner à part si le poteau est élancé ou très sollicité.`);
      if (V > 1 && Math.abs(H.yG) > 0.5) info.push(`L'effort tranchant de la poutre passe à ${vg(Math.abs(H.yG))} mm de l'axe du poteau : torsion du poteau V·y = ${vg(V * Math.abs(H.yG) / 1e4, 0)} daN·m, non vérifiée ici.`); }
    else if (pb.b < pc.b - 0.5) info.push(`Poutre moins large que l'aile du poteau (${vg(pb.b, 0)} mm pour ${vg(pc.b, 0)} mm) : dos des deux âmes dans le même plan ; les raidisseurs couvrent toute la largeur.`);
    if (G.sa > 0.001) info.push(`Poutre en pente de ${vg(Math.abs(G.al), Math.abs(G.al) % 1 ? 1 : 0)}° : les raidisseurs, perpendiculaires au poteau, reprennent la composante F·cos α de l'effort des ailes ; la composante F·sin α, dans le plan de la semelle du poteau, est comptée dans les cordons des ailes.`);
    if (V > 1) info.push(`Poutre en U : l'effort tranchant passe par le centre de gravité de la section, à e_y = ${vg(G.ey)} mm du plan de l'âme (comme pour l'éclissage) : couple de torsion V·e_y = ${vg(Mx / 1e4, 0)} daN·m repris par un cisaillement le long des cordons des deux ailes.`);
    if (G.colH) info.push("Efforts à donner au nu de la semelle du poteau, dans le repère de la poutre. Méthode FIP : tout le moment par les ailes de la poutre ; chaque raidisseur reprend la part de l'aile qui lui fait face, son cordon d'entrée étant vérifié sous l'effort linéique de l'aile (valeur prudente) ; la part au droit de l'âme du poteau va directement à l'âme.");
    else info.push("Efforts à donner au nu de la semelle du poteau, dans le repère de la poutre. Méthode FIP : tout le moment par les ailes de la poutre ; tout l'effort de chaque aile par le raidisseur placé dans son plan (valeur prudente).");
    info.push("Les raidisseurs sont dans le plan des ailes de la poutre, à leur arrivée sur le poteau, soudés sur l'âme et sur les deux ailes du poteau (une platine de tête du poteau tient lieu de raidisseur haut si elle est dans le plan de l'aile haute). Un raidisseur décalé fléchit la semelle du poteau : non couvert.");
    if (G.colH) info.push("Poutre en U soudée sur un poteau en I ou H : la méthode des composantes de la norme (NF EN 1993-1-8 §6.2) vise une poutre en I ou H centrée sur le poteau ; ici la poutre est un U, hors de l'axe. Méthode FIP comparée à une seule note de comparaison (manuel, N-TM 2) : prédimensionnement, non valable pour exécution.");
    else info.push("Assemblage soudé de deux profilés en U : hors du domaine des méthodes de composantes (NF EN 1993-1-8 §6.2, profilés en I ou H). Méthode FIP qualifiée sur une note de comparaison (manuel) : prédimensionnement, non valable pour exécution.");
    info.push("Non vérifiés ici : le poteau et la poutre eux-mêmes (flexion, effort normal, torsion, déversement), le voilement des parois, la fatigue. Rigidité en rotation non calculée : pour un U, c'est la section (torsion, âme mince) qui gouverne, pas l'attache.");

    const uMax = Math.max(0, ...Object.values(T).filter((v) => !isNaN(v)));
    return { geo: G, taux: T, uMax, lignes, alertes: G.colH ? [...new Set(alertes)] : alertes, info, dispo: [], cordons, raid, ailes, Fh, Fb, Fmax, Nw, Mx, QT, sigB, VwpRd, Vwp0, VwpAdd, FfRd, VbRd, ey: G.ey };
  }

  return { calculer, geo, estU, estH, estT, ysU, AvU };
})();
if (typeof module !== "undefined") module.exports = PSO;
