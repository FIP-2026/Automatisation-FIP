/* =====================================================================
   PRESCELLEMENTS — tiges d'ancrage coulées en place (phase 1 d'AS2), objet PRESC
   ---------------------------------------------------------------------
   Famille « TIGE » ajoutée à CHEV.PROD (commun/chevilles.js) : la répartition des efforts, le cône, le bord et
   l'effet de levier restent ceux du moteur NF EN 1992-4 d'AN1 ; ce fichier apporte ce qui est propre aux
   tiges préscellées : extraction sous la tête ou la plaque d'ancrage, adhérence d'une tige à crosse,
   éclatement latéral, flexion de la tige (cisaillement avec bras de levier), règle NF EN 1993-1-8 §6.2.2,
   rondelle soudée sur la platine, bêche, critère d'articulation de l'AN (5.2.1(2)) et recoupement
   informatif selon Y. Lescouarc'h, « Les pieds de poteaux articulés » (CTICM, règles CM66).
   Unités : N, mm, MPa. Dépend de commun/acier.js, commun/assemblages.js (ASM) et commun/chevilles.js (CHEV).
   Les paragraphes des NF EN 1992-4, 1992-1-1 et 1993-1-8 cités sont de mémoire : « à vérifier » (voir manuel).
   ===================================================================== */
