/* =====================================================================
   SOCLE COMMUN DES ASSEMBLAGES (phase 0 d'AS2) — objet ASM
   ---------------------------------------------------------------------
   Tables uniques (boulons, classes, coefficients partiels, β_w, aciers) et briques de vérification
   NF EN 1993-1-8 + AN, partagées par AS1 (commun/tendues.js), AN1 (ancrages/) et S1 (fixations).
   Le code des briques reprend celui d'AS1, validé sur le classeur BE CM (tests du manuel).
   Unités : N, mm, MPa (N/mm²) en entrée et en sortie.
   ASM.LIEN : liaison des modules du projet avec AS2 (envoi des efforts d'un nœud, retour du taux) ; ASM.LIEN1 : idem avec AS1 (3.62).
   ASM.sectionPRS : section en I reconstituée soudée (PRS) saisie à la main.
   ASM.TORS : torseurs des barres d'un nœud (repères locaux, réactions de la barre d'appui, efforts de l'assemblage).
   ASM.rigAttache : rigidité axiale indicative d'une attache boulonnée au cisaillement (3.65 ; AS1, A1).
   Dépend de commun/acier.js (NUANCES : f_y selon l'épaisseur, f_u ; NF EN 1993-1-1 Tab. 3.1).
   ===================================================================== */
