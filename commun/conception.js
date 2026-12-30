/* =====================================================================
   CONCEPTION AUTOMATIQUE DES ASSEMBLAGES (4.05), objet CONC
   ---------------------------------------------------------------------
   Cherche l'assemblage le plus simple qui passe sous toutes les combinaisons, pour trois nœuds types d'AS2 :
     'pp'   platine d'about boulonnée, poutre en I ou H sur la semelle d'un poteau en I ou H (PLAB.calculer) ;
     'tete' poteau en I ou H sous poutre en I ou H, platine de tête boulonnée (PLAB.tete) ;
     'sou'  poutre en U soudée sur la semelle d'un poteau en U, I ou H raidi (PSO.calculer) ; poutre en I, H ou U soudée sur un poteau
            en tube carré ou rectangulaire, sans raidisseur (4.07, PTU) : si le nœud ne passe pas, la poutre ou le tube qui passerait est cherché.
   Aucune formule de résistance ici : les moteurs d'AS2 vérifient chaque disposition essayée (NF EN 1993-1-8 + AN, ou méthode FIP pour les U).
   Une disposition est retenue si le taux est ≤ taux visé et si le moteur n'émet aucune alerte (pinces et entraxes du Tab. 3.3, gorges du §4.5.2, élancements).
   Ordre de préférence (confirmé par l'utilisateur le 30/12/2026), du plus simple au plus lourd à fabriquer :
     diamètre et entraxe des boulons : trusquinage FIP de l'aile du support (4.16, commun/trusquinage.js) ;
     boulonné : sans raidisseur, puis raidisseurs en zone comprimée, puis partout ; platine affleurante avant débordante ; moins de rangées ; plus petit boulon ; platine la plus mince ;
     soudé    : gorges à la pleine résistance de la tôle soudée (4.15), augmentées une à une là où le cordon gouverne ; raidisseurs de l'épaisseur de tôle ≥ aile de la poutre.
   Efforts C : ceux de la liaison S1 → AS2 (daN, daN·m) ; type 'sou' : au nu de la semelle du poteau.
   Résultat : { ok, u, k (combinaison déterminante), D (données du moteur), champs (saisie de la page AS2), desc, essais, motif (si échec), variantes }.
   Dépend de commun/data/profils.js, acier.js, assemblages.js, trusquinage.js, platine-about.js, poutre-tube.js, poutre-soudee.js.
   ===================================================================== */
