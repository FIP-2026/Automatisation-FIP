/* =====================================================================
   CAHIER DE SUPPORTAGE — stockage commun et informations d'affaire
   Stockage : navigateur (localStorage « fip.cahier »), export / import .json
   Utilisé par : cahier/ (gestion), supports/ (ajout, édition), toutes les
   calculettes (remplissage automatique des champs d'affaire), export Word (cartouche)
   ===================================================================== */
const CAHIER = (() => {
  const CLE = "fip.cahier";
  const PARAMS = [                                            // paramètres communs de l'affaire appliqués à chaque support S1
    ["rCible", "Taux cible APS/APD (%)", 90], ["platine", "Platines (rigide / semi / saisie)", "semi"], ["Sj", "S_j saisie (kNm/rad)", 500],
    ["jeu", "Jeu J des entraxes (mm)", 50], ["dlim", "Déplacement ≤ L / …", 150], ["dmax", "Déplacement maxi (mm)", 5],
    ["cft", "c_f tuyau", 1.2], ["cfp", "c_f profilé (vide = AN par famille)", ""], ["mus", "μ₁·Ce·Ct (neige)", 0.8], ["altN", "Neige : altitude > 1000 m (0/1)", "0"],
    ["zH", "Séisme : z/H", 1], ["TaT", "Séisme : Ta/T1", 1], ["qa", "Séisme : q_a", 1], ["ga", "Séisme : γ_a", 1],
    ["rTmin", "Épaisseur mini (mm)", 4], ["rGarde", "Garde au sol mini (mm)", 150], ["rElanc", "Élancement Lcr/i maxi", 200],
    ["rConsole", "Porte-à-faux sans jambe de force ≤ (m)", 1.2], ["rMontant", "Montant / suspente ≤ (m)", 2.5], ["rBerceau", "Étrier jusqu'au DN", 250],
    ["rBord", "Distance mini tuyau – bord (mm)", 50], ["rTors", "Alerte torsion (% fy/√3)", 30]];
  /* Modèle (version 2) : types[] = { id, nom (ST-01 / SPE-1), kind 's1'|'spe', designation, etat (S1), cotesDef, cotes0, vues,
       plan, masse (spe), ddc (spe), configs: [{ id, n, qte, reperes, lignes, cotes (écarts / cotes0), resume }] } ;
     nomenclature (3.16) = { items: [support posé au format FIP-SUP (commun/fipsup.js) + id, typeId, confId, origine 'maquette'|'manuel'|'fichier', absent],
       imports: [{ fichier, date, n, auteur }] } */
  const REGLAGES = { prefST: "ST-", prefSPE: "SPE-", chev: 4, majo: 10, trait: "galva", docsRef: "", notesGen: "",
    /* notes de soudure des plans (3.17) : gorge a ≥ sdK × min(e1 ; e2) et ≥ sdAmin ; cordons discontinus (sdDisc : auto = seulement si peint, oui, non)
       pour sdLc < L ≤ sdLmax, cordons de sdLw au pas de sdPas ; classe d'exécution sdExc ; sdTexte : texte libre remplaçant les notes automatiques */
    sdK: 0.7, sdAmin: 3, sdDisc: "auto", sdLc: 200, sdLmax: 1000, sdLw: 100, sdPas: 200, sdExc: "EXC2", sdTexte: "" };
  const vide = () => ({ version: 2, reglages: { ...REGLAGES }, rapport: { niveau: "simple" }, affaire: { num: "", intitule: "", client: "", site: "", doc: "", indice: "A", date: new Date().toISOString().slice(0, 10), phase: "APS", realise: "", controle: "", approuve: "", logo: "" },
    params: Object.fromEntries(PARAMS.map(([k, , d]) => [k, d])), climat: null, types: [], nomenclature: { items: [], imports: [], charpente: [] } });
  function migrer(o) {                                         // version 1 (supports[]) → version 2 (types[] + configurations)
    if (o.version === 1) {
      o.types = (o.supports || []).map((s) => ({ id: s.id, nom: s.nom, kind: "s1", designation: "", etat: s.etat, resume: s.resume,
        configs: [{ id: uid(), n: 1, qte: s.qte, reperes: s.reperes, lignes: s.lignes, cotes: {}, resume: s.resume }] }));
      o.reglages = { ...REGLAGES, majo: o.majo ?? 10 }; delete o.supports; delete o.majo; o.version = 2;
    }
    o.reglages = { ...REGLAGES, ...(o.reglages || {}) }; o.rapport = o.rapport || { niveau: "simple" }; o.types = o.types || [];
    o.nomenclature = o.nomenclature && Array.isArray(o.nomenclature.items) ? o.nomenclature : { items: [], imports: [] }; o.nomenclature.imports = o.nomenclature.imports || []; o.nomenclature.charpente = o.nomenclature.charpente || [];
    return o;
  }
  /* identification globale du projet (commun/suivi.js) : appliquée à l'affaire à la lecture, mise à jour à l'écriture */
  const glob = (a) => typeof SUIVI !== "undefined" ? SUIVI.appliquer(a) : a;
  function lire() { let o = null; try { o = JSON.parse(localStorage.getItem(CLE)); if (o && o.version) { o.params = { ...vide().params, ...(o.params || {}) }; o = migrer(o); } else o = null; } catch (e) { o = null; }
    o = o || vide(); o.affaire = glob(o.affaire || {}); return o; }
  function ecrire(o) { try { localStorage.setItem(CLE, JSON.stringify(o)); } catch (e) { alert("Enregistrement impossible dans ce navigateur (stockage plein ou désactivé). Exporter le cahier en .json."); return false; }
    if (typeof SUIVI !== "undefined" && o && o.affaire) SUIVI.majIdent(o.affaire); return true; }
  const existe = () => { try { return !!localStorage.getItem(CLE); } catch (e) { return false; } };
  /* informations d'affaire : celles du cahier s'il existe, sinon l'identification globale du projet (accueil) */
  const affaire = () => existe() ? lire().affaire : glob({});
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  const repere = (t, c) => t.nom + "." + c.n;
  /* lignes portées par une configuration (3.95) : les tuyauteries sont communes au type, le nom de ligne saisi dans S1 vaut pour la 1re configuration ;
     undefined = pas de filtre (nom de ligne de S1 affiché), sinon S1 n'affiche un nom de ligne que s'il figure dans cette liste */
  const lignesConf = (t, c) => (c && c.lignes) || (!c || c === t.configs[0] ? undefined : "");
  const libAffaire = (a) => [a.num, a.intitule].filter(Boolean).join(" – ");
  /* Remplit les champs vides d'une calculette avec les informations d'affaire.
     carte : { idChamp: clé } avec clé ∈ affaire, doc, realise, client… ou fonction(a) */
  function remplir(carte) {
    const a = affaire();
    Object.entries(carte).forEach(([id, k]) => {
      const el = document.getElementById(id); if (!el || el.value) return;
      const v = typeof k === "function" ? k(a) : k === "affaire" ? libAffaire(a) : k === "doc" ? [a.doc, a.indice && "ind. " + a.indice].filter(Boolean).join(" ") : a[k];
      if (v) { el.value = v; el.dispatchEvent(new Event("input", { bubbles: true })); }
    });
  }
  /* notes de soudure (3.17), une phrase par ligne ; r : réglages du cahier, trait : 'galva' | 'peinture' (traitement du support).
     Règles d'atelier paramétrables (convention du bureau d'études, à valider) + rappels NF EN 1993-1-8 §4.3.2.2 et Fig. 4.1 (vérifiés sur le texte en 3.18), §4.5.2 et NF EN ISO 14713-2:2019 annexe A (relue en 3.93). */
  function notesSoudure(r, trait) {
    r = { ...REGLAGES, ...(r || {}) }; const fr = (v) => String(+v).replace(".", ","), L = [];
    const libre = String(r.sdTexte || "").split("\n").map((x) => x.trim()).filter(Boolean); if (libre.length) return libre;
    L.push(`Soudures, sauf indication contraire : cordons d'angle de gorge a ≥ ${fr(r.sdK)} × min(e1 ; e2) et a ≥ ${fr(r.sdAmin)} mm (e1, e2 : épaisseurs des pièces assemblées ; NF EN 1993-1-8 §4.5.2).`);
    const disc = r.sdDisc === "oui" || (r.sdDisc === "auto" && trait === "peinture");
    if (disc) L.push(`Longueur des cordons : L ≤ ${fr(r.sdLc)} mm : continu ; ${fr(r.sdLc)} < L ≤ ${fr(r.sdLmax)} mm : discontinu alterné (quinconce), cordons de ${fr(r.sdLw)} mm au pas de ${fr(r.sdPas)} mm, avec un cordon à chaque extrémité de la pièce attachée, Lwe ≥ min(0,75·b ; 0,75·b1) ; espacement entre extrémités de cordons (même côté ou côtés opposés) L1 ≤ min(16·t ; 16·t1 ; 200 mm) en traction, L2 ≤ min(12·t ; 12·t1 ; 0,25·b ; 200 mm) en compression ou cisaillement (NF EN 1993-1-8 §4.3.2.2 et Fig. 4.1) ; L > ${fr(r.sdLmax)} mm : selon plan. Pas de soudure discontinue en ambiance corrosive.`);
    else L.push(`Cordons continus sur toute la longueur des assemblages${trait === "galva" ? " (pièces galvanisées, convention FIP : pas de soudure discontinue ; recouvrements selon NF EN ISO 14713-2 annexe A Tab. A.1 : jusqu'à 100 cm², soudure périphérique continue ; au-delà, trous ≥ 12 mm ou interruptions de cordon ≥ 25 mm aux coins opposés, puis tous les 300 mm au-delà de 2 500 cm², pour éviter les poches fermées ; profils creux : trous d'évent et de vidange, Fig. A.1)" : ""}.`);
    if (String(r.sdExc || "").trim()) { const exc = String(r.sdExc).trim(), k = (exc.match(/[1-4]/) || [""])[0];
      /* NF EN 1090-2+A1:2024 §7.6.1 (relu en 3.89) : niveau de qualité des soudures selon NF EN ISO 5817 en fonction de la classe d'exécution */
      const niv = k === "1" ? "D" : k === "2" ? "C, sauf D pour les défauts 506, 601 et 2025" : k ? "B" : "";
      L.push(`Exécution selon NF EN 1090-2+A1 et son complément national NF EN 1090-2/CN, classe ${exc} ; soudeurs qualifiés selon NF EN ISO 9606-1${niv ? ` ; niveau de qualité des soudures ${niv} (NF EN ISO 5817, NF EN 1090-2 §7.6.1)` : ""} ; laitier et projections éliminés avant traitement de surface.`); }
    return L;
  }
  return { CLE, PARAMS, REGLAGES, vide, migrer, repere, lignesConf, lire, ecrire, existe, affaire, uid, libAffaire, remplir, notesSoudure };
})();
