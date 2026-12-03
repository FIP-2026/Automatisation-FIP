/* =====================================================================
   SOCLE COMMUN DES ASSEMBLAGES (phase 0 d'AS2) — objet ASM
   ---------------------------------------------------------------------
   Tables uniques (boulons, classes, coefficients partiels, β_w, aciers) et briques de vérification
   NF EN 1993-1-8 + AN, partagées par AS1 (commun/tendues.js), AN1 (ancrages/) et S1 (fixations).
   Le code des briques reprend celui d'AS1, validé sur le classeur BE CM (tests du manuel).
   Unités : N, mm, MPa (N/mm²) en entrée et en sortie.
   ASM.LIEN : liaison des modules du projet avec AS2 (envoi des efforts d'un nœud, retour du taux).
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
  /* diamètre de trou : d + jeu (jeu par défaut 2 mm jusqu'à M24, 3 mm au-delà) */
  const d0 = (b, jeu) => { const d = boulon(b).d; return d + (jeu ?? (d <= 24 ? 2 : 3)); };

  /* ---- boulons (§3.6.1, Tab. 3.4) ---- */
  /* α_v : 0,6 si le plan de cisaillement passe par la partie lisse, ou pour les classes 4.6, 5.6 et 8.8 ; 0,5 sinon */
  const alphaV = (cl, filete) => (!filete ? 0.6 : (["4.6", "5.6", "8.8"].includes(String(cl)) ? 0.6 : 0.5));
  /* cisaillement, par plan : α_v·f_ub·A/γ_M2 (A = A_s si le plan passe par le filetage) */
  const FvRd = (b, cl, filete) => { const B = boulon(b); return alphaV(cl, filete) * classe(cl).fub * (filete ? B.As : B.A) / gM2; };
  /* traction : k_2·f_ub·A_s/γ_M2 (k_2 = 0,9 ; 0,63 pour une vis à tête fraisée) */
  const FtRd = (b, cl, k2 = 0.9) => k2 * classe(cl).fub * boulon(b).As / gM2;
  /* poinçonnement de la pièce sous la tête ou l'écrou : 0,6·π·d_m·t_p·f_u/γ_M2 */
  const BpRd = (dm, tp, fu) => 0.6 * Math.PI * dm * tp * fu / gM2;
  /* diamètre moyen d_m de la tête ou de l'écrou : moyenne du surplat s et du surangle e (NF EN ISO 4014 / 4032 ; M16 recoupé sur une note de comparaison, autres valeurs à vérifier) */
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
  const LIEN = (() => {
    const PRE = "fip.as2.pre", RET = "fip.as2.retour", esc = (t) => String(t ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
    const lire = (k) => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
    const empreinte = (x) => { const t = JSON.stringify(x); let h = 5381; for (let i = 0; i < t.length; i++) h = ((h << 5) + h + t.charCodeAt(i)) | 0; return (h >>> 0).toString(36); };
    const envoyer = (pre) => { try { localStorage.setItem(PRE, JSON.stringify(pre)); return true; } catch (e) { return false; } };
    const recevoir = () => { const p = lire(PRE); try { localStorage.removeItem(PRE); } catch (e) { } return p && p.cle && Date.now() - (p.t || 0) < 36e5 ? p : null; };   // envoi de moins d'une heure
    const retour = (cle) => (lire(RET) || {})[cle] || null;
    const renvoyer = (cle, o) => { const R = lire(RET) || {}; R[cle] = o; try { localStorage.setItem(RET, JSON.stringify(R)); } catch (e) { } };
    function badge(cle, emp) { const r = retour(cle); if (!r) return '<span class="note">non vérifié dans AS2</span>';
      const ok = isFinite(r.u) && r.u <= 1, perime = emp && r.emp !== emp, d = new Date(r.t).toLocaleString("fr-FR", { day: "2-digit", month: "2-digit", hour: "2-digit", minute: "2-digit" });
      return `<span style="font-weight:700;color:${perime || (ok && r.partiel) ? "#b26a00" : ok ? "#1d7a36" : "#c0141c"}">${perime ? "⚠" : ok ? (r.partiel ? "⚠" : "✔") : "✘"} AS2 : ${isFinite(r.u) ? Math.round(r.u * 100) + " %" : "non vérifiable"}</span> <span class="note">${esc(r.desc || "")} (${d})${r.partiel ? " – points non couverts par le nœud type : " + esc(r.nonCouverts || "") : ""}${r.modifie ? " – efforts modifiés dans AS2" : ""}${perime ? " – efforts modifiés depuis : à relancer" : ""}</span>`; }
    return { PRE, RET, empreinte, envoyer, recevoir, retour, renvoyer, badge };
  })();

  return { LIEN, BOULONS, CLASSES, GAMMA, BETA_W, TETES, dm, acier, limSoudure, boulon, classe, d0, alphaV, FvRd, FtRd, BpRd, interactionVT, FbRd, FpC, FsRd, bloc, dispositions };
})();
