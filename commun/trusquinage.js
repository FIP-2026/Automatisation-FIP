/* =====================================================================
   TRUSQUINAGE FIP (4.16), objet TRUS : position et diamètre des boulons dans les ailes des profilés en I ou H
   ---------------------------------------------------------------------
   Règles de la table « Trusquinage FIP » du référentiel (Modèles Advance Steel, 15/12/2026), recalculées ici à partir des dimensions du catalogue
   (tous les I et H, HEM et PRS compris). Boulons ordinaires M10 à M24, d_0 = d + 2. Deux files symétriques par rapport à l'âme, écartement g :
     dégagement c de l'axe du trou à la face de l'âme : max(R + 0,7·r ; Ø rondelle/2 + r), R = 0,577·s + 5 (douille), s surplat, r congé ;
     g_min = max(t_w + 2·c ; 2,4·d_0) ; g_max = b − 2,4·d_0 (pince 1,2·d_0, NF EN 1993-1-8 Tab. 3.3) ; pince visée 1,5·d_0 : g ≤ b − 3·d_0 ;
     g : multiple de 5 mm le plus proche du milieu de la plage qui respecte 1,5·d_0 ; sinon le plus petit admissible (pince réduite) ; sinon boulon impossible.
     ailes larges : files intérieures / extérieures g_1 / g_2 quand deux files tiennent de chaque côté de l'âme.
   Boulons HR (NF EN 14399, surplats plus grands) et serrage à la clé plate : non couverts.
   ===================================================================== */
const TRUS = (() => {
  const B = { M10: [10, 17, 20], M12: [12, 19, 24], M16: [16, 24, 30], M20: [20, 30, 37], M24: [24, 36, 44] };   // d, surplat s, Ø extérieur de la rondelle (NF EN ISO 7089)
  const haut = (v, p) => Math.ceil(v / p - 1e-9) * p, bas = (v, p) => Math.floor(v / p + 1e-9) * p;
  /* aile d'un I ou H : { g, reduit (pince < 1,5·d_0), g1, g2, min, max } ; g absent : ce boulon ne tient pas dans l'aile ; null : boulon hors table */
  function aile(p, boulon) {
    const q = B[boulon]; if (!q || !p) return null; const [d, s, dw] = q, d0 = d + 2, r = p.r || 0, R = 0.577 * s + 5, c = Math.max(R + 0.7 * r, dw / 2 + r);
    const min = Math.max(p.tw + 2 * c, 2.4 * d0), max = p.b - 2.4 * d0, pref = p.b - 3 * d0, L = []; for (let x = haut(min / 2, 2.5); x <= max / 2 + 1e-9; x += 2.5) L.push(x);
    if (!L.length) return { min, max }; const K = L.filter((x) => x <= pref / 2 + 1e-9), m = (min + pref) / 4;
    const x = K.length ? K.reduce((a, b) => (Math.abs(b - m) <= Math.abs(a - m) + 1e-9 ? b : a)) : L[0], a1 = haut(min / 2, 2.5), a2 = bas(pref / 2, 2.5), deux = a2 - a1 >= Math.max(2.4 * d0, R + 0.577 * s) - 1e-9;
    return { g: 2 * x, reduit: !K.length, min, max, ...(deux ? { g1: 2 * a1, g2: 2 * a2 } : {}) };
  }
  /* plus gros boulon de la table qui tient dans l'aile */
  const maxi = (p) => Object.keys(B).filter((b) => (aile(p, b) || {}).g).pop() || null;
  return { aile, maxi };
})();