const PRESC = (() => {
  const DIAM = ["M12", "M16", "M20", "M24", "M27", "M30", "M36"], CL = ["4.6", "5.6", "6.8", "8.8"];
  const B = (dm) => ASM.boulon(dm), C = (cl) => ASM.classe(cl);
  const wel = (As) => { const ds = Math.sqrt(4 * As / Math.PI); return Math.PI * ds ** 3 / 32; };
  /* entrée de CHEV.PROD : mêmes champs que les chevilles (valeurs caractéristiques calculées, sans ETE) */
  function produit() {
    const cl = {};
    CL.forEach((c) => { const { fyb, fub } = C(c); cl[c] = { fuk: fub, fyk: fyb, k6: fub <= 500 ? 0.6 : 0.5, nrks: DIAM.map((d) => B(d).As * fub / 1000), m0: DIAM.map((d) => 1.2 * wel(B(d).As) * fub / 1000) }; });
    return { nom: "Tige d'ancrage préscellée (coulée en place)", eta: "NF EN 1992-4 §7.2 (sans ETE) ; NF EN 1993-1-8 §6.2.2", coule: true, chimique: false,
      diam: DIAM, d: DIAM.map((d) => B(d).d), d0: DIAM.map((d) => B(d).d), hef: DIAM.map((d) => [Math.max(60, 4 * B(d).d), 1500]),
      hmin: (i, hef) => hef + 50,                                   // indicatif : tête ou crosse + enrobage (pas d'ETE)
      cl, k1: { cr: 8.9, ucr: 12.7 }, k7: 1.0, k8: (i, hef) => (hef < 60 ? 1.0 : 2.0), ccrN: (hef) => 1.5 * hef, psiC: () => 1, gInst: () => 1.0, sis: null };
  }
  const defaut = () => ({ ext: "plaque", cote: 100, th: 10, l1: 400, r: 60, l2: 40, lisse: true, rond: null, tm: 30, fckm: 30, cf: 0, a3: 0.5, aM: 2, usine: false, beche: null, tp: 20, nuP: "S235" });

  /* profondeur réduite h'_ef (NF EN 1992-4 §7.2.1.4 (8)) : au moins 3 bords à moins de c_cr,N */
  function hefReduit(pts, bornes, hef) {
    const ccr = 1.5 * hef, scr = 3 * hef, [x0, y0, x1, y1] = bornes;
    const cs = [Math.min(...pts.map((a) => a.x - x0)), Math.min(...pts.map((a) => x1 - a.x)), Math.min(...pts.map((a) => a.y - y0)), Math.min(...pts.map((a) => y1 - a.y))];
    const pres = cs.filter((c) => c < ccr); if (pres.length < 3) return hef;
    let smax = 0; pts.forEach((a) => pts.forEach((b) => { const s = Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y)); if (s <= scr) smax = Math.max(smax, s); }));
    return Math.min(hef, Math.max(Math.max(...pres) / ccr * hef, smax / scr * hef));
  }

  /* aire d'appui de la tête ou de la plaque d'ancrage (A_h) */
  function aireTete(p, d) { return p.ext === "tete" ? Math.PI / 4 * (p.cote ** 2 - d * d) : p.ext === "plaque" ? p.cote ** 2 - Math.PI * d * d / 4 : 0; }
  /* contrainte d'adhérence de calcul (NF EN 1992-1-1 §8.4.2) : barres HA 2,25·η1·η2·f_ctd ; ronds lisses 0,36·√f_ck/γ_c (recommandations françaises, à vérifier) */
  function fbd(fck, d, lisse, gc = 1.5) { const eta2 = d <= 32 ? 1 : (132 - d) / 100;
    return lisse ? 0.36 * Math.sqrt(fck) / gc * eta2 : 2.25 * eta2 * 0.7 * 0.3 * Math.pow(fck, 2 / 3) / gc; }
  /* longueur équivalente d'une tige à crosse (Lescouarc'h, formule (4) : r ≥ 3·d et 1,5·d ≤ l2 ≤ 2·d ; (4'') si 1,5·d ≤ r < 3·d) */
  function longueurCrosse(p, d) { const l2 = Math.min(p.l2, 2 * d); return p.r >= 3 * d ? p.l1 + 6.4 * p.r + 3.5 * l2 : p.l1 + Math.max(0, 10 * p.r - 5 * d); }

  /* bras de levier du cisaillement (NF EN 1992-4 §6.2.2.3) : nul si la platine porte sur le béton ou sur un mortier ≤ d/2 de résistance ≥ 30 MPa, sans trou surdimensionné */
  function brasLevier(p, d) {
    const levier = p.tm > 0.5 * d || (p.tm > 0 && p.fckm < 30) || !!p.rond;
    if (!levier) return { la: 0, e1: 0, a3: 0 };
    const e1 = p.tm + (p.rond ? p.tp + p.rond.t / 2 : p.tp / 2), a3 = (p.a3 ?? 0.5) * d;
    return { la: a3 + e1, e1, a3 };
  }

  /* ---------- rondelle carrée soudée sur la platine (trou de platine surdimensionné) : méthode FIP, à valider ----------
     r = { b côté, t épaisseur, a gorge, dp diamètre du trou de la platine } ; T traction de la tige, V cisaillement (N) */
  function rondelle(r, dm, cl, nuP, T, V) {
    const Bt = B(dm), d = Bt.d, d0 = d + 2, ac = ASM.acier(nuP, r.t), gM0 = ASM.GAMMA.M0, L = [];
    const dmE = 1.6 * d, r0 = dmE / 2, R = r.dp / 2, ri = d0 / 2, mpl = ac.fy * r.t * r.t / 4 / gM0;   // d_m ≈ 1,6·d (moyenne surplats / surangles de l'écrou)
    const add = (id, lib, ref, Ed, Rd, det) => L.push({ id, t: "P", lib, ref, Ed, Rd, det });
    // flexion au soulèvement : plaque annulaire appuyée sur le bord du trou de la platine, chargée par l'écrou (mécanisme conique)
    if (R > r0 + 0.5) add("Rf", "Rondelle soudée – flexion au soulèvement", "plaque annulaire, mécanisme conique : 2π·m_pl·(R − r_i)/(R − r_0) ; méthode FIP à valider", T, 2 * Math.PI * mpl * (R - ri) / (R - r0), { R, r0, ri, mpl });
    add("Rp", "Rondelle soudée – poinçonnement sous l'écrou", "NF EN 1993-1-8 Tab. 3.4 : B_p,Rd = 0,6·π·d_m·t·f_u/γ_M2", T, ASM.BpRd(dmE, r.t, ac.fu), { dm: dmE });
    const P = ASM.FbRd({ e1: r.b / 2, p1: 1e9, e2: r.b / 2, d0, d, t: r.t, fu: ac.fu, fub: C(cl).fub, kt: 1 });
    add("Rb", "Rondelle soudée – pression diamétrale de la tige", "NF EN 1993-1-8 Tab. 3.4 (e_1 = e_2 = b/2)", V, P.vR, { k1: P.k1r, ab: P.abr });
    // soudures : cordon périphérique 4·b, traction (σ⊥ = τ⊥) + cisaillement (τ∥), méthode directionnelle §4.5.3.2
    const Lw = 4 * r.b, s = T / (Math.SQRT2 * r.a * Lw), tp = V / (r.a * Lw), seq = Math.sqrt(s * s + 3 * (s * s + tp * tp));
    add("Rw", "Rondelle soudée – cordons sur la platine", "NF EN 1993-1-8 §4.5.3.2 : √(σ⊥² + 3·(τ⊥² + τ∥²)) ≤ f_u/(β_w·γ_M2), exprimé en effort sur la gorge a·4·b", seq * r.a * Lw, ASM.limSoudure(nuP) * r.a * Lw, { Lw, sigma: s, tau: tp, seq, fw: ASM.limSoudure(nuP) });
    return L;
  }

  /* ---------- bêche (profilé en I ou H soudé sous la platine) : mécanique de Lescouarc'h (p. 79 à 87), résistances Eurocode ; à vérifier ----------
     q = { h, b, tw, tf, L longueur sous la platine, aw, af gorges, nu nuance, hc hauteur du poteau } ; Va le long de l'âme, Vt en travers (N) */
  function beche(q, fck, Va, Vt) {
    const ac = ASM.acier(q.nu || "S235", q.tf), fy = ac.fy / ASM.GAMMA.M0, fcd = fck / 1.5, fw = ASM.limSoudure(q.nu || "S235"), Lu = Math.max(0, q.L - 30), hc = q.hc || 1e9, L = [];
    const add = (id, lib, ref, Ed, Rd, det) => { if (Ed > 1e-6) L.push({ id, t: "P", lib, ref, Ed, Rd, det }); };
    Va = Math.abs(Va); Vt = Math.abs(Vt);
    add("Qc", "Bêche – pression sur le béton (effort le long de l'âme)", "Lescouarc'h (1') : b·(L − 30 mm)·f_cd ; à vérifier", Va, q.b * Lu * fcd, { fcd, Lu });
    add("Qw", "Bêche – cisaillement de l'âme", "Lescouarc'h (3) : t_w·(h − 2·t_f)·f_y/(√3·γ_M0)", Va, q.tw * (q.h - 2 * q.tf) * fy / Math.sqrt(3));
    add("Qf", "Bêche – semelle (flexion d'ensemble)", "Lescouarc'h (4) : 3·b·t_f·f_y/(L·(1/h + 1/h_c))", Va, 3 * q.b * q.tf * fy / (q.L * (1 / q.h + 1 / hc)));
    if (q.aw > 0) add("Qsw", "Bêche – soudure de l'âme", "§4.5.3.2 : 2·a·(h − 2·t_f)·f_u/(√3·β_w·γ_M2)", Va, 2 * q.aw * (q.h - 2 * q.tf) * fw / Math.sqrt(3));
    if (q.af > 0) add("Qsf", "Bêche – soudure des semelles", "§4.5.3.2 : effort (V·L/3)·(1/h + 1/h_c) ≤ √2·a·b·f_u/(β_w·γ_M2)", Va * q.L / 3 * (1 / q.h + 1 / hc), Math.SQRT2 * q.af * q.b * fw);
    add("Qct", "Bêche – pression sur le béton (effort en travers de l'âme)", "h·(L − 30 mm)·f_cd ; à vérifier", Vt, q.h * Lu * fcd, { fcd, Lu });
    add("Qft", "Bêche – semelles (effort en travers : cisaillement et flexion d'axe faible)", "min(2·b·t_f·f_y/√3 ; t_f·b²·f_y/L) ; simplifié, à vérifier", Vt, Math.min(2 * q.b * q.tf * fy / Math.sqrt(3), q.tf * q.b * q.b * fy / q.L));
    return L;
  }

  /* ---------- critère d'articulation, NF EN 1993-1-8/NA clause 5.2.1(2) (charges non pondérées) ----------
     hp longueur hors tout de la platine, hc hauteur de la section du poteau (mm), theta rotation locale du pied (rad), N effort normal (N) */
  function articulation(o) {
    const { hp, hc, theta, N } = o;
    if (hp <= 300) return { ok: true, cas: "a", txt: `h_p = ${hp} mm ≤ 300 mm : pied articulé sous effort normal seul` };
    if (hp > 600) return { ok: false, cas: "c", txt: `h_p = ${hp} mm > 600 mm : le pied ne peut pas être considéré articulé` };
    if (!(theta > 0)) return { ok: null, cas: "b", txt: `300 < h_p = ${hp} mm ≤ 600 mm : rotation θ du pied (charges non pondérées) à renseigner` };
    const u1 = theta * hp / 3, u2 = Math.abs(N || 0) * theta * hc / 1.5e6;
    return { ok: u1 <= 1 && u2 <= 1, cas: "b", u1, u2, txt: `300 < h_p ≤ 600 mm : θ·h_p = ${(theta * hp).toFixed(2)} mm (≤ 3 mm) ; N·θ·h_c = ${(Math.abs(N || 0) * theta * hc / 1e6).toFixed(2)}·10⁶ N·mm (≤ 1,5·10⁶)` };
  }

  /* ---------- recoupement informatif : Lescouarc'h, règles CM66 (charges pondérées ; σ_red de la NF P 22-430, BAEL pour le béton) ---------- */
  const SRED = { "4.6": 240, "4.8": 280, "5.6": 300, "5.8": 340, "6.8": 410 };
  function lescouarch(o) {   // o = { dm, cl, N traction par tige, V cisaillement par tige, fck, presc, hef, sigE, beche, Va }
    const As = B(o.dm).As, d = B(o.dm).d, sr = SRED[o.cl], p = o.presc, L = [], ts = 0.6 * (p.lisse === false ? 2.25 : 1) * (0.6 + 0.06 * o.fck), sbc = 0.85 * o.fck / 1.5;
    const add = (lib, ref, Ed, Rd) => L.push({ lib, ref, Ed, Rd, u: Rd > 0 ? Ed / Rd : (Ed > 0 ? Infinity : 0) });
    if (sr) { add("Tige – traction", "1,25·N ≤ A_s·σ_red (p. 92, (1))", o.N, As * sr / 1.25); add("Tige – traction et cisaillement", "√(N² + 2,36·V²) ≤ A_s·σ_red (p. 92, (2))", Math.hypot(o.N, Math.sqrt(2.36) * o.V), As * sr); }
    else L.push({ lib: "Tige – section", ref: `classe ${o.cl} hors du tableau du livre (4.6 à 6.8)`, na: true });
    if (p.ext === "crosse") add("Tige – adhérence (crosse)", "π·φ·τ_s·(l_1 + 6,4·r + 3,5·l_2), τ_s = 0,6·ψ_s²·f_t28 (p. 92, (4))", o.N, Math.PI * d * ts * longueurCrosse(p, d));
    else { const r = p.cote / 2, v = Math.min(o.hef, isFinite(o.d1) && o.d1 > 0 ? o.d1 : o.hef);
      add("Tige – plaque d'ancrage et adhérence", "3·σ_bc·π·(r² − φ²/4)·(1 − r/v) + π·φ·τ_s·l, v = min(l ; d_1) (p. 93, (6)) ; plaque carrée : cercle inscrit", o.N, 3 * sbc * Math.PI * (r * r - d * d / 4) * Math.max(0, 1 - r / v) + Math.PI * d * ts * o.hef); }
    if (o.tp > 0 && o.sigE > 0) add("Platine – soulèvement (borne basse des lignes de rupture)", "P ≤ 5,15·ψ·σ_e·t_p²/6 (p. 50 à 55)", o.N, 5.15 * 1.185 * o.sigE * o.tp * o.tp / 6);
    if (o.beche && o.Va > 0) { const q = o.beche;
      add("Bêche – pression sur le béton", "V ≤ b·(L − 30)·σ_bc (p. 82, (1'))", o.Va, q.b * Math.max(0, q.L - 30) * sbc);
      add("Bêche – âme", "V ≤ t_w·(h − 2·t_f)·σ_e/√3 (p. 86, (3))", o.Va, q.tw * (q.h - 2 * q.tf) * o.sigE / Math.sqrt(3)); }
    return L;
  }

  return { DIAM, CL, produit, defaut, hefReduit, aireTete, fbd, longueurCrosse, brasLevier, rondelle, beche, articulation, lescouarch, wel, SRED };
})();
if (typeof CHEV !== "undefined" && CHEV.PROD && !CHEV.PROD.TIGE) CHEV.PROD.TIGE = PRESC.produit();
if (typeof module !== "undefined") module.exports = PRESC;
