/* =====================================================================
   FIP-SUP — format d'échange des supports posés (nomenclature) entre la maquette 3D (Plant 3D) et FIP Études — 3.16
   ---------------------------------------------------------------------
   Une ligne = un support réel posé. Clé : guid (PnPGuid de la base projet Plant 3D, stable dans le projet),
   à défaut le repère. Un maître par donnée :
     - maquette (projeteur) : repère, ligne, iso, DN et OD du tuyau porteur, fluide, isolation, position, BOP/TOP,
       direction du tuyau, famille du catalogue, dessin ;
     - FIP Études (calculateur) : type FIP (ST-xx / SPE-x), configuration (ST-xx.n), fonction (libertés CAESAR II),
       statut, indice, commentaire.
   À l'import d'un export de la maquette, les champs « maquette » sont mis à jour, les champs FIP sont conservés
   (repris de SupportType / SupportDetail / FIP_Fonction seulement s'ils sont vides côté FIP ; écart signalé sinon).
   Fonction (3.20) : la propriété Plant 3D Fixed est un BOOLÉEN (point fixe ou non) : elle ne porte pas les codes CAESAR II. Retour du
   code dans la propriété texte FIP_Fonction (à ajouter à la classe Support, comme FIP_Support) ; Fixed = vrai seulement pour ANC.
   À l'import : FIP_Fonction (ou fonction / fonctionCode) d'abord ; à défaut Fixed = vrai → point fixe ; Fixed = faux → fonction inconnue.
   Lecture : fichier FIP-SUP (JSON), export du plugin ou du Data Manager (JSON, CSV, Excel → lignes d'objets),
   avec les noms exacts des propriétés Plant 3D (Tag, PnPGuid, LineNumberTag, Position X…) ; objets imbriqués aplatis
   (« tuyau.NominalDiameter »).
   Support charpente (3.19) : un support charpente (montant, console, potence… = type ST-xx du cahier, dessiné dans le xref
   « supportage ») peut porter plusieurs accessoires de tuyauterie (patin, collier, coquille… = objets Support de Plant 3D, un par
   tuyau). Champ « support » = repère du support charpente porté par chaque accessoire (propriété personnalisée Plant 3D FIP_Support) :
   les accessoires de même « support » forment un seul support du cahier (même type, même configuration, quantité comptée une fois).
   Données client : les fichiers d'échange restent sur le réseau FIP, jamais dans le dépôt.
   ===================================================================== */
