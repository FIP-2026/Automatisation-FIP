/* =====================================================================
   STATUTS — registre « confirmé / à confirmer » et source des hypothèses de l'affaire (4.10)
   Hypothèses de C1 (fip.hyp.C), G1 (fip.hyp.G), Q1 (fip.hyp.Q) et NH (fip.hyp.gen) ; saisi dans NH, repris dans RC.
   Stockage : localStorage « fip.hyp.gen », champ statuts = { "<id>": { statut, source, par, date, empreinte, valeur } }
     id        : C.site, C.vent, C.neige, C.seisme, C.seismeICPE ; G.complexes.<id>, G.lineiques.<id>, G.ponctuelles.<id>, G.materiaux ;
                 Q.zones.<id>, Q.gardecorps.<id> ; gen.duree, gen.cc, gen.acier, gen.boul, gen.beton, gen.fleche, gen.rem
     statut    : "confirme" | "a-confirmer" (défaut : hypothèse absente du registre)
     source    : texte (document de référence de NH, mail, norme…), obligatoire pour confirmer
     empreinte : empreinte de la valeur confirmée (SUIVI.empreinte) ; valeur : son texte
   Statut effectif : « confirmé » seulement si l'empreinte enregistrée est celle de la valeur actuelle. Une valeur modifiée, une source vide ou une
   empreinte absente donnent « à confirmer » ; revenir exactement à la valeur confirmée rétablit le statut.
   Script extérieur : STATUTS.enregistrer(id, { statut, source, par }) sur la page NH (calcule date, empreinte et valeur).
   ===================================================================== */
