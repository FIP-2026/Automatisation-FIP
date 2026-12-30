/* =====================================================================
   PASSERELLE DROITE ET ESCALIERS INDUSTRIELS — moteur de prédimensionnement APS/APD (module PS1)
   Palier droit sur poteaux (2 longerons, traverses), 0, 1 ou 2 volées d'escalier droites, garde-corps industriels
   fixés à l'anglaise, platelage et marches en caillebotis, contreventements des volées et des poteaux.
   Modèle : barres 3D élastiques (Barres3D, relâchements d'extrémité) ; X le long de la passerelle, Y transversal, Z vertical.
   Unités : m, kN, kN/m, kN/m² ; sections en mm / cm (format PROFILS).
   Références : NF EN ISO 14122-1/-2/-3 (accès aux machines), NF E 85-014 (juillet 2023, passerelles et plates-formes : §4.3 Tab. 1, §4.4, §4.5 – contrôlée sur le texte, 3.60)
                et NF E 85-015 (escaliers et garde-corps) pour les installations industrielles,
                NF EN 1990 + AN, NF EN 1991-1-1 + AN, NF EN 1991-1-4 + AN (§7.7), NF EN 1993-1-1 + AN (§5.5, §6.2, §6.3, Annexe B),
                guide RAGE « Escaliers métalliques rapportés » (mars 2014) §4.1.4, §4.2.2, §4.2.4, §4.2.7, §4.3.1.2, §4.3.1.4,
                NF EN 1998-1 + AN (§3.2.2.5, §3.2.4, §4.3.3.2, §4.3.3.5, §4.3.4, §4.3.5, §4.4.2.2, §4.4.3.2, §6.1.2) pour le séisme (3.57),
                catalogue JK Technic (marches et caillebotis pressés / électroforgés).
   Dépend de : Barres3D, ACIER, NUANCES, classeSection, courbes, chi, Mcr, epsilon (commun/acier.js)
   ===================================================================== */