const FIPSUP = (() => {
  const VERSION = 1, DIST_SUPPORT = 2000;      // écart en plan maxi (mm) entre accessoires d'un même support charpente avant alerte
  /* champs d'une ligne : clé, libellé, maître ('maq' maquette, 'fip' FIP Études), type */
  const CHAMPS = [
    ["guid", "Identifiant maquette (PnPGuid)", "maq"], ["pnpid", "PnPID", "maq"], ["handle", "Handle AutoCAD", "maq"], ["dessin", "Dessin", "maq"],
    ["repere", "Repère", "maq"], ["support", "Support charpente", "maq"], ["ligne", "Ligne", "maq"], ["iso", "Iso", "maq"], ["dn", "DN du tuyau", "maq"], ["od", "Ø extérieur du tuyau (mm)", "maq", "n"],
    ["fluide", "Fluide / service", "maq"], ["isolType", "Isolation", "maq"], ["isolEp", "Épaisseur d'isolation (mm)", "maq", "n"],
    ["x", "Position E – X (mm)", "maq", "n"], ["y", "Position N – Y (mm)", "maq", "n"], ["z", "Position EL – Z (mm)", "maq", "n"],
    ["bop", "BOP (mm)", "maq", "n"], ["top", "TOP (mm)", "maq", "n"], ["dir", "Direction du tuyau", "maq", "v"],
    ["famille", "Famille (catalogue maquette)", "maq"], ["sousType", "Sous-type", "maq"], ["itemCode", "Code article", "maq"], ["statutMaq", "Statut maquette", "maq"], ["remarque", "Commentaire maquette", "maq"],
    ["type", "Type FIP", "fip"], ["config", "Configuration", "fip"], ["fonction", "Fonction (liberté)", "fip"], ["statut", "Statut FIP", "fip"], ["indice", "Indice", "fip"], ["commentaire", "Commentaire FIP", "fip"]];
  const MAQ = CHAMPS.filter((c) => c[2] === "maq").map((c) => c[0]), FIP = CHAMPS.filter((c) => c[2] === "fip").map((c) => c[0]);
  const STATUTS = [["", "—"], ["etudier", "À étudier"], ["calcule", "Calculé"], ["valide", "Validé"]];
  /* fonctions : clés de LIBERTES (commun/libertes.js) et codes CAESAR II correspondants */
  const CODES = { glissant: "+Vr", bilat: "Vr", guide: "+Vr GUI", lim: "+Vr LIM", limp: "+Vr +LIM", limm: "+Vr −LIM", guilim: "+Vr GUI LIM", fixe: "ANC" };
  const fonctionDe = (v) => { const s = String(v == null ? "" : v).trim(); if (!s) return ""; if (CODES[s]) return s;
    const n = s.toUpperCase().replace(/[−–]/g, "-").replace(/\s+/g, " "); const k = Object.keys(CODES).find((c) => CODES[c].toUpperCase().replace(/[−–]/g, "-") === n);
    if (k) return k; if (/^(ANC|ANCHOR|FIXE|POINT FIXE|PF)$/.test(n)) return "fixe"; return ""; };
  /* propriété booléenne Fixed : vrai → point fixe ; faux ou vide → inconnu (un support non fixe peut être glissant, guidé ou en butée) */
  const estVrai = (v) => v === true || /^(true|vrai|oui|yes|1)$/i.test(String(v == null ? "" : v).trim());

  /* ---------- lecture ---------- */
  const aplatir = (o, p = "", r = {}) => { Object.entries(o || {}).forEach(([k, v]) => { const c = p ? p + "." + k : k;
    if (v && typeof v === "object" && !Array.isArray(v)) aplatir(v, c, r); else r[c] = v; }); return r; };
  const vide = (v) => v == null || String(v).trim() === "" || String(v).trim() === "?";
  const num = (v) => { if (vide(v)) return null; if (typeof v === "number") return isFinite(v) ? v : null; const s = String(v).replace(/\s/g, "").replace(",", "."), m = s.match(/-?\d+(\.\d+)?(e-?\d+)?/i); return m ? +m[0] : null; };
  /* recherche d'une valeur par noms candidats (insensible à la casse, aux espaces et aux séparateurs) ; candidats : chaînes ou expressions régulières sur la clé aplatie */
  const cleN = (k) => String(k).toLowerCase().replace(/[\s_\-]/g, "");
  function chercher(F, cands) { const K = Object.keys(F);
    for (const c of cands) { const k = c instanceof RegExp ? K.find((x) => c.test(x)) : K.find((x) => cleN(x) === cleN(c)); if (k != null && !vide(F[k])) return F[k]; } return null; }
  const TUY = "(tuyau|pipe|porteur|carrier|hostpipe|host)";
  /* DN lisible : 2 + « in » → 2" ; 50 + « mm » → DN50 ; texte déjà formé conservé */
  function dnTexte(v, u) { if (vide(v)) return ""; const s = String(v).trim(); if (/["″]|DN|NPS|''/i.test(s)) return s.replace(/''/g, '"');
    const uu = String(u || "").toLowerCase(); return /in|pouce|"/.test(uu) ? s + '"' : /mm/.test(uu) ? "DN" + s : s; }
  function vecteur(F) { const d = chercher(F, ["dir", "direction", new RegExp("^" + TUY + "\\.?(dir|direction)$", "i")]);
    if (Array.isArray(d) && d.length === 3) return d.map(Number); if (typeof d === "string") { const m = d.split(/[;,\s]+/).map(Number).filter((x) => isFinite(x)); if (m.length === 3) return m; }
    const c = ["x", "y", "z"].map((a) => num(chercher(F, [new RegExp("^(" + TUY + "\\.)?(dir|direction)\\.?" + a + "$", "i")]))); return c.every((v) => v != null) ? c : null; }
  /* une ligne brute (objet de propriétés Plant 3D, ou ligne FIP-SUP) → support normalisé */
  function normaliser(o) {
    const F = aplatir(o), g = (c) => chercher(F, c), t = (c) => { const v = g(c); return v == null ? "" : String(v).trim(); };
    const dnT = g([new RegExp("^" + TUY + "\\.?(nominaldiameter|dn)$", "i")]), dnTu = g([new RegExp("^" + TUY + "\\.?nominalunit$", "i")]);
    const s = {
      guid: t(["guid", "PnPGuid", /\.pnpguid$/i]), pnpid: t(["pnpid", "PnPID"]), handle: t(["handle", "Handle"]), dessin: t(["dessin", "drawing", "dwg", "dwgName", "DrawingName", "fichier"]),
      repere: t(["repere", "Tag", "repère"]), support: t(["support", "FIP_Support", "FIPSupport", "RepereSupport", "supportCharpente"]), ensemble: t(["ensemble"]), ligne: t(["ligne", "LineNumberTag", "LineNumber", /^(ligne|line)\.(number|tag)$/i]), iso: t(["iso", "IsoNumber", "Iso", "IsoSheet", "Isometric"]),
      dn: "", dnSource: "", od: num(g(["od", new RegExp("^" + TUY + "\\.?(od|outsidediameter|matchingpipeod)$", "i"), "MatchingPipeOd"])),
      fluide: t(["fluide", "Service", /^(ligne|line)\.service$/i]), isolType: t(["isolType", "InsulationType"]), isolEp: num(g(["isolEp", "InsulationThickness"])),
      x: num(g(["x", "Position X", "position.x", "PositionX"])), y: num(g(["y", "Position Y", "position.y", "PositionY"])), z: num(g(["z", "Position Z", "position.z", "PositionZ"])),
      bop: num(g(["bop", "BOP"])), top: num(g(["top", "TOP"])), dir: vecteur(F),
      famille: t(["famille", "PartFamilyLongDesc", "ShortDescription"]), sousType: t(["sousType", "PartSubType"]), itemCode: t(["itemCode", "ItemCode"]), statutMaq: t(["statutMaq", "Status"]), remarque: t(["remarque", "Comment"]),
      type: t(["type", "SupportType", "typeFIP"]), config: t(["config", "SupportDetail", "configuration"]), fonction: fonctionDe(g(["fonction", "FIP_Fonction", "fonctionCode"])) || (estVrai(g(["Fixed"])) ? "fixe" : ""),
      statut: t(["statut"]), indice: t(["indice"]), commentaire: t(["commentaire"]), absent: /^(true|1|oui|vrai)$/i.test(String(F.absent == null ? "" : F.absent).trim()) };
    if (!vide(dnT)) { s.dn = dnTexte(dnT, dnTu); s.dnSource = "tuyau"; }
    else if (!vide(F.dn)) { s.dn = String(F.dn).trim(); s.dnSource = String(F.dnSource || "tuyau"); }
    else { const v = g(["NominalDiameter", "Size"]); if (!vide(v)) { s.dn = dnTexte(v, g(["NominalUnit"])); s.dnSource = "support"; } }
    if (!STATUTS.some((x) => x[0] === s.statut)) s.statut = "";
    return s; }
  /* CSV (séparateur ; ou , détecté, guillemets) → objets par en-tête */
  function csv(texte) { const t = String(texte).replace(/^﻿/, ""), l1 = t.split(/\r?\n/)[0] || "", sep = (l1.match(/;/g) || []).length >= (l1.match(/,/g) || []).length ? ";" : ",";
    const L = []; let row = [], cell = "", q = false;
    for (let i = 0; i < t.length; i++) { const c = t[i];
      if (q) { if (c === '"') { if (t[i + 1] === '"') { cell += '"'; i++; } else q = false; } else cell += c; }
      else if (c === '"') q = true; else if (c === sep) { row.push(cell); cell = ""; } else if (c === "\n" || c === "\r") { if (c === "\r" && t[i + 1] === "\n") i++; row.push(cell); L.push(row); row = []; cell = ""; } else cell += c; }
    if (cell !== "" || row.length) { row.push(cell); L.push(row); }
    const H = (L.shift() || []).map((x) => x.trim()); return L.filter((r) => r.some((x) => x.trim() !== "")).map((r) => Object.fromEntries(H.map((h, i) => [h, r[i] == null ? "" : r[i]]))); }
  /* contenu d'un fichier → { source, meta, supports[] } ; json : texte ou objet ; lignes : tableau d'objets (Excel déjà lu) */
  function lire(contenu, nom) {
    let o = contenu, meta = {}, rows, ch = null;
    if (Array.isArray(o) && o.length && typeof o[0] === "object") rows = o;
    else { if (typeof o === "string") { const s = o.trim(); if (/^[\[{]/.test(s)) o = JSON.parse(s); else rows = csv(s); }
        if (!rows) { if (Array.isArray(o)) rows = o; else { ch = Array.isArray(o.charpente) ? o.charpente : null; meta = { format: o.format, version: o.version, source: o.source, date: o.date, auteur: o.auteur, dessin: o.dessin || o.drawing };
          rows = o.supports || o.Supports || o.items || o.rows || o.data || []; } } }
    if (!Array.isArray(rows)) throw new Error("Fichier non reconnu : aucune liste de supports.");
    /* tableau Excel / CSV exporté par FIP Études (en-têtes = libellés des champs) : renommage vers les clés FIP-SUP */
    const LIB = Object.fromEntries(CHAMPS.map((c) => [cleN(c[1]), c[0]]).concat([[cleN("Code CAESAR II"), "fonctionCode"]]));
    const tab = rows.length && typeof rows[0] === "object" && Object.keys(rows[0]).filter((k) => LIB[cleN(k)]).length >= 5;
    if (tab) { rows = rows.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [LIB[cleN(k)] || k, v]))); meta.format = "FIP-SUP"; meta.source = meta.source || "FIP-SUP (tableau)"; }
    /* fichier FIP-SUP écrit par la maquette (plugin Plant 3D : source « Plant 3D … ») = export de la maquette (3.21) : champs FIP du cahier prioritaires,
       supports disparus signalés ; FIP-SUP d'un collègue (source FIP Études ou tableau) : champs FIP du fichier repris */
    const deMaquette = meta.format === "FIP-SUP" && /plant|maquette|autocad|p3d/i.test(String(meta.source || ""));
    const fip = meta.format === "FIP-SUP" && !deMaquette, source = fip ? (meta.source || "FIP-SUP") : deMaquette ? String(meta.source) : "maquette";
    const supports = rows.map((r) => { const s = normaliser(r); if (!s.dessin && meta.dessin) s.dessin = String(meta.dessin); return s; })
      .filter((s) => s.guid || s.repere || s.x != null || s.ligne);
    if (!supports.length) throw new Error("Aucun support reconnu dans « " + (nom || "le fichier") + " » (propriétés attendues : PnPGuid, Tag, LineNumberTag, Position X/Y/Z… ou format FIP-SUP).");
    const charpente = ch ? ch.map(membre).filter((m) => m.guid || m.profil) : null;      // null : fichier sans liste de charpente
    return { source, fip, maquette: !fip, meta, supports, charpente }; }

  /* ---------- charpente de la maquette (3.22) ----------
     Membrure (StructureMember de Plant 3D, xref « supportage ») : guid, dessin, support (FIP_Support : repère unique du support charpente,
     le même sur les membrures d'un ensemble et sur ses accessoires), ensemble (membrures assemblées, calculé par le plugin), type (FIP_Type :
     type de support proposé par la maquette, ex. SST-001 ; le cahier reste maître du type), profil (Size), materiau, longueur, debut, fin (mm). */
  function membre(m) { const F = aplatir(m), g = (c) => chercher(F, c), t = (c) => { const v = g(c); return v == null ? "" : String(v).trim(); }, pt = (k) => { const v = F[k] != null ? F[k] : m[k]; return Array.isArray(v) && v.length === 3 ? v.map(Number) : null; };
    return { guid: t(["guid", "PnPGuid"]), pnpid: t(["pnpid", "PnPID"]), handle: t(["handle"]), dessin: t(["dessin"]), support: t(["support", "FIP_Support"]), ensemble: t(["ensemble"]),
      type: t(["type", "FIP_Type"]), profil: t(["profil", "Size"]), materiau: t(["materiau", "Materialcode"]), longueur: num(g(["longueur", "Length"])), debut: pt("debut"), fin: pt("fin") }; }
  /* clé de comparaison d'un profilé : « UPE-120 » = « UPE 120 » */
  const profilCle = (p) => String(p || "").toUpperCase().replace(/[\s\-_.×X]+/g, "");
  /* nouvelle charpente après import : membrures des dessins présents dans l'import remplacées, autres conservées */
  function majCharpente(ancienne, imp) { if (!imp.charpente) return ancienne || []; const D = new Set(imp.charpente.map((m) => m.dessin)), G = new Set(imp.charpente.map((m) => m.guid).filter(Boolean));
    return (ancienne || []).filter((m) => !D.has(m.dessin) && !G.has(m.guid)).concat(imp.charpente); }
  /* membrures par support charpente (repère en majuscules) */
  function charpenteParSupport(ch) { const M = new Map(); (ch || []).forEach((m) => { if (!m.support) return; const k = m.support.toUpperCase(); (M.get(k) || M.set(k, []).get(k)).push(m); }); return M; }
  /* types proposés par la maquette (FIP_Type des membrures) pour les supports charpente sans type au cahier ; types : [{ id, nom }] */
  function typesProposes(liste, ch, types) { const M = charpenteParSupport(ch), G = groupes(liste), R = { affectes: [], inconnus: new Set(), ecarts: [] };
    G.forEach((acc, k) => { const prop = [...new Set((M.get(k) || []).map((m) => m.type).filter(Boolean).map((x) => x.toUpperCase()))]; if (prop.length !== 1) return;
      const T = (types || []).find((t) => t.nom.toUpperCase() === prop[0]), sans = acc.filter((s) => !s.typeId);
      if (!T) { R.inconnus.add(prop[0]); return; }
      if (sans.length === acc.length) R.affectes.push({ support: acc[0].support, typeId: T.id, nom: T.nom, acc: sans });
      else if (acc.some((s) => s.typeId && s.typeId !== T.id)) R.ecarts.push({ support: acc[0].support, maquette: T.nom }); });
    R.inconnus = [...R.inconnus]; return R; }

  /* ---------- fusion ---------- */
  const cle = (s) => (s.guid ? "g:" + s.guid.toLowerCase() : s.repere ? "r:" + s.repere.toUpperCase() : null);
  const egal = (a, b) => JSON.stringify(a == null ? "" : a) === JSON.stringify(b == null ? "" : b);
  /* liste : nomenclature actuelle ; imp : résultat de lire() ; retour { liste, rapport } (la liste d'entrée n'est pas modifiée) */
  function fusionner(liste, imp, uid) {
    const L = (liste || []).map((s) => ({ ...s })), idx = new Map(), R = { nouveaux: 0, maj: 0, inchanges: 0, absents: 0, ecarts: [] };
    L.forEach((s, i) => { const k = cle(s); if (k) idx.set(k, i); if (s.guid && s.repere) idx.set("r:" + s.repere.toUpperCase(), i); });
    const vus = new Set(), dessins = new Set(imp.supports.map((s) => s.dessin).filter(Boolean));
    imp.supports.forEach((n) => {
      let i = n.guid && idx.has("g:" + n.guid.toLowerCase()) ? idx.get("g:" + n.guid.toLowerCase()) : n.repere && idx.has("r:" + n.repere.toUpperCase()) ? idx.get("r:" + n.repere.toUpperCase()) : -1;
      if (i < 0) { const s = { id: uid ? uid() : Math.random().toString(36).slice(2, 10), ...n, origine: n.guid || !imp.fip ? "maquette" : "fichier", absent: !!(imp.fip && n.absent) };
        if (!imp.fip) FIP.forEach((k) => { if (k === "statut" || k === "indice" || k === "commentaire") s[k] = s[k] || ""; });
        L.push(s); i = L.length - 1; R.nouveaux++; if (cle(s)) idx.set(cle(s), i); vus.add(i); return; }
      const s = L[i], av = JSON.stringify(s); vus.add(i);
      MAQ.forEach((k) => { if (n[k] != null && n[k] !== "" && !(Array.isArray(n[k]) && !n[k].length)) s[k] = n[k]; });
      if (n.dnSource) s.dnSource = n.dnSource;
      FIP.forEach((k) => { const v = n[k]; if (v == null || v === "") return; const pris = (s[k] != null && s[k] !== "") || (k === "type" && s.typeId) || (k === "config" && s.confId);
        if (!pris || imp.fip) { s[k] = v; if (imp.fip && k === "type") s.typeId = ""; if (imp.fip && k === "config") s.confId = ""; }      // noms résolus ensuite par le cahier
        else if (!egal(s[k], v)) R.ecarts.push({ repere: s.repere || (s.support ? s.support + (s.ligne ? " – " + s.ligne : "") : s.guid), champ: k, fip: s[k], fichier: v }); });
      if (s.origine === "manuel" && s.guid) s.origine = "maquette";
      s.absent = !!(imp.fip && n.absent); if (JSON.stringify(s) !== av) R.maj++; else R.inchanges++; });
    /* supports de la maquette d'un dessin présent dans l'import mais absents de l'import : signalés, pas supprimés */
    if (!imp.fip && dessins.size) L.forEach((s, i) => { if (!vus.has(i) && s.origine === "maquette" && s.dessin && dessins.has(s.dessin)) { if (!s.absent) R.absents++; s.absent = true; } });
    return { liste: L, rapport: R }; }

  /* ---------- export ---------- */
  /* types : [{ id, nom, configs:[{ id, n }] }] du cahier ; la ligne exporte les noms (ST-01, ST-01.1) et les propriétés à écrire dans la maquette */
  function nomType(s, types) { const T = (types || []).find((t) => t.id === s.typeId); return T ? T.nom : s.type || ""; }
  function nomConfig(s, types) { const T = (types || []).find((t) => t.id === s.typeId), c = T && T.configs.find((x) => x.id === s.confId); return c ? T.nom + "." + c.n : s.config || ""; }
  function exporter(liste, types, meta) {
    const supports = (liste || []).map((s) => { const o = {}; CHAMPS.forEach(([k]) => { o[k] = s[k] == null ? "" : s[k]; });
      o.type = nomType(s, types); o.config = nomConfig(s, types); o.fonctionCode = CODES[s.fonction] || ""; o.origine = s.origine || ""; o.absent = !!s.absent;
      o.maquette = { SupportType: o.type, SupportDetail: o.config, FIP_Support: o.support, FIP_Fonction: o.fonctionCode, Fixed: s.fonction ? s.fonction === "fixe" : null };      // valeurs à écrire dans les propriétés Plant 3D (retour) ; Fixed booléen (null : ne pas écrire)
      return o; });
    /* charpente (3.22) : retour du repère et du type du support charpente vers les membrures (FIP_Support, FIP_Type) */
    const G = groupes(liste), ch = (meta && meta.charpente) || [], charpente = ch.map((m) => { const acc = m.support ? G.get(m.support.toUpperCase()) || [] : [], ty = acc.length ? nomType(acc[0], types) : "";
      return { ...m, maquette: { FIP_Support: m.support || "", FIP_Type: ty || m.type || "" } }; });
    const M = { ...(meta || {}) }; delete M.charpente;
    return { format: "FIP-SUP", version: VERSION, source: "FIP Études", date: new Date().toISOString(), ...M, supports, ...(charpente.length ? { charpente } : {}) }; }
  /* tableau pour Excel / CSV : en-têtes lisibles */
  function tableau(liste, types) { const E = exporter(liste, types).supports, C = CHAMPS.concat([["fonctionCode", "Code CAESAR II", "fip"]]);
    return [C.map((c) => c[1])].concat(E.map((o) => C.map(([k]) => (Array.isArray(o[k]) ? o[k].map((v) => +(+v).toFixed(4)).join(" ; ") : o[k])))); }

  /* ---------- report vers le cahier : quantités, repères et lignes par configuration ---------- */
  /* quantité = nombre de supports charpente (accessoires de même « support » comptés une fois ; accessoire sans support charpente : un support) ;
     repères = repères des supports charpente, à défaut ceux des accessoires */
  function parConfig(liste) { const M = new Map(); (liste || []).forEach((s) => { if (!s.typeId || !s.confId || s.absent) return; const k = s.typeId + "|" + s.confId, o = M.get(k) || { u: new Set(), reperes: new Map(), lignes: new Set() };
      const u = s.support ? "s:" + s.support.toUpperCase() : "a:" + (s.id || s.guid || s.repere); o.u.add(u); const r = s.support || s.repere; if (r && !o.reperes.has(r.toUpperCase())) o.reperes.set(r.toUpperCase(), r); if (s.ligne) o.lignes.add(s.ligne); M.set(k, o); });
    const tri = (a) => a.sort((x, y) => x.localeCompare(y, "fr", { numeric: true }));
    return new Map([...M].map(([k, o]) => [k, { qte: o.u.size, reperes: tri([...o.reperes.values()]).join(", "), lignes: tri([...o.lignes]).join(", ") }])); }
  /* groupes par support charpente : Map repère → [accessoires] (absents exclus) */
  function groupes(liste) { const G = new Map(); (liste || []).forEach((s) => { if (!s.support || s.absent) return; const k = s.support.toUpperCase(); (G.get(k) || G.set(k, []).get(k)).push(s); }); return G; }

  /* ---------- contrôles ---------- */
  function alertes(liste, ch) { const A = [], L = (liste || []).filter((s) => !s.absent), n = (f) => L.filter(f).length;
    const sansRep = n((s) => !s.repere), sansType = n((s) => !s.typeId), sansFct = n((s) => !s.fonction), dnSup = n((s) => s.dnSource === "support"), abs = (liste || []).filter((s) => s.absent).length;
    const R = new Map(); L.forEach((s) => { if (s.repere) R.set(s.repere.toUpperCase(), (R.get(s.repere.toUpperCase()) || 0) + 1); }); const dbl = [...R].filter(([, c]) => c > 1).map(([r]) => r);
    if (sansRep) A.push(["warn", `${sansRep} support(s) sans repère : repères à attribuer dans la maquette (propriété Tag), puis réimporter.`]);
    if (dbl.length) A.push(["warn", `Repère(s) en double : ${dbl.slice(0, 8).join(", ")}${dbl.length > 8 ? "…" : ""}.`]);
    if (sansType) A.push(["warn", `${sansType} support(s) sans type FIP (ST-xx / SPE-x) : à affecter.`]);
    if (sansFct) A.push(["info", `${sansFct} support(s) sans fonction (glissant, guidé, butée, point fixe) : la famille du catalogue de la maquette ne la donne pas toujours (ex. collier glissant ou fixe) ; à préciser, idéalement d'après l'étude de flexibilité.`]);
    if (dnSup) A.push(["info", `${dnSup} support(s) dont le DN vient du support et non du tuyau porteur (export sans tuyau porteur) : à contrôler.`]);
    if (abs) A.push(["warn", `${abs} support(s) absent(s) du dernier export de leur dessin : supprimé(s) dans la maquette ? (conservés ici, à supprimer à la main si besoin).`]);
    /* supports charpente : affectations cohérentes entre accessoires d'un même support */
    const G = groupes(liste), inc = [...G].filter(([, L2]) => new Set(L2.map((s) => (s.typeId || "") + "|" + (s.confId || ""))).size > 1).map(([k]) => k);
    if (G.size) { const sansSup = n((s) => !s.support); if (sansSup) A.push(["info", `${sansSup} accessoire(s) sans support charpente (champ « support » / propriété FIP_Support) : chacun compte pour un support.`]); }
    if (inc.length) A.push(["warn", `Support(s) charpente dont les accessoires n'ont pas le même type / configuration : ${inc.slice(0, 8).join(", ")}${inc.length > 8 ? "…" : ""}.`]);
    /* accessoires d'un même support éloignés en plan (> DIST_SUPPORT) : rattachement à vérifier */
    const loin = [...G].map(([k, L2]) => { const P = L2.filter((s) => s.x != null && s.y != null); let d = 0; P.forEach((a, i) => P.slice(i + 1).forEach((b) => { d = Math.max(d, Math.hypot(a.x - b.x, a.y - b.y)); })); return [k, d]; }).filter(([, d]) => d > DIST_SUPPORT);
    /* charpente de la maquette (3.22) */
    if (ch && ch.length) { const M = charpenteParSupport(ch), E = new Map(); ch.forEach((m) => { if (!m.ensemble) return; (E.get(m.ensemble) || E.set(m.ensemble, []).get(m.ensemble)).push(m); });
      const multi = [...M].filter(([, ms]) => new Set(ms.map((m) => m.ensemble).filter(Boolean)).size > 1).map(([k, ms]) => `${ms[0].support} (${new Set(ms.map((m) => m.ensemble)).size} ensembles)`);
      if (multi.length) A.push(["warn", `Repère de support charpente porté par plusieurs ensembles de membrures : ${multi.slice(0, 6).join(", ")} — FIP_Support doit être unique par support (le type U, L… va dans FIP_Type).`]);
      const mixte = [...E].filter(([, ms]) => new Set(ms.map((m) => (m.support || "").toUpperCase())).size > 1).map(([e]) => e);
      if (mixte.length) A.push(["warn", `Ensemble(s) de membrures avec des repères FIP_Support différents : ${mixte.slice(0, 6).join(", ")}.`]);
      const sansRepM = ch.filter((m) => !m.support).length; if (sansRepM) A.push(["info", `${sansRepM} membrure(s) sans FIP_Support dans la maquette.`]);
      const nonDessines = [...G.keys()].filter((k) => !M.has(k)); if (nonDessines.length) A.push(["info", `${nonDessines.length} support(s) charpente sans membrure dans la maquette (charpente non dessinée ou repère différent) : ${nonDessines.slice(0, 8).join(", ")}${nonDessines.length > 8 ? "…" : ""}.`]);
      const orphelins = [...M.keys()].filter((k) => !G.has(k)); if (orphelins.length) A.push(["info", `Repère(s) de charpente sans accessoire de tuyauterie correspondant : ${orphelins.slice(0, 8).join(", ")}${orphelins.length > 8 ? "…" : ""}.`]);
      /* accessoire rattaché par la géométrie (ensemble proposé par le plugin) à un autre support que son FIP_Support */
      const desacc = L.filter((s) => s.ensemble && s.support && (E.get(s.ensemble) || []).some((m) => m.support && m.support.toUpperCase() !== s.support.toUpperCase())).length;
      if (desacc) A.push(["warn", `${desacc} accessoire(s) posé(s) sur un ensemble de membrures dont le FIP_Support est différent du leur.`]); }
    if (loin.length) A.push(["warn", `Support(s) charpente dont les accessoires sont distants de plus de ${DIST_SUPPORT / 1000} m en plan : ${loin.slice(0, 6).map(([k, d]) => `${k} (${(d / 1000).toFixed(1).replace(".", ",")} m)`).join(", ")} — rattachement (FIP_Support) à vérifier.`]);
    return A; }

  return { VERSION, CHAMPS, MAQ, FIP, STATUTS, CODES, fonctionDe, normaliser, csv, lire, fusionner, exporter, tableau, parConfig, groupes, alertes, nomType, nomConfig, dnTexte,
    membre, profilCle, majCharpente, charpenteParSupport, typesProposes };
})();
if (typeof module !== "undefined") module.exports = FIPSUP;