const STATUTS = (() => {
  const { esc, fx } = CH, OK = "confirme", ATT = "a-confirmer";
  const DEF = { duree: "4", cc: "CC2", acier: "S355", boul: "8.8", beton: "", fleche: "NF EN 1993-1-1/NA §7.2, Tab. 7.1 (selon l'usage des éléments)", rem: "" };
  const DUREES = { 1: "10 ans", 2: "25 ans", 3: "25 ans", 4: "50 ans", 5: "100 ans" };                 // NF EN 1990/NA Tab. 2.1(NF)
  /* forme canonique : nombres arrondis à 4 décimales, textes numériques convertis, vide = null (l'empreinte ne dépend ni du type saisi ni du bruit de calcul) */
  const can = (v) => { if (Array.isArray(v)) return v.map(can); if (v === undefined || v === null || v === "") return null; if (typeof v === "boolean") return v;
    const n = typeof v === "number" ? v : /^-?\d+([.,]\d+)?$/.test(String(v).trim()) ? parseFloat(String(v).replace(",", ".")) : NaN; return isFinite(n) ? Math.round(n * 1e4) / 1e4 : String(v).trim(); };
  const emp = (v) => SUIVI.empreinte(JSON.stringify(can(v)));
  const lireGen = () => CH.lire("gen") || {};
  /* hypothèses reprises dans la note : [{ id, mod, nom, val (texte), emp }] ; o = { C, G, Q, gen } (défaut : projet de travail) */
  function liste(o) {
    o = o || {}; const lu = (k) => (o[k] !== undefined ? o[k] : CH.lire(k)), C = lu("C"), G = lu("G"), Q = lu("Q"), gen = { ...DEF, ...(lu("gen") || {}) }, L = [];
    const add = (id, mod, nom, val, v) => L.push({ id, mod, nom, val, emp: emp(v) }), r = C && C.res, cle = (x, i) => (x.id != null && x.id !== "" ? x.id : "n" + i);
    if (r) {
      add("C.site", "C1", "Site et altitude", `${r.lieu || "—"}, altitude ${fx(r.alt, 0)} m`, [r.lieu, r.alt]);
      if (r.vent) { const v = r.vent; add("C.vent", "C1", "Vent", `zone ${v.zone}, v_b,0 = ${fx(v.vb0, 1)} m/s, catégorie ${v.cat}, c_o = ${fx(v.co, 2)}, q_p(${fx(v.ze, 1)} m) = ${fx(v.qp, 3)} kN/m²`, [v.zone, v.vb0, v.cat, v.co, v.ze, v.qp]); }
      if (r.neige) { const n = r.neige; add("C.neige", "C1", "Neige", `région ${n.zone}, s_k = ${fx(n.sk, 2)} kN/m²${n.sAd ? `, s_Ad = ${fx(n.sAd, 2)} kN/m²` : ""}, C_e = ${fx(n.Ce, 2)}, C_t = ${fx(n.Ct, 2)}`, [n.zone, n.A, n.sk, n.sAd, n.Ce, n.Ct]); }
      if (r.seisme) { const s = r.seisme; add("C.seisme", "C1", "Séisme", `zone ${s.zone}, catégorie d'importance ${s.cat}, sol ${s.sol}, a_g = ${fx(s.ag, 2)} m/s², S = ${fx(s.S, 2)}, q = ${fx(s.q, 1)}`, [s.zone, s.cat, s.sol, s.gI, s.ag, s.S, s.q]); }
      if (r.seismeICPE) { const s = r.seismeICPE; add("C.seismeICPE", "C1", "Séisme ICPE (équipements critiques)", `Seveso seuil ${s.seveso}, installation ${s.install}, sol ${s.sol}, a_g = ${fx(s.ag, 2)} m/s², S = ${fx(s.S, 2)}`, [s.seveso, s.install, s.source, s.zone, s.sol, s.ag, s.S, s.avg]); }
    }
    const vis = (T) => (T || []).map((x, i) => [x, i]).filter(([x]) => x.note !== false);
    if (G) {
      vis(G.complexes).forEach(([c, i]) => { const P = CH.poidsComplexe(c); add(`G.complexes.${cle(c, i)}`, "G1", c.nom || "Complexe", `g = ${fx(P.tot, 3)} kN/m²`, [c.type, c.maj, (c.couches || []).map((l) => [l.nom, l.e, l.libre]), P.tot]); });
      vis(G.lineiques).forEach(([l, i]) => { if (l.type === "tuy") { const q = CH.qTuyau(l); add(`G.lineiques.${cle(l, i)}`, "G1", `Tuyauterie ${l.nom}`, `${q.desc} : G = ${fx(q.qServ, 3)} kN/m${q.qEp > 0 ? `, Q_ép = ${fx(q.qEp, 3)} kN/m` : ""}`, [l.dn, l.sch, l.mat, l.fluide, l.rhoF, l.ecal, l.rhoCal, q.qServ, q.qEp]); }
        else add(`G.lineiques.${cle(l, i)}`, "G1", l.nom || "Charge linéique", `${fx(+l.q, 3)} kN/m`, [l.type, l.q]); });
      vis(G.ponctuelles).forEach(([p, i]) => add(`G.ponctuelles.${cle(p, i)}`, "G1", p.nom || "Équipement", `${fx(+p.mVide, 0)} kg à vide, ${fx(+p.mServ, 0)} kg en service, ${p.n} appui(s)`, [p.mVide, p.mServ, p.n]));
      const ma = CH.ANNEXE_A.filter((a) => (G.materiaux || []).includes(a.id)); if (ma.length) add("G.materiaux", "G1", "Poids volumiques", ma.map((a) => `${a.nom} : ${CH.valA(a.v)}`).join(" ; ") + " kN/m³", ma.map((a) => [a.nom, CH.medA(a.v)]));
    }
    if (Q) {
      const kN = (v, d) => (v === null || v === undefined || v === "" ? "à saisir" : fx(+v, d));
      vis(Q.zones).forEach(([z, i]) => { const c = CH.CAT_Q.find((k) => k.c === z.cat) || {}; add(`Q.zones.${cle(z, i)}`, "Q1", z.nom || "Zone", `${c.n || z.cat} : q_k = ${kN(z.qk, 2)} kN/m²${+z.cl ? ` + cloisons ${fx(+z.cl, 1)}` : ""}, Q_k = ${kN(z.Qk, 1)} kN`, [z.cat, z.qk, z.Qk, +z.cl || 0, z.A]); });
      vis(Q.gardecorps).forEach(([g, i]) => { const F = CH.forceGC(g), c = CH.GARDE_CORPS.find((k) => k.c === g.cat) || {}; add(`Q.gardecorps.${cle(g, i)}`, "Q1", g.nom || "Garde-corps", F ? `${c.n} : F = ${fx(F.F, 3)} kN (L = ${fx(F.L, 2)} m${F.defaut ? ", valeur par défaut" : ""})` : `${c.n || g.cat} : ${kN(g.q, 2)} kN/m`, [g.cat, g.q, F ? F.L : null, F ? F.defaut : null]); });
    }
    add("gen.duree", "NH", "Durée d'utilisation de projet", `catégorie ${gen.duree}, ${DUREES[gen.duree] || "—"}`, [gen.duree, DUREES[gen.duree]]); add("gen.cc", "NH", "Classe de conséquences", gen.cc, gen.cc);
    add("gen.acier", "NH", "Acier de construction", gen.acier, gen.acier); add("gen.boul", "NH", "Boulonnerie", `classe ${gen.boul}`, String(gen.boul));
    if (gen.beton) add("gen.beton", "NH", "Béton", gen.beton, gen.beton); if (gen.fleche) add("gen.fleche", "NH", "Limites de déformation", gen.fleche, gen.fleche);
    if (gen.rem) add("gen.rem", "NH", "Remarques / hypothèses particulières", gen.rem, gen.rem);
    return L;
  }
  /* statut effectif d'une hypothèse h (élément de liste) ; reg = registre (gen.statuts) */
  function etat(h, reg) {
    const e = (reg || {})[h.id] || {}, source = String(e.source || "").trim(), dit = e.statut === OK, change = dit && !!e.empreinte && e.empreinte !== h.emp, ok = dit && !!source && e.empreinte === h.emp;
    return { statut: ok ? OK : ATT, ok, source, par: e.par || "", date: e.date || "", change, valeur: e.valeur || "",
      motif: ok || !dit ? "" : change ? "valeur modifiée depuis la confirmation" : !source ? "source manquante" : "confirmation sans empreinte de la valeur" };
  }
  const etats = (o) => { o = o || {}; const gen = o.gen !== undefined ? o.gen : lireGen(); return liste({ ...o, gen }).map((h) => ({ ...h, ...etat(h, gen && gen.statuts) })); };
  /* modifie le registre porté par gen (objet) ; patch = { statut?, source?, par? } ; renvoie { ok, erreur } ; confirmer exige une source et une hypothèse existante */
  function poser(gen, id, patch, o) {
    const h = liste({ ...(o || {}), gen }).find((x) => x.id === id); if (!h) return { ok: false, erreur: `hypothèse inconnue : ${id}` };
    if (patch.statut != null && patch.statut !== OK && patch.statut !== ATT) return { ok: false, erreur: `statut inconnu : ${patch.statut}` };
    const R = gen.statuts = { ...(gen.statuts || {}) }, av = R[id] || { statut: ATT, source: "" }, eff = etat(h, R), source = patch.source != null ? String(patch.source).trim() : av.source || "";
    let statut = patch.statut || (eff.ok ? OK : ATT), erreur = "";
    if (statut === OK && !source) { statut = ATT; erreur = "Une source est nécessaire pour confirmer une hypothèse."; }
    const n = { statut, source, par: patch.par || SUIVI.user() || "", date: new Date().toISOString() };
    if (statut === OK) { n.empreinte = h.emp; n.valeur = h.val; }
    else if (!patch.statut && eff.change) { n.statut = OK; n.empreinte = av.empreinte; n.valeur = av.valeur; } // source complétée après un changement de valeur : l'écart reste signalé
    R[id] = n; return { ok: !erreur, erreur };
  }
  /* lecture, modification et écriture directes du projet (script extérieur) ; la page NH ouverte relit le registre */
  function enregistrer(id, patch) { const gen = lireGen(), r = poser(gen, id, patch); if (r.ok) { CH.ecrire("gen", gen); if (typeof document !== "undefined") document.dispatchEvent(new CustomEvent("fip-statuts")); } return r; }
  const sub = (t) => esc(t).replace(/_([a-zé]+(?:,\d)?)(?![a-zé])/gi, "<sub>$1</sub>"), dt = (d) => (d ? new Date(d).toLocaleDateString("fr-FR") : "");
  const bilan = (E) => { const n = E.filter((e) => !e.ok).length; return { n, total: E.length, txt: n ? `${n} hypothèse${n > 1 ? "s" : ""} à confirmer sur ${E.length}` : `${E.length} hypothèses confirmées` }; };
  const badge = (e) => (e.ok ? `<b style="color:#1d7a36">✔ Confirmée</b>` : `<b style="color:#b26a00">○ À confirmer</b>${e.motif ? `<br><span class="pied">${esc(e.motif)}${e.change && e.valeur ? ` (valeur confirmée : ${sub(e.valeur)})` : ""}</span>` : ""}`);
  /* section des notes NH et RC : simple = hypothèses à confirmer seulement */
  function note(simple, o) {
    const E = etats(o), b = bilan(E), A = E.filter((e) => !e.ok);
    let x = `<p><b>${b.txt}.</b>${b.n ? " Les résultats qui en dépendent restent provisoires." : ""}</p>`;
    if (simple) return x + (A.length ? `<ul>${A.map((e) => `<li>${e.mod} – ${esc(e.nom)} : ${sub(e.val)}${e.motif ? ` (${esc(e.motif)})` : ""}${e.source ? ` ; source : ${esc(e.source)}` : ""}.</li>`).join("")}</ul>` : "");
    return x + `<table><tr><th>Outil</th><th>Hypothèse</th><th>Valeur</th><th>Statut</th><th>Source</th></tr>${E.map((e) => `<tr><td>${e.mod}</td><td>${esc(e.nom)}</td><td>${sub(e.val)}</td><td>${badge(e)}${e.ok ? `<br><span class="pied">${esc([e.par, dt(e.date)].filter(Boolean).join(", "))}</span>` : ""}</td><td>${esc(e.source) || "—"}</td></tr>`).join("")}</table>`;
  }
  return { OK, ATT, DEF, DUREES, liste, etat, etats, poser, enregistrer, bilan, badge, note, sub, dt, emp };
})();