const PASS = (() => {
  const g0 = 9.81, Ek = 210e6, Gk = 81e6, EPS = 1e-9;
  const CAS = ["G", "Q", "QX", "QY", "WX", "WY", "EX", "EY", "EZ"];
  const NOMS = { G: "G – poids propre, platelage, marches, garde-corps", Q: "Q – exploitation verticale", QX: "Q<sub>h,X</sub> – 10 % de Q, longitudinal", QY: "Q<sub>h,Y</sub> – 10 % de Q, transversal", WX: "W<sub>X</sub> – vent longitudinal", WY: "W<sub>Y</sub> – vent transversal", EX: "E<sub>X</sub> – séisme longitudinal", EY: "E<sub>Y</sub> – séisme transversal", EZ: "E<sub>Z</sub> – séisme vertical" };

  /* ---------- caillebotis et marches (catalogue JK Technic, fiche « Marches d'escalier » et pages 6 à 9) ----------
     maille « porteurs × traverses » : entraxe des barreaux porteurs 33,33 mm (mailles 30 × 30 et 30 × 19) ;
     entraxe des traverses 33,33 mm (30 × 30) ou 22,22 mm (30 × 19). Acier S235JR galvanisé (NF EN ISO 1461). */
  const PAS = 33.33, MAILLES = { "30x30": { n: "30 × 30", pt: 33.33 }, "30x19": { n: "30 × 19", pt: 22.22 } };
  const PORTEURS = ["25/2", "30/2", "30/3", "40/2", "40/3"], FY_CAIL = 235;
  const porteur = (s) => { const [h, t] = String(s).split("/").map(Number); return { h, t, W: t * h * h / 6, I: t * h ** 3 / 12 }; };   // mm, mm³, mm⁴ par barreau
  /* masse surfacique (kg/m²) : porteurs + traverses 10 × 2 + 6 % (galvanisation, bordures) — valeur calculée, à confirmer par le fournisseur */
  const masseCaille = (maille, por) => { const p = porteur(por); return 7.85 * (p.h * p.t / PAS + 10 * 2 / MAILLES[maille].pt) * 1.06; };
  const t7 = (v) => Object.fromEntries([200, 230, 240, 260, 270, 305, 330].map((d) => [d, v]));
  const MARCHES = {
    presse: {
      "30x30": { 500: { 200: "25/2", 240: "25/2" }, 600: { ...t7("30/2"), 200: "25/2" }, 700: { ...t7("30/2"), 200: "25/2" }, 800: t7("30/2"), 900: t7("30/2"),
        1000: { ...t7("30/2"), 330: "40/2" }, 1200: { 200: "40/2", 240: "40/2", 270: "30/3", 305: "30/3", 330: "40/2" }, 1400: { 330: "40/2" } },
      "30x19": { 600: { 330: "30/2" }, 700: { 330: "30/2" }, 800: { 330: "30/2" }, 900: { 330: "30/2" }, 1000: { 330: "30/2" }, 1200: { 330: "40/2" }, 1400: { 330: "40/3" } },
    },
    electro: {
      "30x30": { 600: { 230: "30/2", 240: "30/2", 260: "30/2" }, 700: { 230: "30/2", 240: "30/2", 260: "30/2" }, 800: { 230: "30/2", 240: "30/2", 260: "30/2", 305: "30/2", 330: "30/2" },
        900: { 230: "30/2", 240: "30/2", 260: "30/2", 305: "30/2", 330: "30/2" }, 1000: { 230: "30/2", 240: "30/2", 260: "30/2" } },
      "30x19": { 600: { 230: "30/2", 240: "30/2", 260: "30/2" }, 700: { 230: "30/2", 240: "30/2", 260: "30/2" }, 800: { 240: "30/2", 260: "30/2", 270: "30/2" }, 900: { 230: "30/2" }, 1000: { 230: "30/2", 240: "30/2", 260: "30/2" } },
    },
  };
  /* entraxe de perçage d des joues selon la largeur (profondeur) de marche — fiche technique JK Technic */
  const percage = (prof) => { const T = [[150, 70], [160, 80], [170, 90], [180, 100], [190, 110], [200, 120], [250, 150], [280, 180], [310, 210], [340, 240]]; let d = null; T.forEach(([a, v]) => { if (prof >= a) d = v; }); return prof > 369 ? null : d; };
  /* hauteur minimale d'un limon pour recevoir la marche : joue de hauteur HJ = 70 mm (fiche JK Technic), horizontale, sur un limon incliné de α :
     rec = prof·sin α + HJ·cos α (joue entièrement en appui sur le limon) ; trous = d·sin α + 2 × 20 mm (les 2 boulons et leurs pinces ≥ 1,5·d0) */
  const HJ = 70;
  const limonMin = (alphaDeg, prof, d) => { const a = alphaDeg * Math.PI / 180; return { rec: prof * Math.sin(a) + HJ * Math.cos(a), trous: (d || 0) * Math.sin(a) + 40 }; };
  /* hauteur utile d'un limon pour la joue : plat = h ; profilé en U ou I = partie droite de l'âme */
  const limonUtile = (p) => (p.f === "PLAT" ? p.h : p.h - 2 * ((p.tf || 0) + (p.r || 0)));
  /* marche standard : longueur (entre limons) ≥ largeur de passage et profondeur ≥ giron + recouvrement */
  function choisirMarche(fab, maille, largeur, giron, recouv = 10) {
    const T = (MARCHES[fab] || {})[maille] || {}, Ls = Object.keys(T).map(Number).sort((a, b) => a - b), Lm = Ls.find((l) => l >= largeur - 0.5);
    const pmin = giron + recouv;
    if (Lm != null) { const P = Object.keys(T[Lm]).map(Number).sort((a, b) => a - b), pr = P.find((p) => p >= pmin - 0.5);
      if (pr != null) return { std: true, L: Lm, prof: pr, por: T[Lm][pr], d: percage(pr), exact: Math.abs(Lm - largeur) < 0.5 }; }
    const pr = Math.ceil(pmin / 5) * 5, por = largeur <= 1000 ? "30/2" : largeur <= 1200 ? "40/2" : "40/3";
    return { std: false, L: Math.round(largeur), prof: pr, por, d: percage(pr), exact: true };
  }

  /* ---------- sections ---------- */
  /* plat h × t (mm), h dans le plan de flexion (limon) : caractéristiques au format PROFILS (cm) */
  function plat(h, t) {
    const A = h * t, Iy = t * h ** 3 / 12, Iz = h * t ** 3 / 12, It = h * t ** 3 / 3 * (1 - 0.63 * t / h);
    return { f: "PLAT", n: `Plat ${h}×${t}`, h, b: t, t, tw: t, tf: t, r: 0, m: A * 7.85e-3, A: A / 100, Avz: A / 100, Avy: A / 100, Iy: Iy / 1e4, Iz: Iz / 1e4, It: It / 1e4, Iw: 0,
      Wely: t * h * h / 6e3, Welz: h * t * t / 6e3, Wply: t * h * h / 4e3, Wplz: h * t * t / 4e3, iy: h / Math.sqrt(12) / 10, iz: t / Math.sqrt(12) / 10 };
  }
  const genre = (p) => p.f === "PLAT" ? "plat" : /^LI?$/.test(p.f) ? "L" : /HS$/.test(p.f) ? "tube" : /^U/.test(p.f) ? "U" : "I";
  const mec = (p) => ({ A: p.A * 1e-4, Iy: p.Iy * 1e-8, Iz: (p.Iz || p.Iy) * 1e-8, J: Math.max(p.It || 0, 1e-4) * 1e-8, E: Ek, G: Gk });
  const BIELLE = [0, 0, 0, 0, 1, 1, 0, 0, 0, 0, 1, 1];

  /* résistances et courbes d'une section (NF EN 1993-1-1 §5.5, §6.2, §6.3.1.2 Tab. 6.2, §6.3.2.2 Tab. 6.4)
     mode : 'flexion' (poutres) ou 'compression' (poteaux : classe la plus défavorable) */
  function resist(p, fy, mode) {
    const k = genre(p); let cl = 3;
    if (k !== "plat" && k !== "L") { const c1 = classeSection(p, fy, "flexion").cl || 3; cl = mode === "compression" ? Math.max(c1, classeSection(p, fy, "compression").cl || 3) : c1; }
    else if (k === "L") cl = classeSection(p, fy, "compression").cl || 3;
    const pl = cl <= 2 && p.Wply, Wy = pl ? p.Wply : p.Wely, Wz = pl && p.Wplz ? p.Wplz : (p.Welz || p.Wely);
    let ay, az, alt;
    if (k === "I" || k === "U") { const c = courbes(p); ay = c.y; az = c.z; alt = k === "U" ? 0.76 : c.lt; }
    else if (k === "tube") { ay = az = 0.49; alt = 0; }                       // tubes : courbe c (formés à froid, prudent ; finis à chaud : a)
    else if (k === "L") { ay = az = 0.34; alt = 0; }                          // cornières : courbe b
    else { ay = az = 0.49; alt = 0.76; }                                      // plats (sections pleines) : courbe c ; déversement : courbe d
    return { k, cl, Wy, Wz, NRk: p.A * 1e-4 * fy * 1e3, MyRk: Wy * 1e-6 * fy * 1e3, MzRk: Wz * 1e-6 * fy * 1e3, VRk: (p.Avz || p.A / 2) * 1e-4 * fy * 1e3 / Math.sqrt(3), ay, az, alt };
  }
  /* flambement par torsion (§6.3.1.4) : centre de cisaillement, Ncr,T et Ncr,TF [kN] (L en m)
     U : centre de cisaillement par la formule des parois minces, e = 3·b'²·tf/(6·b'·tf + h'·tw) depuis le plan moyen de l'âme
     (b' = b − tw/2, h' = h − tf), couplage flexion – torsion autour de l'axe de symétrie y-y ; cornière : centre au croisement
     des plans moyens des ailes ; sections doublement symétriques : y0 = z0 = 0, Ncr,TF = Ncr,T. */
  function torsion(p, L, Ncry) {
    const k = genre(p); let y0 = 0, z0 = 0;
    if (k === "U") { const b1 = p.b - p.tw / 2, h1 = p.h - p.tf, ec = 3 * b1 * b1 * p.tf / (6 * b1 * p.tf + h1 * p.tw), yc = b1 * b1 * p.tf / (2 * b1 * p.tf + h1 * p.tw); y0 = (ec + yc) / 10; }
    else if (k === "L" && p.ey != null) { y0 = p.ey - (p.t || p.tw) / 20; z0 = p.ez - (p.t || p.tw) / 20; }
    const i0 = p.iy ** 2 + (p.iz || p.iy) ** 2 + y0 * y0 + z0 * z0;                              // cm²
    const NcrT = (ACIER.G * Math.max(p.It || 0, 1e-4) * 1e4 + Math.PI ** 2 * ACIER.E * (p.Iw || 0) * 1e6 / (L * 1e3) ** 2) / (i0 * 100) / 1e3;
    let NcrTF = NcrT;
    if (k === "U" && Ncry) { const be = 1 - y0 * y0 / i0, s = Ncry + NcrT; NcrTF = (s - Math.sqrt(s * s - 4 * be * Ncry * NcrT)) / (2 * be); }
    return { y0, z0, i0, NcrT, NcrTF };
  }
  /* facteurs d'interaction de l'Annexe A (méthode 1, méthode de référence de NF EN 1993-1-1/NA 6.3.3 (5)), Tab. A.1 :
     classes 1 et 2 (W_pl connus) : colonne « propriétés plastiques » (termes C_yy, C_yz, C_zy, C_zz) ; sinon colonne « élastique ».
     Diagramme de moment inconnu du modèle : Cmi,0 du Tab. A.2 pour ψ = 1 (moment uniforme, enveloppe des cas du tableau) :
     Cmi,0 = 0,79 + 0,21 + 0,36·(1 − 0,33)·NEd/Ncr,i ; C1 = 1 ; λ̄0 = λ̄LT sous moment uniforme.
     AN 6.3.3 (5) : si Ncr,T (ou Ncr,TF) < Ncr,y et Ncr,z, vérification supplémentaire (6.62) avec χT (courbe de l'axe z) et µT. */
  function annexeA(p, fy, R, NEd, My, Mz, Lc, lamy, lamz, chy, chz, tor) {
    const Ncr = (I, L) => Math.PI ** 2 * ACIER.E * I * 1e4 / (L * 1e3) ** 2 / 1e3;
    const Ncry = Ncr(p.Iy, Lc.y), Ncrz = Ncr(p.Iz || p.Iy, Lc.z), NcrT = tor.NcrT, NcrTF = tor.NcrTF, Ntor = Math.min(NcrT, NcrTF);
    const pl = R.cl <= 2 && p.Wply && p.Wplz, NRd = R.NRk / ACIER.gM1;
    const MyRk = pl ? R.MyRk : p.Wely * 1e-6 * fy * 1e3, MzRk = pl ? R.MzRk : (p.Welz || p.Wely) * 1e-6 * fy * 1e3;
    if (NEd >= 0.999 * Math.min(Ncry, Ncrz, Ntor)) return { r: 99, Ncry, Ncrz, NcrT, NcrTF, instable: true };
    let lam0 = 0, chiLT = 1;
    if (R.alt && My > EPS && p.Iz && p.It) { const mcr = Mcr(p, Lc.lt, 1, 0, 0); lam0 = Math.sqrt(MyRk / mcr); chiLT = lam0 <= 0.2 ? 1 : chi(lam0, R.alt).chi; }
    const my = My / (chiLT * MyRk / ACIER.gM1), mz = Mz / (MzRk / ACIER.gM1);
    const muy = (1 - NEd / Ncry) / (1 - chy * NEd / Ncry), muz = (1 - NEd / Ncrz) / (1 - chz * NEd / Ncrz);
    const Cmy0 = 1 + 0.36 * 0.67 * NEd / Ncry, Cmz = 1 + 0.36 * 0.67 * NEd / Ncrz, aLT = Math.max(0, 1 - (p.It || 0) / p.Iy);
    const seuil = 0.2 * Math.pow((1 - NEd / Ncrz) * (1 - NEd / NcrTF), 0.25);
    let Cmy = Cmy0, CmLT = 1;
    if (lam0 > seuil) { const ey = (My / NEd) * 100 * p.A / p.Wely, r = Math.sqrt(ey * aLT);
      Cmy = Cmy0 + (1 - Cmy0) * r / (1 + r); CmLT = Math.max(1, Cmy * Cmy * aLT / Math.sqrt((1 - NEd / Ncrz) * (1 - NEd / NcrT))); }
    let kyy = Cmy * CmLT * muy / (1 - NEd / Ncry), kyz = Cmz * muy / (1 - NEd / Ncrz), kzy = Cmy * CmLT * muz / (1 - NEd / Ncry), kzz = Cmz * muz / (1 - NEd / Ncrz), C = null;
    if (pl) {                                                                                   // Tab. A.1, termes auxiliaires (classes 1 et 2)
      const Welz = p.Welz || p.Wely, wy = Math.min(p.Wply / p.Wely, 1.5), wz = Math.min(p.Wplz / Welz, 1.5), npl = NEd / NRd, lm = Math.max(lamy, lamz), lz4 = lamz ** 4;
      const uy = My / (chiLT * MyRk / ACIER.gM1), uz = Mz / (MzRk / ACIER.gM1);
      const bLT = 0.5 * aLT * lam0 ** 2 * uy * uz, cLT = 10 * aLT * lam0 ** 2 / (5 + lz4) * uy / Cmy, dLT = 2 * aLT * lam0 / (0.1 + lz4) * uy / Cmy * uz / Cmz, eLT = 1.7 * aLT * lam0 / (0.1 + lz4) * uy / Cmy;
      const Cyy = Math.max(1 + (wy - 1) * ((2 - 1.6 / wy * Cmy ** 2 * lm - 1.6 / wy * Cmy ** 2 * lm ** 2) * npl - bLT), p.Wely / p.Wply);
      const Cyz = Math.max(1 + (wz - 1) * ((2 - 14 * Cmz ** 2 * lm ** 2 / wz ** 5) * npl - cLT), 0.6 * Math.sqrt(wz / wy) * Welz / p.Wplz);
      const Czy = Math.max(1 + (wy - 1) * ((2 - 14 * Cmy ** 2 * lm ** 2 / wy ** 5) * npl - dLT), 0.6 * Math.sqrt(wy / wz) * p.Wely / p.Wply);
      const Czz = Math.max(1 + (wz - 1) * ((2 - 1.6 / wz * Cmz ** 2 * lm - 1.6 / wz * Cmz ** 2 * lm ** 2) * npl - eLT), Welz / p.Wplz);
      kyy /= Cyy; kyz *= 0.6 * Math.sqrt(wz / wy) / Cyz; kzy *= 0.6 * Math.sqrt(wy / wz) / Czy; kzz /= Czz; C = { wy, wz, Cyy, Cyz, Czy, Czz }; }
    const ny = NEd / (chy * NRd), nz = NEd / (chz * NRd);
    let r = Math.max(ny + kyy * my + kyz * mz, nz + kzy * my + kzz * mz), chT = null, rT = 0;
    if (Ntor < Math.min(Ncry, Ncrz)) {                                                          // AN 6.3.3 (5) : torsion déterminante
      chT = chi(Math.sqrt(R.NRk / Ntor), R.az).chi; const muT = (1 - NEd / Ntor) / (1 - chT * NEd / Ntor);
      rT = NEd / (chT * NRd) + kzy * muT / muz * my + kzz * muT / muz * mz; r = Math.max(r, rT); }
    return { r, pl: !!pl, Ncry, Ncrz, NcrT, NcrTF, lam0, chiLT, Cmy, Cmz, CmLT, kyy, kyz, kzy, kzz, C, chT, rT };
  }
  /* facteur de moment uniforme équivalent Cm du Tab. B.3 (NF EN 1993-1-1 Annexe B, corrigendum AC:2009 sur la dernière ligne)
     M : moments le long de la barre entre points maintenus (extrémités M[0] et M[n−1], intérieur : M_s = moment intérieur de plus
     grande valeur absolue ; stations supposées équidistantes pour reconnaître un diagramme linéaire). Type de charge inconnu : maximum des colonnes « charge répartie » et « charge concentrée ».
     Ossature à nœuds déplaçables dans le plan de flexion : Cm = 0,9 (note du Tab. B.3). */
  function cmB3(M, sway) {
    if (sway) return 0.9;
    const a = M[0], b = M[M.length - 1], Mh = Math.abs(a) >= Math.abs(b) ? a : b, Mo = Mh === a ? b : a;
    let Ms = 0; M.slice(1, -1).forEach((m) => { if (Math.abs(m) > Math.abs(Ms)) Ms = m; });
    if (Math.abs(Mh) < 1e-9 && Math.abs(Ms) < 1e-9) return 1;
    const psi = Math.abs(Mh) > 1e-9 ? Math.max(-1, Math.min(1, Mo / Mh)) : 1, n = M.length - 1, tol = 0.02 * Math.max(Math.abs(Mh), Math.abs(Ms));
    if (M.every((m, i) => Math.abs(m - (a + (b - a) * i / n)) <= tol)) return Math.max(0.4, 0.6 + 0.4 * psi);   // ligne 1 : diagramme linéaire
    if (Math.abs(Mh) >= Math.abs(Ms)) {                                                          // lignes 2 et 3 : αs = Ms/Mh
      const as = Ms / Mh; let cm;
      if (as >= 0) cm = 0.2 + 0.8 * as;
      else cm = psi >= 0 ? 0.1 - 0.8 * as : Math.max(0.1 * (1 - psi) - 0.8 * as, 0.2 * -psi - 0.8 * as);
      return Math.min(1, Math.max(0.4, cm));
    }
    const ah = Mh / Ms;                                                                         // lignes 4 et 5 : αh = Mh/Ms
    if (ah >= 0 || psi >= 0) return Math.min(1, Math.max(0.95 + 0.05 * ah, 0.90 + 0.10 * ah));
    return Math.min(1, Math.max(0.95 + 0.05 * ah * (1 + 2 * psi), 0.90 + 0.10 * ah * (1 + 2 * psi)));
  }
  /* vérification d'une section de barre : e = [N, Vy, Vz, T, My, Mz] (N > 0 traction), Lc = {y, z, lt} (m)
     résistance : N/N_Rd + My/My,Rd + Mz/Mz,Rd ≤ 1 (§6.2.1(7), prudent) ; stabilité : (6.61) et (6.62).
     Facteurs d'interaction selon NF EN 1993-1-1/NA (2013) 6.3.3 (5) : méthode de référence = méthode 1 (Annexe A) ;
     méthode 2 (Annexe B) admise pour les sections en I doublement symétriques, « toujours considérées comme sensibles à la
     torsion », sauf si Ncr,T est inférieur aux deux Ncr de flexion. Sections en I : Tab. B.2 (classe 3, prudent) :
     kyy = Cmy(1 + 0,6·λ̄y·ny), kzz idem, kyz = kzz, kzy = 1 − 0,05·λ̄z·nz/(CmLT − 0,25) ≥ 1 − 0,05·nz/(CmLT − 0,25) (3.89),
     Cmy, Cmz, CmLT du Tab. B.3 (cm = {y, z, lt}, calculés par verifier sur le diagramme de la barre ; à défaut 1,0, enveloppe – 3.90 ; avant : 0,9).
     Autres sections (tubes, U, cornières, plats) : Annexe A (3.90 ; avant : Tab. B.1, kzy = 0,8·kyy). */
  function verifSection(p, fy, R, e, Lc, cm) {
    const N = e[0], My = Math.abs(e[4]), Mz = Math.abs(e[5]), V = Math.hypot(e[1], e[2]);
    const rSec = Math.abs(N) / (R.NRk / ACIER.gM0) + My / (R.MyRk / ACIER.gM0) + Mz / (R.MzRk / ACIER.gM0), rV = V / (R.VRk / ACIER.gM0);
    const l1 = 93.9 * epsilon(fy), lamy = Lc.y / (p.iy / 100) / l1, lamz = Lc.z / ((p.iz || p.iy) / 100) / l1;
    let chiLT = 1, lamLT = 0;
    if (R.alt && My > EPS && p.Iz && p.It) { const mcr = Mcr(p, Lc.lt, 1, 0, 0); lamLT = Math.sqrt(R.MyRk / mcr); chiLT = lamLT <= 0.2 ? 1 : chi(lamLT, R.alt).chi; }
    const my = My / (chiLT * R.MyRk / ACIER.gM1), mz = Mz / (R.MzRk / ACIER.gM1);
    let rStab, chy = 1, chz = 1, methode = null, A = null;
    if (N < -EPS) { chy = chi(lamy, R.ay).chi; chz = chi(lamz, R.az).chi;
      const Ncry = Math.PI ** 2 * ACIER.E * p.Iy * 1e4 / (Lc.y * 1e3) ** 2 / 1e3, Ncrz = Math.PI ** 2 * ACIER.E * (p.Iz || p.Iy) * 1e4 / (Lc.z * 1e3) ** 2 / 1e3;
      const tor = torsion(p, Lc.lt || Lc.z, Ncry);
      if (R.k === "I" && tor.NcrT >= Math.min(Ncry, Ncrz)) { methode = "B";
        const ny = -N / (chy * R.NRk / ACIER.gM1), nz = -N / (chz * R.NRk / ACIER.gM1), Cmy = cm ? cm.y : 1, Cmz = cm ? cm.z : 1, CmLT = cm ? cm.lt : 1;
        const kyy = Cmy * (1 + 0.6 * Math.min(lamy, 1) * ny), kzz = Cmz * (1 + 0.6 * Math.min(lamz, 1) * nz);
        const kzy = Math.max(1 - 0.05 * Math.min(lamz, 1) / (CmLT - 0.25) * nz, 1 - 0.05 / (CmLT - 0.25) * nz);
        rStab = Math.max(ny + kyy * my + kzz * mz, nz + kzy * my + kzz * mz); }
      else { methode = "A"; A = annexeA(p, fy, R, -N, My, Mz, Lc, lamy, lamz, chy, chz, tor); rStab = A.r; } }
    else rStab = my + mz;
    return { rSec, rStab, rV, lamy, lamz, lamLT, chy, chz, chiLT, methode, A, cm: methode === "B" ? { y: cm ? cm.y : 1, z: cm ? cm.z : 1, lt: cm ? cm.lt : 1 } : null };
  }
  /* barre de contreventement bi-articulée : traction (N_pl,Rd) ou compression avec flambement sur i_min (cornière : i_v) */
  function verifBielle(p, fy, N, L, tendue) {
    const R = resist(p, fy, "compression"), imin = (p.iv || Math.min(p.iy, p.iz || p.iy)) / 100, el = L / imin, lam = el / (93.9 * epsilon(fy));
    if (tendue) return { r: Math.abs(N) / (R.NRk / ACIER.gM0), el, lam, chi: 1, NRd: R.NRk / ACIER.gM0, mode: "traction" };
    const c = chi(lam, R.az).chi, NbRd = c * R.NRk / ACIER.gM1;
    return { r: Math.max(N < 0 ? -N / NbRd : 0, Math.abs(N) / (R.NRk / ACIER.gM0)), el, lam, chi: c, NRd: N < 0 ? NbRd : R.NRk / ACIER.gM0, mode: N < 0 ? "compression (flambement)" : "traction" };
  }

  /* ---------- référentiels d'accès (valeurs contrôlées sur les textes, 3.51) ----------
     e85 : NF E 85-015 (juillet 2019) – escaliers et garde-corps des lieux de travail et installations industrielles (§1)
     iso : NF EN ISO 14122-2 / -3 (mars 2017) – moyens d'accès faisant partie intégrante d'une machine (NF E 85-015 §1 NOTE 2)
     kU : coefficient de résistance du garde-corps par le calcul – e85 §7.3.4 : élastique sous 1,2·F_ult, F_ult = γM1·1,5·F_min,ser (§7.3.2.2), γM1 = 1,15 à défaut → 2,07 (valeur retenue,
          comme Q1 depuis la 2.55 ; 1,8 avec γM1 = 1,0 de la NF EN 1993-1-1/NA, au choix) ; iso §8.2.2.2 : F_S = 1,75·F_U. kS : flèche ≤ 30 mm sous kS·F (e85 §7.3.4 : 1,2 ; iso §8.2.3 : 1) */
  const REFS = {
    e85: { n: "NF E 85-015", q: 2, qEsc: 2, recouv: 50, gLim: null, kU: 2.07, kS: 1.2, hMin: 1.0, hMax: 1.1, hVol: [900, 1000],
      blondel: "NF E 85-015 §5.2.1", rRecouv: "≥ 50 mm sans contremarche – NF E 85-015 §5.2.2, Code du travail R. 4216-12", rCh: "NF E 85-015 §5.1.2.1", rMarche: "NF E 85-015 §5.1.2.2", rGc: "NF E 85-015 §7.3.2 et §7.3.4" },
    iso: { n: "NF EN ISO 14122", q: 2, qEsc: 1.5, recouv: 10, gLim: [210, 310], kU: 1.75, kS: 1, hMin: 1.1, hMax: 9, hVol: [900, 1100],
      blondel: "NF EN ISO 14122-3 §5.1", rRecouv: "≥ 10 mm – NF EN ISO 14122-3 §5.3", rCh: "NF EN ISO 14122-2 §4.2.5 (palier) et -3 §4.2.1 (volées)", rMarche: "NF EN ISO 14122-3 §4.2.2", rGc: "NF EN ISO 14122-3 §8.2.2" },
  };
  const refDe = (D) => REFS[D.norme] || REFS.e85;

  /* ---------- escalier : formule de Blondel (600 ≤ g + 2h ≤ 660 mm – NF E 85-015 §5.2.1 ; NF EN ISO 14122-3 §5.1) ----------
     o.gLim = [210, 310] : giron imposé par la NF EN ISO 14122-3 §5.2
     H (m) à franchir ; o = { mode:'auto'|'n', n (nombre de hauteurs), g (giron imposé, mm) }
     la dernière hauteur arrive sur le palier : n hauteurs, n − 1 marches ; limon de pente h/g sur toute la hauteur (reculement n·g) */
  function blondel(H, o = {}) {
    const mk = (n, g) => { const h = H * 1000 / n, pas = g + 2 * h, alpha = Math.atan(h / g) * 180 / Math.PI, run = n * g / 1000;
      return { n, nMarches: Math.max(0, n - 1), h, g, pas, alpha, run, Ls: Math.hypot(run, H), okPas: pas >= 600 - 0.5 && pas <= 660 + 0.5 }; };
    /* giron automatique pour n hauteurs : au plus près de g + 2h = 630 mm, dans 600–660 mm et, si possible, pente de 30° à 38° ; arrondi à 5 mm */
    const gAuto = (n) => { const h = H * 1000 / n, t = (d) => Math.tan(d * Math.PI / 180), gl = o.gLim || [0, 1e9], lo = Math.max(600 - 2 * h, h / t(38), gl[0]), hi = Math.min(660 - 2 * h, h / t(30), gl[1]), g0 = 630 - 2 * h;
      if (lo <= hi) { let g = Math.round(Math.min(hi, Math.max(lo, g0)) / 5) * 5; if (g < lo) g += 5; if (g > hi) g -= 5; if (g < lo) g = Math.min(hi, Math.max(lo, g0)); return { g, score: Math.abs(g + 2 * h - 630) }; }
      const g = Math.min(gl[1], Math.max(150, gl[0], Math.round(Math.min(660 - 2 * h, Math.max(600 - 2 * h, g0)) / 5) * 5)), al = Math.atan(h / g) * 180 / Math.PI; return { g, score: 100 + Math.max(0, 30 - al, al - 38) + (h > 250 ? 1000 : 0) }; };
    if (o.mode === "n" && o.n >= 1) { const n = Math.round(o.n); return mk(n, o.g > 0 ? +o.g : gAuto(n).g); }
    let best = null; for (let n = Math.max(1, Math.ceil(H * 1000 / 250)); n <= Math.max(1, Math.ceil(H * 1000 / 140)); n++) { const c = gAuto(n); if (!best || c.score < best.score - 1e-9) best = { n, ...c }; }
    return mk(best.n, o.g > 0 ? +o.g : best.g);
  }

  /* ---------- géométrie ---------- */
  function geometrie(D) {
    const L = D.L, B = D.B, H = D.H, nI = Math.max(0, Math.round(D.nInt || 0));
    let xs = null;
    if (D.pos && D.pos.length === nI) { const p = D.pos.map(Number).slice().sort((a, b) => a - b); if (p.every((x, i) => isFinite(x) && x > 0.05 && x < L - 0.05 && (i === 0 || x - p[i - 1] > 0.05))) xs = [0, ...p, L]; }
    const posAuto = !xs; if (!xs) xs = [...Array(nI + 2)].map((_, k) => L * k / (nI + 1));
    const Bl = blondel(H, { ...(D.marches || {}), gLim: refDe(D).gLim });
    const esc = []; if (D.escG) esc.push({ id: "G", s: -1, x0: 0 }); if (D.escD) esc.push({ id: "D", s: 1, x0: L });
    return { L, B, H, xs, posAuto, baies: xs.slice(1).map((x, k) => x - xs[k]), Bl, esc };
  }
  const nAuto = (h, b) => Math.max(1, Math.round(h / b));                      // motifs superposés : diagonale au plus près de 45°
  const angle = (dv, dh) => Math.atan2(dv, dh) * 180 / Math.PI;

  /* ---------- modèle de barres ---------- */
  function modele(D, Gm, C) {                      // C : choix résolus { esc:'aucun'|'X'|'V', nE, trans, nT, long, nL }
    const N = [], B = [], idx = new Map(), { L, H, xs } = Gm, W = Gm.B, Bl = Gm.Bl;
    const nd = (x, y, z) => { const k = [x, y, z].map((v) => Math.round(v * 1e4)).join(","); if (!idx.has(k)) { idx.set(k, N.length); N.push({ x, y, z }); } return idx.get(k); };
    const bar = (a, b, p, grp, o = {}) => { const i = nd(...a), j = nd(...b); B.push({ i, j, p, grp, ...mec(p), L: Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]), A3: a, B3: b, ...o }); return B.length - 1; };
    const FILES = [["A", 0], ["B", W]], S = D.sec, appuis = {}, pieds = [];
    // niveaux des nœuds de poteaux (motifs de contreventement transversal et longitudinal)
    const brT = C.trans === "B", brL = C.long === "B", cvT = C.trans !== "aucun" && !brT, cvL = C.long !== "aucun" && !brL, vis = [];
    const lev = new Set([0, 1]); if (cvT) for (let j = 1; j < C.nT; j++) lev.add(j / C.nT); if (cvL) for (let j = 1; j < C.nL; j++) lev.add(j / C.nL);
    if (brT) lev.add(+(1 - C.aT / H).toFixed(6)); if (brL) lev.add(+(1 - C.aL / H).toFixed(6));
    const pts = (a, b, n, extra) => { const P = [...Array(n + 1)].map((_, s) => a + (b - a) * s / n); extra.forEach((x) => { if (x > a + 0.02 && x < b - 0.02 && P.every((q) => Math.abs(q - x) > 0.02)) P.push(x); }); return P.sort((u, v) => u - v); };
    const zs = [...lev].sort((a, b) => a - b).map((t) => +(t * H).toFixed(6));
    const baieCv = (k) => C.long !== "aucun" && k >= 0 && k < Gm.baies.length && (D.cvPot.baies !== "1" || k === 0);
    const tenuLong = cvL || Gm.esc.length > 0, kSway = D.pied === "enc" ? 1.2 : D.tete === "art" ? 1 : 2, kB = D.pied === "enc" ? 1.2 : 2;      // bracons : ossature à nœuds déplaçables
    // longerons
    FILES.forEach(([f, y]) => Gm.baies.forEach((lb, k) => { const ns = Math.min(4, Math.max(2, Math.ceil(lb / 1.5))), P = pts(xs[k], xs[k + 1], ns, brL && baieCv(k) ? [xs[k] + C.aL, xs[k + 1] - C.aL] : []);
      for (let s = 0; s < P.length - 1; s++) bar([P[s], y, H], [P[s + 1], y, H], S.long, "long", { file: f, baie: k, Lm: lb, mb: `LG-${f}`, Lc: { y: lb, z: lb, lt: lb } }); }));
    // traverses (une par file de poteaux)
    xs.forEach((x, k) => { const P = pts(0, W, 2, brT ? [C.aT, W - C.aT] : []); for (let s = 0; s < P.length - 1; s++) bar([x, P[s], H], [x, P[s + 1], H], S.trav, "trav", { ligne: k, Lm: W, mb: `TR-${k + 1}`, Lc: { y: W, z: W, lt: W } }); });
    // poteaux
    xs.forEach((x, k) => FILES.forEach(([f, y]) => {
      const LT = cvT ? H / C.nT : brT ? kB * H : kSway * H, LL = cvL && ((baieCv(k - 1) && k > 0) || (baieCv(k) && k < xs.length - 1)) ? H / C.nL : tenuLong ? H : brL ? kB * H : kSway * H;
      const swT = !cvT, swL = !(cvL && ((baieCv(k - 1) && k > 0) || (baieCv(k) && k < xs.length - 1))) && !tenuLong;   // nœuds déplaçables (Tab. B.3 : Cm = 0,9)
      const fort = D.orient === "long" ? { y: LL, z: LT, sw: { y: swL, z: swT } } : { y: LT, z: LL, sw: { y: swT, z: swL } };        // axe fort : résiste au balancement transversal (défaut) ou longitudinal
      for (let j = 0; j < zs.length - 1; j++) bar([x, y, zs[j]], [x, y, zs[j + 1]], S.pot, "pot", { file: f, ligne: k, Lm: H, mb: `P-${f}${k + 1}`, beta: D.orient === "long" ? 0 : 90, Lc: { ...fort, lt: H },
        rel: D.tete === "art" && j === zs.length - 2 ? [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 1, 1] : null });
      const n0 = nd(x, y, 0); appuis[n0] = D.pied === "enc" ? [1, 1, 1, 1, 1, 1] : [1, 1, 1, 0, 0, 0]; pieds.push({ n: n0, rep: `${f}${k + 1}`, type: "poteau", x, y });
    }));
    // contreventement des poteaux : transversal (dans chaque file de poteaux) et longitudinal (long-pans, travées choisies)
    const seg = (a, b, p, grp) => vis.push({ a, b, p, grp });                                          // segments à dessiner (croix : les deux diagonales)
    const motifs = (n, P0, P1, grp, type, extra) => { for (let j = 0; j < n; j++) { const z0 = H * j / n, z1 = H * (j + 1) / n, inv = j % 2 === 1;
        bar([...(inv ? P1 : P0), z0], [...(inv ? P0 : P1), z1], D.cvPot.sec, grp, { rel: BIELLE, tendue: type === "X", motif: type, ...extra });
        seg([...(inv ? P1 : P0), z0], [...(inv ? P0 : P1), z1], D.cvPot.sec, grp); if (type === "X") seg([...(inv ? P0 : P1), z0], [...(inv ? P1 : P0), z1], D.cvPot.sec, grp);
        if (j > 0) { bar([...P0, z0], [...P1, z0], D.cvPot.buton, "buton", { rel: BIELLE, ...extra }); seg([...P0, z0], [...P1, z0], D.cvPot.buton, "buton"); } } };
    const bracon = (a, b, grp, extra) => { bar(a, b, D.cvPot.sec, grp, { rel: BIELLE, motif: "B", ...extra }); seg(a, b, D.cvPot.sec, grp); };
    if (cvT) xs.forEach((x, k) => motifs(C.nT, [x, 0], [x, W], "cvT", C.trans, { ligne: k }));
    if (brT) xs.forEach((x, k) => { bracon([x, 0, H - C.aT], [x, C.aT, H], "cvT", { ligne: k }); bracon([x, W, H - C.aT], [x, W - C.aT, H], "cvT", { ligne: k }); });
    if (cvL) Gm.baies.forEach((lb, k) => { if (baieCv(k)) FILES.forEach(([f, y]) => motifs(C.nL, [xs[k], y], [xs[k + 1], y], "cvL", C.long, { baie: k, file: f })); });
    if (brL) Gm.baies.forEach((lb, k) => { if (baieCv(k)) FILES.forEach(([f, y]) => { bracon([xs[k], y, H - C.aL], [xs[k] + C.aL, y, H], "cvL", { baie: k, file: f }); bracon([xs[k + 1], y, H - C.aL], [xs[k + 1] - C.aL, y, H], "cvL", { baie: k, file: f }); }); });
    // volées d'escalier : 2 limons, marches (bielles), contreventement en sous-face (plan des limons)
    const volees = [];
    Gm.esc.forEach((e) => {
      const nm = C.nE, type = C.esc; let ns = type === "V" ? 2 * nm : type === "X" ? nm : 4; while (ns < 4) ns *= 2;
      const pas = type === "V" ? ns / (2 * nm) : type === "X" ? ns / nm : 0, P = (t, y) => [e.x0 + e.s * Bl.run * t, y, H * (1 - t)];
      const Lz = type === "aucun" ? Bl.Ls : Bl.Ls * pas / ns;
      FILES.forEach(([f, y]) => { for (let s = 0; s < ns; s++) bar(P(s / ns, y), P((s + 1) / ns, y), S.limon, "limon", { file: f, esc: e.id, Lm: Bl.Ls, mb: `LI-${e.id}${f}`, Lc: { y: Bl.Ls, z: Lz, lt: Lz },
          rel: s === 0 ? [0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, 0] : null });
        const n0 = nd(...P(1, y)); appuis[n0] = [1, 1, 1, 0, 0, 0]; pieds.push({ n: n0, rep: `E${e.id}-${f}`, type: "escalier", x: P(1, y)[0], y }); });
      for (let s = 1; s < ns; s++) bar(P(s / ns, 0), P(s / ns, W), D.secMarche || plat(30, 4), "marche", { rel: BIELLE, esc: e.id });
      if (type === "X") for (let m = 0; m < nm; m++) { const a = m * pas / ns, b = (m + 1) * pas / ns, inv = m % 2 === 1; bar(P(a, inv ? W : 0), P(b, inv ? 0 : W), D.cvEsc.sec, "cvE", { rel: BIELLE, tendue: true, motif: "X", esc: e.id });
        vis.push({ a: P(a, 0), b: P(b, W), p: D.cvEsc.sec, grp: "cvE", esc: e.id }, { a: P(a, W), b: P(b, 0), p: D.cvEsc.sec, grp: "cvE", esc: e.id }); }
      if (type === "V") for (let m = 0; m < nm; m++) { const a = 2 * m * pas / ns, c = (2 * m + 1) * pas / ns, b = (2 * m + 2) * pas / ns; bar(P(a, 0), P(c, W), D.cvEsc.sec, "cvE", { rel: BIELLE, motif: "V", esc: e.id }); bar(P(c, W), P(b, 0), D.cvEsc.sec, "cvE", { rel: BIELLE, motif: "V", esc: e.id });
        vis.push({ a: P(a, 0), b: P(c, W), p: D.cvEsc.sec, grp: "cvE", esc: e.id }, { a: P(c, W), b: P(b, 0), p: D.cvEsc.sec, grp: "cvE", esc: e.id }); }
      volees.push({ ...e, ns, nm: type === "aucun" ? 0 : nm, type, Lz, P });
    });
    return { N, B, appuis, pieds, zs, volees, nd, vis };
  }

  /* ---------- charges par cas : réparties {b, q:[qx,qy,qz]} (kN/m de barre, repère global) ---------- */
  function charges(D, Gm, M, loc) {
    const W = Gm.B, H = Gm.H, Bl = Gm.Bl, ch = D.ch, gc = D.gc, C = Object.fromEntries(CAS.map((c) => [c, []]));
    const add = (c, b, q) => { if (q.some((v) => Math.abs(v) > 1e-12)) C[c].push({ b, q }); }, qE = ch.qEsc ?? ch.q;                     // volées : charge propre (ISO 14122-3 §4.2.1 : 1,5 ou 5 kN/m²)
    const cosA = Bl.run / Bl.Ls, sinA = H / Bl.Ls, wGC = ch.qp * 2.0 * gc.phi * gc.h;                 // vent sur un garde-corps (kN/m), c_p = 2,0 sur l'aire pleine
    const mMarche = loc.marche.masse, gVol = Bl.nMarches * mMarche * g0 / 1000 / 2 / Bl.Ls;               // marches : par m de limon
    M.B.forEach((b, k) => {
      add("G", k, [0, 0, -b.p.m * g0 / 1000]);
      if (b.grp === "long") { const aGC = b.file === "A" ? gc.palA : gc.palB;
        add("G", k, [0, 0, -((loc.cail.masse * g0 / 1000 + ch.gDiv) * W / 2 + (aGC ? gc.g : 0))]);
        add("Q", k, [0, 0, -ch.q * W / 2]); add("QX", k, [0.1 * ch.q * W / 2, 0, 0]); add("QY", k, [0, 0.1 * ch.q * W / 2, 0]);
        const mt = [gc.palA, gc.palB].filter(Boolean).length * wGC * gc.h / 2 / W;                          // couple du vent sur les garde-corps (bras h/2) → ± vertical
        add("WY", k, [0, ch.qp * 2.0 * b.p.h / 1000 + (aGC ? wGC : 0), b.file === "A" ? mt : -mt]); }
      if (b.grp === "limon") { const aGC = b.file === "A" ? gc.volA : gc.volB;
        add("G", k, [0, 0, -(gVol + (aGC ? gc.g : 0))]);
        add("Q", k, [0, 0, -qE * W / 2 * cosA]); add("QX", k, [0.1 * qE * W / 2 * cosA, 0, 0]); add("QY", k, [0, 0.1 * qE * W / 2 * cosA, 0]);
        add("WY", k, [0, ch.qp * 2.0 * b.p.h / 1000 + (aGC ? wGC : 0), 0]);
        add("WX", k, [ch.qp * 2.0 * 0.4 * W / 2 * sinA, 0, 0]); }                                              // volée : aire pleine 40 % de B × H (marches, joues, limons)
      if (b.grp === "pot") { const dX = (D.orient === "long" ? b.p.b : b.p.h) / 1000, dY = (D.orient === "long" ? b.p.h : b.p.b) / 1000;   // largeur vue par le vent X / Y
        add("WX", k, [ch.qp * 2.0 * dX, 0, 0]); add("WY", k, [0, ch.qp * 2.0 * dY, 0]); }
      if (b.grp === "trav" && (b.ligne === 0 || b.ligne === Gm.xs.length - 1)) add("WX", k, [ch.qp * 2.0 * b.p.h / 1000, 0, 0]);
    });
    return C;
  }

  /* ---------- séisme (NF EN 1998-1 + AN) : méthode des forces latérales, une direction à la fois (3.57) ----------
     se = { on, ag (m/s²), S, TB, TC, TD, q, psi2, imp:'sol'|'plancher', zH, T1 (s, 0 = inconnue) }
     masse : G + ψ_E·Q, ψ_E = φ·ψ2 avec φ = 1 (§3.2.4, §4.2.4) ; période T par la méthode de Rayleigh sur la déformée sous le poids appliqué horizontalement ;
     au sol : S_d(T) du spectre de calcul (§3.2.2.5, β = 0,2), F_b = S_d(T)·m·λ avec λ = 1 (§4.3.3.2.2) ;
     sur un plancher : élément porté, S_a = α·S·[3·(1 + z/H)/(1 + (1 − T_a/T_1)²) − 0,5] ≥ α·S, F_a = S_a·W_a·γ_a/q_a, γ_a = 1 (§4.3.5.2, éq. 4.24 et 4.25) ;
     forces réparties au prorata des masses ; torsion accidentelle : δ = 1 + 0,6·x/L_e = 1,3 pour les files extrêmes, appliqué à tout l'ouvrage (§4.3.3.2.4) ;
     second ordre : θ = P_tot·d_r/(V_tot·h) = q·d_e/H par g (§4.4.2.2 éq. 4.28) ; amplification 1/(1 − θ) si 0,1 < θ ≤ 0,2 ;
     composante verticale (3.58) : prise en compte dès que a_vg > 0,25·g (§4.3.3.5.2(1) – en pratique la zone 5, Antilles), sur tout l'ouvrage (prudent : le texte ne
     l'impose qu'aux grandes portées et aux consoles) ; palier du spectre vertical de calcul 2,5·a_vg/q_v, q_v = min(q ; 1,5), S = 1 (§3.2.2.5(5) à (7)). */
  const DELTA_SIS = 1.3, NU_SIS = 0.4, DR_SIS = 0.010;
  function spectreSd(o, T) { const { ag, S, TB, TC, TD } = o, q = o.q || 1.5, b = 0.2 * ag;
    if (T <= TB) return ag * S * (2 / 3 + T / TB * (2.5 / q - 2 / 3));
    if (T <= TC) return ag * S * 2.5 / q;
    if (T <= TD) return Math.max(ag * S * 2.5 / q * TC / T, b);
    return Math.max(ag * S * 2.5 / q * TC * TD / (T * T), b); }
  function accSis(se, T) {                           // accélération de calcul (m/s²) appliquée aux masses
    if (se.imp !== "plancher") return { a: spectreSd(se, Math.max(T, se.TB)), palier: T < se.TB, txt: "S<sub>d</sub>(T)" };     // T < T_B : palier retenu (souplesse des attaches et des appuis non modélisée)
    const al = se.ag / g0, r = se.T1 > 0 ? T / se.T1 : 1, Sa = Math.max(al * se.S, al * se.S * (3 * (1 + (se.zH ?? 1)) / (1 + (1 - r) ** 2) - 0.5));
    return { a: Sa * g0 / (se.q || 1), Sa, r, txt: "S<sub>a</sub>·g·γ<sub>a</sub>/q<sub>a</sub>" }; }
  function seisme(D, Gm, M, Ch, base) {
    const se = D.seisme; if (!se || !se.on || !(se.ag > 0)) return null;
    const p2 = se.psi2 ?? 0.6, q = se.q || 1.5, ws = M.B.map(() => 0), Fs = new Float64Array(M.N.length);
    [["G", 1], ["Q", p2]].forEach(([c, k]) => Ch[c].forEach((r) => { ws[r.b] += -k * r.q[2]; }));
    M.B.forEach((b, k) => { Fs[b.i] += ws[k] * b.L / 2; Fs[b.j] += ws[k] * b.L / 2; });
    const Wt = Fs.reduce((a, b) => a + b, 0), tete = (n) => Math.abs(n.z - Gm.H) < 1e-6 && Gm.xs.some((x) => Math.abs(x - n.x) < 1e-6);
    const out = { psi2: p2, q, W: Wt, m: Wt / g0, imp: se.imp === "plancher" ? "plancher" : "sol", delta: DELTA_SIS };
    ["X", "Y"].forEach((ax, d) => {
      const u1 = Barres3D.resoudre({ ...base, reparties: M.B.map((b, k) => ({ b: k, q: [d === 0 ? ws[k] : 0, d === 1 ? ws[k] : 0, 0] })) }).U;       // poids appliqué horizontalement (1 g)
      let a = 0, b2 = 0, de1 = 0; M.N.forEach((n, i) => { const u = u1[6 * i + d]; a += Fs[i] * Math.abs(u); b2 += Fs[i] * u * u; if (tete(n)) de1 = Math.max(de1, Math.abs(u)); });
      const T = a > 0 ? 2 * Math.PI * Math.sqrt(b2 / (g0 * a)) : 0, ac = accSis(se, T), theta = q * de1 / Gm.H, amp = theta <= 0.1 ? 1 : 1 / (1 - Math.min(theta, 0.3)), k = ac.a / g0 * DELTA_SIS * amp;
      Ch["E" + ax] = M.B.map((b, i) => ({ b: i, q: [d === 0 ? ws[i] * k : 0, d === 1 ? ws[i] * k : 0, 0] })).filter((r) => Math.abs(r.q[d]) > 1e-12);
      out[ax] = { T, acc: ac.a, Sa: ac.Sa, rT: ac.r, palier: !!ac.palier, txt: ac.txt, Fb: ac.a * Wt / g0, F: k * Wt, theta, amp, de: de1 * k * 1000, dr: q * de1 * k * 1000, domaine: T <= Math.min(4 * se.TC, 2) }; });
    if (se.avg > 0.25 * g0) { const qv = Math.min(q, 1.5), av = 2.5 * se.avg / qv;
      Ch.EZ = M.B.map((b, i) => ({ b: i, q: [0, 0, -ws[i] * av / g0] })).filter((r) => Math.abs(r.q[2]) > 1e-12); out.Z = { acc: av, qv, avg: se.avg, F: av * Wt / g0 }; }
    return out;
  }

  /* ---------- combinaisons (NF EN 1990 §6.4.3.2 éq. 6.10, §6.5.3 + AN ; guide RAGE §4.2.2 et §4.2.7) ----------
     Q_h = 10 % de Q : accompagne Q (même coefficient), non cumulée avec le vent ; ψ0 : exploitation 0,7, vent 0,6 */
  function combinaisons(cumul, vent, sis) {
    const ELU = [], ELS = [], nom = (f) => Object.entries(f).filter(([, v]) => v).map(([k, v]) => `${Math.abs(v) === 1 ? (v < 0 ? "−" : "") : v.toLocaleString("fr-FR", { maximumFractionDigits: 2 }).replace("-", "−") + "·"}${k}`).join(" + ").replace(/\+ −/g, "− ");
    const p = (L, f) => L.push({ f, nom: nom(f) });
    p(ELU, { G: 1.35, Q: 1.5 }); p(ELS, { G: 1, Q: 1 });
    ["QX", "QY"].forEach((h) => [1, -1].forEach((s) => { p(ELU, { G: 1.35, Q: 1.5, [h]: 1.5 * s }); p(ELS, { G: 1, Q: 1, [h]: s }); }));
    if (vent) ["WX", "WY"].forEach((w) => [1, -1].forEach((s) => { p(ELU, { G: 1.35, [w]: 1.5 * s }); p(ELU, { G: 1, [w]: 1.5 * s }); p(ELS, { G: 1, [w]: s });
      if (cumul) { p(ELU, { G: 1.35, Q: 1.5, [w]: 0.9 * s }); p(ELU, { G: 1.35, Q: 1.05, [w]: 1.5 * s }); p(ELS, { G: 1, Q: 1, [w]: 0.6 * s }); p(ELS, { G: 1, Q: 0.7, [w]: s }); } }));
    // situation sismique : G + ψ2·Q + E (NF EN 1990 §6.4.3.4 éq. 6.12b) ; E = E_X « + » 0,3·E_Y et 0,3·E_X « + » E_Y (NF EN 1998-1 §4.3.3.5.1(3))
    //                      avec la composante verticale : E_X « + » 0,3·E_Y « + » 0,3·E_Z et permutations (§4.3.3.5.2(4))
    if (sis && !sis.Z) [[1, 0.3], [0.3, 1]].forEach(([a, b]) => [1, -1].forEach((sx) => [1, -1].forEach((sy) => { const f = { G: 1, Q: sis.psi2, EX: a * sx, EY: b * sy }; ELU.push({ f, nom: nom(f), sis: true }); })));
    if (sis && sis.Z) [[1, 0.3, 0.3], [0.3, 1, 0.3], [0.3, 0.3, 1]].forEach(([a, b, c]) => [1, -1].forEach((sx) => [1, -1].forEach((sy) => [1, -1].forEach((sz) => { const f = { G: 1, Q: sis.psi2, EX: a * sx, EY: b * sy, EZ: c * sz }; ELU.push({ f, nom: nom(f), sis: true }); }))));
    return { ELU, ELS };
  }

  /* ---------- vérifications locales : platelage, marches, garde-corps ---------- */
  function locaux(D, Gm) {
    const W = Gm.B, Lmm = W * 1000, ch = D.ch, E = ACIER.E, nb1 = 1000 / PAS, L = [], Bl = Gm.Bl;
    // platelage : barreaux porteurs transversaux, portée B entre longerons — NF EN ISO 14122-2 §4.2.5 (2 kN/m² ; 1,5 kN sur 200 × 200 mm ; flèche ≤ L/200 ; ≤ 4 mm entre panneaux chargé / voisin)
    // NF E 85-015 §5.1.2.1 (paliers) : 1 kN sur 100 × 100 mm – taux indicatif r100 sur 3 barreaux sans répartition par les traverses (règle de conception, non dimensionnant)
    const e85 = (D.norme || "e85") === "e85", Q1 = e85 ? 1.0 : 0, n1 = 100 / PAS;
    const calcCail = (por) => { const p = porteur(por), g = masseCaille(D.cail.maille, por) * g0 / 1000;
      const Mq = (1.35 * g + 1.5 * ch.q) * W * W / 8 * 1e6 / nb1, nQ = 200 / PAS, MQ = 1.5 * ch.Qc * 1e3 / 4 * (Lmm - 100) / nQ;       // N·mm par barreau
      const fq = 5 * (g + ch.q) / nb1 * Lmm ** 4 / (384 * E * p.I), fQ = ch.Qc * 1e3 / nQ * Lmm ** 3 / (48 * E * p.I);                  // (g + q) en N/mm par barreau ≡ kN/m² / nb1
      return { por, p, g, sq: Mq / p.W, sQ: MQ / p.W, fq, fQ, r: Math.max(Mq / p.W / FY_CAIL, MQ / p.W / FY_CAIL, fq / (Lmm / 200), fQ / Math.min(Lmm / 200, 4)) }; };
    let cail = D.cail.porteur && D.cail.porteur !== "auto" ? calcCail(D.cail.porteur) : null, auto = !cail;
    if (!cail) { for (const por of PORTEURS) { cail = calcCail(por); if (cail.r <= 1) break; } }
    cail.auto = auto; cail.masse = masseCaille(D.cail.maille, cail.por); cail.r100 = Q1 ? 1.5 * Q1 * 1e3 / 4 * (Lmm - 50) / n1 / cail.p.W / FY_CAIL : 0;
    const ref2 = refDe(D) === REFS.iso ? "NF EN ISO 14122-2 §4.2.5" : "NF E 85-014 §4.5 et §4.4.1.2";
    L.push({ n: `Platelage caillebotis ${MAILLES[D.cail.maille].n} – porteurs ${cail.por} : contrainte`, ref: `${ref2} · portée ${fmtN(Lmm, 0)} mm · max(1,35g + 1,5q réparti ; 1,5·Q<sub>k</sub> sur 200 × 200 mm, ${fmtN(200 / PAS, 0)} barreaux)`, val: fmtN(Math.max(cail.sq, cail.sQ), 0) + " MPa", lim: FY_CAIL + " MPa", r: Math.max(cail.sq, cail.sQ) / FY_CAIL });
    L.push({ n: "Platelage : flèche", ref: `${ref2} · f ≤ L/200 sous g + q ; ≤ min(L/200 ; 4 mm) sous Q<sub>k</sub> (dénivelé avec le panneau voisin)`, val: `${fmtN(cail.fq, 1)} / ${fmtN(cail.fQ, 1)} mm`, lim: `${fmtN(Lmm / 200, 1)} / ${fmtN(Math.min(Lmm / 200, 4), 1)} mm`, r: Math.max(cail.fq / (Lmm / 200), cail.fQ / Math.min(Lmm / 200, 4)) });
    // marches : modèle standard du catalogue (longueur entre limons, profondeur ≥ giron + recouvrement). La tenue à la charge de 1,5 kN sur 100 × 100 mm
    // au nez de marche (NF EN ISO 14122-3 ; NF E 85-015 §5.1.2.2 ; flèche ≤ L/300 et ≤ 6 mm) dépend du nez et de la répartition entre barreaux : justifiée par le fabricant
    const RF = refDe(D), mar = choisirMarche(D.cail.fab, D.cail.maille, Lmm, Bl.g, D.recouv ?? RF.recouv); mar.recouvMin = D.recouv ?? RF.recouv; mar.limon = limonMin(Bl.alpha, mar.prof, mar.d);
    mar.masse = masseCaille(D.cail.maille, mar.por) * Lmm / 1000 * mar.prof / 1000 * 1.15 + 2;      // + nez, joues, bordures
    // garde-corps industriel fixé à l'anglaise (sur le flanc du longeron / limon) — NF E 85-015 §7.3.2 ; NF EN ISO 14122-3 §8.2.2
    const gc = D.gc, fy = NUANCES[D.nuance][0], Rm = resist(gc.montant, fy, "flexion"), kU = gc.kU || RF.kU, kS = RF.kS;
    const bras = gc.h + gc.dFix, FU = gc.F * gc.e, MEd = kU * FU * bras, Wm = gc.montant.Wely, Im = gc.montant.Iy * 1e4;                  // montant fléchi autour de son axe fort, élastique
    const fl = kS * FU * 1e3 * (bras * 1000) ** 3 / (3 * E * Im), MRd = Wm * 1e-6 * fy * 1e3, Fb = MEd / gc.zb, FtRd = 0.9 * gc.fub * gc.As / 1.25 / 1000;
    const G = { FU, MEd, MRd, fl, Fb, FtRd, bras, kU };
    if ([gc.palA, gc.palB, gc.volA, gc.volB].some(Boolean)) {
      const refG = RF.rGc;
      L.push({ n: `Garde-corps : montant ${gc.montant.n} à l'anglaise (entraxe ${fmtN(gc.e, 2)} m)`, ref: `${refG} · M = ${fmtN(kU, 2)}·F·e·(h + d) = ${fmtN(kU, 2)} × ${fmtN(gc.F, 2)} × ${fmtN(gc.e, 2)} × ${fmtN(bras, 2)} ; résistance élastique W<sub>el</sub>·f<sub>y</sub>`, val: fmtN(MEd, 2) + " kN·m", lim: fmtN(MRd, 2) + " kN·m", r: MEd / MRd });
      L.push({ n: "Garde-corps : flèche en tête de montant sous F = " + fmtN(gc.F * 1000, 0) + " N/m × e", ref: `${refG} · f = ${kS === 1 ? "" : fmtN(kS, 1) + "·"}F·e·(h + d)³/(3·E·I) ≤ 30 mm (montant seul, support supposé rigide)`, val: fmtN(fl, 1) + " mm", lim: "30 mm", r: fl / 30 });
      L.push({ n: `Garde-corps : boulons de fixation à l'anglaise (2 × M${gc.d} cl. ${gc.cl}, entraxe ${fmtN(gc.zb * 1000, 0)} mm)`, ref: `NF EN 1993-1-8 Tab. 3.4 · F<sub>t,Ed</sub> = M/z ≤ F<sub>t,Rd</sub> = 0,9·f<sub>ub</sub>·A<sub>s</sub>/γ<sub>M2</sub> (levier non compté)`, val: fmtN(Fb, 1) + " kN", lim: fmtN(FtRd, 1) + " kN", r: Fb / FtRd });
      // lisse supérieure (4.08) : force F = 300·e CONCENTRÉE à mi-portée entre deux montants (NF E 85-015 §7.3.2.1 ; NF EN ISO 14122-3 §8.2.1, position 2), lisse sur deux appuis simples (prudent si elle est continue)
      if (gc.lisse) { const pl = gc.lisse, Wl = pl.Wely, Il = pl.Iy * 1e4, Ml = kU * FU * gc.e / 4, MlRd = Wl * 1e-6 * fy * 1e3, fll = kS * FU * 1e3 * (gc.e * 1000) ** 3 / (48 * E * Il), ft = fll + fl / 2;   // flèche au point chargé : lisse + F/2 sur chaque montant
        Object.assign(G, { Ml, MlRd, fll, flt: ft });
        L.push({ n: `Garde-corps : lisse supérieure ${pl.n} (portée ${fmtN(gc.e, 2)} m)`, ref: `${refG} · force concentrée à mi-portée, deux appuis simples : M = ${fmtN(kU, 2)}·F·e/4, F = ${fmtN(gc.F, 2)} × ${fmtN(gc.e, 2)} = ${fmtN(FU, 3)} kN ; résistance élastique W<sub>el</sub>·f<sub>y</sub>`, val: fmtN(Ml, 2) + " kN·m", lim: fmtN(MlRd, 2) + " kN·m", r: Ml / MlRd });
        L.push({ n: "Garde-corps : flèche au milieu de la lisse supérieure", ref: `${refG} · f = ${kS === 1 ? "" : fmtN(kS, 1) + "·"}F·e³/(48·E·I) + f<sub>montant</sub>/2 ≤ 30 mm (lisse ${fmtN(fll, 1)} mm + montants ${fmtN(fl / 2, 1)} mm)`, val: fmtN(ft, 1) + " mm", lim: "30 mm", r: ft / 30 }); } }
    return { lignes: L, cail, marche: mar, gc: G };
  }

  /* ---------- analyse : un calcul par cas, fréquences par la méthode de Rayleigh ---------- */
  function analyser(D, C) {
    const Gm = geometrie(D), loc = locaux(D, Gm), M = modele(D, Gm, C), Ch = charges(D, Gm, M, loc);
    const base = { noeuds: M.N, barres: M.B, appuis: M.appuis };
    const sis = seisme(D, Gm, M, Ch, base);
    const sol = {}; CAS.forEach((c) => { sol[c] = Ch[c].length ? Barres3D.resoudre({ ...base, reparties: Ch[c] }) : null; });
    // efforts par cas, barre et section (0, L/2, L)
    const EF = {}; CAS.forEach((c) => { EF[c] = sol[c] ? sol[c].elems.map((el) => [0, el.L / 2, el.L].map((s) => Barres3D.interne(el, s))) : null; });
    // masses nodales G + 20 % Q (guide RAGE §4.3.1.4) et fréquences : f = (1/2π)·√(g·ΣF·u / ΣF·u²), u = déformée sous F appliqué dans la direction du mode
    const F = new Float64Array(M.N.length), qm = M.B.map(() => 0);
    [["G", 1], ["Q", 0.2]].forEach(([c, k]) => Ch[c].forEach((r) => { qm[r.b] += -k * r.q[2]; }));
    M.B.forEach((b, k) => { F[b.i] += qm[k] * b.L / 2; F[b.j] += qm[k] * b.L / 2; });
    const ray = (u, sel) => { let a = 0, b = 0; M.N.forEach((n, i) => { if (sel && !sel(n, i)) return; a += F[i] * Math.abs(u(i)); b += F[i] * u(i) * u(i); }); return b > 0 ? Math.sqrt(g0 * a / b) / (2 * Math.PI) : Infinity; };
    const dir = (d) => { const s = Barres3D.resoudre({ ...base, reparties: M.B.map((b, k) => ({ b: k, q: [0, 0, 0].map((_, i) => (i === d ? qm[k] : 0)) })) }); return (i) => s.U[6 * i + d]; };
    const uz = (i) => (sol.G ? sol.G.U[6 * i + 2] : 0) + 0.2 * (sol.Q ? sol.Q.U[6 * i + 2] : 0), ux = dir(0), uy = dir(1);
    const palier = (n) => Math.abs(n.z - Gm.H) < 1e-6 && n.x > -1e-6 && n.x < Gm.L + 1e-6, volee = (n) => n.x < -1e-6 || n.x > Gm.L + 1e-6;
    const freq = { v: ray(uz), x: ray(ux), y: ray(uy), yPal: ray(uy, palier), yVol: Gm.esc.length ? ray(uy, volee) : Infinity, xPal: ray(ux, palier), vVol: Gm.esc.length ? ray(uz, volee) : Infinity, vPal: ray(uz, palier), masse: F.reduce((a, b) => a + b, 0) / g0 * 1000 };
    const umax = Math.max(...CAS.map((c) => (sol[c] ? Math.max(...sol[c].U.map(Math.abs)) : 0)));
    if (!(umax < 2)) throw new Error("Structure instable ou trop souple (déplacement > 2 m) : prévoir un contreventement ou des nœuds rigides.");
    return { D, C, Gm, M, Ch, sol, EF, loc, freq, sis, comb: combinaisons(D.ch.cumul, D.ch.qp > 0, sis) };
  }
  const somme = (A, f, get) => CAS.reduce((s, c) => (f[c] && A.sol[c] ? s + f[c] * get(c) : s), 0);
  const efforts = (A, c, b, st) => [0, 1, 2, 3, 4, 5].map((k) => somme(A, c.f, (cas) => A.EF[cas][b][st][k]));
  const depl = (A, c, n) => [0, 1, 2].map((k) => somme(A, c.f, (cas) => A.sol[cas].U[6 * n + k]));
  const reaction = (A, c, n) => [0, 1, 2, 3, 4, 5].map((k) => somme(A, c.f, (cas) => A.sol[cas].reactions[n][k]));

  /* ---------- vérifications ---------- */
  const LIB = { long: "Longerons du palier", trav: "Traverses", pot: "Poteaux", limon: "Limons d'escalier", cvE: "Contreventement des volées", cvT: "Contreventement transversal des poteaux", cvL: "Contreventement longitudinal des poteaux", buton: "Butons intermédiaires" };
  function verifier(A) {
    const { D, M, Gm, comb } = A, nu = D.nuance, lim = D.lim, L = [], Rc = new Map(), G = {};
    const res = (p, mode) => { const k = p.n + "|" + mode; if (!Rc.has(k)) Rc.set(k, resist(p, fyDe(nu, p), mode)); return Rc.get(k); };
    /* Cm du Tab. B.3 : diagramme des moments sur la barre entière (segments d'un même repère), si la longueur de flambement de l'axe
       est celle de la barre ; sinon 1,0 (enveloppe du tableau) ; nœuds déplaçables : 0,9 */
    const memb = new Map(); M.B.forEach((b, k) => { if (b.grp === "marche" || b.rel === BIELLE || !b.mb) return; const key = b.mb + "|" + (b.baie ?? ""); if (!memb.has(key)) memb.set(key, []); memb.get(key).push(k); });
    const cmCache = new Map();
    const cmDe = (k, c) => { const b = M.B[k], key = b.mb + "|" + (b.baie ?? ""), ks = memb.get(key); if (!ks) return null; const ck = key + "|" + c.nom; if (cmCache.has(ck)) return cmCache.get(ck);
      const Lm = b.Lm || ks.reduce((s, i) => s + M.B[i].L, 0), dia = (j) => { const m = []; ks.forEach((i, n) => [0, 1, 2].forEach((st) => { if (n > 0 && st === 0) return; m.push(efforts(A, c, i, st)[j]); })); return m; };
      const sw = (b.Lc && b.Lc.sw) || {}, plein = (L) => L != null && Math.abs(L - Lm) <= 0.01 * Lm;
      const r = { y: sw.y ? 0.9 : plein(b.Lc.y) ? cmB3(dia(4)) : 1, z: sw.z ? 0.9 : plein(b.Lc.z) ? cmB3(dia(5)) : 1, lt: plein(b.Lc.lt) ? cmB3(dia(4)) : 1 };
      cmCache.set(ck, r); return r; };
    M.B.forEach((b, k) => { if (b.grp === "marche") return; const g = G[b.grp] = G[b.grp] || { sec: { r: -1 }, stab: { r: -1 }, v: { r: -1 }, cv: { r: -1 }, p: b.p }, fy = fyDe(nu, b.p);
      if (b.rel === BIELLE) { comb.ELU.forEach((c) => { const N = efforts(A, c, k, 0)[0], v = verifBielle(b.p, fy, N, b.L, b.tendue); if (v.r > g.cv.r) g.cv = { ...v, N, c, b, k }; }); return; }
      const R = res(b.p, b.grp === "pot" ? "compression" : "flexion"); g.cl = R.cl;
      comb.ELU.forEach((c) => [0, 1, 2].forEach((st) => { const e = efforts(A, c, k, st), v = verifSection(b.p, fy, R, e, b.Lc, R.k === "I" ? cmDe(k, c) : null);
        if (v.rSec > g.sec.r) g.sec = { r: v.rSec, e, c, b, v }; if (v.rStab > g.stab.r) g.stab = { r: v.rStab, e, c, b, v }; if (v.rV > g.v.r) g.v = { r: v.rV, e, c, b, v }; })); });
    const ef = (e) => `N = ${fmtN(e[0], 1)} kN · M<sub>y</sub> = ${fmtN(e[4], 2)} · M<sub>z</sub> = ${fmtN(e[5], 2)} kN·m`;
    ["long", "trav", "pot", "limon"].forEach((k) => { const g = G[k]; if (!g) return; const p = g.p, fy = fyDe(nu, p), s = g.stab, Lc = s.b.Lc;
      L.push({ n: `${LIB[k]} ${escH(p.n)} : résistance de section`, ref: `NF EN 1993-1-1 §6.2.1(7) · classe ${g.cl}${g.cl === 4 ? " (classe 4 : hors domaine)" : ""} · f<sub>y</sub> = ${fy} MPa`, val: ef(g.sec.e), lim: "1,00", r: g.sec.r, comb: g.sec.c.nom, grp: k });
      L.push({ n: `${LIB[k]} : stabilité (flambement, déversement)`, ref: `§6.3.1, §6.3.2.2, §6.3.3 + ${s.v.methode === "A" ? `Annexe A (méthode 1, AN 6.3.3 (5) ; C<sub>mi,0</sub> pour ψ = 1, ${s.v.A && s.v.A.pl ? "classe 1-2 : C<sub>ij</sub> plastiques" : "propriétés élastiques"}${s.v.A && s.v.A.chT != null ? `, torsion déterminante : χ<sub>T</sub> = ${fmtN(s.v.A.chT, 2)}` : ""}${s.v.A && s.v.A.instable ? " – N<sub>Ed</sub> ≥ N<sub>cr</sub> : barre instable" : ""})` : s.v.methode === "B" ? `Annexe B (Tab. B.2, section en I, AN 6.3.3 (5) ; Tab. B.3 : C<sub>my</sub> = ${fmtN(s.v.cm.y, 2)}, C<sub>mz</sub> = ${fmtN(s.v.cm.z, 2)}, C<sub>mLT</sub> = ${fmtN(s.v.cm.lt, 2)})` : "flexion seule"} · L<sub>cr,y</sub> = ${fmtN(Lc.y, 2)} m (λ̄<sub>y</sub> = ${fmtN(s.v.lamy, 2)}, χ<sub>y</sub> = ${fmtN(s.v.chy, 2)}) · L<sub>cr,z</sub> = ${fmtN(Lc.z, 2)} m (λ̄<sub>z</sub> = ${fmtN(s.v.lamz, 2)}, χ<sub>z</sub> = ${fmtN(s.v.chz, 2)}) · λ̄<sub>LT</sub> = ${fmtN(s.v.lamLT, 2)}, χ<sub>LT</sub> = ${fmtN(s.v.chiLT, 2)}`, val: ef(s.e), lim: "1,00", r: s.r, comb: s.c.nom, grp: k });
      if (g.v.r > 0.5) L.push({ n: `${LIB[k]} : cisaillement`, ref: "§6.2.6 (V > 0,5·V<sub>pl,Rd</sub> : interaction M–V non traitée)", val: fmtN(Math.hypot(g.v.e[1], g.v.e[2]), 1) + " kN", lim: "V<sub>pl,Rd</sub>", r: g.v.r, comb: g.v.c.nom, grp: k }); });
    ["cvE", "cvT", "cvL", "buton"].forEach((k) => { const g = G[k]; if (!g || g.cv.r < 0) return; const v = g.cv;
      L.push({ n: `${LIB[k]} ${escH(g.p.n)}${v.b.motif ? ` (${v.b.motif === "1" ? "barre unique" : v.b.motif === "B" ? "bracons" : "motif en " + v.b.motif})` : ""} : ${v.mode}`, ref: `${v.mode === "traction" ? "§6.2.3 · N<sub>pl,Rd</sub>" + (v.b.tendue ? " · croix : seule la diagonale tendue est comptée" : "") : "§6.3.1 · χ = " + fmtN(v.chi, 2)} · longueur ${fmtN(v.b.L, 2)} m · élancement L/i<sub>min</sub> = ${fmtN(v.el, 0)}`, val: fmtN(v.b.tendue ? Math.abs(v.N) : v.N, 1) + " kN", lim: fmtN(v.NRd, 1) + " kN", r: v.r, comb: v.c.nom, grp: k, el: v.el, tendue: v.b.tendue }); });
    // flèches : longerons (par travée) et limons (par volée), flèche relative du nœud le plus déformé par rapport à la corde
    const fleche = (grp, cs, lat) => { let best = { r: -1 }; const mbs = new Map(); M.B.forEach((b) => { if (b.grp !== grp) return; const k = b.mb + "|" + (b.baie ?? ""); if (!mbs.has(k)) mbs.set(k, []); mbs.get(k).push(b); });
      mbs.forEach((bs) => { const a = bs[0].i, z = bs[bs.length - 1].j, Lm = bs[0].Lm, Pa = M.N[a], Pz = M.N[z], dx = Pz.x - Pa.x, dz = Pz.z - Pa.z, Lg = Math.hypot(dx, dz), nrm = [-dz / Lg, dx / Lg];
        cs.forEach((c) => { const ua = depl(A, c, a), uzz = depl(A, c, z); bs.slice(0, -1).forEach((b) => { const P = M.N[b.j], t = Math.hypot(P.x - Pa.x, P.z - Pa.z) / Lg, u = depl(A, c, b.j);
          const d = (lat ? Math.abs(u[1] - ua[1] - t * (uzz[1] - ua[1])) : Math.abs((u[0] - ua[0] - t * (uzz[0] - ua[0])) * nrm[0] + (u[2] - ua[2] - t * (uzz[2] - ua[2])) * nrm[1])) * 1000; if (d / Lm > best.r) best = { r: d / Lm, d, Lm, c }; }); }); });
      return best; };
    const cQ = [{ f: { Q: 1 }, nom: "Q seule" }];
    [["long", "Longerons"], ["limon", "Limons"]].forEach(([k, n]) => { if (!G[k]) return; const t = fleche(k, comb.ELS), q = fleche(k, cQ);
      L.push({ n: `${n} : flèche sous combinaisons ELS`, ref: `NF EN 1993-1-1/NA §7.2.1 ; guide RAGE §4.3.1.4 · L = ${fmtN(t.Lm, 2)} m · L/${lim.wL}`, val: fmtN(t.d, 1) + " mm", lim: fmtN(t.Lm * 1000 / lim.wL, 1) + " mm", r: t.d / (t.Lm * 1000 / lim.wL), comb: t.c.nom, grp: k });
      L.push({ n: `${n} : flèche sous exploitation seule`, ref: `${k === "limon" ? "NF E 85-015 §5.1.2.1 (limon L/300) ; " : ""}guide RAGE §4.3.1.4 · L/${lim.wQ}`, val: fmtN(q.d, 1) + " mm", lim: fmtN(q.Lm * 1000 / lim.wQ, 1) + " mm", r: q.d / (q.Lm * 1000 / lim.wQ), comb: "Q seule", grp: k });
      const y = fleche(k, comb.ELS, true); if (y.r > 0) L.push({ n: `${n} : flèche horizontale (transversale) entre ${k === "long" ? "files de poteaux" : "extrémités"}`, ref: `vent, 10 % de Q · platelage et marches non comptés comme diaphragme · L = ${fmtN(y.Lm, 2)} m · L/${lim.wL}`, val: fmtN(y.d, 1) + " mm", lim: fmtN(y.Lm * 1000 / lim.wL, 1) + " mm", r: y.d / (y.Lm * 1000 / lim.wL), comb: y.c.nom, grp: k, lat: true }); });
    // déplacements horizontaux du palier
    let dh = { d: 0, c: comb.ELS[0], ax: "X" }; M.N.forEach((n, i) => { if (Math.abs(n.z - Gm.H) > 1e-6 || !Gm.xs.some((x) => Math.abs(x - n.x) < 1e-6) || (Math.abs(n.y) > 1e-6 && Math.abs(n.y - Gm.B) > 1e-6)) return; comb.ELS.forEach((c) => { const u = depl(A, c, i); [0, 1].forEach((k) => { if (Math.abs(u[k]) * 1000 > dh.d) dh = { d: Math.abs(u[k]) * 1000, c, ax: k ? "Y" : "X" }; }); }); });
    L.push({ n: `Déplacement horizontal en tête des poteaux (${dh.ax === "Y" ? "transversal" : "longitudinal"})`, ref: `NF EN 1993-1-1/NA §7.2.2 ; guide RAGE §4.3.1.4 · H/${lim.hH}`, val: fmtN(dh.d, 1) + " mm", lim: fmtN(Gm.H * 1000 / lim.hH, 1) + " mm", r: dh.d / (Gm.H * 1000 / lim.hH), comb: dh.c.nom, grp: "dep" });
    // séisme : sensibilité au second ordre et limitation des dommages (NF EN 1998-1 §4.4.2.2, §4.4.3.2)
    if (A.sis) ["X", "Y"].forEach((ax) => { const e = A.sis[ax], sens = ax === "X" ? "longitudinal" : "transversal", qn = A.sis.imp === "plancher" ? "q<sub>a</sub>" : "q";
      L.push({ n: `Séisme ${sens} : sensibilité au second ordre θ`, ref: `NF EN 1998-1 §4.4.2.2 (4.28) : θ = P<sub>tot</sub>·d<sub>r</sub>/(V<sub>tot</sub>·h), d<sub>r</sub> = ${qn}·d<sub>e</sub> · T = ${fmtN(e.T, 2)} s · ${e.theta > 0.1 ? `efforts amplifiés par 1/(1 − θ) = ${fmtN(e.amp, 2)}` : "θ ≤ 0,10 : second ordre négligé"}`, val: fmtN(e.theta, 3), lim: "≤ 0,20 (au-delà : analyse au second ordre)", r: e.theta / 0.2, comb: "E" + ax, grp: "sis" + ax });
      L.push({ n: `Séisme ${sens} : limitation des dommages (déplacement en tête)`, ref: `NF EN 1998-1 §4.4.3.2 (4.33) : d<sub>r</sub>·ν ≤ 0,010·h, ν = ${fmtN(NU_SIS, 1)} (arrêté du 22/10/2010 modifié), d<sub>r</sub> = ${qn}·d<sub>e</sub> = ${fmtN(A.sis.q, 1)} × ${fmtN(e.de, 1)} mm (§4.3.4)`, val: fmtN(NU_SIS * e.dr, 1) + " mm", lim: fmtN(DR_SIS * Gm.H * 1000, 1) + " mm", r: NU_SIS * e.dr / (DR_SIS * Gm.H * 1000), comb: "E" + ax, grp: "sis" + ax }); });
    // fréquences propres (masses G + 20 % Q)
    const fr = A.freq, refF = "guide RAGE §4.3.1.4 (critère de confort, recommandé) · méthode de Rayleigh, masses G + 0,2·Q";
    if (lim.fv > 0) L.push({ n: "Fréquence propre verticale f<sub>v</sub>", ref: `${refF} · palier ${fmtN(fr.vPal, 1)} Hz${Gm.esc.length ? ` · volées ${fmtN(fr.vVol, 1)} Hz` : ""}`, val: fmtN(fr.v, 1) + " Hz", lim: "≥ " + fmtN(lim.fv, 1) + " Hz", r: lim.fv / fr.v, grp: "fv" });
    if (lim.fh > 0) { L.push({ n: "Fréquence propre transversale f<sub>h,Y</sub>", ref: `${refF} · palier ${fmtN(fr.yPal, 1)} Hz${Gm.esc.length ? ` · volées ${fmtN(fr.yVol, 1)} Hz` : ""}`, val: fmtN(Math.min(fr.y, fr.yPal, fr.yVol), 1) + " Hz", lim: "≥ " + fmtN(lim.fh, 1) + " Hz", r: lim.fh / Math.min(fr.y, fr.yPal, fr.yVol), grp: "fy" });
      L.push({ n: "Fréquence propre longitudinale f<sub>h,X</sub>", ref: refF, val: fmtN(fr.x, 1) + " Hz", lim: "≥ " + fmtN(lim.fh, 1) + " Hz", r: lim.fh / fr.x, grp: "fx" }); }
    A.loc.lignes.forEach((l) => L.push({ ...l, grp: "loc" }));
    // descente de charges : réactions par cas et enveloppes ELU (efforts de l'ouvrage sur l'appui : V > 0 compression, H = −réaction)
    const fond = comb.ELU.filter((c) => !c.sis), sisC = comb.ELU.filter((c) => c.sis);                     // enveloppes distinctes : combinaisons fondamentales, situation sismique
    const envDe = (p, Lc) => { const env = { Vmax: -Infinity, Vmin: Infinity, Hx: 0, Hy: 0, Mmax: 0 };
      Lc.forEach((c) => { const R = reaction(A, c, p.n), M2 = Math.hypot(R[3], R[4]); if (R[2] > env.Vmax) { env.Vmax = R[2]; env.cVmax = c; } if (R[2] < env.Vmin) { env.Vmin = R[2]; env.cVmin = c; env.RVmin = R; }
        if (Math.abs(R[0]) > Math.abs(env.Hx)) { env.Hx = -R[0]; env.cHx = c; } if (Math.abs(R[1]) > Math.abs(env.Hy)) { env.Hy = -R[1]; env.cHy = c; } if (M2 > env.Mmax) { env.Mmax = M2; env.cM = c; } });
      return env; };
    const ddc = M.pieds.map((p) => ({ ...p, cas: CAS.filter((c) => A.sol[c]).map((c) => ({ c, R: A.sol[c].reactions[p.n] })), env: envDe(p, fond), envS: sisC.length ? envDe(p, sisC) : null }));
    // ouvrage symétrique par rapport à son axe, croix modélisées par une seule diagonale : l'enveloppe est commune aux deux pieds (files A et B) d'une même ligne
    ddc.forEach((p) => { const q = ddc.find((o) => o !== p && o.type === p.type && Math.abs(o.x - p.x) < 1e-6); if (!q || q.sym) return;
      ["env", "envS"].forEach((kE) => { if (!p[kE]) return; const a = p[kE], b = q[kE], big = (k, c) => (Math.abs(b[k]) > Math.abs(a[k]) ? [Math.abs(b[k]), b[c]] : [Math.abs(a[k]), a[c]]);
        const e = { Vmax: Math.max(a.Vmax, b.Vmax), cVmax: a.Vmax >= b.Vmax ? a.cVmax : b.cVmax, Vmin: Math.min(a.Vmin, b.Vmin), cVmin: a.Vmin <= b.Vmin ? a.cVmin : b.cVmin, RVmin: a.Vmin <= b.Vmin ? a.RVmin : b.RVmin };
        [e.Hx, e.cHx] = big("Hx", "cHx"); [e.Hy, e.cHy] = big("Hy", "cHy"); [e.Mmax, e.cM] = big("Mmax", "cM"); p[kE] = e; q[kE] = { ...e }; });
      p.sym = q.sym = true; });
    const gov = L.reduce((a, l) => (l.r > a.r ? l : a), { r: -1 }); L.forEach((l) => { l.gov = l === gov; });
    return { lignes: L, G, gov, ddc, dh };
  }

  /* ---------- étude : résolution des choix « auto » de contreventement (élancement / stabilité, fréquence, déplacement) ---------- */
  function etudier(D) {
    const Gm = geometrie(D), W = Gm.B, H = Gm.H, Bl = Gm.Bl, cE = D.cvEsc, cP = D.cvPot;
    const C = { esc: Gm.esc.length ? (cE.type === "auto" ? "aucun" : cE.type) : "aucun", trans: cP.trans === "auto" ? "aucun" : cP.trans, long: cP.long === "auto" ? "aucun" : cP.long };
    const nMotifs = () => { C.nE = cE.n > 0 ? Math.round(cE.n) : C.esc === "V" ? Math.max(1, Math.round(Bl.Ls / (2 * W))) : nAuto(Bl.Ls, W);
      C.nT = cP.nT > 0 ? Math.round(cP.nT) : nAuto(H, W); C.nL = cP.nL > 0 ? Math.round(cP.nL) : nAuto(H, Math.min(...Gm.baies));
      // bracons à 45° : a = longueur horizontale = hauteur sous le palier ; auto = min(H/3 ; plus petite travée/4), entre 0,30 et 1,00 m
      const bMin = Math.min(...Gm.baies), a0 = cP.aB > 0 ? cP.aB : Math.min(1, Math.max(0.3, Math.round(Math.min(H / 3, bMin / 4) * 20) / 20));
      C.aL = Math.min(a0, 0.45 * bMin, 0.6 * H); C.aT = Math.min(a0, W / 2, 0.6 * H); };
    const motifsAuto = [], essai = () => { nMotifs(); try { const A = analyser(D, { ...C }); return { A, V: verifier(A) }; } catch (e) { return { err: e }; } };
    let R = essai();
    for (let it = 0; it < 3; it++) {
      const ko = (...g) => R.err || R.V.lignes.some((l) => g.includes(l.grp) && l.r > 1); let chg = false;
      if (cE.type === "auto" && C.esc === "aucun" && Gm.esc.length && (R.err || ko("limon") || (D.lim.fh > 0 && R.A.freq.yVol < D.lim.fh))) { C.esc = "X"; chg = true; motifsAuto.push("volées : croix (stabilité des limons ou fréquence transversale insuffisante sans contreventement)"); }
      else if (cP.trans === "auto" && C.trans === "aucun" && (R.err || ko("pot", "trav", "fy") || (R.V.dh.ax === "Y" && ko("dep")) || ko("sisY"))) { C.trans = "X"; chg = true; motifsAuto.push("poteaux, sens transversal : croix (stabilité, fréquence ou déplacement insuffisant sans contreventement)"); }
      else if (cP.long === "auto" && C.long === "aucun" && (R.err || ko("pot", "fx") || (R.V.dh.ax === "X" && ko("dep")) || ko("sisX"))) { const plate = angle(H / C.nL, Math.max(...Gm.baies)) < 30 && genre(cP.sec) !== "plat"; C.long = plate ? "B" : "X"; chg = true;
        motifsAuto.push(`poteaux, sens longitudinal : ${plate ? "bracons (travée trop longue pour une croix : diagonale à moins de 30°)" : "croix"} (stabilité, fréquence ou déplacement insuffisant sans contreventement)`); }
      if (!chg) break; R = essai();
    }
    if (R.err) throw R.err;
    R.A.motifsAuto = motifsAuto; R.regles = regles(R.A, R.V); R.nomen = nomenclature(R.A); R.asm = assemblages(R.A);
    return R;
  }

  /* ---------- règles de conception et alertes ---------- */
  function regles(A, V) {
    const { D, Gm, C, M } = A, Bl = Gm.Bl, R = [], ok = (c, t) => R.push({ c: c ? "ok" : "warn", t }), info = (t) => R.push({ c: "info", t }), f = fmtN, W = Gm.B, H = Gm.H, gc = D.gc;
    const RF = refDe(D), iso = RF === REFS.iso, nb = Gm.esc.length;
    { const g = {}; M.B.forEach((b) => { if (b.grp !== "marche" && b.rel !== BIELLE) { const k = genre(b.p); if (k === "U" || k === "L") g[b.p.n] = k; } });
      const n = Object.keys(g); if (n.length) info(`Flexion composée des barres non en I (${n.map(escH).join(", ")}) : facteurs d'interaction de l'Annexe A (méthode 1), méthode de référence de la NF EN 1993-1-1/NA 6.3.3 (5). Le §6.3.3 (1) vise les sections doublement symétriques : pour les U et les cornières, application étendue avec le flambement par flexion-torsion (N<sub>cr,TF</sub>, centre de cisaillement par la formule des parois minces) – <b>à vérifier</b> (charges supposées passer par le centre de cisaillement ; sinon §6.3.4 ou analyse au second ordre).`); }
    info(`Référentiel d'accès : <b>${iso ? "NF EN ISO 14122-2 / -3 (mars 2017)" : "NF E 85-014 (juillet 2023, passerelles et plates-formes) et NF E 85-015 (juillet 2019, escaliers et garde-corps)"}</b> – ${iso ? "moyen d'accès faisant partie intégrante d'une machine" : "lieux de travail et installations industrielles (§1) ; pour un accès faisant partie intégrante d'une machine : NF EN ISO 14122 (§1 NOTE 2 des deux normes)"}. Valeurs contrôlées sur le texte.`);
    if (nb) {
      ok(Bl.okPas, `Formule de Blondel : g + 2h = ${f(Bl.g, 0)} + 2 × ${f(Bl.h, 1)} = <b>${f(Bl.pas, 0)} mm</b> (600 à 660 mm – ${RF.blondel}).`);
      ok(Bl.alpha > 20 && Bl.alpha <= 45, `Pente de la volée : ${f(Bl.alpha, 1)}° (escalier : plus de 20° et jusqu'à 45° – NF EN ISO 14122-1 §3 ; recommandé 30° à 38° – §6.4 ; NF E 85-013 §5.2.2 Fig. 1 : mêmes plages, recommandée étendue à 25°–38° pour l'ergonomie, échelle à marches de 45° à 75° au-delà)${Bl.alpha >= 30 && Bl.alpha <= 38 ? "" : Bl.alpha >= 25 && Bl.alpha < 30 ? " – dans la plage étendue de la NF E 85-013" : Bl.alpha > 20 && Bl.alpha <= 45 ? " – hors plage recommandée" : ""}.`);
      if (iso) ok(Bl.g >= 210 && Bl.g <= 310, `Giron g = ${f(Bl.g, 0)} mm (210 à 310 mm – NF EN ISO 14122-3 §5.2) ; hauteur de marche h = ${f(Bl.h, 1)} mm constante (§5.4) ; ${Bl.n} hauteurs, ${Bl.nMarches} marche${Bl.nMarches > 1 ? "s" : ""} + palier.`);
      else info(`Hauteur de marche h = ${f(Bl.h, 1)} mm constante (NF E 85-015 §5.2.3), giron g = ${f(Bl.g, 0)} mm ; ${Bl.n} hauteurs, ${Bl.nMarches} marche${Bl.nMarches > 1 ? "s" : ""} + palier ; marche haute au niveau du palier (§5.2.4).`);
      if (iso) ok(H <= 4.0001, H <= 3 ? `Hauteur de volée ${f(H, 2)} m ≤ 3 m (NF EN ISO 14122-3 §5.9).` : H <= 4 ? `Hauteur de volée ${f(H, 2)} m : admis jusqu'à 4 m pour une volée droite unique ; 3 m par volée s'il y en a plusieurs (NF EN ISO 14122-3 §5.9).` : `Hauteur de volée ${f(H, 2)} m > 4 m : palier intermédiaire obligatoire (NF EN ISO 14122-3 §5.9), hors domaine de l'outil.`);
      else ok(Bl.nMarches <= 25, `Volée de ${Bl.nMarches} marche${Bl.nMarches > 1 ? "s" : ""} (limite : hauteur de 25 marches – NF E 85-015 §5.2.8)${Bl.nMarches > 25 ? " : palier intermédiaire obligatoire, hors domaine de l'outil" : ""}.`);
      const m = A.loc.marche, rec = m.prof - Bl.g;
      ok(m.std, m.std ? `Marche standard JK Technic ${m.L} × ${m.prof} mm (${D.cail.fab === "presse" ? "pressée" : "électroforgée"}, maille ${MAILLES[D.cail.maille].n}, porteurs ${m.por}), perçage des joues d = ${m.d ?? "—"} mm.${m.exact ? "" : ` Longueur standard supérieure à la largeur saisie (${f(W * 1000, 0)} mm) : ajuster la largeur ou commander sur mesure.`}` : `Pas de marche standard JK Technic pour ${f(W * 1000, 0)} × ${m.prof} mm en maille ${MAILLES[D.cail.maille].n} (${D.cail.fab === "presse" ? "pressé" : "électroforgé"}) : marche sur mesure, porteurs ${m.por} (à confirmer par le fournisseur) – ou réduire le giron.`);
      { const hu = limonUtile(D.sec.limon), lm = m.limon, pl = D.sec.limon.f === "PLAT";
        ok(hu >= lm.rec - 2, `Limon ${escH(D.sec.limon.n)} : hauteur ${pl ? "" : "droite de l'âme "}${f(hu, 0)} mm pour une marche de ${m.prof} mm à ${f(Bl.alpha, 1)}° – minimum ${f(lm.rec, 0)} mm pour que la joue (hauteur 70 mm, fiche JK Technic) porte entièrement sur le limon : ${m.prof}·sin α + 70·cos α${hu < lm.trous ? ` ; inférieure aux ${f(lm.trous, 0)} mm nécessaires aux deux boulons et à leurs pinces : fixation impossible` : ""}.`); }
      ok(rec >= m.recouvMin - 0.5, `Recouvrement des marches : ${f(rec, 0)} mm (${RF.rRecouv}) – marches en caillebotis, sans contremarche.`);
      info(`Marches : 1,5 kN sur 100 × 100 mm au bord du nez${W >= 1.2 ? " (deux charges espacées de 600 mm : emmarchement ≥ 1 200 mm)" : ""}, flèche ≤ 1/300 de la portée${iso ? " et ≤ 6 mm" : ""} (${RF.rMarche}) : tenue justifiée par le fabricant (fiche technique à joindre), non recalculée ici.`);
      ok(Gm.L >= Math.max(0.8, W) - 1e-6, `Palier d'arrivée : longueur ${f(Gm.L, 2)} m (≥ largeur de l'escalier et ≥ 0,80 m – ${iso ? "NF EN ISO 14122-3 §5.9" : "NF E 85-015 §5.2.8"}).`);
      if (iso) ok(D.ch.qEsc == null || D.ch.qEsc >= 1.5 - 1e-9, `Charge sur les volées : ${f(D.ch.qEsc ?? D.ch.q, 2)} kN/m² (NF EN ISO 14122-3 §4.2.1 : 1,5 kN/m² pour un faible trafic sans charge ; <b>5 kN/m²</b> pour un passage avec charge ou intensif).`);
      else ok((D.ch.qEsc ?? D.ch.q) >= 1.5 - 1e-9 && D.ch.q >= 1.5 - 1e-9, `Charges sur les volées et le palier : ${f(D.ch.qEsc ?? D.ch.q, 2)} et ${f(D.ch.q, 2)} kN/m² (NF E 85-015 §5.1.2.1 : 2 kN/m² ; 1,5 kN/m² si accès occasionnel et une seule personne de front) ; charges à convenir entre client et fournisseur (§5.1.2).`);
    }
    ok(W >= 0.8 - 1e-9, W >= 0.8 - 1e-9 ? `Largeur de passage ${f(W * 1000, 0)} mm ≥ 800 mm (${iso ? "NF EN ISO 14122-2 §4.2.2 et -3 §5.8 ; 1 000 mm si plusieurs personnes simultanément" : `accès principal – NF E 85-014 §4.3 Tab. 1 ; escalier – NF E 85-015 §5.2.7${W < 0.9 - 1e-9 ? " ; <b>900 mm si l'accès sert à l'évacuation</b>" : ""}${W < 1 - 1e-9 ? " ; 1 000 mm recommandé si plusieurs personnes l'empruntent souvent en même temps" : ""}`}).` : `Largeur de passage ${f(W * 1000, 0)} mm < 800 mm : ${iso ? "admis jusqu'à 600 mm seulement pour un usage occasionnel (moins de 30 jours/an et de 2 h/jour) ou par contrainte de la machine (NF EN ISO 14122-2 §4.2.2, -3 §5.8)" : "admis jusqu'à 600 mm seulement pour un accès secondaire, ou si l'environnement l'impose et que l'évaluation du risque le justifie (NF E 85-014 §4.3 Tab. 1 ; NF E 85-015 §5.2.7)"}${W < 0.6 ? " – inférieure à 600 mm : non admis" : ""}.`);
    info(`Platelage ouvert : une sphère de 35 mm ne doit pas passer (maille ${MAILLES[D.cail.maille].n} : conforme) ; au-dessus d'un poste de travail, sphère de 20 mm : ${D.cail.maille === "30x19" ? "maille 30 × 19 conforme" : "prévoir la maille 30 × 19"}${iso ? "" : ", ouvertures de 100 mm de long au plus"} (${iso ? "NF EN ISO 14122-2 §4.2.4.5.1" : "NF E 85-014 §4.4.1.6"}).`);
    if (!iso) info("Palier (NF E 85-014) : hauteur libre au-dessus du platelage ≥ 2 100 mm, 1 900 mm admis pour un usage occasionnel ou sur moins de 1 m de parcours (§4.3 k) ; entre panneaux de platelage voisins, dénivelé &lt; 4 mm et jeu &lt; 20 mm (§4.4.1.2) ; surface antidérapante durable (§4.1 d) ; panneaux démontables fixés et contrôlables (§4.4.1.1) ; charges à convenir entre fournisseur et client, 2 kN/m² et 1,5 kN sur 200 × 200 mm au minimum (§4.5).");
    if (!iso && A.loc.cail.r100 > 0) ok(A.loc.cail.r100 <= 1, `Platelage sous 1 kN sur 100 × 100 mm (NF E 85-015 §5.1.2.1) : taux ${f(A.loc.cail.r100 * 100, 0)} % sur 3 barreaux ${A.loc.cail.por} sans répartition par les traverses${A.loc.cail.r100 > 1 ? " – à justifier par les tables du fabricant (répartition entre barreaux) ou passer à des porteurs plus forts" : ""} ; le platelage est dimensionné sur 1,5 kN sur 200 × 200 mm (NF E 85-014 §4.5).`);
    // garde-corps
    const cotes = [["palier côté A", gc.palA], ["palier côté B", gc.palB]].concat(nb ? [["volées côté A", gc.volA], ["volées côté B", gc.volB]] : []), sans = cotes.filter((c) => !c[1]).map((c) => c[0]);
    if (!iso && H < 0.5 - 1e-9 && sans.length) info(`Hauteur de chute ${f(H, 2)} m < 0,50 m : garde-corps à prévoir pour protéger un poste de travail ; pour une zone de circulation, solution à définir par l'évaluation des risques (NF E 85-014 §4.4.2) – sans garde-corps : ${sans.join(", ")}.`);
    if (H > 0.5 - (iso ? 0 : 1e-9)) ok(!sans.length, sans.length ? `Hauteur de chute ${f(H, 2)} m ${iso ? ">" : "≥"} 0,50 m : garde-corps requis sur tous les côtés exposés – absent : ${sans.join(", ")} (admis seulement contre une paroi ou une structure à moins de ${iso ? "180 mm du palier, 120 mm du limon – NF EN ISO 14122-3 §7.1.1, §7.1.2, §7.2.1.1" : "180 mm du palier, 200 mm du limon – NF E 85-014 §4.4.2, NF E 85-015 §7.1.1, §7.2.2"}).` : `Garde-corps sur tous les côtés (hauteur de chute ${f(H, 2)} m ${iso ? ">" : "≥"} 0,50 m – ${iso ? "NF EN ISO 14122-3 §7.1.1" : "NF E 85-014 §4.4.2, NF E 85-015 §7.1.1"}).`);
    if (cotes.some((c) => c[1])) { ok(gc.h >= RF.hMin - 1e-6 && gc.h <= RF.hMax + 1e-6, `Garde-corps du palier : lisse supérieure à ${f(gc.h * 1000, 0)} mm (${iso ? "≥ 1 100 mm – NF EN ISO 14122-3 §7.1.3" : "1 000 à 1 100 mm – NF E 85-015 §7.1.3"}), lisse intermédiaire (vides ≤ 500 mm), plinthe ≥ 100 mm à 12 mm au plus du plancher (${iso ? "§7.1.4, §7.1.6" : "§7.1.4, §7.1.5"}) ; sur les volées, main courante entre ${RF.hVol[0]} et ${RF.hVol[1].toLocaleString("fr-FR")} mm au-dessus du nez de marche (${iso ? "§7.2.1.4 ; deux mains courantes – §7.2.1.3" : "§7.2.3 ; deux mains courantes si largeur ≥ 1 200 mm – §7.2.1"}).`);
      ok(gc.e <= 1.5 + 1e-6, `Montants de garde-corps : entraxe ${f(gc.e, 2)} m (≤ 1,50 m conseillé – ${iso ? "NF EN ISO 14122-3 §7.1.7" : "NF E 85-015 §7.1.6"}), fixation à l'anglaise par 2 boulons sur le flanc du longeron / limon : la torsion apportée au longeron (M = ${f(A.loc.gc.MEd, 2)} kN·m par montant à l'ELU) est à reprendre par les traverses et les marches.`);
      if (!iso && D.ch.qp > 0) info("Vent sur garde-corps : la NF E 85-015 (§1, §7.1.5) ne couvre pas les garde-corps à prise au vent importante (panneau plein, tôle perforée) : justification selon la NF EN 1991-1-4 ; ici c<sub>p</sub> = 2,0 sur l'aire pleine (guide RAGE §4.2.4)."); }
    if (!gc.bout && (!D.escG || !D.escD) && H > 0.5) ok(false, `Extrémité${!D.escG && !D.escD ? "s" : ""} du palier sans escalier : fermer par un garde-corps ou un portillon à fermeture automatique (case « extrémités fermées »), sauf accès à un autre ouvrage.`);
    // contreventements
    (A.motifsAuto || []).forEach((t) => info("Contreventement automatique – " + t + "."));
    const el = (grp, lib) => V.lignes.filter((l) => l.grp === grp && l.el).forEach((l) => ok(l.el <= (l.tendue ? 300 : 200), `${lib} : élancement L/i<sub>min</sub> = ${f(l.el, 0)} (recommandé ≤ ${l.tendue ? "300 pour une diagonale tendue" : "200 pour une barre comprimée"}).`));
    const elT = (grp, lib) => V.lignes.filter((l) => l.grp === grp && l.el).forEach((l) => { if (!l.tendue) ok(l.el <= 200, `${lib} : élancement L/i<sub>min</sub> = ${f(l.el, 0)} (recommandé ≤ 200 pour une barre comprimée).`); else if (l.el > 300) info(`${lib} : diagonales tendues très élancées (L/i<sub>min</sub> = ${f(l.el, 0)}) – sans incidence sur la résistance en traction ; prévoir un boulon au croisement des deux plats et un montage tendu.`); });
    if (C.esc !== "aucun") { const v = M.volees[0], a = C.esc === "X" ? angle(W, Bl.Ls / C.nE) : angle(W, Bl.Ls / (2 * C.nE));
      ok(a >= 30 && a <= 60, `Volées : contreventement en ${C.esc}, ${C.nE} motif${C.nE > 1 ? "s" : ""}, diagonales à ${f(a, 0)}° du limon (règle : 30° à 60°) ; limons tenus latéralement tous les ${f(v.Lz, 2)} m.`);
      if (C.esc === "V" && genre(D.cvEsc.sec) === "plat") ok(false, "Volées : motif en V avec des plats – les barres d'un V travaillent aussi en compression : préférer des cornières ou des tubes, ou un motif en X (plats tendus).");
      elT("cvE", "Contreventement des volées"); }
    else if (Gm.esc.length) info(`Volées sans contreventement : les limons ne sont tenus latéralement qu'à leurs extrémités (L<sub>cr,z</sub> = ${f(Bl.Ls, 2)} m) ; les marches boulonnées ne sont pas comptées comme maintien.`);
    [["trans", "nT", W, "transversal", "cvT", "aT"], ["long", "nL", Math.min(...Gm.baies), "longitudinal", "cvL", "aL"]].forEach(([k, n, b, lib, grp, ka]) => { if (C[k] === "aucun") return;
      if (C[k] === "B") { ok(true, `Poteaux, sens ${lib} : bracons à 45° (a = ${f(C[ka], 2)} m sous le palier, ${k === "long" ? "poteau – longeron" : "poteau – traverse"}) ; passage libre conservé sous le palier. Ossature à nœuds déplaçables : la flexion des poteaux et des ${k === "long" ? "longerons" : "traverses"} est calculée par le modèle, longueur de flambement des poteaux ${D.pied === "enc" ? "1,2" : "2,0"}·H (prudent).`);
        if (genre(D.cvPot.sec) === "plat") ok(false, `Poteaux, sens ${lib} : un bracon travaille en traction et en compression – prévoir une cornière ou un tube, pas un plat.`);
        elT(grp, `Bracons (sens ${lib})`); return; }
      const a = angle(H / C[n], b);
      ok(a >= 30 && a <= 60, `Poteaux, sens ${lib} : ${C[k] === "X" ? "croix" : "barre unique (buton)"}, ${C[n]} motif${C[n] > 1 ? "s superposés" : ""}, diagonales à ${f(a, 0)}° de l'horizontale (règle : 30° à 60°)${a < 30 && k === "long" ? " – travée trop longue pour une croix : préférer des bracons" : ""}.`);
      if (C[k] === "1" && genre(D.cvPot.sec) !== "tube") ok(false, `Poteaux, sens ${lib} : une barre unique travaille en traction et en compression (buton) – prévoir un tube.`);
      elT(grp, `Contreventement ${lib} des poteaux`); });
    { const y = V.lignes.find((l) => l.grp === "long" && l.lat); if (y && y.r > 1) ok(false, `Longerons : flèche horizontale ${y.val} entre files de poteaux (limite ${y.lim}) – ajouter une file de poteaux intermédiaire, un contreventement horizontal sous le palier ou des longerons plus raides latéralement.`); }
    if (C.trans === "aucun" || (C.long === "aucun" && !Gm.esc.length)) { const t = `Sans contreventement ${C.trans === "aucun" ? "transversal" : "longitudinal"} : la stabilité repose sur l'encastrement des poteaux dans le palier (nœuds rigides à justifier dans AS2)${D.pied === "enc" ? " et en pied" : ""} ; longueur de flambement ${D.pied === "enc" ? "1,2" : "2,0"}·H (nœuds déplaçables).`; if (D.tete === "art") ok(false, t + " Têtes de poteaux articulées : contreventement indispensable."); else info(t); }
    if (C.long === "aucun" && Gm.esc.length) info("Sens longitudinal : le palier est tenu par les volées d'escalier (limons butonnés sur leurs pieds) – les pieds d'escalier reprennent les efforts horizontaux longitudinaux.");
    const lamP = V.G.pot ? Math.max(V.G.pot.stab.v.lamy, V.G.pot.stab.v.lamz) * 93.9 * epsilon(fyDe(D.nuance, D.sec.pot)) : 0; ok(lamP <= 200, `Poteaux ${escH(D.sec.pot.n)} : élancement maximal λ = ${f(lamP, 0)} (recommandé ≤ 200).`);
    // domaine et actions non traitées
    if (D.sk > 0) ok(D.ch.q >= 2.8 * D.sk, D.ch.q >= 2.8 * D.sk ? `Neige négligée : q = ${f(D.ch.q, 2)} ≥ 2,8·s<sub>k</sub> = ${f(2.8 * D.sk, 2)} kN/m² (guide RAGE §4.2.3) ; le caillebotis ne retient pas la neige.` : `Neige : q = ${f(D.ch.q, 2)} < 2,8·s<sub>k</sub> = ${f(2.8 * D.sk, 2)} kN/m² – la règle de dispense du guide RAGE §4.2.3 n'est pas satisfaite (caillebotis ajouré : accumulation limitée, à apprécier).`);
    info(`Analyse au 1<sup>er</sup> ordre sans imperfection, admise avec un contreventement et une charge horizontale forfaitaire de 10 % de la charge d'exploitation (guide RAGE §4.3.1.2) ; à défaut, critères de la NF EN 1993-1-1 §5.2.`);
    { const se = D.seisme, S = A.sis;
      if (!S) info(se && se.zone >= 2 ? `<b>Séisme non pris en compte</b> alors que le projet est en zone de sismicité ${se.zone} (C1) : cocher « Prendre en compte le séisme » si l'ouvrage y est assujetti.` : "Séisme non pris en compte (case décochée ou a<sub>g</sub> = 0).");
      else { const pl = S.imp === "plancher", fT = (e) => `T = ${f(e.T, 2)} s`;
        info(`<b>Séisme</b> (NF EN 1998-1 + AN) : méthode des forces latérales (§4.3.3.2), masse G + ${f(S.psi2, 2)}·Q = ${f(S.m * 1000, 0)} kg ; ${pl ? `ouvrage porté par un plancher (§4.3.5, éq. 4.24 et 4.25 ; z/H = ${f(se.zH ?? 1, 2)}, ${se.T1 > 0 ? `T<sub>1</sub> du bâtiment = ${f(se.T1, 2)} s` : "T<sub>1</sub> inconnue : résonance T<sub>a</sub> = T<sub>1</sub>"}, γ<sub>a</sub> = 1, q<sub>a</sub> = ${f(S.q, 1)})` : `ouvrage fondé au sol, spectre de calcul (§3.2.2.5), q = ${f(S.q, 1)}`}${!pl && (S.X.palier || S.Y.palier) ? ", palier du spectre retenu pour T &lt; T<sub>B</sub> (souplesse des attaches et des appuis non modélisée)" : ""} ; longitudinal ${fT(S.X)}, F = ${f(S.X.F, 2)} kN ; transversal ${fT(S.Y)}, F = ${f(S.Y.F, 2)} kN (torsion accidentelle δ = ${f(S.delta, 1)} comprise, §4.3.3.2.4) ; directions combinées à 100 % + 30 % (§4.3.3.5.1). Analyse modale non proposée (prédimensionnement).`);
        ok(S.X.domaine && S.Y.domaine, `Méthode des forces latérales : T ≤ min(4·T<sub>C</sub> ; 2 s) = ${f(Math.min(4 * se.TC, 2), 2)} s (NF EN 1998-1 §4.3.3.2.1)${S.X.domaine && S.Y.domaine ? "" : " – non respecté : analyse modale à faire hors de l'outil"}.`);
        ok(pl ? S.q <= 2 + 1e-9 : S.q <= 1.5 + 1e-9, pl ? `Coefficient de comportement de l'élément porté q<sub>a</sub> = ${f(S.q, 1)} (NF EN 1998-1 Tab. 4.4 : 1 pour un ouvrage en console non contreventé, 2 sinon – à vérifier sur le texte).` : `Coefficient de comportement q = ${f(S.q, 1)}${S.q <= 1.5 + 1e-9 ? " : classe de ductilité DCL, dimensionnement selon la NF EN 1993-1-1 sans disposition particulière (NF EN 1998-1 §6.1.2) ; conditions d'emploi de la classe DCL selon la zone et la catégorie d'importance : à vérifier sur l'annexe nationale" : " > 1,5 : classes DCM / DCH, les règles de la section 6 de la NF EN 1998-1 (dimensionnement en capacité, classes de section, attaches) ne sont pas vérifiées par l'outil"}.`);
        if (S.X.theta > 0.2 || S.Y.theta > 0.2) ok(false, `Sensibilité au second ordre θ = ${f(Math.max(S.X.theta, S.Y.theta), 2)} > 0,20 : analyse au second ordre nécessaire, θ ≤ 0,30 dans tous les cas (NF EN 1998-1 §4.4.2.2) – raidir (contreventement).`);
        if (S.Z) info(`<b>Composante verticale du séisme prise en compte</b> : a<sub>vg</sub> = ${f(se.avg, 2)} m/s² > 0,25·g = ${f(0.25 * g0, 2)} m/s² (NF EN 1998-1 §4.3.3.5.2(1) – en pratique la zone 5 : Guadeloupe, Martinique, Saint-Martin) ; accélération verticale 2,5·a<sub>vg</sub>/q<sub>v</sub> = ${f(S.Z.acc, 2)} m/s² (palier, q<sub>v</sub> = ${f(S.Z.qv, 1)}, §3.2.2.5), soit ± ${f(S.Z.acc / g0 * 100, 0)} % du poids G + ${f(S.psi2, 2)}·Q ; combinée à 100 % + 30 % + 30 % (§4.3.3.5.2(4)). Le texte ne l'impose qu'aux portées ≥ 20 m, aux consoles > 5 m et aux poutres portant des poteaux : l'outil l'applique à tout l'ouvrage (prudent).`);
        else info(`Composante verticale du séisme non requise : a<sub>vg</sub> = ${f(se.avg || 0, 2)} m/s² ≤ 0,25·g = ${f(0.25 * g0, 2)} m/s² (NF EN 1998-1 §4.3.3.5.2(1))${se.avg > 0 ? "" : " – a<sub>vg</sub> non renseignée : à saisir (0,8·a<sub>g</sub>, ou 0,9·a<sub>g</sub> en zone 5)"}.`);
        if (C.trans === "X" || C.long === "X" || C.esc === "X") info("Croix sous séisme : seule la diagonale tendue est comptée (NF EN 1998-1 §6.7.2(2)), comme sous le vent.");
        info(`Ancrages sous séisme : les torseurs sismiques sont transmis à AN1 avec leur nature (NF EN 1992-4 annexe C). Assujettissement de l'ouvrage à décider avec le maître d'ouvrage : bâtiment « à risque normal » (arrêté du 22 octobre 2010 modifié, exigence affichée par C1) ou installation classée « à risque spécial » (arrêté du 4 octobre 2010 modifié, section II : spectre propre au site, non traité) – à vérifier.`); } }
    info("<b>Assemblages non vérifiés par PS1</b> : les efforts de chaque attache sont donnés dans la carte « Assemblages », à vérifier dans AS1 (attaches des diagonales en cornière ou en UPN), AS2 (nœuds) et AN1 (pieds) ; les taux calculés dans AS1 et AN1 reviennent dans cette carte. Non traités : chocs, torsion des longerons, fatigue, corrosion. Marches : tenue justifiée par le fabricant.");
    if (Gm.L > 12 || H > 4 || W > 1.4) ok(false, `Hors domaine de l'outil : ${[Gm.L > 12 ? "longueur > 12 m" : "", H > 4 ? "hauteur > 4 m" : "", W > 1.4 ? "largeur > 1,40 m" : ""].filter(Boolean).join(", ")}.`);
    return R;
  }

  /* ---------- efforts aux assemblages (3.58) : enveloppes ELU et sismiques aux extrémités des barres, à reporter dans AS1 (diagonales), AS2 (nœuds) ou AN1 (pieds) ----------
     Les assemblages ne sont pas vérifiés ici. N > 0 traction ; V = résultante des efforts tranchants ; M = résultante des moments de flexion à l'extrémité (0 si articulée). */
  function assemblages(A) {
    const { M, Gm, comb, D } = A, H = Gm.H, out = [], z = (n) => M.N[n].z;
    const env = (sel, bout) => { const e = { Nt: 0, Nc: 0, V: 0, Mf: 0, n: 0, sis: {} }, maj = (k, v, c) => { if (v > e[k]) { e[k] = v; e["c" + k] = c; e.sis[k] = !!c.sis; } };
      M.B.forEach((b, k) => { if (!sel(b)) return; const st = bout(b); if (st == null) return; e.n++; e.p = b.p;
        comb.ELU.forEach((c) => (Array.isArray(st) ? st : [st]).forEach((x) => { const f = efforts(A, c, k, x); maj("Nt", f[0], c); maj("Nc", -f[0], c); maj("V", Math.hypot(f[1], f[2]), c); maj("Mf", Math.hypot(f[4], f[5]), c); })); });
      return e; };
    const haut = (b) => (Math.abs(z(b.i) - H) < 1e-6 ? 0 : Math.abs(z(b.j) - H) < 1e-6 ? 2 : null), rive = (b) => { const r = []; [[b.i, 0], [b.j, 2]].forEach(([n, st]) => { const y = M.N[n].y; if (Math.abs(y) < 1e-6 || Math.abs(y - Gm.B) < 1e-6) r.push(st); }); return r.length ? r : null; };
    const add = (id, lib, cible, e, extra = {}) => { if (e.n) out.push({ id, lib, cible, p: e.p, n: e.n, Nt: e.Nt, Nc: e.Nc, V: e.V, M: e.Mf, comb: { Nt: e.cNt, Nc: e.cNc, V: e.cV, M: e.cMf }, sis: e.sis, ...extra }); };
    add("tete", `Tête de poteau – palier (${D.tete === "art" ? "articulée" : "rigide"})`, "AS2", env((b) => b.grp === "pot", haut));
    add("trav", "Traverse – longeron / poteau", "AS2", env((b) => b.grp === "trav", rive));
    if (Gm.esc.length) add("limon", "Tête de limon – palier (articulée)", "AS2", env((b) => b.grp === "limon", haut));
    [["cvE", "X"], ["cvE", "V"], ["cvT", "X"], ["cvT", "1"], ["cvT", "B"], ["cvL", "X"], ["cvL", "1"], ["cvL", "B"]].forEach(([g, m]) => { const nomM = m === "X" ? "croix (diagonale tendue)" : m === "V" ? "V" : m === "1" ? "barre unique" : "bracons";
      add(g + m, `${LIB[g]} – ${nomM}`, "AS1", env((b) => b.grp === g && b.motif === m, () => 0), { diag: true, tendue: m === "X", L: Math.max(0, ...M.B.filter((b) => b.grp === g && b.motif === m).map((b) => b.L)) }); });
    add("buton", "Butons intermédiaires", "AS1", env((b) => b.grp === "buton", () => 0), { diag: true });
    out.forEach((o) => { if (o.tendue) { o.Nt = Math.max(o.Nt, o.Nc); if (o.Nc > 0 && o.Nt === o.Nc) { o.comb.Nt = o.comb.Nc; o.sis.Nt = o.sis.Nc; } o.Nc = 0; } o.NEd = Math.max(o.Nt, o.Nc); });   // croix : diagonale tendue, |N| compté
    return out;
  }

  /* envoi d'une diagonale à AS1 (3.79) : cornière ou UPN seulement, sinon null ; N_Ed arrondi au centième de kN (valeur reçue et comparée par AS1).
     La page y ajoute la clé et l'empreinte (ASM.LIEN1) : le taux de l'attache revient par fip.as1.retour */
  function envoiAS1(a, nuance) { if (!a || !a.diag || !a.p || (a.p.f !== "L" && a.p.f !== "UPN")) return null;
    return { type: a.p.f === "L" ? "L" : "U", prof: a.p.n, NEd: Math.round(a.NEd * 100) / 100, nuance }; }

  /* ---------- nomenclature (longueurs entre axes du modèle) ---------- */
  function nomenclature(A) {
    const { D, Gm, M, C } = A, Bl = Gm.Bl, W = Gm.B, H = Gm.H, L = [], nE = Gm.esc.length, nu = D.nuance, gc = D.gc;
    const add = (des, p, n, lg, mat = nu) => { if (n > 0) L.push({ des, sec: p ? p.n : "", n, L: lg, m: p ? p.m * lg * n : 0, mat }); };
    add("Longeron de palier", D.sec.long, 2, Gm.L); add("Traverse", D.sec.trav, Gm.xs.length, W); add("Poteau", D.sec.pot, 2 * Gm.xs.length, H);
    add("Limon d'escalier", D.sec.limon, 2 * nE, Bl.Ls);
    const grp = (g, des) => { const m = new Map(); M.B.filter((b) => b.grp === g).forEach((b) => { const k = Math.round(b.L * 1000); m.set(k, (m.get(k) || { b, n: 0 })); m.get(k).n += b.tendue ? 2 : 1; }); m.forEach((v) => add(des, v.b.p, v.n, v.b.L)); };
    grp("cvE", `Contreventement de volée (${C.esc === "X" ? "croix" : "V"})`); const tcv = { X: "croix", 1: "barre unique", B: "bracons" }; grp("cvT", C.trans === "B" ? "Bracon transversal (poteau – traverse)" : `Contreventement transversal des poteaux (${tcv[C.trans]})`); grp("cvL", C.long === "B" ? "Bracon longitudinal (poteau – longeron)" : `Contreventement longitudinal des poteaux (${tcv[C.long]})`); grp("buton", "Buton intermédiaire");
    const acier = L.reduce((s, l) => s + l.m, 0), c = A.loc.cail, m = A.loc.marche;
    L.push({ des: `Caillebotis ${D.cail.fab === "presse" ? "pressé" : "électroforgé"} ${MAILLES[D.cail.maille].n}, porteurs ${c.por}, portée ${fmtN(W * 1000, 0)} mm`, sec: "", n: 1, L: Gm.L, m: c.masse * Gm.L * W, mat: "S235JR galva.", surf: Gm.L * W });
    if (nE && Bl.nMarches) L.push({ des: `Marche caillebotis ${m.L} × ${m.prof}, porteurs ${m.por}, nez antidérapant${m.std ? "" : " (sur mesure)"}`, sec: "", n: nE * Bl.nMarches, L: W, m: m.masse * nE * Bl.nMarches, mat: "S235JR galva." });
    const lgGC = (gc.palA ? Gm.L : 0) + (gc.palB ? Gm.L : 0) + nE * ((gc.volA ? Bl.Ls : 0) + (gc.volB ? Bl.Ls : 0)) + (gc.bout ? (2 - nE) * W : 0);
    const nMont = [gc.palA, gc.palB].filter(Boolean).length * (Math.ceil(Gm.L / gc.e) + 1) + nE * [gc.volA, gc.volB].filter(Boolean).length * (Math.ceil(Bl.Ls / gc.e) + 1) + (gc.bout ? (2 - nE) * 2 : 0);
    if (lgGC > 0) L.push({ des: `Garde-corps à l'anglaise, ${nMont} montants ${gc.montant.n}${gc.lisse ? `, lisse supérieure ${gc.lisse.n}` : ""}`, sec: "", n: 1, L: lgGC, m: gc.g * lgGC / g0 * 1000, mat: nu });
    return { lignes: L, acier, total: L.reduce((s, l) => s + l.m, 0), lgGC, nMont };
  }

  return { REFS, HJ, limonMin, limonUtile, CAS, NOMS, MAILLES, PORTEURS, MARCHES, PAS, porteur, masseCaille, choisirMarche, percage, plat, genre, resist, torsion, annexeA, cmB3, verifSection, verifBielle, blondel, geometrie, modele, charges, combinaisons, spectreSd, locaux, analyser, verifier, etudier, regles, nomenclature, assemblages, envoiAS1, efforts, depl, reaction, LIB, BIELLE };
})();
