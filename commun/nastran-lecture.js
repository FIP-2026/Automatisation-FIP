/* =====================================================================
   RELECTURE DES RÉSULTATS NASTRAN D'UN NŒUD (4.14), objet NASOUT
   ---------------------------------------------------------------------
   Relit le modèle (.nas, écrit par NASTR) et le fichier de résultats d'Inventor Nastran (.OUT, texte), puis vérifie les composants à l'Eurocode :
   - tôles : déformation plastique équivalente ≤ 5 % (NF EN 1993-1-5 annexe C, §C.8, valeur recommandée) ;
   - boulons : traction, poinçonnement, cisaillement, interaction et pression diamétrale (NF EN 1993-1-8 Tab. 3.4), efforts des CBAR ;
   - cordons d'angle : méthode directionnelle (§4.5.3.2), efforts nodaux (GPFORCE) des éléments de la pièce attachée, moyennés sur un tronçon de max(30 mm ; 6·a) (choix FIP d'après le §4.5.1 (2)).
   Le modèle donne les efforts, l'Eurocode les résistances : une charge de ruine du modèle n'est jamais prise comme résistance.
   Un calcul arrêté avant 100 % de la charge (E5076) est refusé, même si le dernier état imprimé respecte les critères.
   ===================================================================== */
const NASOUT = (() => {
  const EPS = 0.05, INF = 1e9, R2 = Math.SQRT2;
  const num = (s) => { s = (s || "").trim(); return s === "" ? 0 : +s.replace(/(\d|\.)([+-]\d+)$/, "$1e$2"); };
  const V3 = () => [0, 0, 0];

  function modele(txt) {
    const M = { G: new Map(), Q: new Map(), pieces: [], boulons: [], cordons: [], F: null, MO: null }; let bulk = false;
    for (const l of String(txt).split(/\r?\n/)) { const c = l.split(",");
      if (l.startsWith("$FIP,")) { if (c[1] === "PIECE") M.pieces.push({ pid: +c[2], nom: c[3], t: num(c[4]), nu: c[5] }); else if (c[1] === "BOULON") M.boulons.push({ id: +c[2], i: +c[3], b: c[4], cl: c[5], y: num(c[6]), z: num(c[7]) });
        else if (c[1] === "CORDON") M.cordons.push({ nom: c[3], a: num(c[4]), nb: +c[5], k: "xyz".indexOf(c[6]), cote: num(c[7]), el: [] }); else if (c[1] === "CORDEL") for (let i = 3; i + 1 < c.length; i += 2) M.cordons[+c[2] - 1].el.push(+c[i]); continue; }
      if (l === "BEGIN BULK") { bulk = true; continue; } if (!bulk) continue;
      if (c[0] === "GRID") M.G.set(+c[1], [num(c[3]), num(c[4]), num(c[5])]); else if (c[0] === "CQUAD4") M.Q.set(+c[1], { p: +c[2], n: c.slice(3, 7).map(Number) });
      else if (c[0] === "FORCE") M.F = { n: +c[2], v: c.slice(5, 8).map(num) }; else if (c[0] === "MOMENT") M.MO = { n: +c[2], v: c.slice(5, 8).map(num) }; }
    return M; }

  /* tableaux du .OUT : le titre (lettres espacées) ouvre un tableau, tout autre titre le ferme ; un nouvel incrément remplace le précédent */
  const TITRES = [["NONLINEARSTRESSESINQUADELEMENTS", "nl"], ["FORCESINBARELEMENTS", "bar"], ["FORCESINRODELEMENTS", "rod"], ["GRIDPOINTFORCEBALANCE", "gp"], ["FORCESOFSINGLE-POINTCONSTRAINT", "spc"]];
  function sortie(txt, voulu) {
    const R = { inc: 0, charge: 0, chargeRes: 0, arret: "", nl: new Map(), bar: new Map(), rod: new Map(), gp: new Map(), spc: new Map(), avert: 0 }; let mode = "", der = "", grille = 0, elem = 0;
    for (const l of String(txt).split(/\r?\n/)) { const s = l.trim(); if (!s) continue; let m;
      if ((m = s.match(/LOAD INCREMENT\s*=\s*(\d+)\s+LOAD\s*=\s*([-+.\dE]+)/i))) { R.inc = +m[1]; R.charge = +m[2]; continue; }
      if (/\bE\d{4}\b/.test(s)) { if (/FATAL/.test(s)) { if (!R.arret) R.arret = s.slice(0, 160); } else if (/WARNING/.test(s)) R.avert++; continue; }
      if (/^[A-Z](\s+[A-Z-]){6,}/.test(s)) { const c = s.replace(/\s+/g, ""), t = TITRES.find((q) => c.includes(q[0])); m = t ? t[1] : ""; if (m !== der) { grille = elem = 0; der = m; } mode = m;   /* saut de page : le même tableau continue, le nœud courant est gardé */
        if (t && R.chargeRes !== R.charge) { TITRES.forEach((q) => R[q[1]].clear()); R.chargeRes = R.charge; } continue; }
      if (!mode) continue; const c = s.split(/\s+/);
      if (mode === "gp") { const i = c.indexOf("QUAD"); if (/^\d+$/.test(c[0]) && c.length >= 9 && i !== 1) grille = +c[0]; if (i > 0) { const e = +c[i - 1]; if (i >= 3) grille = +c[0]; if (voulu.has(e)) R.gp.set(e + "|" + grille, c.slice(i + 1, i + 7).map(num)); } continue; }
      if (c.some((x) => !/^[-+]?[\d.]/.test(x))) continue; const v = c.map(num);
      if (mode === "nl") { const w = v.length === 8 && /^\d+$/.test(c[0]) ? v.slice(1) : v; if (v.length === 8) elem = v[0]; if (elem && w.length === 7) { const q = R.nl.get(elem) || { s: 0, ep: 0 }; q.s = Math.max(q.s, w[4]); q.ep = Math.max(q.ep, w[5]); R.nl.set(elem, q); } }
      else if (mode === "bar") { if (v.length === 8 && /^\d+$/.test(c[0])) { elem = v[0]; R.bar.set(elem, { V1: v[4], V2: v[5], N: v[6], T: v[7], M: Math.hypot(v[2], v[3]) }); } else if (v.length === 7 && R.bar.has(elem)) R.bar.get(elem).M = Math.max(R.bar.get(elem).M, Math.hypot(v[1], v[2])); }
      else if (mode === "rod") { for (let i = 0; i + 2 < v.length; i += 3) R.rod.set(v[i], v[i + 1]); }
      else if (mode === "spc" && v.length === 8) R.spc.set(v[0], v.slice(2)); }
    return R; }

  const somme = (L) => { const F = V3(), M = V3(); L.forEach(([p, f, m]) => { for (let i = 0; i < 3; i++) F[i] += f[i]; M[0] += m[0] + p[1] * f[2] - p[2] * f[1]; M[1] += m[1] + p[2] * f[0] - p[0] * f[2]; M[2] += m[2] + p[0] * f[1] - p[1] * f[0]; }); return [F, M]; };

  function boulons(M, S) {
    if (!M.boulons.length) return []; const P = M.pieces.filter((p) => p.nom === "Platine" || /semelle chargee$/.test(p.nom)).map((p) => { const y = [], z = []; M.Q.forEach((q) => { if (q.p === p.pid) q.n.forEach((n) => { const g = M.G.get(n); y.push(g[1]); z.push(g[2]); }); }); const mm = (T) => [T.reduce((a, b) => Math.min(a, b)), T.reduce((a, b) => Math.max(a, b))]; return { ...p, y: mm(y), z: mm(z), ac: ASM.acier(p.nu, p.t) }; });
    return M.boulons.map((b) => { const f = S.bar.get(b.id); if (!f) return { ...b, err: "efforts absents du fichier" };
      const B = ASM.boulon(b.b), fub = ASM.classe(b.cl).fub, d0 = ASM.d0(b.b), FtRd = ASM.FtRd(b.b, b.cl), FvRd = ASM.FvRd(b.b, b.cl, true), Ft = Math.max(0, f.N), Vy = Math.abs(f.V1), Vz = Math.abs(f.V2), Fv = Math.hypot(Vy, Vz);
      const pas = (a, c) => M.boulons.reduce((m, q) => (q !== b && Math.abs(q[c] - b[c]) < 0.5 ? Math.min(m, Math.abs(q[a] - b[a])) : m), INF), bord = (p, a) => Math.min(b[a] - p[a][0], p[a][1] - b[a]);
      let uB = 0, BpRd = INF, FbRd = null; P.forEach((p) => { BpRd = Math.min(BpRd, ASM.BpRd(ASM.dm(b.b), p.t, p.ac.fu));
        [["y", "z", Vy], ["z", "y", Vz]].forEach(([a, c, V]) => { const p1 = pas(a, c), p2 = pas(c, a), r = ASM.FbRd({ e1: bord(p, a), p1, e2: bord(p, c), p2: p2 < INF ? p2 : 0, d0, d: B.d, t: p.t, fu: p.ac.fu, fub, kt: 1 }), Fb = p1 < INF ? Math.min(r.vR, r.vI) : r.vR, u = V > 0 ? V / Fb : 0; if (u >= uB) { uB = u; FbRd = Fb; } }); });
      const u = { trac: Ft / FtRd, poin: Ft / BpRd, cis: Fv / FvRd, inter: ASM.interactionVT(Fv, FvRd, Ft, FtRd), press: uB }; return { ...b, Ft, Fv, FtRd, FvRd, BpRd, FbRd, taux: u, u: Math.max(...Object.values(u)) }; }); }

  /* cordon : effort par mm sur le tronçon le plus chargé (éléments de la pièce attachée) ; deux cordons d'angle : la moitié chacun, la flexion autour de la ligne en couple de bras t */
  function cordons(M, S) {
    return M.cordons.map((c) => { const p0 = M.pieces.find((p) => p.pid === (M.Q.get(c.el[0]) || {}).p); if (!p0) return { nom: c.nom, err: "éléments absents du modèle" }; if (!(c.a > 0)) return { nom: c.nom, err: "gorge nulle" }; if (c.nb !== 2) return { nom: c.nom, a: c.a, err: "cordon d'un seul côté : non vérifié (excentrement, §4.12)" };
      const N = new Map(); let manque = false, dir = null;
      c.el.forEach((e) => { const q = M.Q.get(e), n = q.n.filter((i) => Math.abs(M.G.get(i)[c.k] - c.cote) < 0.02); if (n.length !== 2) { manque = true; return; } const g = n.map((i) => M.G.get(i)), L = Math.hypot(...[0, 1, 2].map((i) => g[1][i] - g[0][i])); dir = [0, 1, 2].findIndex((i) => Math.abs(g[1][i] - g[0][i]) > 0.5 * L);
        n.forEach((i) => { const f = S.gp.get(e + "|" + i); if (!f) { manque = true; return; } const r = N.get(i) || { L: 0, f: [0, 0, 0, 0, 0, 0] }; r.L += L / 2; f.forEach((v, k) => { r.f[k] += v; }); N.set(i, r); }); });
      if (manque || !N.size) return { nom: c.nom, a: c.a, err: "forces nodales (GPFORCE) absentes du fichier" };
      const kn = 3 - c.k - dir, sup = M.pieces.find((p) => p.pid !== p0.pid && [...M.Q.values()].some((q) => q.p === p.pid && q.n.some((i) => N.has(i)))), ac = [p0, sup].filter(Boolean).map((p) => ASM.acier(p.nu, p.t)).reduce((a, b) => (b.fu < a.fu ? b : a));
      const fw = ac.fu / (ac.betaW * ASM.GAMMA.M2), fp = 0.9 * ac.fu / ASM.GAMMA.M2; let g = null, sL = 0; const T = V3();
      const taux = (q) => { let b = null; const fn = q[kn] / 2, fl = q[dir] / 2, cp = Math.abs(q[3 + dir]) / p0.t;
        [-1, 1].forEach((s) => [-1, 1].forEach((v) => { const fa = q[c.k] / 2 + s * cp, sg = (fa + v * fn) / (R2 * c.a), ta = (fa - v * fn) / (R2 * c.a), tl = fl / c.a, sw = Math.sqrt(sg * sg + 3 * (ta * ta + tl * tl)), u = Math.max(sw / fw, Math.abs(sg) / fp); if (!b || u > b.u) b = { u, sw, sPerp: Math.abs(sg), tPar: Math.abs(tl) }; })); return b; };
      const S2 = [...N].map(([i, r]) => ({ i, p: M.G.get(i), ...r })).sort((a, b) => a.p[dir] - b.p[dir]); let uPic = 0;
      S2.forEach((r) => { sL += r.L; for (let k = 0; k < 3; k++) T[k] += r.f[k]; uPic = Math.max(uPic, taux(r.f.map((v) => v / r.L)).u); });
      const Lm = Math.min(sL, Math.max(30, 6 * c.a));                                            // tronçon de calcul : plus petite longueur de cordon admise pour transmettre un effort (§4.5.1 (2)) ; choix FIP
      for (let i = 0; i < S2.length; i++) { const f = [0, 0, 0, 0, 0, 0]; let l = 0, j = i; for (; j < S2.length && l < Lm - 1e-6; j++) { l += S2[j].L; S2[j].f.forEach((v, k) => { f[k] += v; }); } if (l < Lm - 1e-6) break; const x = taux(f.map((v) => v / l)); if (!g || x.u > g.u) g = { ...x, uPic, Lm: l, pos: S2[i].p, fin: S2[j - 1].p }; }
      return { nom: c.nom, a: c.a, L: sL, F: T, fw, fp, piece: p0.nom, ...g }; }); }

  /* analyse complète ; err : fichiers inexploitables */
  function analyser(nas, out) {
    const M = modele(nas); if (!M.pieces.length || !M.F || !M.MO) return { err: "le .nas n'est pas un modèle exporté par AS2." };
    const S = sortie(out, new Set(M.cordons.flatMap((c) => c.el))); if (!S.inc && !S.arret) return { err: "le .OUT n'est pas un résultat Nastran non linéaire (aucun incrément de charge)." };
    const complet = !S.arret && S.charge > 0.9999, base = { charge: S.charge, complet, arret: S.arret, avert: S.avert };
    if (!S.nl.size || !S.spc.size) return { ...base, err: S.arret ? `calcul arrêté à ${Math.round(S.charge * 1000) / 10} % de la charge, sans résultats détaillés.` : "tableaux de résultats absents du .OUT." };
    if ([...M.Q.keys()].some((e) => !S.nl.has(e))) return { ...base, err: "le .OUT ne correspond pas au .nas (éléments manquants)." };
    const [Fa, Ma] = somme([[M.G.get(M.F.n), M.F.v.map((v) => v * S.chargeRes), M.MO.v.map((v) => v * S.chargeRes)]]), [Fr, Mr] = somme([...S.spc].map(([n, v]) => [M.G.get(n) || V3(), v.slice(0, 3), v.slice(3)]));
    const ec = (a, b) => Math.hypot(...a.map((v, i) => v + b[i])), eqF = ec(Fa, Fr), eqM = ec(Ma, Mr), lr = 1000, ref = Math.max(Math.hypot(...Fa), Math.hypot(...Ma) / lr, 1), equilibre = Math.max(eqF, eqM / lr) / ref;
    if (equilibre > 0.01) return { ...base, equilibre, err: "les réactions du .OUT n'équilibrent pas les efforts du .nas : fichiers de deux calculs différents ?" };
    const pieces = M.pieces.map((p) => { let g = { ep: -1, s: 0, el: 0 }, s = 0; M.Q.forEach((q, e) => { if (q.p !== p.pid) return; const r = S.nl.get(e); s = Math.max(s, r.s); if (r.ep > g.ep) g = { ep: r.ep, el: e }; }); return { nom: p.nom, t: p.t, nu: p.nu, s, ep: g.ep, el: g.el, u: g.ep / EPS }; });
    const bo = boulons(M, S), co = cordons(M, S), nv = [...bo, ...co].filter((x) => x.err), max = (L) => L.reduce((m, x) => (x.err ? m : Math.max(m, x.u)), 0), u = { toles: max(pieces), boulons: max(bo), cordons: max(co) }, uMax = Math.max(...Object.values(u));
    return { ...base, equilibre, pieces, boulons: bo, cordons: co, taux: u, uMax, nonVerifies: nv.length, contact: [...S.rod.values()].reduce((a, v) => a + v, 0), ok: complet && !nv.length && uMax <= 1 }; }

  return { modele, sortie, analyser, EPS };
})();
if (typeof module !== "undefined") module.exports = NASOUT;
