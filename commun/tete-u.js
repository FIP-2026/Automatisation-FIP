/* =====================================================================
   FIP Études — AS2 : poteau en U sous une poutre en U continue, platine de tête boulonnée (3.75, N-TP, deuxième configuration).
   Unités : N, mm. Dépend de commun/assemblages.js (ASM) et de commun/cbfem.js (CBFEM, moteur en plaques d'AN1, non modifié).

   Nœud : platine de tête soudée en bout d'un poteau UPN / UPE, boulonnée sous la semelle inférieure d'une poutre UPN / UPE continue ; âme du poteau dans le
   plan de la poutre, âmes du même côté ; platine et semelle de la poutre centrées l'une sur l'autre ; une file de boulons dans l'axe de la platine (w = 0) ou deux
   files à ± w/2 ; goussets facultatifs sous les débords de la platine (plats dans le plan de l'âme du poteau, soudés sous la platine et sur la semelle du poteau) ;
   raidisseurs facultatifs de la poutre (au droit des semelles du poteau, ou au droit des bouts de la platine).

   La méthode des composantes de la NF EN 1993-1-8 (§6.2) vise les profilés en I ou H : pour un U, tenu par une âme en rive, elle ne donne aucune longueur efficace.
   Méthode FIP, dans la suite des assemblages de U livrés depuis la 3.66 (modèles en plaques, coefficient de modèle 1,10 sur les tractions) :
     a) deux modèles en plaques (CBFEM) sous l'effort normal N et le moment M du poteau :
          P : la platine de tête, portée par le poteau indéformable (semelles, âme, goussets), appuyée sur la semelle de la poutre (k_c = E/t_f sur sa largeur) ;
          S : la semelle inférieure de la poutre (largeur b, longueur de la platine + 1,5·b de part et d'autre), tenue par l'âme de la poutre (une ligne en rive,
              rotation libre, choix validé en 3.69) et par ses raidisseurs, appuyée sur la platine supposée indéformable (k_c = E/t_p sur son emprise) ;
          boulons en traction seule (tige E·A_s/L_b) ;
     b) deux lectures du point d'application de l'effort normal en travers de la poutre, enveloppe des deux :
          G : au centre de gravité du poteau (poteau sans moment en tête ; la poutre reçoit N hors du plan de son âme) ;
          A : dans le plan de l'âme de la poutre (poutre sans torsion apportée par l'appui ; le poteau reçoit le moment N·e, e = distance du plan de l'âme de la
              poutre au centre de gravité du poteau) ;
        sans raidisseur dans la poutre, la lecture G du modèle S est un mécanisme (semelle articulée sur l'âme) : seule la lecture A est calculée pour ce modèle ;
     c) tractions des boulons : enveloppe des modèles × K_MOD = 1,10 ; efforts de traction des parois, goussets et raidisseurs × 1,10 ;
     d) goussets : enveloppe des efforts du modèle P et d'une lecture « console » : la poutre fléchie repose sur les bouts de la platine ; chaque gousset reçoit en bout
        de débord l'effort de l'équilibre de N et M sur les deux bouts (N/2 chacun sous N seul), réparti sur c = 2·(t_p + t_f,poutre) ;
     e) âme de la poutre : effort local de la ligne d'âme (moyenne sur 5·(t_f + r) contre t_w·f_y, transposition de la 3.69, à vérifier) ; compression transversale
        par (6.9) transposée à la longueur d'appui (âme du poteau et goussets), ω (β = 1), k_wc selon le moment de la poutre sur l'appui, ρ ; raidisseurs de la zone
        comprimée ajoutés (section, comme le type en I) ; panneau d'âme V_wp,Ed = |M|/z + |N|/2 contre (6.7) avec l'aire de cisaillement du U (prudent) ;
     f) effort tranchant du poteau : V/n par boulon, pression diamétrale sur la platine et sur la semelle de la poutre, interaction du Tab. 3.4 avec la traction de calcul ;
        cordons d'âme du poteau.
   Hors taux (information) : cisaillement des boulons par compatibilité avec la semelle de la poutre, raccourcie ou allongée par le moment M_b de la poutre sur l'appui
   (glissement nécessaire comparé au jeu des trous ; effort sans jeu estimé avec k_11 et k_12 du Tab. 6.11, ASM.rigAttache) ; alerte si le jeu est consommé.
   Non couverts : âmes de côtés opposés, poteau tourné de 90°, moment hors plan et torsion du poteau, effort normal de la poutre, torsion propre de la poutre,
   voilement des goussets et des raidisseurs, rigidité. Une seule note de comparaison (compression seule) : traction et moment du poteau non recoupés.
   o = { poteau, poutre (profilés en U), nuP (poteau, platine, goussets), nuB (poutre), platine:{bp (en travers de la poutre), hp (le long de la poutre), tp, haut (débord côté 1)},
         w, rangees (depuis la face extérieure de la semelle 1 du poteau, < 0 dans le débord), boulon, classe, af, aw (gorges des semelles et de l'âme du poteau),
         raid:{ts, a, pos:'sem' | 'bout'} ou null, u:{gousset:{t, h (le long de la platine ; 0 : tout le débord), l (le long du poteau), a, haut (côté 1), bas (côté 2)}},
         NEd (N, > 0 traction), MEd (N·mm, > 0 : côté 1 tendu), VEd (N), Mb (N·mm, moment de la poutre sur l'appui), sansModele }
   ===================================================================== */