const CONC = (() => {
  const DIAM = ["M12", "M16", "M20", "M24"], TOLES = [8, 10, 12, 15, 20, 25], TOLES_R = [6, 8, 10, 12, 15, 20, 25, 30];
  const c5 = (v) => Math.ceil(v / 5 - 1e-9) * 5, f5 = (v) => Math.floor(v / 5 + 1e-9) * 5;
  const P = (n) => PROFILS.find((p) => p.n === n);
  const estU = (p) => !!p && /^UP[NE]$/.test(p.f || ""), estH = (p) => !!p && ["IPE", "HEA", "HEB", "HEM"].includes(p.f), estT = (p) => !!p && (p.f === "SHS" || p.f === "RHS");
  /* type de nœud selon les profilés : null si aucun moteur ne couvre le couple */
  const typeNoeud = (poutre, poteau, tete) => (tete ? (estH(poutre) && estH(poteau) ? "tete" : null) : estH(poutre) && estH(poteau) ? "pp" : (estU(poutre) && (estU(poteau) || estH(poteau))) || ((estU(poutre) || estH(poutre)) && estT(poteau)) ? "sou" : null);

  /* taux d'une disposition sous toutes les combinaisons : mêmes appels que la page AS2 */
  function evaluer(type, D, C) {
    let u = -1, k = 0, r = null; const al = new Set();
    for (let i = 0; i < C.length; i++) { const c = C[i], M = (c.M || 0) * 1e4, V = (c.V || 0) * 10, N = (c.N || 0) * 10;
      const x = type === "sou" ? PSO.calculer({ ...D, MEd: M, VEd: V, NEd: N, s0: c.s0 || 0 }) : type === "tete" ? PLAB.tete({ ...D, NEd: N, MEd: M, VEd: V, Mb: (c.Mb || 0) * 1e4 })
        : PLAB.calculer({ ...D, beta: D.deux ? PLAB.betaTab(M, (c.M2 ?? c.M) * 1e4) : 1, MEd: M, VEd: V, kwc: 1 });
      if (x.err) return { err: x.err, u: Infinity, k: i, r: x, alertes: [x.err] };
      (x.alertes || []).forEach((t) => al.add(t)); const ux = isFinite(x.uMax) ? x.uMax : Infinity; if (ux > u) { u = ux; k = i; r = x; } }
    return { u, k, r, alertes: [...al] };
  }

  /* gorge de pleine résistance d'une paroi d'épaisseur t (cordons des deux côtés, CNC2M clause 3 (4)), plafonnée à 0,7 fois la pièce la plus mince */
  const gorgePR = (nu, t, tmin) => { const a = ASM.acier(nu, t), fw = ASM.limSoudure(nu); return Math.max(3, Math.min(Math.ceil(t * a.fy * Math.SQRT2 / (2 * fw * ASM.GAMMA.M0) - 0.05), Math.floor(0.7 * tmin + 0.25))); };

  /* raidisseur d'un assemblage boulonné, sur les semelles du support : ts/2 au moins (règle d'origine), pleine résistance de la tôle si elle demande plus (S355) ; même règle dans la page AS2 */
  const gorgeRaid = (nu, ts, tS) => Math.max(3, Math.round(ts / 2), gorgePR(nu, ts, Math.min(ts, tS)));

  /* entraxe horizontal des boulons : trusquinage FIP de l'aile du support S (4.16) ; aile large : file intérieure en second, ou d'abord si la file usuelle sort de la largeur de la barre attachée A ; vide : ce boulon ne tient pas dans l'aile */
  const files = (S, A, bn) => { const t = TRUS.aile(S, bn); if (!t || !t.g) return []; return !t.g1 ? [t.g] : t.g > A.b ? [t.g1, t.g] : [t.g, t.g1]; };

  /* ---- assemblages boulonnés ---- */
  function boulonne(o, type) {
    const tete = type === "tete", pb = P(o.poutre), pc = P(o.poteau), A = tete ? pc : pb, S = tete ? pb : pc, nu = o.nuance, cl = o.classe || "8.8", essais = { n: 0 }, bas = -Math.min(0, ...o.C.map((c) => c.M || 0)) > Math.max(0, ...o.C.map((c) => c.M || 0));   // bas : semelle basse la plus tendue (troisième rangée placée de ce côté) ; A : barre attachée (platine) ; S : support
    const ts = TOLES_R.find((t) => t >= A.tf - 0.01) || 30, h = A.h, sols = []; let meilleur = null;
    const RAID = tete ? ["", "1"] : o.angle ? ["tc"] : ["", "c", "tc"];                       // nœud d'angle : le poteau s'arrête, raidisseurs (ou platine de tête) obligatoires
    const DEB = tete ? (o.bout ? [""] : ["", "hb"]) : o.angle ? [""] : ["", "h", "b", "hb"];   // nœud d'angle ou bout de poutre : pas de débord du côté où le support s'arrête
    for (const raid of RAID) for (const deb of DEB) { let trouve = null;
      for (const nr of tete ? [1] : [2, 3, 4]) { if (trouve) break;
        for (const bn of o.diametres || DIAM) { if (trouve) break;
          const B = ASM.boulon(bn), d0 = B.d0, cle = B.d;                                   // cle : rayon de la rondelle (≈ d), dégagée du congé ou du cordon
          for (const w of files(S, A, bn)) for (const tp of TOLES) { if (trouve) break;
            const af = gorgePR(nu, A.tf, Math.min(A.tf, tp)), aw = gorgePR(nu, A.tw, Math.min(A.tw, tp));
            if (w < Math.max(2.4 * d0, A.tw + 1.6 * aw * Math.SQRT2 + 2 * cle)) break;     // place de la rondelle le long du cordon d'âme de la barre attachée
            const bp = Math.max(c5(A.b), w + 2 * c5(1.2 * d0)); if (bp > S.b + 5) break;
            const c = c5(A.tf + af * Math.SQRT2 + cle), p = c5(2.2 * d0), dx = c5(af * Math.SQRT2 + cle), e = c5(1.5 * d0), nu0 = c5(1.5 * af + 5);
            let R; const hd = deb.includes("h"), bd = deb.includes("b");
            if (tete) R = deb ? [-dx, h + dx] : [c, h - c];
            else { R = [c]; if (nr === 4 || (nr === 3 && !bas)) R.push(c + p); if (nr === 4 || (nr === 3 && bas)) R.push(h - c - p); R.push(h - c); if (hd) R.unshift(-dx); if (bd) R.push(h + dx); }
            const I = R.filter((x) => x > 0 && x < h); if (I.some((x, i) => i && x - I[i - 1] < p - 1e-6)) break;
            const dh = hd ? dx + e : nu0, db = bd ? dx + e : nu0;
            const pl = { bp, hp: dh + h + db, tp, haut: dh }, com = { poutre: pb, poteau: pc, att: A, angle: 0, nuB: nu, platine: pl, w, rangees: R.map((x) => +x.toFixed(1)), boulon: bn, classe: cl, af, aw, jarret: null, hb: h, continu: false, inter: 0 };
            const D = tete ? { ...com, tete: true, nuP: nu, raid: raid ? { ts, a: gorgeRaid(nu, ts, S.tf) } : null, deux: false } : { ...com, raid: { t: raid.includes("t"), c: raid.includes("c"), ts, a: gorgeRaid(nu, ts, S.tf) }, deux: !!o.deux };
            essais.n++; const E = evaluer(type, D, o.C); if (E.err) continue;
            const s = { u: E.u, k: E.k, r: E.r, D, alertes: E.alertes, raid, deb, ts };
            if (E.u <= o.cible && !E.alertes.length) trouve = s; else if (!meilleur || Math.max(E.u, E.alertes.length ? 1.001 : 0) < Math.max(meilleur.u, meilleur.alertes.length ? 1.001 : 0)) meilleur = s;
          } } }
      if (trouve && !sols.some((s) => ASM.boulon(s.D.boulon).d <= ASM.boulon(trouve.D.boulon).d && s.D.rangees.length <= trouve.D.rangees.length && s.D.platine.tp <= trouve.D.platine.tp)) sols.push(trouve); }   // variante gardée seulement si elle allège les boulons ou la platine
    const fin = (s) => ({ ok: s.u <= o.cible && !s.alertes.length, u: s.u, k: s.k, D: s.D, desc: descB(s.D), champs: champsB(type, o, s) });
    if (sols.length) return { ...fin(sols[0]), type, essais: essais.n, variantes: sols.slice(1, 4).map(fin) };
    if (!meilleur) return { ok: false, type, essais: essais.n, motif: DIAM.some((b) => (TRUS.aile(S, b) || {}).g) ? `aucune disposition de boulons ne tient entre ${A.n} et ${S.n} (trusquinage, pinces et entraxes du Tab. 3.3, place de la clé) : choisir des profilés plus larges.` : `trusquinage : aucun boulon à partir de M12 ne tient dans l'aile de ${S.n} (place de la douille et pince) : choisir un profilé plus large.` };
    return { ...fin(meilleur), ok: false, type, essais: essais.n, variantes: [], motif: meilleur.u > o.cible ? `meilleure disposition essayée à ${Math.round(meilleur.u * 100)} % (visé : ${Math.round(o.cible * 100)} %) : augmenter un profilé ou prévoir un jarret.` : "dispositions constructives non respectées : " + meilleur.alertes[0] };
  }
  const descB = (D) => `platine ${D.platine.bp} × ${Math.round(D.platine.hp)} × ${D.platine.tp}, ${D.rangees.length * 2} ${D.boulon} ${D.classe}, a ${D.af} / ${D.aw} mm${D.tete ? (D.raid ? `, raidisseurs de la poutre ${D.raid.ts} mm, a ${D.raid.a} mm` : "") : D.raid.c ? `, raidisseurs ${D.raid.ts} mm, a ${D.raid.a} mm${D.raid.t ? "" : " (zone comprimée)"}` : ""}`;
  function champsB(type, o, s) { const D = s.D;
    return { typ: type, pot: o.poteau, pou: o.poutre, nu: o.nuance, cfg: D.deux ? "2" : "1", ang: "0", jOn: false, tOn: false, tp: String(D.platine.tp), bp: String(D.platine.bp), dh: String(D.platine.haut), db: String(+(D.platine.hp - D.platine.haut - D.hb).toFixed(1)),
      boulon: D.boulon, classe: D.classe, w: String(D.w), rg: D.rangees.join(" ; "), af: String(D.af), aw: String(D.aw), ts: String(s.ts), ...(type === "tete" ? { rdT: s.raid } : { raid: s.raid }) }; }

  /* ---- poutre soudée sur un poteau en tube (4.07) : cordons de pleine résistance, aucun raidisseur ; la seule variable est le choix des profilés ---- */
  function donTube(o, pb, pc) { const nu = o.nuance, g = PTU.gorges(pb, nu); return { sou: true, poutre: pb, att: pb, poteau: pc, angle: 0, alpha: 0, nuB: nu, nuC: nu, nuR: nu, af: g.af, aw: g.aw, face: o.face === "h" ? "h" : "b" }; }
  function soudeTube(o) { o = { ...o, cible: Math.min(o.cible, ASM.LIM_TUBE) };   // règle FIP (4.14) : 90 % au plus sur un tube, quel que soit le taux visé
    const pb = P(o.poutre), pc = P(o.poteau), essai = (b, c) => { const D = donTube(o, b, c), E = evaluer("sou", D, o.C); return { D, E, ok: !E.err && E.u <= o.cible && !E.alertes.length }; }, R = essai(pb, pc); let n = 1;
    if (R.E.err) return { ok: false, type: "sou", essais: 1, motif: R.E.err };
    const base = { type: "sou", u: R.E.u, k: R.E.k, D: R.D, desc: descS(R.D), variantes: [], champs: { typ: "sou", pot: o.poteau, pou: o.poutre, nu: o.nuance, cfg: "1", ang: "0", jOn: false, tOn: false, sAng: "0", sFace: R.D.face, sAf: String(R.D.af), sAw: String(R.D.aw), sOk: "1" } };
    if (R.ok) return { ...base, ok: true, essais: n, motif: "" };
    /* profilés voisins qui passeraient, efforts inchangés : même famille, le plus léger */
    const cherche = (L, f) => { for (const x of L.sort((a, b) => a.m - b.m)) { n++; const t = f(x); if (t.ok) return { x, u: t.E.u }; } return null; };
    const b2 = cherche(PROFILS.filter((p) => p.f === pb.f && p.h >= pb.h && p.n !== pb.n && p.b <= (R.D.face === "h" ? pc.h : pc.b)), (p) => essai(p, pc));
    const c2 = cherche(PROFILS.filter((p) => p.f === pc.f && p.n !== pc.n && p.h <= pc.h && p.Wely >= 0.8 * pc.Wely), (p) => essai(pb, p));
    const pr = [b2 && `poutre ${b2.x.n} (${Math.round(b2.u * 100)} %)`, c2 && `poteau ${c2.x.n} (${Math.round(c2.u * 100)} %)`].filter(Boolean), dom = R.E.r.dom && R.E.r.dom.find((d) => !d.ok), l = R.E.r.lignes.reduce((x, y) => (y.u > x.u ? y : x), { u: -1, n: "" });
    return { ...base, ok: false, essais: n, conseil: { poutre: b2 ? b2.x.n : null, poteau: c2 ? c2.x.n : null }, motif: (dom ? `hors du domaine de la norme, ${dom.n} (ici ${dom.v.toFixed(2).replace(".", ",")}) ; ${dom.ref}` : R.E.u > o.cible ? `${l.n} à ${Math.round(R.E.u * 100)} % (visé : ${Math.round(o.cible * 100)} %)` : "dispositions constructives non respectées : " + R.E.alertes[0]) + (pr.length ? `. Avec les mêmes efforts, passerait : ${pr.join(" ou ")}, à recalculer dans le support.` : ". Aucun profilé voisin ne passe : poteau en I ou H raidi, ou tube plus épais.") };
  }

  /* ---- poutre en U soudée ---- */
  function soude(o) {
    if (estT(P(o.poteau))) return soudeTube(o);
    const pb = P(o.poutre), pc = P(o.poteau), nu = o.nuance, f7 = (t) => Math.max(3, Math.floor(0.7 * t + 0.25)), ts0 = TOLES_R.find((t) => t >= pb.tf - 0.01) || 30;
    /* gorges à la pleine résistance de la tôle soudée dès le départ (4.15), augmentées ensuite là où le cordon gouverne */
    const rPR = (ts) => ({ a: gorgePR(nu, ts, Math.min(ts, pc.tf)), aa: gorgePR(nu, ts, Math.min(ts, pc.tw)) });
    let g = { af: gorgePR(nu, pb.tf, Math.min(pb.tf, pc.tf)), aw: gorgePR(nu, pb.tw, Math.min(pb.tw, pc.tf)), ...rPR(ts0), ts: ts0 }, n = 0, E, D, pos = "g";
    const don = () => ({ sou: true, poutre: pb, att: pb, poteau: pc, angle: 0, alpha: 0, nuB: nu, nuC: nu, nuR: nu, af: g.af, aw: g.aw, rh: { ts: g.ts, a: g.a, aa: g.aa, dbl: true }, rb: { ts: g.ts, a: g.a, aa: g.aa, dbl: true }, pos });
    if (estH(pc) && PSO.geo(don()).err) pos = "c";
    const max = () => ({ af: f7(Math.min(pb.tf, pc.tf)), aw: f7(Math.min(pb.tw, pc.tf)), a: f7(Math.min(g.ts, pc.tf)), aa: f7(Math.min(g.ts, pc.tw)) });
    const CLE = { sAile: "af", sAme: "aw", rEnt: "a", rOpp: "a", rAme: "aa", rPlat: "ts" };
    for (; n < 80; n++) { D = don(); E = evaluer("sou", D, o.C); if (E.err) return { ok: false, type: "sou", essais: n + 1, motif: E.err };
      const mx = max(), T = {}; o.C.forEach((c) => { const r = PSO.calculer({ ...D, MEd: (c.M || 0) * 1e4, VEd: (c.V || 0) * 10, NEd: (c.N || 0) * 10 }); Object.entries(r.taux).forEach(([k, v]) => { T[k] = Math.max(T[k] || 0, v); }); });
      const lim = (k) => (k === "rEnt" ? Math.min(o.cible, 0.7) : o.cible);                  // cordon d'entrée du raidisseur : au-delà de 70 %, alerte de la qualification N-TM 1 s'il n'est pas à pleine résistance
      const L = Object.entries(T).filter(([k, v]) => CLE[k] && v > lim(k)).sort((x, y) => y[1] - x[1]); let bouge = false;
      for (const [k] of L) { const q = CLE[k]; if (q === "ts") { const t = TOLES_R.find((x) => x > g.ts); if (t && t <= 2 * ts0) { g.ts = t; const q = rPR(t); g.a = Math.max(g.a, q.a); g.aa = Math.max(g.aa, q.aa); bouge = true; break; } } else if (g[q] < mx[q]) { g[q]++; bouge = true; break; } }
      if (!bouge) break; }
    const ok = E.u <= o.cible && !E.alertes.length, l = E.r.lignes.reduce((x, y) => (y.u > x.u ? y : x), { u: -1, n: "" });
    return { ok, u: E.u, k: E.k, D, type: "sou", essais: n + 1, desc: descS(D), variantes: [], champs: { typ: "sou", pot: o.poteau, pou: o.poutre, nu, cfg: "1", ang: "0", jOn: false, tOn: false, sAng: "0", sPos: pos, sAf: String(g.af), sAw: String(g.aw), sHt: String(g.ts), sHa: String(g.a), sHaa: String(g.aa), sHd: "2", sBt: String(g.ts), sBa: String(g.a), sBaa: String(g.aa), sBd: "2", sOk: "1" },
      motif: ok ? "" : E.u > o.cible ? `${l.n.replace(/<[^>]+>/g, "")} à ${Math.round(E.u * 100)} % (visé : ${Math.round(o.cible * 100)} %), gorges au maximum de 0,7·t : augmenter un profilé.` : "dispositions constructives non respectées : " + E.alertes[0] };
  }
  const descS = (D) => estT(D.poteau) ? `soudé sur tube, cordons a ${D.af} mm (ailes) et ${D.aw} mm (âme), sans raidisseur` : `soudé, cordons a ${D.af} mm (ailes) et ${D.aw} mm (âme), ${estH(D.poteau) ? 4 : 2} raidisseurs ${D.rh.ts} mm, a ${D.rh.a} mm (ailes) et ${D.rh.aa} mm (âme)`;

  /* o = { type (facultatif), poutre, poteau (noms du catalogue), nuance, C, cible (taux visé, 0,9 par défaut), deux, angle, bout, classe, diametres } */
  function concevoir(o) {
    o = { cible: 0.9, classe: "8.8", ...o, nuance: String(o.nuance || "S235").replace(/\s.*$/, "") }; const type = o.type || typeNoeud(P(o.poutre), P(o.poteau), false);
    if (!type || type !== typeNoeud(P(o.poutre), P(o.poteau), type === "tete")) return { ok: false, essais: 0, motif: `aucun nœud type automatisé pour ${o.poutre} sur ${o.poteau}.` };
    if (!o.C || !o.C.length) return { ok: false, type, essais: 0, motif: "aucune combinaison d'efforts." };
    return type === "sou" ? soude(o) : boulonne(o, type);
  }

  /* efforts hors du nœud type (mêmes seuils que la page AS2 : 5 % de la résistance plastique de la barre) */
  function nonCouverts(type, poutre, poteau, nuance, C) {
    const b = P(type === "tete" ? poteau : poutre), fy = ASM.acier(nuance, b.tf).fy, mx = (k) => Math.max(0, ...C.map((c) => Math.abs(c[k] || 0))), W = (b.Wplz || b.Welz) * 1000 * fy, L = [];
    if (type === "pp" && mx("N") * 10 / (b.A * 100 * fy) > 0.05) L.push("N"); if (mx("Mz") * 1e4 / W > 0.05) L.push("M_z");
    if (mx("Vy") * 10 / ((b.Avy || 2 * b.b * b.tf / 100) * 100 * fy / Math.sqrt(3)) > 0.05) L.push("V_y"); if (mx("T") * 1e4 / W > 0.05) L.push("T"); return L.join(", ");
  }
  /* combinaisons extrêmes à efforts concomitants (mêmes critères que l'envoi S1 → AS2) */
  function extremes(type, L, deux) {
    const crit = type === "tete" ? [(c) => c.N, (c) => -c.N, (c) => c.M, (c) => -c.M, (c) => c.V, (c) => Math.abs(c.Mb)]
      : [(c) => c.M, (c) => -c.M, (c) => c.V, (c) => Math.abs(c.N), (c) => c.Mz, (c) => c.T, (c) => c.s0 || 0, ...(deux ? [(c) => Math.abs(c.M - c.M2)] : [])], C = [];
    crit.forEach((k) => { if (!L.length) return; const b = L.reduce((x, c) => (k(c) > k(x) ? c : x)); if (k(b) > 0 && !C.includes(b)) C.push(b); }); if (!C.length && L.length) C.push(L[0]); return C;
  }
  /* conception automatique faite avec d'anciennes règles, à refaire : gorges d'avant la 4.15 (soudé), boulons d'avant le trusquinage de la 4.16 (boulonné) */
  const perime = (r) => !!(r && r.auto) && !estT(P(r.poteau)) && (r.type === "sou" ? !r.pr : !r.trus);
  /* conception d'un nœud envoyé (même objet que l'envoi à AS2) et enregistrement du résultat dans fip.as2.retour, comme si AS2 l'avait renvoyé.
     Un nœud déjà vérifié, à jour et sous sa limite (100 % ; 90 % sur un tube, règle FIP 4.14), est gardé (saisie faite à la main dans AS2) sauf forcer. Une conception automatique faite avec d'anciennes règles est refaite (perime). */
  function enregistrer(pre, cible, forcer) {
    const anc = ASM.LIEN.retour(pre.cle); if (!forcer && anc && !perime(anc) && anc.emp === pre.emp && !anc.modifie && anc.u <= ASM.limTaux(anc) + 1e-9) return { garde: true, ok: true, u: anc.u, desc: anc.desc };
    const type = pre.type || "pp", R = concevoir({ type, poutre: pre.poutre, poteau: pre.poteau, nuance: pre.nuance, C: pre.C, cible, deux: pre.deux, angle: pre.angle, bout: pre.bout, face: pre.face }); if (!R.D) return R;
    const nc = [nonCouverts(type, pre.poutre, pre.poteau, R.champs.nu, pre.C), pre.angle && (type === "pp" || estT(P(pre.poteau))) ? "nœud d'angle" : "", pre.bout ? "extrémité de poutre" : ""].filter(Boolean).join(", ");
    ASM.LIEN.renvoyer(pre.cle, { t: Date.now(), u: R.u, emp: pre.emp, type, auto: true, pr: true, trus: true, desc: R.desc, comb: pre.C[R.k].nom, modifie: false, partiel: !!nc, nonCouverts: nc, champs: R.champs, poutre: pre.poutre, poteau: pre.poteau, qt: quantites(R.D, type) }); return R;
  }
  /* pièces d'un nœud pour la nomenclature : { tole: [[désignation, nombre]], boulons: [désignation, nombre] | null } */
  function quantites(D, type) {
    if (type === "sou" && estT(D.poteau)) return { tole: [], boulons: null };
    if (type === "sou") { const pc = D.poteau, h = estU(pc), n = h ? 1 : 2, b = Math.floor(h ? pc.b - pc.tw : (pc.b - pc.tw) / 2), l = Math.floor(pc.h - 2 * pc.tf); return { tole: [D.rh, D.rb].map((r) => [`Raidisseur ${b} × ${l} × ${r.ts} (poteau ${pc.n})`, n]), boulons: null }; }
    const S = type === "tete" ? D.poutre : D.poteau, k = D.deux ? 2 : 1, tole = [[`${type === "tete" ? "Platine de tête" : "Platine d'about"} ${D.platine.bp} × ${Math.round(D.platine.hp)} × ${D.platine.tp}`, 1]], rd = D.raid && (type === "tete" || D.raid.c || D.raid.t);
    if (rd) tole.push([`Raidisseur ${Math.floor((S.b - S.tw) / 2)} × ${Math.floor(S.h - 2 * S.tf)} × ${D.raid.ts} (${S.n})`, (type === "tete" ? 4 : 2 * ((D.raid.t ? 1 : 0) + (D.raid.c ? 1 : 0))) / k]);
    return { tole, boulons: [`Boulon ${D.boulon} classe ${D.classe} (écrou, rondelles)`, D.rangees.length * 2] };
  }
  return { gorgePR, gorgeRaid, descS, descB, concevoir, evaluer, typeNoeud, extremes, nonCouverts, enregistrer, quantites, DIAM, TOLES, perime };
})();
if (typeof module !== "undefined") module.exports = CONC;
