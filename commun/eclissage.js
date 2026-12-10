/* =====================================================================
   ÉCLISSAGE DE POUTRE PAR COUVRE-JOINTS BOULONNÉS (AS2, nœud N-EC, 3.50), objet ECL
   ---------------------------------------------------------------------
   Joint de continuité d'une poutre en I ou H : couvre-joints de semelle (extérieurs, avec ou sans couvre-joints intérieurs)
   et couvre-joints d'âme (une ou deux faces), boulons non précontraints travaillant au cisaillement (catégorie A, NF EN 1993-1-8 §3.4.1).
   Efforts au droit du joint : M_Ed, V_Ed, N_Ed (N > 0 : traction).

   Répartition des efforts (choix FIP, enveloppe prudente – la somme des parts dépasse les efforts appliqués) :
     semelles : F_f = |M|/(h − t_f) ± N·A_f/A (tout le moment sur les semelles) ;
     âme      : V, N_w = N·A_w/A, M_w = |M|·I_w/I (part de l'âme en proportion des inerties) + V·e (e : distance de l'axe du joint au centre du groupe de boulons d'un côté) ;
     sans couvre-joint d'âme : semelles seules (M, N) – l'effort tranchant n'a pas de chemin vérifié ; sans couvre-joint de semelle : l'âme reprend tout (M, N, V).
   Boulons d'âme : répartition polaire élastique autour du centre du groupe (I_p = Σ(x² + z²)).

   Vérifications :
     boulons : cisaillement par plan (Tab. 3.4), assemblage long (§3.8), groupe de fixations (§3.7 (1)), simple recouvrement à une rangée (§3.6.1 (10)) ;
     pression diamétrale (Tab. 3.4) des semelles, de l'âme et des couvre-joints ; effort oblique des boulons d'âme : interaction quadratique
       des composantes (recommandations CNC2M N0175 §2.1 (5)) ;
     sections : semelle tendue trouée (NF EN 1993-1-1 §6.2.3 : 0,9·A_net·f_u/γ_M2 et A·f_y/γ_M0 ; §6.2.5 (4)), couvre-joints tendus (brut et net),
       couvre-joints comprimés (flambement entre fixations, Tab. 3.3 note 2 : longueur 0,6·p, courbe c – à vérifier sur le texte) ;
     cisaillement de bloc (§3.10.2) : semelle et couvre-joints tendus (3.9), âme de la poutre et couvre-joints d'âme sous V (3.10, groupe excentré ;
       âme d'une poutre non grugée : CNC2M §2.2 (1), aire cisaillée sur l'épaisseur de l'âme seule – lecture prudente : hauteur comptée sous la semelle, à vérifier) ;
     couvre-joints d'âme : cisaillement brut et net (NF EN 1993-1-1 §6.2.6), flexion élastique avec l'effort normal et réduction pour V > 0,5·V_pl (§6.2.8).
   Dispositions : Tab. 3.3 (pinces, entraxes), CNC2M §2.2 (6) (demi-longueur des couvre-joints de semelle ≥ largeur du profil, au moins 2 rangées par profil).

   Rigidité en rotation (3.59, indicative) : composantes du Tab. 6.11 de la NF EN 1993-1-8 (texte relu) : boulons en cisaillement k_11 = 16·n_b·d²·f_ub/(E·d_M16),
     boulons en pression diamétrale k_12 = 24·n_b·k_b·k_t·d·f_u/E (k_b = min(0,25·e_b/d + 0,5 ; 0,25·p_b/d + 0,375 ; 1,25), k_t = min(1,5·t/d_M16 ; 2,5)), n_b rangées par côté.
     Transposition FIP aux couvre-joints de semelle (configuration absente du Tab. 6.10 ; transposition validée par l'utilisateur le 10/12/2026, 3.61) : par semelle et par côté du joint, k_11 (× nombre de plans),
     k_12 de la semelle et k_12 des couvre-joints (extérieur + intérieurs) en série ; deux côtés et deux semelles en série : S_j,ini = E·z²·k_c/4, z = h − t_f.
     Couvre-joints d'âme négligés (cohérent avec « tout le moment sur les semelles ») ; allongement des plats négligé (Tab. 6.11, note 4) ; glissement dans les jeux
     des trous non compris. Non restituée sans couvre-joint de semelle.

   Unités : N, mm, MPa. Dépend de commun/acier.js et commun/assemblages.js (ASM).
   ===================================================================== */
