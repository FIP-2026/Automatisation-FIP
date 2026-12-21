/* =====================================================================
   ICPE — séisme des équipements critiques (installations Seveso)
   Arrêté du 4 octobre 2010 modifié (arrêté du 15 février 2018), section II, art. 9 à 14-2.
   Valeurs recopiées du texte (impression Légifrance du 16/12/2026).
   Utilisé par C1 (climat/index.html) et par les tests du manuel.
   Les accélérations sont données au rocher (classe A) pour la période de retour visée :
   elles s'utilisent telles quelles, SANS coefficient d'importance γI.
   ===================================================================== */
const ICPE = (() => {
  const g = 9.81;
  /* art. 14-1-I : [a_g horizontale, a_vg verticale] en m/s² par zone de sismicité */
  const AG = {
    nouvelle:  { 1: [0.88, 0.79], 2: [1.54, 1.39], 3: [2.42, 2.18], 4: [3.52, 2.82], 5: [6.60, 5.28] },   // I-a : 5 000 ans
    existante: { 1: [0.74, 0.67], 2: [1.30, 1.17], 3: [2.04, 1.84], 4: [2.96, 2.37], 5: [5.55, 4.44] } }; // I-b : 3 000 ans
  const RETOUR = { nouvelle: 5000, existante: 3000 }, ARTICLE = { nouvelle: "14-1-I-a", existante: "14-1-I-b" };
  /* art. 14-1-II et III : [S, TB, TC, TD] — indice 0 : zones 1 à 3 ; indice 1 : zones 4 et 5 */
  const SOL = { A: [[1, .03, .2, 2.5], [1, .15, .4, 2]], B: [[1.35, .05, .25, 2.5], [1.2, .15, .5, 2]], C: [[1.5, .06, .4, 2], [1.15, .2, .6, 2]],
    D: [[1.6, .1, .6, 1.5], [1.35, .2, .8, 2]], E: [[1.8, .08, .45, 1.25], [1.4, .15, .5, 2]] };
  /* spectre vertical, toutes classes de sol : [TB, TC, TD] */
  const VERT = [[.03, .2, 2.5], [.15, .4, 2]];
  /* art. 13 : échéances des installations existantes */
  const ECHEANCE = { haut: { 2: "31/12/2021 (classe de sol déterminée au plus tard le 31/12/2019)", 3: "31/12/2020", 4: "31/12/2020", 5: "31/12/2018" },
    bas: { 4: "31/12/2022", 5: "31/12/2018" } };
  const jeu = (zone) => (+zone >= 4 ? 1 : 0);
  const solDE = (sol) => sol === "D" || sol === "E" || sol === "DE";

  /* forme du spectre élastique de l'EN 1998-1 (η = 1) : horizontal éq. (3.2) à (3.5), vertical éq. (3.8) à (3.11) */
  const SeH = (ag, S, TB, TC, TD) => (T) => T <= TB ? ag * S * (1 + T / TB * 1.5) : T <= TC ? ag * S * 2.5 : T <= TD ? ag * S * 2.5 * TC / T : ag * S * 2.5 * TC * TD / (T * T);
  const SeV = (avg, TB, TC, TD) => (T) => T <= TB ? avg * (1 + T / TB * 2) : T <= TC ? avg * 3 : T <= TD ? avg * 3 * TC / T : avg * 3 * TC * TD / (T * T);

  /* horizontal pour une classe de sol ; « DE » (sol inconnu) : enveloppe des classes D et E */
  function horizontal(ag, sol, zone) {
    const un = (k) => { const [S, TB, TC, TD] = SOL[k][jeu(zone)]; return { sol: k, S, TB, TC, TD, Se: SeH(ag, S, TB, TC, TD) }; };
    if (sol !== "DE") return un(sol);
    const a = un("D"), b = un("E");
    return { sol: "DE", S: Math.max(a.S, b.S), TB: Math.min(a.TB, b.TB), TC: Math.max(a.TC, b.TC), TD: Math.max(a.TD, b.TD), Se: (T) => Math.max(a.Se(T), b.Se(T)), env: [a, b] };
  }

  /* spectre de l'arrêté (art. 14-1) : zone 1 à 5, sol A à E ou DE, installation nouvelle / existante */
  function spectre({ zone, sol, install }) {
    zone = +zone; const t = AG[install] && AG[install][zone]; if (!t || !(sol in SOL || sol === "DE")) return null;
    const [ag, avg] = t, h = horizontal(ag, sol, zone), [TBv, TCv, TDv] = VERT[jeu(zone)];
    return { source: "arrete", zone, sol, install, retour: RETOUR[install], article: ARTICLE[install], ag, alpha: ag / g, S: h.S, TB: h.TB, TC: h.TC, TD: h.TD, env: h.env || null,
      Se: h.Se, Sepal: 2.5 * ag * h.S, avg, TBv, TCv, TDv, Sve: SeV(avg, TBv, TCv, TDv), Svepal: 3 * avg };
  }

  /* spectre d'une étude de zonage sismique locale (art. 14-2) : valeurs saisies */
  function spectreEtude({ zone, sol, install, ag, avg, S, TB, TC, TD, TBv, TCv, TDv }) {
    if (!(ag > 0 && avg > 0 && S > 0 && TB > 0 && TC >= TB && TD >= TC && TBv > 0 && TCv >= TBv && TDv >= TCv)) return null;
    return { source: "etude", zone: +zone, sol, install, retour: RETOUR[install], article: "14-2", ag, alpha: ag / g, S, TB, TC, TD, env: null,
      Se: SeH(ag, S, TB, TC, TD), Sepal: 2.5 * ag * S, avg, TBv, TCv, TDv, Sve: SeV(avg, TBv, TCv, TDv), Svepal: 3 * avg };
  }

  /* art. 12 : étude séisme obligatoire ? (seveso : « haut » / « bas » ; sol inconnu « DE » traité comme D ou E) */
  function etudeObligatoire({ seveso, install, zone, sol }) {
    zone = +zone; const de = solDE(sol);
    if (seveso === "haut") return install === "nouvelle" ? true : zone >= 3 || (zone === 2 && de);
    if (seveso === "bas") return install === "nouvelle" ? zone >= 3 || (zone === 2 && de) : zone >= 4;
    return false;
  }
  /* zone la plus basse visée par l'art. 12 pour le seuil, le statut et la classe de sol */
  function zoneMinVisee({ seveso, install, sol }) {
    const de = solDE(sol);
    if (seveso === "haut") return install === "nouvelle" ? 1 : de ? 2 : 3;
    if (seveso === "bas") return install === "nouvelle" ? (de ? 2 : 3) : 4;
    return null;
  }
  /* art. 13 : échéance de l'étude et des travaux pour une installation existante (null : sans objet) */
  const echeance = ({ seveso, install, zone }) => install === "existante" && ECHEANCE[seveso] ? ECHEANCE[seveso][+zone] || null : null;

  /* art. 14-2 : pour une installation nouvelle, le spectre de l'étude locale ne peut pas être plus faible que celui
     de l'art. 14-1-I-a calculé pour la zone directement inférieure. Renvoie null (sans objet) ou { ok, zoneInf, rH, rV } :
     rH, rV = plus petit rapport étude / plancher sur 0 à 4 s (horizontal, vertical). */
  function plancherEtude(E) {
    if (!E || E.source !== "etude" || E.install !== "nouvelle" || E.zone <= 1) return null;
    const P = spectre({ zone: E.zone - 1, sol: E.sol, install: "nouvelle" }); if (!P) return null;
    let rH = Infinity, rV = Infinity;
    for (let i = 0; i <= 400; i++) { const T = i / 100; rH = Math.min(rH, E.Se(T) / P.Se(T)); rV = Math.min(rV, E.Sve(T) / P.Sve(T)); }
    return { ok: rH >= 0.999 && rV >= 0.999, zoneInf: E.zone - 1, rH, rV, plancher: P };
  }
  /* art. 12, dernier alinéa : l'article ne s'applique pas si une étude locale donne des accélérations plus faibles que celles
     de la zone la plus basse visée pour la classe de sol (texte relu en 3.89, version Légifrance du 21/12/2026 : « accélérations inférieures à celles correspondant, pour une classe de sol donnée, aux zones les plus faibles » ;
     le texte ne précise pas lesquelles : FIP exige a_g·S ET a_vg inférieures, lecture prudente). Tableaux de l'art. 14-1 (I-a, I-b, II, III) relus en 3.89 : conformes. */
  function exceptionEtude(E, seveso) {
    if (!E || E.source !== "etude") return null;
    const z = zoneMinVisee({ seveso, install: E.install, sol: E.sol }); if (!z) return null;
    const P = spectre({ zone: z, sol: E.sol, install: E.install });
    return { zone: z, applique: E.ag * E.S < P.ag * P.S && E.avg < P.avg, ref: P };
  }

  return { AG, SOL, VERT, RETOUR, ECHEANCE, spectre, spectreEtude, etudeObligatoire, zoneMinVisee, echeance, plancherEtude, exceptionEtude, g };
})();