const TPU = (() => {
  const E = 210000, R2 = Math.SQRT2, R3 = Math.sqrt(3), K_MOD = 1.10, CACHE = new Map();
  const estU = (p) => !!p && /^UP/.test(p.f || "");
  const ysU = (p) => (p.ys > 0 ? p.ys * 10 : (p.b * p.b * p.tf + (p.h - 2 * p.tf) * p.tw * p.tw / 2) / (2 * p.b * p.tf + (p.h - 2 * p.tf) * p.tw));   // centre de gravité depuis le dos de l'âme (trois rectangles si le catalogue ne le donne pas)
  const AvU = (p) => (p.Avz > 0 ? p.Avz * 100 : p.A * 100 - 2 * p.b * p.tf + (p.tw + p.r) * p.tf);                                                 // aire de cisaillement d'un U chargé dans le plan de l'âme (NF EN 1993-1-1 §6.2.6 (3) b), profilés en U laminés : texte relu en 3.89)
  const fr = (v, n = 0) => (+v).toFixed(n).replace(".", ",");

  function geo(o) {
    const pc = o.poteau, pb = o.poutre, pl = o.platine, xc = pl.hp / 2 - pl.haut, X = (x) => x - xc;
    const dos = o.u && o.u.dos != null && isFinite(o.u.dos) ? +o.u.dos : (pl.bp - pc.b) / 2, y0 = -pl.bp / 2 + dos;
    const col = { y0, yw: y0 + pc.tw / 2, yt: y0 + pc.b, yG: y0 + ysU(pc) }, bm = { y0: -pb.b / 2, yw: -pb.b / 2 + pb.tw / 2, yt: pb.b / 2 };
    const g = o.u && o.u.gousset && o.u.gousset.t > 0 ? o.u.gousset : null, gous = [], dH = pl.haut, dB = pl.hp - pl.haut - pc.h;
    if (g) { const yg = Math.max(col.yw, -pl.bp / 2 + g.t / 2);
      if (g.haut && dH > 1) gous.push({ cote: "gauche", sg: -1, x0: 0, x1: -Math.min(g.h > 0 ? g.h : dH, dH), t: g.t, l: g.l > 0 ? g.l : 0, a: g.a || 0, yg });
      if (g.bas && dB > 1) gous.push({ cote: "droit", sg: 1, x0: pc.h, x1: pc.h + Math.min(g.h > 0 ? g.h : dB, dB), t: g.t, l: g.l > 0 ? g.l : 0, a: g.a || 0, yg }); }
    const rd = o.raid && o.raid.ts > 0 ? o.raid : null, xr = rd ? (rd.pos === "bout" ? [-pl.haut + rd.ts / 2, pl.hp - pl.haut - rd.ts / 2] : [pc.tf / 2, pc.h - pc.tf / 2]) : [];
    const ys = o.w > 1 ? [-o.w / 2, o.w / 2] : [0], xs = [...(o.rangees || [])].sort((a, b) => a - b).filter((x) => X(x) > -pl.hp / 2 && X(x) < pl.hp / 2);
    const yA = Math.min(Math.max(bm.yw, col.yw), col.yt);                                                                // lecture A : plan de l'âme de la poutre, ramené dans l'emprise du poteau si les âmes sont décalées
    return { xc, X, dos, col, bm, gous, xr, ys, xs, dH, dB, yA, e: col.yG - yA };
  }
  const Lb = (o) => (o.Lb > 0 ? o.Lb : o.platine.tp + o.poutre.tf + 8 + 0.75 * ASM.boulon(o.boulon).d);
  const boulonsMod = (o, G) => { const B = []; G.xs.forEach((x) => G.ys.forEach((y) => B.push({ x, y, X: G.X(x) }))); return B; };
  /* modèle P : platine de tête portée par le poteau ; parois 0, 1 : semelles ; 2 : âme ; 3 et suivantes : goussets */
  function modeleP(o, G, N, ye, M) {
    const pc = o.poteau, pb = o.poutre, pl = o.platine, X = G.X, c = G.col, B = boulonsMod(o, G), kB = E * ASM.boulon(o.boulon).As / Lb(o);
    const parois = [{ a: [X(pc.tf / 2), c.yw], b: [X(pc.tf / 2), c.yt], t: pc.tf }, { a: [X(pc.h - pc.tf / 2), c.yw], b: [X(pc.h - pc.tf / 2), c.yt], t: pc.tf }, { a: [X(pc.tf / 2), c.yw], b: [X(pc.h - pc.tf / 2), c.yw], t: pc.tw }];
    G.gous.forEach((g) => parois.push({ a: [X(g.sg < 0 ? pc.tf / 2 : pc.h - pc.tf / 2), g.yg], b: [X(g.x1), g.yg], t: g.t }));
    const kS = E / pb.tf, bS = pb.b / 2, fy = ASM.acier(o.nuP || "S235", pl.tp).fy;
    return { type: "P", B, parois, kS, inp: { plaque: { lx: pl.hp, ly: pl.bp, t: pl.tp, fy }, A: B.map((b) => ({ x: b.X, y: b.y })), ka: B.map(() => kB), kc: (x, y) => (Math.abs(y) <= bS + 1e-6 ? kS : 0), dw: ASM.dm(o.boulon), parois, comb: { N, Mx: N * ye, My: M } } };
  }
  /* modèle S : semelle inférieure de la poutre ; paroi 0 : âme (ligne en rive, rotation libre) ; 1 et suivantes : raidisseurs */
  function modeleS(o, G, N, ye, M) {
    const pb = o.poutre, pl = o.platine, X = G.X, m = G.bm, B = boulonsMod(o, G), kB = E * ASM.boulon(o.boulon).As / Lb(o), lx = pl.hp + 3 * pb.b, ts = o.raid ? o.raid.ts : 0;
    const parois = [{ a: [-lx / 2, m.yw], b: [lx / 2, m.yw], t: pb.tw, lib: "âme" }];
    G.xr.forEach((x, i) => parois.push({ a: [X(x), m.yw], b: [X(x), m.yt], t: ts, lib: "raidisseur " + (i ? "droit" : "gauche") }));
    const kS = E / pl.tp, fy = ASM.acier(o.nuB || "S235", pb.tf).fy;
    return { type: "S", B, parois, kS, inp: { plaque: { lx, ly: pb.b, t: pb.tf, fy }, A: B.map((b) => ({ x: b.X, y: b.y })), ka: B.map(() => kB), kc: (x, y) => (Math.abs(x) <= pl.hp / 2 + 1e-6 && Math.abs(y) <= pl.bp / 2 + 1e-6 ? kS : 0), dw: ASM.dm(o.boulon), parois, faces: 1, comb: { N, Mx: N * ye, My: M } } };
  }
  function lancer(M) {
    const cle = JSON.stringify([M.type, M.inp.plaque, M.inp.A, M.inp.ka, M.inp.parois, M.inp.comb, M.inp.dw, M.kS]);
    if (!CACHE.has(cle)) { if (CACHE.size > 80) CACHE.clear(); let F; try { F = CBFEM.calculer(M.inp); } catch (e) { F = { err: e.message }; } CACHE.set(cle, F); }
    return CACHE.get(cle);
  }

  function calculer(o) {
    const pc = o.poteau, pb = o.poutre, pl = o.platine;
    if (!estU(pc) || !estU(pb)) return { err: "Tête de poteau en U : le poteau et la poutre doivent être des profilés en U (UPN, UPE)." };
    if (!(pl && pl.bp > 0 && pl.hp > 0 && pl.tp > 0)) return { err: "Platine de tête : dimensions à renseigner." };
    const G = geo(o), Bt = ASM.boulon(o.boulon), cl = ASM.classe(o.classe), d0 = Bt.d0, af = o.af || 0, aw = o.aw || 0, gM0 = ASM.GAMMA.M0, gM1 = ASM.GAMMA.M1 || 1, gM2 = ASM.GAMMA.M2;
    const nuP = o.nuP || "S235", nuB = o.nuB || nuP, acP = ASM.acier(nuP, pl.tp), acC = ASM.acier(nuP, pc.tf), acB = ASM.acier(nuB, pb.tf), fw = ASM.limSoudure(nuP), fwB = ASM.limSoudure(nuB);
    const N = o.NEd || 0, M = o.MEd || 0, V = Math.abs(o.VEd || 0), Mb = Math.abs(o.Mb || 0), X = G.X, B0 = boulonsMod(o, G), nB = B0.length;
    if (!nB) return { err: "Aucun boulon sur la platine de tête : renseigner les rangées (cotes depuis la face extérieure de la semelle gauche du poteau)." };
    if (G.dos < -1e-6 || G.col.yt > pl.bp / 2 + 1e-6) return { err: "Tête de poteau en U : le poteau dépasse de la platine (largeur de la platine inférieure à l'aile du poteau)." };
    if (pl.haut < -1e-6 || G.dB < -1e-6) return { err: "Platine de tête plus courte que le poteau." };
    // boulons : hors des parois du poteau et de leurs cordons, dans la partie plane de la semelle de la poutre, hors des raidisseurs de la poutre
    const rect = [[0, pc.tf, G.col.y0, G.col.yt, af, "semelle du poteau"], [pc.h - pc.tf, pc.h, G.col.y0, G.col.yt, af, "semelle du poteau"], [pc.tf, pc.h - pc.tf, G.col.y0, G.col.y0 + pc.tw, aw, "âme du poteau"]];
    G.gous.forEach((g) => rect.push([Math.min(g.x0, g.x1), Math.max(g.x0, g.x1), g.yg - g.t / 2, g.yg + g.t / 2, g.a, "gousset"]));
    let mMin = Infinity, mLib = "";
    B0.forEach((b) => rect.forEach(([xa, xb, ya, yb, a, lib]) => { const dx = Math.max(xa - b.x, 0, b.x - xb), dy = Math.max(ya - b.y, 0, b.y - yb), m = Math.hypot(dx, dy) - 0.8 * a * R2; if (m < mMin) { mMin = m; mLib = lib; } }));
    if (mMin <= d0 / 2 - 0.8 * Math.max(af, aw) * R2) return { err: "Tête de poteau en U : un boulon tombe dans une paroi du poteau ou dans son cordon (" + mLib + ") ; modifier les rangées ou l'entraxe w." };
    const yMinB = G.bm.y0 + pb.tw + 0.8 * pb.r + d0 / 2, yMaxB = G.bm.yt - d0 / 2;
    if (G.ys.some((y) => y < yMinB - 1e-6 || y > yMaxB + 1e-6)) return { err: "Tête de poteau en U : un boulon tombe dans l'âme ou le congé de la poutre, ou hors de sa semelle ; réduire l'entraxe w (0 : une seule file dans l'axe de la platine)." };
    const ts = o.raid && o.raid.ts > 0 ? o.raid.ts : 0, aS = ts ? o.raid.a || 0 : 0;
    if (ts && B0.some((b) => G.xr.some((x) => Math.abs(b.x - x) < ts / 2 + d0 / 2 + 2))) return { err: "Tête de poteau en U : un boulon tombe sous un raidisseur de la poutre ; déplacer la rangée ou les raidisseurs." };
    const alertes = [], info = [], lignes = [], L = (cle, n, ref, Ed, Rd, un, extra) => { const l = { cle, n, ref, Ed, Rd, un, u: Rd > 0 ? Ed / Rd : (Ed > 0 ? Infinity : 0), ...(extra || {}) }; lignes.push(l); return l; };
    info.push("Poteau en U sous une poutre en U : hors du domaine de la méthode des composantes (profilés en I ou H). Deux modèles en plaques (moteur d'AN1) : la platine de tête, portée par le poteau et appuyée sur la semelle de la poutre ; la semelle de la poutre, tenue par son âme et ses raidisseurs, appuyée sur la platine. Deux lectures du point d'application de l'effort normal (centre de gravité du poteau ; plan de l'âme de la poutre), enveloppe. Méthode FIP qualifiée sur une note de comparaison en compression (manuel) : prédimensionnement.");

    // ---------- modèles en plaques ----------
    const FtRd = ASM.FtRd(o.boulon, o.classe), FvRd = ASM.FvRd(o.boulon, o.classe, true), tMin = Math.min(pl.tp, pb.tf), BpRd = ASM.BpRd(ASM.dm(o.boulon), tMin, pl.tp <= pb.tf ? acP.fu : acB.fu);
    let mod = null; const actif = !o.sansModele && (Math.abs(N) > 1 || Math.abs(M) > 1e3);
    if (actif) {
      if (typeof CBFEM === "undefined") return { err: "Tête de poteau en U : moteur en plaques (commun/cbfem.js) non chargé." };
      const lect = Math.abs(N) > 1 && Math.abs(G.e) > 0.5 ? [{ cle: "G", ye: G.col.yG, lib: "effort normal au centre de gravité du poteau" }, { cle: "A", ye: G.yA, lib: "effort normal dans le plan de l'âme de la poutre" }] : [{ cle: "A", ye: G.yA, lib: "effort normal dans le plan de l'âme de la poutre" }];
      const runs = [];
      for (const q of lect) { const MP = modeleP(o, G, N, q.ye, M), FP = lancer(MP); if (FP.err) return { err: "Modèle en plaques de la platine de tête : " + FP.err }; runs.push({ ...q, M: MP, F: FP });
        if (q.cle === "G" && !G.xr.length) continue;                                                                       // sans raidisseur : la semelle de la poutre, articulée sur l'âme, ne reprend pas un effort hors du plan de l'âme
        const MS = modeleS(o, G, N, q.ye, M), FS = lancer(MS); if (FS.err) return { err: "Modèle en plaques de la semelle de la poutre : " + FS.err }; runs.push({ ...q, M: MS, F: FS }); }
      const RP = runs.filter((r) => r.M.type === "P"), RS = runs.filter((r) => r.M.type === "S");
      if (runs.some((r) => !r.F.conv)) return { err: "Modèle en plaques non convergé : la platine, la semelle de la poutre ou les boulons sont au-delà de leur résistance sous cette combinaison (assemblage insuffisant : renforcer ou réduire les efforts)." };
      const env = (R) => Array.from({ length: nB }, (_, i) => Math.max(0, ...R.map((r) => r.F.T[i] || 0))), TP = env(RP), TS = env(RS), T0 = TP.map((t, i) => Math.max(t, TS[i])), T = T0.map((t) => t * K_MOD);
      const km = (F) => (F > 0 ? K_MOD : 1);
      // cordons du poteau sur la platine (méthode d'AN1 : effort linéique du modèle, moment transmis par la platine, effort de la théorie des poutres)
      const lwA = Math.max(1, pc.h - 2 * pc.tf), vAme = aw > 0 ? V / (2 * lwA) : 0;
      const cord = [0, 1, 2].map((i) => { const a = i === 2 ? aw : af, lib = i === 2 ? "âme du poteau" : "semelle " + (i ? "droite" : "gauche") + " du poteau"; let best = null;
        RP.forEach((r) => { const C = CBFEM.cordons(r.F, r.M.parois.length, false, r.M.parois, { fy: acC.fy, N, Mx: N * (r.ye - G.col.yG), My: M }).find((c) => c.type === "paroi" && c.i === i); if (!C || !(a > 0)) return;
          const k = km(C.F), q = Math.max(C.q, C.qbt) * k, q1 = CBFEM.effortCordon(q, C.dm * k, C.t, a, 2), sw = CBFEM.sigmaSoudure(q1, i === 2 ? vAme : 0, 1, a); if (!best || sw > best.sw) best = { i, a, L: C.L, F: C.F * k, q, dm: C.dm * k, q1, sw, fw, u: sw / fw, lib, lect: r.cle }; });
        return best || { i, a, L: 0, F: 0, q: 0, sw: 0, fw, u: a > 0 ? 0 : Infinity, lib, lect: "" }; });
      // goussets : efforts du modèle P
      const gous = G.gous.map((g, k) => { const i = 3 + k, hg = Math.abs(g.x1 - g.x0), fyG = ASM.acier(nuP, g.t).fy / gM0; let best = null;
        RP.forEach((r) => { const C = CBFEM.cordons(r.F, r.M.parois.length, false, r.M.parois, { fy: fyG }).find((c) => c.type === "paroi" && c.i === i); if (!C) return;
          const P = r.F.lin.filter((z) => z.raid == null && z.iw === i), xs = X(g.x0), Fz = P.reduce((s, z) => s + z.q * z.ds, 0), Mz = P.reduce((s, z) => s + z.q * z.ds * Math.abs(z.x - xs), 0), kk = km(Fz), F = Math.abs(Fz) * kk, d = Math.abs(Fz) > 1 ? Math.min(hg, Math.abs(Mz / Fz)) : hg / 2, q = C.q * kk, dm = C.dm * kk;
          const q1 = g.a > 0 ? CBFEM.effortCordon(q, dm, g.t, g.a, 2) : 0, swP = g.a > 0 ? CBFEM.sigmaSoudure(q1, 0, 1, g.a) : Infinity, vS = g.l > 0 ? F / g.l : 0, qS = g.l > 0 ? 4 * F * d / (g.l * g.l) : 0, swS = g.l > 0 && g.a > 0 ? CBFEM.sigmaSoudure(qS, vS, 2, g.a) : 0, sig = q / g.t;
          const z = { F, tendu: Fz > 0, d, q, swP, vS, qS, swS, sig, lect: r.cle, u: Math.max(swP / fw, swS / fw, sig / fyG) }; if (!best || z.u > best.u) best = z; });
        return { ...g, i, hg, fy: fyG, fw, mod: best || { F: 0, d: hg / 2, q: 0, swP: 0, swS: 0, sig: 0, u: 0 } }; });
      // raidisseurs de la poutre (modèle S) : cordons sur la semelle, cordons sur l'âme, contrainte du plat
      const lwR = Math.max(1, pb.h - 2 * (pb.tf + pb.r)), fyR = ts ? ASM.acier(nuB, ts).fy / gM0 : 0;
      const raids = G.xr.map((x, k) => { const i = 1 + k; let best = null;
        RS.forEach((r) => { const C = CBFEM.cordons(r.F, r.M.parois.length, false, r.M.parois, { fy: acB.fy }).find((c) => c.type === "paroi" && c.i === i); if (!C) return;
          const kk = km(C.F), F = Math.abs(C.F) * kk, q = C.q * kk, dm = C.dm * kk, q1 = aS > 0 ? CBFEM.effortCordon(q, dm, ts, aS, 2) : 0, swS = aS > 0 ? CBFEM.sigmaSoudure(q1, 0, 1, aS) : Infinity, vA = F / lwR, swA = aS > 0 ? CBFEM.sigmaSoudure(0, vA, 2, aS) : Infinity, sig = q / ts;
          const z = { F, tendu: C.F > 0, q, swS, vA, swA, sig, lect: r.cle, u: Math.max(swS / fwB, swA / fwB, sig / fyR) }; if (!best || z.u > best.u) best = z; });
        return { x, lib: "raidisseur " + (k ? "droit" : "gauche") + " de la poutre", t: ts, a: aS, lwA: lwR, fy: fyR, fw: fwB, ...(best || { F: 0, q: 0, swS: 0, swA: 0, sig: 0, u: 0 }) }; });
      // âme de la poutre : effort linéique local de la ligne d'âme, moyenné sur 5·(t_f + r)
      const lA = 5 * (pb.tf + pb.r); let ame = { q: 0, x: 0, tendu: false, lect: "" };
      RS.forEach((r) => { const W = r.F.lin.filter((z) => z.raid == null && z.iw === 0).sort((a, b) => a.x - b.x);
        W.forEach((z0) => { let Fz = 0; W.forEach((z) => { if (Math.abs(z.x - z0.x) <= lA / 2 + 1e-9) Fz += z.q * z.ds; }); const q = Fz / lA, qd = Math.abs(q) * km(q); if (qd > ame.q) ame = { q: qd, x: z0.x + G.xc, tendu: q > 0, lect: r.cle }; }); });
      ame.l = lA; ame.Rd = pb.tw * acB.fy / gM0;
      const Cmax = Math.max(0, ...RS.map((r) => r.F.C || 0), ...RP.map((r) => r.F.C || 0));
      const gov = (R) => R.reduce((a, r) => (!a || Math.max(...r.F.T, r.F.eplMax * 1e6) > Math.max(...a.F.T, a.F.eplMax * 1e6) ? r : a), null), gP = gov(RP), gS = gov(RS);
      mod = { T, T0, TP, TS, kMod: K_MOD, Tmax: Math.max(...T), epl: Math.max(...RP.map((r) => r.F.eplMax)), eplS: RS.length ? Math.max(...RS.map((r) => r.F.eplMax)) : 0, cord, gous, raids, ame, Cmax, conv: runs.every((r) => r.F.conv), lect: lect.map((q) => ({ cle: q.cle, lib: q.lib, ye: q.ye })),
        runs: runs.map((r) => ({ type: r.M.type, cle: r.cle, T: Array.from(r.F.T), epl: r.F.eplMax, C: r.F.C, conv: r.F.conv, it: r.F.it })), P: gP ? { F: gP.F, inp: gP.M.inp, parois: gP.M.parois, B: gP.M.B, kS: gP.M.kS, cle: gP.cle } : null, S: gS ? { F: gS.F, inp: gS.M.inp, parois: gS.M.parois, B: gS.M.B, kS: gS.M.kS, cle: gS.cle } : null };
    }

    // ---------- boulons ----------
    const xsB = B0.map((b) => b.X), eP1 = Math.min(...xsB.map((x) => Math.min(x + pl.hp / 2, pl.hp / 2 - x))), pas = G.xs.length > 1 ? Math.min(...G.xs.slice(1).map((x, i) => x - G.xs[i])) : Infinity;
    const e2P = Math.min(...G.ys.map((y) => Math.min(y + pl.bp / 2, pl.bp / 2 - y))), e2B = Math.min(...G.ys.map((y) => G.bm.yt - y)), p2 = G.ys.length > 1 ? o.w : 0;
    const fbP = ASM.FbRd({ e1: eP1, p1: isFinite(pas) ? pas : 1e4, e2: e2P, p2, d0, d: Bt.d, t: pl.tp, fu: acP.fu, fub: cl.fub, kt: 1 }), fbB = ASM.FbRd({ e1: 1e4, p1: isFinite(pas) ? pas : 1e4, e2: e2B, p2, d0, d: Bt.d, t: pb.tf, fu: acB.fu, fub: cl.fub, kt: 1 });
    const FbRd = Math.min(fbP.vR, fbP.vI, fbB.vI), FvEd = V / nB, VRd1 = Math.min(FvRd, FbRd);
    const boulons = B0.map((b, i) => { const Ft = mod ? mod.T[i] : 0, uVT = ASM.interactionVT(FvEd, FvRd, Ft, FtRd); return { x: b.x, y: b.y, X: b.X, TP: mod ? mod.TP[i] : 0, TS: mod ? mod.TS[i] : 0, T0: mod ? mod.T0[i] : 0, Ft, FvEd, uT: Ft / FtRd, uVT, tendu: Ft > 0.05 * FtRd }; });
    const bT = boulons.reduce((a, b) => (b.Ft > a.Ft ? b : a), boulons[0]), bVT = boulons.reduce((a, b) => (b.uVT > a.uVT ? b : a), boulons[0]);
    L("boul", "Boulon le plus tendu (modèles en plaques × 1,10)", "Tab. 3.4 ; enveloppe des deux modèles et des deux lectures", bT.Ft, FtRd, "N");
    L("poin", "Poinçonnement sous la tête ou l'écrou", "Tab. 3.4, B_p,Rd sur t = " + fr(tMin, 1) + " mm", bT.Ft, BpRd, "N");
    L("cis", "Cisaillement d'un boulon (V/n)", "Tab. 3.4 ; pression diamétrale sur la platine et sur la semelle de la poutre", FvEd, VRd1, "N");
    L("vt", "Boulon : interaction cisaillement – traction", "Tab. 3.4 : F_v,Ed/F_v,Rd + F_t,Ed/(1,4·F_t,Rd)", bVT.uVT, 1, "");
    if (mod) { L("plat", "Platine de tête : déformation plastique", "NF EN 1993-1-5 annexe C (limite 5 %) ; modèle P", mod.epl * 100, 5, "%");
      L("semB", "Semelle de la poutre : déformation plastique", "NF EN 1993-1-5 annexe C (limite 5 %) ; modèle S", mod.eplS * 100, 5, "%"); }

    // ---------- soudures du poteau ----------
    if (mod) { const cs = mod.cord[0].u >= mod.cord[1].u ? mod.cord[0] : mod.cord[1];
      L("sSem", "Cordons des semelles du poteau sur la platine", "§4.5.3.2 ; " + cs.lib + ", effort du modèle P" + (cs.lect ? " (lecture " + cs.lect + ")" : ""), cs.sw, fw, "MPa");
      L("sAme", "Cordons de l'âme du poteau sur la platine", "§4.5.3.2 ; effort du modèle P" + (mod.cord[2].lect ? " (lecture " + mod.cord[2].lect + ")" : "") + (V > 0 ? " et effort tranchant sur l_w = " + fr(lwAme(pc)) + " mm" : ""), mod.cord[2].sw, fw, "MPa"); }
    else if (V > 0) { const lw = lwAme(pc), sw = aw > 0 ? CBFEM_sig(0, V / (2 * lw), aw) : Infinity; L("sAme", "Cordons de l'âme du poteau sur la platine", "§4.5.3.3 ; effort tranchant sur l_w = " + fr(lw) + " mm", sw, fw, "MPa"); }

    // ---------- goussets : modèle et lecture « console » ----------
    const cons = consoles(o, G, N, M), gRes = [];
    G.gous.forEach((g, k) => { const hg = Math.abs(g.x1 - g.x0), fyG = ASM.acier(nuP, g.t).fy / gM0, gm = mod ? mod.gous[k].mod : { F: 0, d: hg / 2, q: 0, swP: 0, swS: 0, sig: 0, u: 0 }, Fc = cons.F[g.sg < 0 ? 0 : 1], c = cons.c(hg), d = hg - c / 2;
      const qc = Fc / c, swPc = g.a > 0 ? CBFEM_sig(qc / 2, 0, g.a) : (Fc > 0 ? Infinity : 0), vS = g.l > 0 ? Fc / g.l : 0, qS = g.l > 0 ? 4 * Fc * d / (g.l * g.l) : 0, swSc = g.l > 0 && g.a > 0 ? Math.sqrt(2 * (qS / (2 * g.a)) ** 2 + 3 * (vS / (2 * g.a)) ** 2) : 0, sigC = qc / g.t;
      const R = { ...g, hg, fy: fyG, fw, mod: gm, cons: { F: Fc, c, d, q: qc, swP: swPc, vS, qS, swS: swSc, sig: sigC, u: Math.max(swPc / fw, swSc / fw, sigC / fyG) } }; R.swP = Math.max(gm.swP, swPc); R.swS = Math.max(gm.swS, swSc); R.sig = Math.max(gm.sig, sigC); R.F = Math.max(gm.F, Fc); R.u = Math.max(R.swP / fw, R.swS / fw, R.sig / fyG); gRes.push(R);
      const src = (m, cc) => (cc >= m && cc > 0 ? "lecture « console » : " + fr(Fc / 10) + " daN en bout de débord" : "effort du modèle P : " + fr(gm.F / 10) + " daN");
      L("gP" + k, "Gousset " + g.cote + " : cordons sur la platine", "§4.5.3.2 ; " + src(gm.swP, swPc), R.swP, fw, "MPa");
      if (g.l > 0) L("gS" + k, "Gousset " + g.cote + " : cordons sur la semelle du poteau", "§4.5.3.2 ; cisaillement F/l et moment F·d ; " + src(gm.swS, swSc), R.swS, fw, "MPa");
      L("gT" + k, "Gousset " + g.cote + " : contrainte du plat", "effort linéique sur l'épaisseur ; " + src(gm.sig, sigC), R.sig, fyG, "MPa");
      const eps = Math.sqrt(235 / ASM.acier(nuP, g.t).fy), aPR = g.t * ASM.acier(nuP, g.t).fy / gM0 * R2 / (2 * fw);
      if (hg / g.t > 14 * eps) alertes.push(`Gousset ${g.cote} élancé (débord / épaisseur = ${fr(hg / g.t, 1)} > 14·ε = ${fr(14 * eps, 1)}, bord libre) : voilement non vérifié.`);
      if (!(g.l > 0)) alertes.push(`Gousset ${g.cote} : longueur le long du poteau non renseignée, cordons sur la semelle du poteau non vérifiés.`);
      if (g.a > 0 && g.a < aPR - 0.05) alertes.push(`Cordons du gousset ${g.cote} : a = ${fr(g.a, 1)} mm < ${fr(aPR, 1)} mm, gorge de pleine résistance : le calcul ne compte que les efforts du poteau ; une poutre fléchie sur l'appui impose en plus ses déformations aux goussets (la note de comparaison trouve ces cordons plastifiés).`); });
    const gU = o.u && o.u.gousset && o.u.gousset.t > 0 ? o.u.gousset : null;
    if (gU && ((gU.haut && !G.gous.some((g) => g.sg < 0)) || (gU.bas && !G.gous.some((g) => g.sg > 0)))) alertes.push("Gousset demandé d'un côté où la platine ne déborde pas du poteau : ignoré.");

    // ---------- poutre : raidisseurs, âme, panneau ----------
    if (mod) mod.raids.forEach((r, k) => { L("rS" + k, r.lib[0].toUpperCase() + r.lib.slice(1) + " : cordons sur la semelle", "§4.5.3.2 ; effort du modèle S " + fr(r.F / 10) + " daN", r.swS, fwB, "MPa"); L("rA" + k, r.lib[0].toUpperCase() + r.lib.slice(1) + " : cordons sur l'âme", "§4.5.3.3 ; l_w = " + fr(r.lwA) + " mm", r.swA, fwB, "MPa"); L("rT" + k, r.lib[0].toUpperCase() + r.lib.slice(1) + " : contrainte du plat", "effort linéique sur l'épaisseur", r.sig, r.fy, "MPa"); });
    if (mod) L("ameL", "Âme de la poutre : effort local " + (mod.ame.tendu ? "de traction" : "de compression"), "moyenne sur 5·(t_f + r) = " + fr(mod.ame.l) + " mm contre t_w·f_y (transposition FIP, à vérifier) ; modèle S", mod.ame.q, mod.ame.Rd, "N/mm");
    // âme de la poutre en compression transversale : (6.9) transposée à la longueur d'appui
    const xg = [G.gous.find((g) => g.sg < 0), G.gous.find((g) => g.sg > 0)], xa0 = X(xg[0] ? xg[0].x1 : 0), xa1 = X(xg[1] ? xg[1].x1 : pc.h), la = xa1 - xa0, Fc = mod ? Math.max(mod.Cmax, Math.max(0, -N)) : Math.max(0, -N);
    const eM = Fc > 1 ? Math.min(Math.abs(M) / Fc, la / 2) : 0, lc = Math.max(la - 2 * eM, pc.tf), sp = 2 * pl.tp + 5 * (pb.tf + pb.r), beff = lc + sp, dwc = pb.h - 2 * (pb.tf + pb.r), Avc = AvU(pb);
    const sigCom = Mb * (pb.h / 2 - pb.tf - pb.r) / (pb.Iy * 1e4), kwc = sigCom <= 0.7 * acB.fy ? 1 : Math.max(0, 1.7 - sigCom / acB.fy), om = 1 / Math.sqrt(1 + 1.3 * (beff * pb.tw / Avc) ** 2);
    const lamP = 0.932 * Math.sqrt(beff * dwc * acB.fy / (E * pb.tw * pb.tw)), rho = lamP <= 0.72 ? 1 : (lamP - 0.2) / (lamP * lamP), FcW = Math.min(om * kwc * beff * pb.tw * acB.fy / gM0, om * kwc * rho * beff * pb.tw * acB.fy / gM1);
    const xcz = (xa0 + xa1) / 2 + (M > 0 ? 1 : M < 0 ? -1 : 0) * eM, nR = G.xr.filter((x) => Math.abs(X(x) - xcz) <= lc / 2 + sp / 2 + 1e-6).length, bs = pb.b - pb.tw, FcR = nR * bs * ts * (ts ? ASM.acier(nuB, ts).fy : 0) / gM0, FcRd = FcW + FcR;
    const comp = { Fc, la, lc, eM, sp, beff, dwc, Avc, om, kwc, sigCom, lamP, rho, FcW, nR, bs, FcR, FcRd };
    L("ameC", "Âme de la poutre en compression transversale" + (nR ? " (raidisseur" + (nR > 1 ? "s" : "") + " compris)" : ""), "(6.9) transposée : b_eff = " + fr(beff) + " mm (appui " + fr(lc) + " mm + diffusion), ω = " + fr(om, 2) + ", k_wc = " + fr(kwc, 2) + ", ρ = " + fr(rho, 2) + " : à vérifier", Fc, FcRd, "N");
    const zP = pc.h - pc.tf, VwpEd = Math.abs(M) / zP + Math.abs(N) / 2, VwpRd = 0.9 * acB.fy * Avc / (R3 * gM0);
    L("wp", "Panneau d'âme de la poutre en cisaillement", "(6.7) avec l'aire de cisaillement du U ; V_wp,Ed = |M|/z + |N|/2 (prudent), z = " + fr(zP) + " mm", VwpEd, VwpRd, "N");

    // ---------- informations et alertes ----------
    if (Math.abs(N) > 1 && Math.abs(G.e) > 0.5) info.push(`Le centre de gravité du poteau est à ${fr(Math.abs(G.e))} mm du plan de l'âme de la poutre : selon la lecture, le poteau reçoit en tête un moment d'axe faible N·e = ${fr(Math.abs(N * G.e) / 1e4)} daN·m (lecture A) ou la poutre reçoit l'effort hors du plan de son âme (lecture G). Ce moment et la torsion propre de la poutre (charges hors du centre de cisaillement) sont à vérifier à part, dans le calcul des barres.`);
    if (Math.abs(G.col.yw - G.bm.yw) > pl.tp + pb.tf) alertes.push(`Âmes du poteau et de la poutre décalées de ${fr(Math.abs(G.col.yw - G.bm.yw))} mm en travers (plus que t_p + t_f) : la réaction ne passe plus d'âme à âme, la platine et la semelle de la poutre travaillent en flexion.`);
    if (!ts) info.push("Pas de raidisseur dans la poutre : la semelle de la poutre, tenue par l'âme seule, ne transmet l'effort normal que dans le plan de l'âme (lecture A) ; raidisseurs recommandés au droit d'un appui (stabilité de la poutre, traction ou moment du poteau).");
    if (kwc < 1) info.push(`Âme de la poutre comprimée longitudinalement par le moment de la poutre sur l'appui (σ_com,Ed = ${fr(sigCom)} MPa > 0,7·f_y) : k_wc = ${fr(kwc, 2)} (§6.2.6.2 (2)).`);
    if (dwc / pb.tw > 69 * Math.sqrt(235 / acB.fy)) alertes.push("Âme de la poutre élancée (d/t_w > 69·ε) : panneau d'âme hors du domaine du §6.2.6.1.");
    const tendus = !!mod && mod.Tmax > 0.05 * FtRd;                                                                    // traction significative (au-delà de 5 % de F_t,Rd : en compression seule, la platine fléchie tend à peine les boulons)
    if (tendus) alertes.push("Boulons tendus (traction ou moment du poteau) : cette partie de la méthode n'est recoupée par aucune note de comparaison pour une tête de poteau en U (les tractions suivent les modèles des platines d'about de U, qualifiés sur d'autres nœuds).");
    if (tendus) { const aPRf = pc.tf * acC.fy / gM0 * R2 / (2 * fw); if (af > 0 && af < aPRf - 0.05) alertes.push(`Cordons des semelles du poteau : a_f = ${fr(af, 1)} mm < ${fr(aPRf, 1)} mm, gorge de pleine résistance : le modèle, à parois indéformables, ne voit pas la pointe d'effort des cordons au droit des boulons.`); }
    if (ts && aS > 0) { const aPRs = ts * ASM.acier(nuB, ts).fy / gM0 * R2 / (2 * fwB); if (aS < aPRs - 0.05 && mod && mod.raids.some((r) => r.u > 0.7)) alertes.push(`Cordons des raidisseurs de la poutre : a = ${fr(aS, 1)} mm < ${fr(aPRs, 1)} mm (gorge de pleine résistance) et taux supérieur à 70 % : porter la gorge à la pleine résistance.`); }
    { const hors = (o.rangees || []).filter((x) => !G.xs.some((v) => Math.abs(v - x) < 1e-6)); if (hors.length) alertes.push(`Rangée${hors.length > 1 ? 's' : ''} hors de la platine (cote${hors.length > 1 ? 's' : ''} ${hors.map((x) => fr(x)).join(' ; ')} mm) : non comptée${hors.length > 1 ? 's' : ''}.`); }
    if (mMin < 0.9 * Bt.d) alertes.push(`Boulon très proche d'une paroi du poteau (${mLib}, m = ${fr(mMin)} mm) : place insuffisante pour la rondelle et la clé.`);
    if (eP1 < 1.2 * d0 - 1e-6) alertes.push(`Pince longitudinale sur la platine inférieure à 1,2·d_0 (${fr(1.2 * d0)} mm).`);
    if (Math.min(e2P, e2B) < 1.2 * d0 - 1e-6) alertes.push(`Pince transversale inférieure à 1,2·d_0 (${fr(1.2 * d0)} mm) sur la platine ou sur la semelle de la poutre.`);
    if (isFinite(pas) && pas < 2.2 * d0 - 1e-6) alertes.push(`Entraxe des rangées inférieur à 2,2·d_0 (${fr(2.2 * d0)} mm).`);
    if (pl.bp > pb.b + 1e-6) info.push(`Platine plus large que la semelle de la poutre (${fr(pl.bp)} mm pour ${fr(pb.b)} mm) : appui compté sur la largeur de la semelle.`);
    // cisaillement de compatibilité (hors taux) : la semelle de la poutre, raccourcie ou allongée par M_b, entraîne la platine par les boulons
    let compat = null;
    if (Mb > 1e3 && nB > 1) { const sigF = Math.min(acB.fy, Mb * (pb.h / 2 - pb.tf / 2) / (pb.Iy * 1e4)), xm = xsB.reduce((a, b) => a + b, 0) / nB, dx = Math.max(...xsB.map((x) => Math.abs(x - xm))), delta = sigF / E * dx, jeu = d0 - Bt.d;
      const rg = ASM.rigAttache({ d: Bt.d, d0, fub: cl.fub, n: 1, plans: 1, plats: [{ t: pl.tp, fu: acP.fu, e: eP1, p: isFinite(pas) ? pas : 0 }, { t: pb.tf, fu: acB.fu, e: 1e4, p: isFinite(pas) ? pas : 0 }] }), F = rg.K * delta;
      compat = { sigF, dx, delta, jeu, K: rg.K, F, u: ASM.interactionVT(F, VRd1, bT.Ft, FtRd) };
      info.push(`Compatibilité avec la poutre fléchie (hors taux) : sous M_b, la semelle de la poutre est à ${fr(sigF)} MPa ; elle se déplace de ${fr(delta, 2)} mm par rapport à la platine au droit du boulon extrême, pour un jeu des trous d_0 − d = ${fr(jeu, 1)} mm. Sans jeu, ce boulon serait cisaillé d'environ ${fr(F / 10)} daN (k_11, k_12 du Tab. 6.11), soit ${fr(compat.u * 100)} % avec sa traction : effort de déformation imposée, non compté dans le taux (assemblage non précontraint, trous normaux).`);
      if (sigF > 0.7 * acB.fy && G.gous.length) alertes.push(`Poutre fléchie sur l'appui (semelle à ${fr(sigF)} MPa, plus de 70 % de f_y) : elle impose sa déformation aux goussets et à leurs cordons, qui peuvent plastifier localement (note de comparaison : goussets plastifiés à 1 %, cordons à 98 %) ; cet effet n'est pas dans le taux : prévoir des goussets non élancés et des cordons de pleine résistance.`);
      if (delta > jeu) alertes.push(`Compatibilité avec la poutre fléchie : le déplacement de la semelle au droit du boulon extrême (${fr(delta, 2)} mm) dépasse le jeu des trous (${fr(jeu, 1)} mm) : les boulons sont cisaillés par la déformation de la poutre ; raccourcir la platine ou vérifier ce cisaillement à part.`); }

    const uMax = Math.max(...lignes.map((l) => l.u));
    return { tu: true, geo: G, lignes, uMax, boulons, mod, gous: gRes, comp, wp: { VwpEd, VwpRd, z: zP }, FtRd, FvRd, FbRd, BpRd, VRd1, FvEd, compat, cons: { F: cons.F, x: cons.x }, kMod: K_MOD, Lb: Lb(o), mMin, alertes, info };
  }
  const lwAme = (p) => Math.max(1, p.h - 2 * p.tf);
  const CBFEM_sig = (q1, v1, a) => Math.sqrt(2 * (q1 / a) ** 2 + 3 * (v1 / a) ** 2);                    // contrainte équivalente d'un cordon (effort par cordon : q1 normal, v1 longitudinal)
  /* lecture « console » des goussets : la poutre fléchie repose sur les bouts de la platine. Points d'appui : le bout de chaque gousset (centre de la longueur c) ou,
     sans gousset de ce côté, l'axe de la semelle du poteau. Équilibre de N (compression) et de M sur ces deux points ; seul un effort de compression est retenu. */
  function consoles(o, G, N, M) {
    const pc = o.poteau, pl = o.platine, pb = o.poutre, c = (hg) => Math.min(hg, 2 * (pl.tp + pb.tf)), g0 = G.gous.find((g) => g.sg < 0), g1 = G.gous.find((g) => g.sg > 0);
    const x0 = G.X(g0 ? g0.x1 + c(Math.abs(g0.x1 - g0.x0)) / 2 : pc.tf / 2), x1 = G.X(g1 ? g1.x1 - c(Math.abs(g1.x1 - g1.x0)) / 2 : pc.h - pc.tf / 2), z = x1 - x0, Nc = -N;
    // F0 + F1 = Nc ; M > 0 tend le côté 1 (x < 0) : la compression se déplace vers x > 0 ; moment des appuis par rapport au centre de la platine = M
    const F1 = z > 0 ? (M - Nc * x0) / z : 0, F0 = Nc - F1;
    return { F: [g0 ? Math.max(0, F0) : 0, g1 ? Math.max(0, F1) : 0], x: [x0, x1], c };
  }
  return { calculer, geo, estU, ysU, AvU, K_MOD };
})();