const ECL = (() => {
  const R3 = Math.sqrt(3);
  /* flambement d'un plat comprimé entre fixations : longueur 0,6·L, section pleine (courbe c, α = 0,49) ; sans objet si L/t ≤ 9·ε */
  function chiPlat(L, t, fy) {
    const eps = Math.sqrt(235 / fy); if (!(L / t > 9 * eps)) return { chi: 1, lam: 0, libre: false };
    const lam = 0.6 * L * Math.sqrt(12) / t / (93.9 * eps); if (lam <= 0.2) return { chi: 1, lam, libre: true };
    const phi = 0.5 * (1 + 0.49 * (lam - 0.2) + lam * lam); return { chi: Math.min(1, 1 / (phi + Math.sqrt(phi * phi - lam * lam))), lam, libre: true };
  }
  const taux = (Ed, Rd) => (Rd > 0 ? Ed / Rd : Ed > 0 ? Infinity : 0);

  /* o : { poutre (profilé : h, b, tw, tf, r en mm ; A cm², Iy cm⁴), nuB, nuP (couvre-joints, défaut nuB), boulon, classe, filete (plan de cisaillement dans le filetage, défaut vrai), jeu (mm),
           sem : null | { tp, bp, n (boulons par file et par côté), p1, e1 (pince en bout du couvre-joint), e1b (pince en bout de la poutre), w (écartement des deux files), int : null | { tp, bp } },
           ame : null | { tp, hp, faces (1 ou 2), nc (colonnes par côté), nr (rangées), p1 (entraxe horizontal), p2 (entraxe vertical), e1 (pince horizontale en bout du couvre-joint), e1b (pince en bout de la poutre) },
           MEd (N·mm), VEd (N), NEd (N) } */
  function calculer(o) {
    const pb = o.poutre, S = o.sem || null, W = o.ame || null, jeu = Math.max(0, o.jeu || 0);
    if (!pb) return { err: "profilé de la poutre manquant." };
    if (!S && !W) return { err: "aucun couvre-joint : cocher les couvre-joints de semelle, d'âme, ou les deux." };
    const B = ASM.boulon(o.boulon), cl = ASM.classe(o.classe), d = B.d, d0 = B.d0, fub = cl.fub, gM0 = ASM.GAMMA.M0, gM1 = ASM.GAMMA.M1, gM2 = ASM.GAMMA.M2;
    const nuB = o.nuB || "S235", nuP = o.nuP || nuB, filete = o.filete !== false, Fv1 = ASM.FvRd(o.boulon, o.classe, filete);
    const acF = ASM.acier(nuB, pb.tf), acW = ASM.acier(nuB, pb.tw), h = pb.h, b = pb.b, tf = pb.tf, tw = pb.tw;
    const A = pb.A * 100, Iy = pb.Iy * 1e4, Af = b * tf, Aw = Math.max(0, A - 2 * Af), hw = h - 2 * tf, Iw = tw * hw * hw * hw / 12, z = h - tf;
    const M = Math.abs(o.MEd || 0), V = Math.abs(o.VEd || 0), N = o.NEd || 0;
    const alertes = [], info = [], dispo = [], lignes = [], T = {}, boulons = [];
    const ligne = (cle, n, ref, Ed, Rd, un) => { const u = taux(Ed, Rd); T[cle] = u; lignes.push({ cle, n, ref, Ed, Rd, u, un: un || "N" }); return u; };

    /* ---- géométrie : contrôles de saisie ---- */
    if (S) { if (!(S.tp > 0 && S.bp > 0 && S.n >= 1 && S.w > 0 && S.e1 > 0 && S.e1b > 0 && (S.n < 2 || S.p1 > 0))) return { err: "couvre-joints de semelle : épaisseur, largeur, nombre de boulons, pinces et entraxes doivent être positifs." };
      if (S.w + d0 >= Math.min(b, S.bp)) return { err: `couvre-joints de semelle : écartement des files w = ${S.w} mm trop grand pour la semelle ou le couvre-joint (b = ${b} mm, b_p = ${S.bp} mm).` };
      if (S.w - d0 <= tw) return { err: `couvre-joints de semelle : écartement des files w = ${S.w} mm trop petit, les trous tombent dans l'âme.` };
      if (S.int && !(S.int.tp > 0 && S.int.bp > d0)) return { err: "couvre-joints intérieurs de semelle : épaisseur et largeur à renseigner (largeur supérieure au trou)." };
      if (S.int && S.int.bp - (b - S.w) / 2 <= d0 / 2) return { err: `couvre-joints intérieurs de semelle : avec une largeur de ${S.int.bp} mm (bord extérieur au nu de la semelle), les boulons tombent hors du plat ; augmenter la largeur ou l'écartement w.` }; }
    if (W) { if (!(W.tp > 0 && W.hp > 0 && W.nc >= 1 && W.nr >= 1 && W.e1 > 0 && W.e1b > 0 && (W.nc < 2 || W.p1 > 0) && (W.nr < 2 || W.p2 > 0))) return { err: "couvre-joints d'âme : épaisseur, hauteur, nombre de boulons, pinces et entraxes doivent être positifs." };
      if (W.nc * W.nr < 2) return { err: "couvre-joints d'âme : au moins deux boulons par côté (un boulon seul ne reprend pas le moment d'excentrement)." };
      if ((W.nr - 1) * W.p2 + d0 >= W.hp) return { err: "couvre-joints d'âme : les rangées de boulons sortent du couvre-joint (hauteur h_p insuffisante)." };
      if (W.hp > hw) return { err: `couvre-joints d'âme : hauteur h_p = ${W.hp} mm supérieure à la hauteur libre de l'âme (${hw.toFixed(0)} mm).` }; }

    /* ---- répartition des efforts ---- */
    const rep = { Mf: S ? M : 0, Mw: W ? (S ? M * Iw / Iy : M) : 0, Nf: S ? (W ? N * Af / A : N / 2) : 0, Nw: W ? (S ? N * Aw / A : N) : 0, Vw: V, partW: Iw / Iy, z };
    const Ft = S ? Math.max(0, rep.Mf / z + rep.Nf) : 0, Fc = S ? Math.max(0, rep.Mf / z - rep.Nf) : 0, Ff = Math.max(Ft, Fc);
    const R = { rep, Ft, Fc, sem: null, ame: null, rig: null };

    /* ================= semelles ================= */
    if (S) {
      const n = Math.round(S.n), nb = 2 * n, p1 = n > 1 ? S.p1 : 1e9, I = S.int || null, acP = ASM.acier(nuP, S.tp), acI = I ? ASM.acier(nuP, I.tp) : null;
      const Aext = S.bp * S.tp, Aint = I ? 2 * I.bp * I.tp : 0, ke = Aext / (Aext + Aint), ki = 1 - ke, m = I ? 2 : 1;
      const Lj = (n - 1) * (n > 1 ? S.p1 : 0), bLf = Lj > 15 * d ? Math.max(0.75, 1 - (Lj - 15 * d) / (200 * d)) : 1;
      const e2f = (b - S.w) / 2, e2p = (S.bp - S.w) / 2, e2i = I ? Math.min(e2f, I.bp - e2f) : 0;
      const Rv = Fv1 * bLf / (I ? Math.max(ke, ki) : 1);                                   // résistance au cisaillement d'un boulon (plan le plus chargé)
      const bF = ASM.FbRd({ e1: S.e1b, p1, e2: e2f, p2: S.w, d0, d, t: tf, fu: acF.fu, fub, kt: 1 }), bP = ASM.FbRd({ e1: S.e1, p1, e2: e2p, p2: S.w, d0, d, t: S.tp, fu: acP.fu, fub, kt: 1 });
      const bI = I ? ASM.FbRd({ e1: S.e1, p1, e2: e2i, d0, d, t: I.tp, fu: acI.fu, fub, kt: 1 }) : null;
      const lim1 = m === 1 && n === 1 ? 1.5 * d * Math.min(tf * acF.fu, S.tp * acP.fu) / gM2 : Infinity;   // §3.6.1 (10) : simple recouvrement à une seule rangée
      /* boulon j = 1 (près du joint) … n (bout du couvre-joint) : boulon de rive pour la semelle si j = 1, pour les couvre-joints si j = n */
      const Rb = Array.from({ length: n }, (_, j) => Math.min(j === 0 ? bF.vR : bF.vI, (j === n - 1 ? bP.vR : bP.vI) / ke, I ? (j === n - 1 ? bI.vR : bI.vI) / ki : Infinity, lim1));
      const somme = Rb.every((x) => x <= Rv), Rg = somme ? 2 * Rb.reduce((a, x) => a + x, 0) : nb * Math.min(Rv, ...Rb);
      ligne("semV", `Boulons de semelle : cisaillement (${nb} boulons par côté, ${m} plan${m > 1 ? "s" : ""})`, "NF EN 1993-1-8 Tab. 3.4" + (bLf < 1 ? ` ; assemblage long §3.8 : β_Lf = ${bLf.toFixed(2)}` : "") + (I ? " ; effort par plan au prorata des sections des couvre-joints" : ""), Ff / nb, Rv);
      ligne("semG", "Boulons de semelle : groupe de fixations (pression diamétrale et cisaillement)", "§3.7 (1) : " + (somme ? "somme des résistances en pression diamétrale" : "nombre de boulons × plus petite résistance") + " ; Tab. 3.4" + (isFinite(lim1) ? " ; §3.6.1 (10)" : ""), Ff, Rg);
      /* semelle tendue de la poutre */
      const AfNet = (b - 2 * d0) * tf, NuF = 0.9 * AfNet * acF.fu / gM2, NplF = Af * acF.fy / gM0, trousOk = NuF >= NplF;
      const Lv = S.e1b + (n - 1) * (n > 1 ? S.p1 : 0) - (n - 0.5) * d0;
      const blocF = Math.min(ASM.bloc({ fu: acF.fu, fy: acF.fy, Ant: (S.w - d0) * tf, Anv: 2 * Math.max(0, Lv) * tf }), ASM.bloc({ fu: acF.fu, fy: acF.fy, Ant: 2 * (e2f - d0 / 2) * tf, Anv: 2 * Math.max(0, Lv) * tf }));
      /* couvre-joints */
      const LvP = S.e1 + (n - 1) * (n > 1 ? S.p1 : 0) - (n - 0.5) * d0, Llib = Math.max(2 * S.e1b + jeu, n > 1 ? S.p1 : 0);
      const NplP = Aext * acP.fy / gM0, NuP = 0.9 * (S.bp - 2 * d0) * S.tp * acP.fu / gM2, fbP = chiPlat(Llib, S.tp, acP.fy), NbP = fbP.chi * Aext * acP.fy / gM1;
      const blocP = Math.min(ASM.bloc({ fu: acP.fu, fy: acP.fy, Ant: (S.w - d0) * S.tp, Anv: 2 * Math.max(0, LvP) * S.tp }), ASM.bloc({ fu: acP.fu, fy: acP.fy, Ant: 2 * (e2p - d0 / 2) * S.tp, Anv: 2 * Math.max(0, LvP) * S.tp }));
      if (Ft > 0) {
        ligne("semNet", "Semelle tendue de la poutre : section nette au droit des trous", "NF EN 1993-1-1 §6.2.3 (2) : min(A·f_y/γ_M0 ; 0,9·A_net·f_u/γ_M2)", Ft, Math.min(NuF, NplF));
        ligne("semBloc", "Semelle tendue de la poutre : cisaillement de bloc", "NF EN 1993-1-8 §3.10.2 (3.9)", Ft, blocF);
        ligne("cjT", "Couvre-joint extérieur tendu : sections brute et nette", "NF EN 1993-1-1 §6.2.3 (2)" + (I ? ` ; part de l'effort ${(ke * 100).toFixed(0)} %` : ""), ke * Ft, Math.min(NplP, NuP));
        ligne("cjBloc", "Couvre-joint extérieur tendu : cisaillement de bloc", "NF EN 1993-1-8 §3.10.2 (3.9)", ke * Ft, blocP);
      }
      if (Fc > 0) ligne("cjC", "Couvre-joint extérieur comprimé" + (fbP.libre ? " (flambement entre fixations)" : ""), fbP.libre ? `NF EN 1993-1-8 Tab. 3.3 note 2 (à vérifier) : longueur 0,6 × ${Llib.toFixed(0)} mm, χ = ${fbP.chi.toFixed(2)}` : "NF EN 1993-1-1 §6.2.4 : A·f_y/γ_M0", ke * Fc, NbP);
      let int = null;
      if (I) { const Ai = 2 * I.bp * I.tp, NplI = Ai * acI.fy / gM0, NuI = 0.9 * 2 * (I.bp - d0) * I.tp * acI.fu / gM2, fbI = chiPlat(Llib, I.tp, acI.fy), NbI = fbI.chi * Ai * acI.fy / gM1;
        const blocI = 2 * ASM.bloc({ fu: acI.fu, fy: acI.fy, Ant: (e2i - d0 / 2) * I.tp, Anv: Math.max(0, LvP) * I.tp });
        if (Ft > 0) { ligne("ciT", "Couvre-joints intérieurs tendus : sections brute et nette", `NF EN 1993-1-1 §6.2.3 (2) ; part de l'effort ${(ki * 100).toFixed(0)} %`, ki * Ft, Math.min(NplI, NuI)); ligne("ciBloc", "Couvre-joints intérieurs tendus : cisaillement de bloc", "NF EN 1993-1-8 §3.10.2 (3.9)", ki * Ft, blocI); }
        if (Fc > 0) ligne("ciC", "Couvre-joints intérieurs comprimés" + (fbI.libre ? " (flambement entre fixations)" : ""), fbI.libre ? `NF EN 1993-1-8 Tab. 3.3 note 2 (à vérifier) : longueur 0,6 × ${Llib.toFixed(0)} mm, χ = ${fbI.chi.toFixed(2)}` : "NF EN 1993-1-1 §6.2.4 : A·f_y/γ_M0", ki * Fc, NbI);
        int = { Ai, NplI, NuI, NbI, blocI, e2i, chi: fbI.chi };
        const place = (b - tw) / 2 - pb.r; if (I.bp > place + 0.01) alertes.push(`Couvre-joints intérieurs de semelle : largeur ${I.bp} mm supérieure à la place entre le congé de l'âme et le bord de la semelle (${place.toFixed(0)} mm).`);
      }
      /* dispositions */
      const dp = ASM.dispositions({ e1: Math.min(S.e1, S.e1b), e2: Math.min(e2f, e2p, I ? e2i : Infinity), p1: n > 1 ? S.p1 : 0, p2: S.w, d0, t: Math.min(tf, S.tp, I ? I.tp : Infinity), n, nr: 2 });
      dispo.push({ grp: "Boulons de semelle", ...dp });
      const Lp = 2 * (jeu / 2 + S.e1b + (n - 1) * (n > 1 ? S.p1 : 0) + S.e1);
      if (Lp / 2 < b - 0.01) alertes.push(`Couvre-joints de semelle : demi-longueur ${(Lp / 2).toFixed(0)} mm inférieure à la largeur du profil (${b} mm) – recommandations CNC2M N0175 §2.2 (6).`);
      if (n < 2) alertes.push("Couvre-joints de semelle : une seule rangée de boulons par profil ; au moins deux rangées sont recommandées (CNC2M N0175 §2.2 (6)).");
      const acc = (S.w - tw) / 2 - pb.r; if (acc < 0.9 * d) alertes.push(`Boulons de semelle proches de l'âme (${acc.toFixed(0)} mm entre l'axe du boulon et le congé) : place insuffisante pour la rondelle et la clé ; augmenter l'écartement w.`);
      if (S.bp > b + 0.01) info.push(`Couvre-joint extérieur (${S.bp} mm) plus large que la semelle (${b} mm).`);
      if (!trousOk) info.push(`Trous dans la semelle tendue : 0,9·A_f,net·f_u/γ_M2 = ${(NuF / 10).toFixed(0)} daN < A_f·f_y/γ_M0 = ${(NplF / 10).toFixed(0)} daN ; les trous réduisent la résistance en flexion de la poutre au droit du joint (NF EN 1993-1-1 §6.2.5 (4) à (6)) : la vérifier dans la note de la poutre avec la section nette.`);
      if (!I) info.push("Couvre-joints de semelle d'un seul côté (simple cisaillement) : l'excentrement entre la semelle et le couvre-joint ajoute une traction dans les boulons et une flexion locale, non calculées ; préférer des couvre-joints intérieurs pour les efforts importants.");
      const FRd = Math.min(Rg, Math.min(NuF, NplF), blocF, Math.min(NplP, NuP) / ke, blocP / ke, NbP / ke, I ? Math.min(int.NplI, int.NuI) / ki : Infinity, I ? int.blocI / ki : Infinity, I ? int.NbI / ki : Infinity);
      R.sem = { n, nb, m, ke, ki, bLf, Lj, Rv, Rb, Rg, somme, bF, bP, bI, e2f, e2p, e2i, AfNet, NuF, NplF, trousOk, blocF, NplP, NuP, NbP, chiP: fbP.chi, Llib, blocP, int, Lp, FRd, MRd: FRd * z, FvEd: Ff / nb };
      { const E = 210000, kb = (e) => Math.min(0.25 * e / d + 0.5, n > 1 ? 0.25 * S.p1 / d + 0.375 : Infinity, 1.25), k12 = (e, t, fu) => 24 * n * kb(e) * Math.min(1.5 * t / 16, 2.5) * d * fu / E;   // rigidité en rotation (3.59)
        const k11 = m * 16 * n * d * d * fub / (E * 16), k12f = k12(S.e1b, tf, acF.fu), k12p = k12(S.e1, S.tp, acP.fu) + (I ? k12(S.e1, I.tp, acI.fu) : 0), kc = 1 / (1 / k11 + 1 / k12f + 1 / k12p);
        R.rig = { k11, k12f, k12p, kc, z, Sj: E * z * z * kc / 4, glis: 2 * (d0 - d) / z }; }
      for (let sf = -1; sf <= 1; sf += 2) for (let cote = -1; cote <= 1; cote += 2) for (let j = 0; j < n; j++) for (let sy = -1; sy <= 1; sy += 2)
        boulons.push({ grp: "sem", sf, x: cote * (jeu / 2 + S.e1b + j * (n > 1 ? S.p1 : 0)), y: sy * S.w / 2, F: (sf > 0 ? Ft : Fc) / nb, u: taux((sf > 0 ? Ft : Fc) / nb, Math.min(Rv, Rg / nb)) });   // sf = +1 : semelle tendue
    }

    /* ================= âme ================= */
    if (W) {
      const nc = Math.round(W.nc), nr = Math.round(W.nr), nw = nc * nr, faces = W.faces === 1 ? 1 : 2, acP = ASM.acier(nuP, W.tp), p1 = nc > 1 ? W.p1 : 0, p2 = nr > 1 ? W.p2 : 0;
      const xs = Array.from({ length: nc }, (_, j) => (j - (nc - 1) / 2) * p1), zs = Array.from({ length: nr }, (_, i) => (i - (nr - 1) / 2) * p2);
      const Ip = nr * xs.reduce((a, x) => a + x * x, 0) + nc * zs.reduce((a, x) => a + x * x, 0), e = jeu / 2 + W.e1b + (nc - 1) * p1 / 2, Mt = rep.Mw + V * e;
      const eff = (x, zz) => { const H = Math.abs(rep.Nw) / nw + Mt * Math.abs(zz) / Ip, Vv = V / nw + Mt * Math.abs(x) / Ip; return { H, Vv, F: Math.hypot(H, Vv) }; };
      const mx = eff(xs[nc - 1], zs[nr - 1]), Rv = faces * Fv1, e2v = (W.hp - (nr - 1) * p2) / 2, INF = Infinity;
      const fb = (t, fu, e1x, e2z) => {   // résistances en pression diamétrale selon x (horizontal) et z (vertical) : e1x pince horizontale ; e2z pince verticale (Infinity : pas de bord libre)
        const lim = Math.min(fub / fu, 1), abx = Math.min(e1x / (3 * d0), nc > 1 ? p1 / (3 * d0) - 0.25 : INF, lim), k1x = Math.min(2.8 * e2z / d0 - 1.7, nr > 1 ? 1.4 * p2 / d0 - 1.7 : INF, 2.5);
        const abz = Math.min(e2z / (3 * d0), nr > 1 ? p2 / (3 * d0) - 0.25 : INF, lim), k1z = Math.min(2.8 * e1x / d0 - 1.7, nc > 1 ? 1.4 * p1 / d0 - 1.7 : INF, 2.5);
        return { x: Math.max(0, k1x) * abx * fu * d * t / gM2, z: Math.max(0, k1z) * abz * fu * d * t / gM2, abx, k1x, abz, k1z }; };
      const bW = fb(tw, acW.fu, W.e1b, INF), bP = fb(faces * W.tp, acP.fu, W.e1, e2v), inter = (q, r) => Math.hypot(q.H / r.x, q.Vv / r.z);
      ligne("ameV", `Boulons d'âme : cisaillement du boulon le plus chargé (${nw} boulons par côté, ${faces} plan${faces > 1 ? "s" : ""})`, "NF EN 1993-1-8 Tab. 3.4 ; répartition polaire autour du centre du groupe", mx.F, Rv);
      T.ameB = inter(mx, bW); lignes.push({ cle: "ameB", n: "Boulons d'âme : pression diamétrale sur l'âme de la poutre (effort oblique)", ref: "Tab. 3.4 ; interaction des composantes, recommandations CNC2M N0175 §2.1 (5)", Ed: mx.F, Rd: mx.F / T.ameB, u: T.ameB });
      T.ameBp = inter(mx, bP); lignes.push({ cle: "ameBp", n: "Boulons d'âme : pression diamétrale sur les couvre-joints (effort oblique)", ref: "Tab. 3.4 ; interaction des composantes, recommandations CNC2M N0175 §2.1 (5)", Ed: mx.F, Rd: mx.F / T.ameBp, u: T.ameBp });
      /* âme de la poutre : cisaillement de bloc sous V (groupe excentré) */
      const AntW = tw * Math.max(0, W.e1b + (nc - 1) * p1 - (nc - 0.5) * d0), AnvW = tw * Math.max(0, hw / 2 + (nr - 1) * p2 / 2 - (nr - 0.5) * d0), blocW = ASM.bloc({ excentre: true, fu: acW.fu, fy: acW.fy, Ant: AntW, Anv: AnvW });
      /* couvre-joints d'âme */
      const Ag = faces * W.tp * W.hp, VplP = Ag * acP.fy / R3 / gM0, VnetP = faces * W.tp * (W.hp - nr * d0) * acP.fu / R3 / gM2, WelP = faces * W.tp * W.hp * W.hp / 6;
      const rho = V > 0.5 * VplP ? Math.min(1, (2 * V / VplP - 1) ** 2) : 0, sig = Mt / WelP + Math.abs(rep.Nw) / Ag, fyR = (1 - rho) * acP.fy / gM0;
      const blocP = faces * ASM.bloc({ excentre: true, fu: acP.fu, fy: acP.fy, Ant: W.tp * Math.max(0, W.e1 + (nc - 1) * p1 - (nc - 0.5) * d0), Anv: W.tp * Math.max(0, W.hp - e2v - (nr - 0.5) * d0) });
      if (V > 0) { ligne("ameBloc", "Âme de la poutre : cisaillement de bloc sous l'effort tranchant", "NF EN 1993-1-8 §3.10.2 (3.10) ; CNC2M N0175 §2.2 (1) (poutre non grugée, à vérifier)", V, blocW);
        ligne("cwV", "Couvre-joints d'âme : cisaillement (sections brute et nette)", "NF EN 1993-1-1 §6.2.6 : min(A·f_y/(√3·γ_M0) ; A_net·f_u/(√3·γ_M2))", V, Math.min(VplP, VnetP));
        ligne("cwBloc", "Couvre-joints d'âme : cisaillement de bloc sous l'effort tranchant", "NF EN 1993-1-8 §3.10.2 (3.10)", V, blocP); }
      if (sig > 0) ligne("cwM", "Couvre-joints d'âme : flexion et effort normal (contrainte élastique)", "NF EN 1993-1-1 §6.2.1 (5)" + (rho > 0 ? ` ; §6.2.8 : V > 0,5·V_pl, ρ = ${rho.toFixed(2)}` : ""), sig, fyR, "MPa");
      const dp = ASM.dispositions({ e1: Math.min(W.e1, W.e1b), e2: e2v, p1, p2, d0, t: Math.min(tw, W.tp), n: nc, nr });
      if (nr > 1 && p2 < 2.2 * d0) dp.mini.push(`entraxe vertical ${p2} &lt; 2,2·d<sub>0</sub> = ${(2.2 * d0).toFixed(0)} mm`);
      if (nr > 1 && p2 > Math.min(14 * Math.min(tw, W.tp), 200)) dp.maxi.push(`entraxe vertical &gt; min(14t ; 200) = ${Math.min(14 * Math.min(tw, W.tp), 200).toFixed(0)} mm`);
      dispo.push({ grp: "Boulons d'âme", ...dp });
      const place = hw - 2 * pb.r; if (W.hp > place + 0.01) alertes.push(`Couvre-joints d'âme : hauteur ${W.hp} mm supérieure à la partie droite de l'âme entre les congés (${place.toFixed(0)} mm).`);
      if (S && S.int && W.hp > hw - 2 * S.int.tp - 0.01) alertes.push("Couvre-joints d'âme et couvre-joints intérieurs de semelle : vérifier qu'ils ne se touchent pas (hauteur du couvre-joint d'âme).");
      if (W.hp < 0.6 * hw) info.push(`Couvre-joints d'âme : hauteur ${W.hp} mm inférieure à 0,6 fois la hauteur de l'âme (${(0.6 * hw).toFixed(0)} mm) ; une hauteur plus grande stabilise mieux la poutre au droit du joint.`);
      if (faces === 1) info.push("Couvre-joint d'âme sur une seule face (simple cisaillement) : excentrement hors plan non calculé ; préférer deux couvre-joints.");
      if (faces * W.tp < tw - 0.01) info.push(`Couvre-joints d'âme : épaisseur cumulée ${(faces * W.tp).toFixed(0)} mm inférieure à celle de l'âme (${tw} mm).`);
      R.ame = { nc, nr, nw, faces, e, Mt, Ip, mx, Rv, bW, bP, e2v, blocW, AntW, AnvW, VplP, VnetP, WelP, rho, sig, blocP, Lw: 2 * (jeu / 2 + W.e1b + (nc - 1) * p1 + W.e1), xs, zs };
      for (let cote = -1; cote <= 1; cote += 2) xs.forEach((x) => zs.forEach((zz) => { const q = eff(x, zz); boulons.push({ grp: "ame", x: cote * (e + x), z: zz, F: q.F, H: q.H, Vv: q.Vv, u: Math.max(taux(q.F, Rv), inter(q, bW), inter(q, bP)) }); }));
    } else if (V > 0) {
      T.sansAme = Infinity; lignes.push({ cle: "sansAme", n: "Effort tranchant sans couvre-joint d'âme", ref: "aucun chemin d'effort vérifié : ajouter des couvre-joints d'âme", Ed: V, Rd: 0, u: Infinity });
      alertes.push("Effort tranchant sans couvre-joint d'âme : les couvre-joints de semelle ne sont pas vérifiés pour le reprendre (flexion hors plan des plats, traction des boulons) ; ajouter des couvre-joints d'âme.");
    }
    if (W && !S && M > 0) info.push("Sans couvre-joint de semelle : l'âme reprend tout le moment ; cette disposition convient à un joint peu fléchi (articulation de montage).");

    /* ---- informations générales ---- */
    if (S && W) info.push(`Répartition des efforts (enveloppe prudente, choix FIP) : tout le moment sur les semelles (bras h − t_f = ${z.toFixed(0)} mm) ; l'âme reprend en plus la part I_w/I = ${(100 * Iw / Iy).toFixed(0)} % du moment, l'effort tranchant et son moment d'excentrement.`);
    info.push("Boulons non précontraints (catégorie A) : le joint peut glisser dans les jeux des trous (rotation et flèche supplémentaires, contre-flèche) ; un joint sans glissement demande des boulons précontraints (catégories B ou C), non traités dans cette version.");
    const uMax = Math.max(0, ...Object.values(T));
    return { ...R, taux: T, uMax, lignes, alertes, info, dispo, boulons, d0, d, Fv1, hw, Iw, Af, Aw, jeu };
  }
  return { calculer, chiPlat };
})();
if (typeof module !== "undefined") module.exports = ECL;