const ASM = (() => {
  /* boulons : d, d0 (trou normal, NF EN 1090-2), A (tige lisse), As (section résistante, NF EN ISO 898-1), en mm et mm² */
  const BOULONS = { M8: [8, 9, 50.3, 36.6], M10: [10, 11, 78.5, 58], M12: [12, 13, 113, 84.3], M14: [14, 15, 154, 115], M16: [16, 18, 201, 157], M18: [18, 20, 254, 192],
    M20: [20, 22, 314, 245], M22: [22, 24, 380, 303], M24: [24, 26, 452, 353], M27: [27, 30, 573, 459], M30: [30, 33, 707, 561], M33: [33, 36, 855, 694], M36: [36, 39, 1018, 817] };
  /* classes de qualité : f_yb, f_ub (MPa), NF EN 1993-1-8 Tab. 3.1 */
  const CLASSES = { "4.6": [240, 400], "4.8": [320, 400], "5.6": [300, 500], "5.8": [400, 500], "6.8": [480, 600], "8.8": [640, 800], "10.9": [900, 1000] };
  /* coefficients partiels : γ_M0 = γ_M1 = 1,0 (NF EN 1993-1-1/NA) ; NF EN 1993-1-8/NA clause 2.2(2) (vérifiée sur le texte) :
     γ_M2 = 1,25 ; γ_M3 = 1,1 ; γ_M3,ser = 1,25 ; γ_M4 = γ_M5 = γ_M6,ser = 1,0 ; γ_M7 = 1,1 */
  const GAMMA = { M0: 1.0, M1: 1.0, M2: 1.25, M3: 1.1, M3ser: 1.25, M4: 1.0, M5: 1.0, M6ser: 1.0, M7: 1.1 };
  /* facteur de corrélation des soudures d'angle, NF EN 1993-1-8 Tab. 4.1 */
  const BETA_W = { S235: 0.8, S275: 0.85, S355: 0.9 };
  const gM0 = GAMMA.M0, gM2 = GAMMA.M2, gM3 = GAMMA.M3;

  const nomNuance = (nu) => String(nu || "S235").replace(/\s.*$/, "");
  /* acier d'une pièce : f_y selon l'épaisseur (t > 40 mm : 2e valeur de NUANCES ; t omis : t ≤ 40 mm), f_u, β_w */
  function acier(nu, t) {
    const n = nomNuance(nu), v = (typeof NUANCES !== "undefined" && NUANCES[n]) || (typeof NUANCES !== "undefined" && NUANCES.S235);
    if (!v) throw new Error("ASM : commun/acier.js (NUANCES) doit être chargé avant commun/assemblages.js");
    return { nuance: NUANCES[n] ? n : "S235", fy: t > 40 ? v[1] : v[0], fu: v[2], betaW: BETA_W[n] || BETA_W.S235 };
  }
  /* résistance de calcul d'une soudure d'angle (contrainte équivalente, méthode directionnelle §4.5.3.2) : f_u/(β_w·γ_M2) */
  const limSoudure = (nu) => { const a = acier(nu); return a.fu / (a.betaW * gM2); };

  const boulon = (b) => { const k = typeof b === "number" ? "M" + b : String(b), B = BOULONS[k]; if (!B) throw new Error(`ASM : boulon ${b} inconnu`); return { nom: k, d: B[0], d0: B[1], A: B[2], As: B[3] }; };
  const classe = (c) => { const C = CLASSES[String(c)]; if (!C) throw new Error(`ASM : classe ${c} inconnue`); return { classe: String(c), fyb: C[0], fub: C[1] }; };
  /* diamètre de trou : d + jeu ; jeu normal (NF EN 1090-2 Tab. 11) : 1 mm jusqu'à M14 (M12 percé à 13 mm, M10 à 11 mm, choix de l'utilisateur du 31/12/2026), 2 mm jusqu'à M24, 3 mm au-delà */
  const jeuN = (d) => (d <= 14 ? 1 : d <= 24 ? 2 : 3);
  const d0 = (b, jeu) => { const d = boulon(b).d; return d + (jeu ?? jeuN(d)); };

  /* ---- boulons (§3.6.1, Tab. 3.4) ---- */
  /* α_v : 0,6 si le plan de cisaillement passe par la partie lisse, ou pour les classes 4.6, 5.6 et 8.8 ; 0,5 sinon */
  const alphaV = (cl, filete) => (!filete ? 0.6 : (["4.6", "5.6", "8.8"].includes(String(cl)) ? 0.6 : 0.5));
  /* cisaillement, par plan : α_v·f_ub·A/γ_M2 (A = A_s si le plan passe par le filetage) */
  const FvRd = (b, cl, filete) => { const B = boulon(b); return alphaV(cl, filete) * classe(cl).fub * (filete ? B.As : B.A) / gM2; };
  /* traction : k_2·f_ub·A_s/γ_M2 (k_2 = 0,9 ; 0,63 pour une vis à tête fraisée) */
  const FtRd = (b, cl, k2 = 0.9) => k2 * classe(cl).fub * boulon(b).As / gM2;
  /* poinçonnement de la pièce sous la tête ou l'écrou : 0,6·π·d_m·t_p·f_u/γ_M2 */
  const BpRd = (dm, tp, fu) => 0.6 * Math.PI * dm * tp * fu / gM2;
  /* diamètre moyen d_m de la tête ou de l'écrou : moyenne du surplat s et du surangle e (NF EN ISO 4014 / 4032, absentes du référentiel : M16 recoupé sur une note de comparaison, autres valeurs à vérifier ; côté sécurité pour la boulonnerie HR / HV, dont les surplats sont plus larges : NF EN 14399-4 Tab. 2, s = 22 / 27 / 32 / 36 / 41 mm de M12 à M24) */
  const TETES = { M8: [13, 14.38], M10: [16, 17.77], M12: [18, 20.03], M14: [21, 23.36], M16: [24, 26.75], M18: [27, 30.14], M20: [30, 33.53], M22: [34, 37.72], M24: [36, 39.98], M27: [41, 45.2], M30: [46, 50.85], M33: [50, 55.37], M36: [55, 60.79] };
  const dm = (b) => { const T = TETES[boulon(b).nom]; return (T[0] + T[1]) / 2; };
  /* interaction cisaillement + traction */
  const interactionVT = (FvEd, FvRd_, FtEd, FtRd_) => FvEd / FvRd_ + FtEd / (1.4 * FtRd_);
  /* pression diamétrale (Tab. 3.4) : direction de l'effort (v : rive R, intérieur I) et perpendiculaire (h) ; kt = 0,8 pour les trous surdimensionnés */
  function FbRd(o) { const { e1, p1, e2, p2, d0, d, t, fu, fub, kt } = o;   // p2 (entraxe perpendiculaire à l'effort) facultatif : boulon de rive, k_1 = min(2,8·e_2/d_0 − 1,7 ; 1,4·p_2/d_0 − 1,7 ; 2,5)
    const k1r = Math.min(2.8 * e2 / d0 - 1.7, p2 > 0 ? 1.4 * p2 / d0 - 1.7 : Infinity, 2.5), k1i = Math.min(1.4 * p1 / d0 - 1.7, 2.5);
    const abr = Math.min(e1 / (3 * d0), fub / fu, 1), abi = Math.min(p1 / (3 * d0) - 0.25, fub / fu, 1), abh = Math.min(e2 / (3 * d0), fub / fu, 1);
    const F = (k, a) => Math.max(0, k) * a * fu * d * t / gM2 * kt;
    return { vR: F(k1r, abr), vI: F(k1r, abi), hR: F(k1r, abh), hI: F(k1i, abh), k1r, k1i, abr, abi, abh }; }

  /* ---- glissement (§3.9.1) : F_s,Rd = k_s·n·μ·(F_p,C − 0,8·F_t,Ed)/γ_M3, F_p,C = 0,7·f_ub·A_s ---- */
  const FpC = (b, cl) => 0.7 * classe(cl).fub * boulon(b).As;
  const FsRd = (o) => { const { b, cl, mu, ks = 1, n = 1, FtEd = 0, gM = gM3 } = o; return ks * n * mu * (FpC(b, cl) - 0.8 * FtEd) / gM; };

  /* ---- crapaud « maison » (4.24) : levier appuyé sur la semelle existante (à a du boulon) et sur son talon (à b du boulon). F : effort d'arrachement
     repris par la semelle au droit du crapaud. Équilibre : traction du boulon T = F·(a + b)/b (effet de levier à inclure dans F_t,Ed, §3.11 et Tab. 3.4) ;
     serrage transmis à la semelle N_c = F_p,C·b/(a + b) ; F_s,Rd = k_s·n·μ·(F_p,C − 0,8·T)/γ_M3 · b/(a + b) = k_s·n·μ·(N_c − 0,8·F)/γ_M3. a = 0 : boulon seul ---- */
  const crapaud = (o) => { const { b, cl, F = 0, ca = 0, cb = 1, Cmax = Infinity } = o, kT = (ca + cb) / cb, T = kT * F, Np = FpC(b, cl) / kT, plein = FsRd({ ...o, FtEd: T }) / kT;
    return { kT, T, Np, Nc: Math.min(Np, Cmax), Cmax, rf: F / Cmax, FtRd: FtRd(b, cl), FsRd: Cmax === Infinity ? plein : Math.max(Math.min(plein, FsRd({ ...o, FtEd: 0 }) / FpC(b, cl) * (Cmax - F)), 0) }; };
  /* flexion du crapaud (4.29), au droit du boulon, section nette L − d0 : M_Rd = (L − d0)·t²/4·f_y/γM0 (NF EN 1993-1-1 §6.2.5). L'appui sur la semelle ne peut dépasser Cmax = M_Rd/a :
     il plafonne le serrage (N_c ≤ Cmax) et, une fois l'arrachement F appliqué, le contact semelle – platine qui frotte (Cmax − F). a, t, L en mm ; N */
  const crapaudFlex = ({ b, a, t, L, fy }) => { const net = Math.max(L - d0(b), 0), MRd = net * t * t / 4 * fy / GAMMA.M0; return { net, MRd, Cmax: MRd / a }; };
  /* arrachement d'une file de crapauds (moment M en travers du profilé existant, arrachement N ≥ 0) : sLat = entraxe des boulons, w = demi-largeur de semelle ;
     les deux files tirent : bras de levier entre appuis des crapauds, sLat − 2a ; une seule file tire : pivot sur le bord opposé de la semelle */
  const fileCrapauds = ({ N = 0, M = 0, sLat, w, ca }) => { const n = Math.max(N, 0), m = Math.abs(M), z2 = Math.max(sLat - 2 * ca, 0.001), z1 = Math.max(sLat / 2 + w - ca, 0.001); return m / z2 <= n / 2 ? n / 2 + m / z2 : (m + n * w) / z1; };

  /* ---- cisaillement de bloc (§3.10.2) : (3.9) centré f_u·A_nt/γ_M2 + f_y·A_nv/(√3·γ_M0) ; (3.10) excentré 0,5·f_u·A_nt/γ_M2 + … ---- */
  const bloc = (o) => (o.excentre ? 0.5 * o.fu : o.fu) * o.Ant / gM2 + o.fy * o.Anv / Math.sqrt(3) / gM0;

  /* ---- pinces et entraxes (Tab. 3.3) : alertes minimales et maximales (textes HTML) ---- */
  function dispositions(o) {
    const { e1, e2, p1, p2, d0, t, n = 2, nr = 1 } = o, f = (v) => fmtN(v, 0), mini = [], maxi = [];
    if (e1 < 1.2 * d0) mini.push(`e<sub>1</sub> = ${e1} &lt; 1,2·d<sub>0</sub> = ${f(1.2 * d0)} mm`);
    if (n > 1 && p1 < 2.2 * d0) mini.push(`p<sub>1</sub> = ${p1} &lt; 2,2·d<sub>0</sub> = ${f(2.2 * d0)} mm`);
    if (e2 < 1.2 * d0) mini.push(`e<sub>2</sub> = ${e2} &lt; 1,2·d<sub>0</sub> = ${f(1.2 * d0)} mm`);
    if (nr > 1 && (p2 || 0) < 2.4 * d0) mini.push(`p<sub>2</sub> &lt; 2,4·d<sub>0</sub> = ${f(2.4 * d0)} mm`);
    if (e1 > 4 * t + 40) maxi.push(`e<sub>1</sub> &gt; 4t + 40 = ${f(4 * t + 40)} mm (corrosion, Tab. 3.3)`);
    if (n > 1 && p1 > Math.min(14 * t, 200)) maxi.push(`p<sub>1</sub> &gt; min(14t ; 200) = ${f(Math.min(14 * t, 200))} mm`);
    return { mini, maxi };
  }

  /* ---- liaison des modules du projet avec AS2 (3.30) : aller fip.as2.pre (envoi ponctuel, effacé à la lecture), retour fip.as2.retour[clé] ----
     envoi : { t, src, srcCourt, retour (lien), cle, emp (empreinte des efforts), poutre, poteau, nuance, deux, angle (nœud d'angle), C:[{ nom, M, V, M2, N, Vy, Mz, T, sis }] (daN, daN·m), info }
     retour : { t, u, emp, desc, comb, modifie, partiel, nonCouverts, champs (saisie du nœud, restituée à la réouverture), poutre, poteau } */
  /* règle FIP (4.14, accord de l'utilisateur du 30/12/2026, essais Nastran du même jour) : taux ≤ 90 % pour une barre soudée sur un tube ; n'est pas une exigence de la NF EN 1993-1-8 */
  const LIM_TUBE = 0.9, limTaux = (r) => (r && r.type === "sou" && /^(SHS|RHS)/.test(r.poteau || "") ? LIM_TUBE : 1);
  const lienModule = (PRE, RET, CODE) => {
    const esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    const empreinte = (x) => { const t = JSON.stringify(x); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    const envoyer = (pre) => { try { localStorage.setItem(PRE, JSON.stringify(pre)); return true; } catch (e) { return false; } };
    const recevoir = () => { const p = lire(PRE); try { localStorage.removeItem(PRE); } catch (e) { } return p && p.cle && Date.now() - (p.t || 0) < 36e5 ? p : null; };   // envoi de moins d'une heure
    const retour = (cle) => (lire(RET) || {})[cle] || null;
    const renvoyer = (cle, o) => { const R = lire(RET) || {}; R[cle] = o; try { localStorage.setItem(RET, JSON.stringify(R)); } catch (e) { } };
    function badge(cle, emp) { const r = retour(cle); if (!r) return `<span class="note">non vérifié dans ${CODE}</span>`;
      const lim = limTaux(r), ok = isFinite(r.u) && r.u <= lim + 1e-9, perime = emp && r.emp !== emp, d = new Date(r.t).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      return `<span style="font-weight:700;color:${perime || (ok && r.partiel) ? "#b26a00" : ok ? "#1d7a36" : "#c0141c"}">${perime ? "⚠" : ok ? (r.partiel ? "⚠" : "✔") : "✘"} ${CODE} : ${isFinite(r.u) ? Math.round(r.u * 100) + " %" : "non vérifiable"}${lim < 1 && r.u > lim + 1e-9 && r.u <= 1 ? " (limite FIP 90 % sur tube)" : ""}</span> <span class="note">${esc(r.desc || "")} (${d})${r.partiel ? " – points non couverts par le nœud type : " + esc(r.nonCouverts || "") : ""}${r.modifie ? " – efforts modifiés dans " + CODE : ""}${perime ? " – efforts modifiés depuis : à relancer" : ""}</span>`; }
    return { PRE, RET, empreinte, envoyer, recevoir, retour, renvoyer, badge };
  };
  /* LIEN : AS2 ; LIEN1 (3.62) : même mécanisme pour AS1 (barre tendue : { t, src, srcCourt, retour, cle, emp, type, prof, NEd (kN), nuance } → { t, u, emp, desc, modifie }) */
  const LIEN = lienModule("fip.as2.pre", "fip.as2.retour", "AS2"), LIEN1 = lienModule("fip.as1.pre", "fip.as1.retour", "AS1");

  /* ---- section en I reconstituée soudée (PRS, 3.42) : mm → propriétés au format PROFILS (cm, cm², cm³, cm⁴), mêmes formules que PORTIQUE.sectionI (A1),
     sans congé ; r = s = √2·a (a : gorge des soudures âme – semelles) : la NF EN 1993-1-8 prend s = √2·a_c pour une section soudée là où elle prend r
     pour un laminé (§6.2.6.2 (1) b_eff,c,wc ; Tab. 6.2 : m = … − 0,8·a·√2) ; A_vz = h_w·t_w (η = 1 : permis quelle que soit la nuance par la NF EN 1993-1-5/NA, clause 5.1 (2), et la note du §6.2.6 (3) de la NF EN 1993-1-1 ; valeur recommandée 1,2 jusqu'à S460, côté sécurité de 17 %) ---- */
  function sectionPRS(h, b, tw, tf, a, nom) {
    h = +h; b = +b; tw = +tw; tf = +tf; a = Math.max(0, +a || 0);
    if (!(h > 2 * tf && b >= tw && tw > 0 && tf > 0)) return null;
    const hw = h - 2 * tf, A = 2 * b * tf + hw * tw, Iy = (b * h ** 3 - (b - tw) * hw ** 3) / 12, Iz = (2 * tf * b ** 3 + hw * tw ** 3) / 12;
    const Wply = b * tf * (h - tf) + tw * hw * hw / 4, Wplz = tf * b * b / 2 + hw * tw * tw / 4, It = (2 * b * tf ** 3 + (h - tf) * tw ** 3) / 3, Iw = tf * b ** 3 * (h - tf) ** 2 / 24;
    const fm = (v) => String(+(+v).toFixed(1)).replace(".", ",");
    return { f: "PRS", n: nom || `PRS ${fm(h)}×${fm(b)}×${fm(tw)}×${fm(tf)}`, h, b, tw, tf, a, r: Math.SQRT2 * a, soude: true,
      A: A / 100, Iy: Iy / 1e4, Iz: Iz / 1e4, Wely: 2 * Iy / h / 1e3, Wply: Wply / 1e3, Welz: 2 * Iz / b / 1e3, Wplz: Wplz / 1e3,
      iy: Math.sqrt(Iy / A) / 10, iz: Math.sqrt(Iz / A) / 10, It: It / 1e4, Iw: Iw / 1e6, Avz: hw * tw / 100, Avy: 2 * b * tf / 100, m: A * 7850 / 1e6 };
  }

  /* ---- torseurs des barres d'un nœud (3.39) ----
     SCU : X le long de la poutre (depuis le poteau), Y transversal, Z vertical ↑ (trièdre direct, comme S1).
     Barre : repère local x le long de la barre depuis le nœud, z dans le plan de l'âme, y = z ∧ x.
     Torseur d'une barre t = [N, Vy, Vz, Mx, My, Mz] (daN, daN·m) : action de la barre sur le nœud, réduite au nœud (intersection des axes), dans son repère local.
       N > 0 : traction ; Vy, Vz : la barre tire le nœud vers +y, +z ; Mx : torsion ; My > 0 : fibres côté +z tendues (semelle haute d'une poutre : convention de S1) ;
       Mz > 0 : fibres côté −y tendues. Torseur dans la barre à la distance s du nœud (sans charge entre le nœud et s) : My(s) = My + s·Vz, Mz(s) = Mz − s·Vy.
     Barre d'appui (charges non en équilibre) : torseur égal à l'opposé de la somme des autres (réactions). */
  const TORS = (() => {
    const cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], Z6 = [0, 0, 0, 0, 0, 0];
    const COMP = ["N", "Vy", "Vz", "Mx", "My", "Mz"];
    /* barres du nœud : type 'pp' (poutre – poteau), 'cont' (continuité, faîtage), 'tete' (poteau sous poutre) ; o : { angle (°), deux (seconde poutre), hb (hauteur de la poutre), tp (platine) } */
    function barres(type, o = {}) {
      const a = (o.angle || 0) * Math.PI / 180, c = Math.cos(a), s = Math.sin(a); let B;
      if (type === "tete") B = [{ id: "pg", nom: "Poutre gauche", x: [-1, 0, 0], z: [0, 0, 1] }, { id: "pd", nom: "Poutre droite", x: [1, 0, 0], z: [0, 0, 1] }, { id: "pot", nom: "Poteau", x: [0, 0, -1], z: [1, 0, 0], appui: true }];
      else if (type === "cont") B = [{ id: "p1", nom: "Poutre", x: [c, 0, -s], z: [s, 0, c] }, { id: "p2", nom: "Poutre 2", x: [-c, 0, -s], z: [-s, 0, c], appui: true }];
      else { B = [{ id: "p1", nom: "Poutre", x: [c, 0, s], z: [-s, 0, c] }]; if (o.deux) B.push({ id: "p2", nom: "Poutre 2", x: [-c, 0, s], z: [s, 0, c] });
        B.push({ id: "ph", nom: "Poteau haut", x: [0, 0, 1], z: [1, 0, 0] }, { id: "pb", nom: "Poteau bas", x: [0, 0, -1], z: [1, 0, 0], appui: true }); }
      return B.map((b) => ({ ...b, y: cr(b.z, b.x) }));
    }
    const glob = (b, t) => { t = t || Z6; const F = [0, 1, 2].map((k) => b.x[k] * t[0] + b.y[k] * t[1] + b.z[k] * t[2]), M = [0, 1, 2].map((k) => b.x[k] * t[3] + b.y[k] * t[4] + b.z[k] * t[5]); return [F, M]; };
    const loc = (b, F, M) => [dot(b.x, F), dot(b.y, F), dot(b.z, F), dot(b.x, M), dot(b.y, M), dot(b.z, M)];
    /* bilan au nœud. V : { id: t } ; eq : charges en équilibre (toutes les barres saisies).
       Retour : { V (torseurs complets : appui calculé si eq faux), res (résultante [FX, FY, FZ, MX, MY, MZ] des torseurs saisis, appui exclu si eq faux), ok (équilibre à 1 % près), appui (id) } */
    function bilan(B, V, eq) {
      const S = [0, 0, 0, 0, 0, 0], ap = B.find((b) => b.appui), W = {};
      B.forEach((b) => { W[b.id] = (V && V[b.id] ? V[b.id] : Z6).map((v) => +v || 0); if (!eq && b.appui) return; const [F, M] = glob(b, W[b.id]); for (let k = 0; k < 3; k++) { S[k] += F[k]; S[3 + k] += M[k]; } });
      if (!eq && ap) W[ap.id] = loc(ap, S.slice(0, 3).map((v) => -v), S.slice(3).map((v) => -v)).map((v) => (Math.abs(v) < 1e-9 ? 0 : v));
      const mF = Math.max(1, ...B.flatMap((b) => W[b.id].slice(0, 3).map(Math.abs))), mM = Math.max(1, ...B.flatMap((b) => W[b.id].slice(3).map(Math.abs)));
      const ok = !eq || (Math.hypot(S[0], S[1], S[2]) <= 0.01 * mF && Math.hypot(S[3], S[4], S[5]) <= 0.01 * mM);
      return { V: W, res: S, ok, appui: ap ? ap.id : null };
    }
    /* efforts de l'assemblage déduits des torseurs (unités de saisie) : { M, V, M2, N, Vy, Mz, T, Mb, NCol (poteau), sigCol (contrainte de compression de l'âme du poteau
       au droit des congés, N/mm², poutre – poteau), kwc (si o.fyc) }. o : { poteau (profilé, cm²/cm⁴), fyc (f_y de l'âme du poteau), hb, tp (mm) } */
    function assemblage(type, B, W, o = {}) {
      const t = (id) => W[id] || Z6;
      if (type === "tete") { const P = t("pot"), sp = ((o.hb || 0) / 2 + (o.tp || 0)) / 1000;   // tête du poteau sous la platine : s = h_b/2 + t_p depuis le nœud
        return { N: P[0], M: -(P[4] + sp * P[2]), V: Math.abs(P[2]), Mb: Math.max(Math.abs(t("pg")[4]), Math.abs(t("pd")[4])), Vy: P[1], Mz: P[5], T: P[3] }; }
      const p1 = t("p1"), p2 = W.p2 ? t("p2") : null, a = type === "cont" && p2 && Math.abs(p2[4]) > Math.abs(p1[4]) ? p2 : p1;
      const R = { M: a[4], V: Math.abs(a[2]), N: a[0], Vy: a[1], Mz: a[5], T: a[3] };
      if (type === "pp") { if (p2) R.M2 = p2[4]; const pc = o.poteau;
        if (pc) { const zr = pc.h / 2 - pc.tf - pc.r, sg = (q) => -q[0] * 10 / (pc.A * 100) + Math.abs(q[4]) * 1e4 * zr / (pc.Iy * 1e4); R.sigCol = Math.max(0, sg(t("ph")), sg(t("pb"))); R.NCol = Math.min(t("ph")[0], t("pb")[0]);
          if (o.fyc) R.kwc = R.sigCol > 0.7 * o.fyc ? Math.max(0, 1.7 - R.sigCol / o.fyc) : 1; } }   // §6.2.6.2 (2) : k_wc de l'âme du poteau comprimée
      return R;
    }
    /* torseurs à partir des efforts de l'assemblage (saisie simplifiée ou envoi de S1) : c = { M, V, M2, N, Vy, Mz, T, Mb } ; o : { deux, hb, tp } */
    function depuis(type, c, o = {}) {
      const g = (k) => +c[k] || 0;
      if (type === "tete") { const sp = ((o.hb || 0) / 2 + (o.tp || 0)) / 1000, Mt = g("M") + sp * g("V"), Mb = Math.abs(g("Mb")), pd = Mt >= 0 ? Mb : Mb + Mt, pg = Mt >= 0 ? Mb - Mt : Mb;
        return { pg: [g("V") / 2, 0, g("N") / 2, 0, pg, 0], pd: [-g("V") / 2, 0, g("N") / 2, 0, pd, 0] }; }
      const W = { p1: [g("N"), g("Vy"), -g("V"), g("T"), g("M"), g("Mz")] };
      if (type === "pp") { if (o.deux) W.p2 = [0, 0, -g("V"), 0, c.M2 == null ? g("M") : g("M2"), 0]; W.ph = [0, 0, 0, 0, 0, 0]; }
      return W;
    }
    return { COMP, barres, glob, loc, bilan, assemblage, depuis };
  })();

  /* Rigidité axiale d'une attache boulonnée travaillant au cisaillement (3.65, indicative).
     Transposition FIP des composantes k_11 (boulons cisaillés) et k_12 (pression diamétrale) du Tab. 6.11 de la NF EN 1993-1-8,
     déjà retenue pour l'éclissage (3.59, validée le 10/12/2026) : la norme ne donne pas de rigidité axiale pour une attache de barre.
     o = { d, d0, fub, n (boulons), plans (1 | 2), excentre, plats:[{ t, fu, e (pince dans le sens de l'effort), p (entraxe), nb (plats identiques) }] }
     K = E / (1/k_11 + Σ 1/k_12) en N/mm ; valeur prudente Kpr = K / kNotes, calée sur dix notes en plaques (lot 8, manuel) :
     kNotes = 3 pour une attache centrée (formule 0,5 à 2,6 fois les notes), 8 pour une barre attachée d'un seul côté du gousset
     (cornière simple : 7,7 fois la note). Le glissement dans les jeux des trous (d_0 − d par attache) n'est pas compris. */
  function rigAttache(o) {
    const E = 210000, d = o.d, n = Math.max(1, o.n | 0), m = o.plans === 2 ? 2 : 1;
    const k11 = m * 16 * n * d * d * o.fub / (E * 16);
    const k12 = (o.plats || []).filter((p) => p && p.t > 0).map((p) => { const kb = Math.min(0.25 * p.e / d + 0.5, n > 1 && p.p > 0 ? 0.25 * p.p / d + 0.375 : Infinity, 1.25), kt = Math.min(1.5 * p.t / 16, 2.5); return (p.nb || 1) * 24 * n * kb * kt * d * p.fu / E; });
    const kc = 1 / (1 / k11 + k12.reduce((s, k) => s + 1 / k, 0)), kNotes = o.excentre ? 8 : 3, K = E * kc;
    return { k11, k12, kc, K, kNotes, Kpr: K / kNotes, glis: (o.d0 || d) - d };
  }

  /* ---- crapauds du catalogue (4.28) : effort par crapaud, 4 crapauds. M : moment en travers du profilé existant, repris sur sa semelle de largeur b (et non sur l'entraxe
     des boulons, plus grand) : ΔN = 3·M/b pour les 4 boulons (ETE-13/0300 §4.2.2.3, formule à vérifier sur le PDF) ; équilibre simple, pivot au bord : M/(2b) par crapaud, dépassé
     de 50 %. Ml : moment le long du profilé, repris par l'entraxe sL des boulons */
  const crapaudCat = ({ N = 0, M = 0, b, Ml = 0, sL = 1 }) => Math.max(N, 0) / 4 + 3 * Math.abs(M) / (4 * b) + Math.abs(Ml) / (2 * sL);
  /* Lindapter types A et B, boulon 8.8 : charges utiles du fabricant, coefficient de sécurité 5 (fiches produit en ligne, lues le 31/12/2026). T : traction par boulon (kN) ;
     V2 : glissement pour 2 boulons (kN) ; C : couple, filetage non lubrifié (N·m). M8 et M10 : pas de glissement publié, donc non proposés */
  const LINDAPTER = { 12: { T: 5.8, V2: 0.9, C: 69 }, 16: { T: 8.5, V2: 1.7, C: 147 }, 20: { T: 14.7, V2: 3.0, C: 285 }, 24: { T: 19.7, V2: 4.5, C: 491 } };
  return { LIM_TUBE, limTaux, rigAttache, LIEN, LIEN1, TORS, sectionPRS, BOULONS, CLASSES, GAMMA, BETA_W, TETES, dm, acier, limSoudure, boulon, classe, d0, alphaV, jeuN, FvRd, FtRd, BpRd, interactionVT, FbRd, FpC, FsRd, crapaud, crapaudFlex, fileCrapauds, crapaudCat, LINDAPTER, bloc, dispositions };
})();
