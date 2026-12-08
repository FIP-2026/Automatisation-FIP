#!/usr/bin/env node
/* =====================================================================
   NON-RÉGRESSION DES ASSEMBLAGES (AS1, AN1, S1 fixations) — phase 0 d'AS2
   ---------------------------------------------------------------------
   Compare, résultat par résultat, deux copies du site (référence et version testée) :
     - AS1 : TENDUES.calculer sur une grille de cas fictifs (cornières simples ou jumelées, UPN,
       M10–M36, classes 4.6 à 10.9, 1 à 4 boulons, jeux, filetage, nuances, gousset) ;
     - AN1 : page ancrages/ dans plusieurs états (familles de chevilles, platine rigide ou CBFEM,
       nuances, raidisseurs et soudures) : tableau RES complet ;
     - S1 : fixations() de supports types en modes tiges traversantes, sandwich et crapaud « maison ».
   Usage :
     git worktree add /chemin/ref origin/main          (copie de référence)
     node outils/nonreg-assemblages.js /chemin/ref .   (référence, version testée)
   Code de sortie 0 si tout est identique (écart relatif ≤ 1e-9), 1 sinon.
   NONREG_EXCLURE="expression" : exclut les cas dont le nom correspond (modification voulue, à citer dans le commit).
   Cas fictifs uniquement (aucune donnée client).
   ===================================================================== */
const http = require("http"), fs = require("fs"), path = require("path");
const { chromium } = require("playwright");
const TOL = 1e-9;
const EXCLURE = process.env.NONREG_EXCLURE ? new RegExp(process.env.NONREG_EXCLURE) : null;   // cas dont le changement est voulu, ex. NONREG_EXCLURE="^TIGE| crap " 
const MIME = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".css": "text/css", ".json": "application/json", ".png": "image/png", ".svg": "image/svg+xml", ".woff2": "font/woff2" };

function serveur(racine) {
  return new Promise((ok) => {
    const s = http.createServer((q, r) => {
      let p = decodeURIComponent(q.url.split("?")[0]); if (p.endsWith("/")) p += "index.html";
      const f = path.join(racine, p);
      fs.readFile(f, (e, d) => { if (e) { r.writeHead(404); r.end(); return; } r.writeHead(200, { "Content-Type": MIME[path.extname(f)] || "application/octet-stream" }); r.end(d); });
    });
    s.listen(0, "127.0.0.1", () => ok(s));
  });
}

async function page(nav, base, url, err, ctxs) {
  const ctx = await nav.newContext(); ctxs.push(ctx);
  await ctx.addInitScript(() => { try { localStorage.clear(); localStorage.setItem("calculettes.session", JSON.stringify({ u: "nonreg", exp: Date.now() + 36e5 })); } catch (e) {} });
  const p = await ctx.newPage();
  p.on("pageerror", (e) => err.push(url + " : " + e.message));
  p.on("console", (m) => { if (m.type() === "error" && !/favicon|404/.test(m.text())) err.push(url + " : " + m.text()); });
  await p.goto(base + url, { waitUntil: "load" }); await p.waitForTimeout(300);
  return p;
}

/* ---------- AS1 : grille de TENDUES.calculer ---------- */
const AS1 = () => {
  const P = (n) => PROFILS.find((p) => p.n === n), out = [];
  const L = ["L 50x50x5", "L 70x70x7", "L 100x100x10"].map(P).filter(Boolean), U = ["UPN 100", "UPN 200"].map(P).filter(Boolean);
  const BL = ["M10", "M12", "M14", "M16", "M18", "M20", "M22", "M24", "M27", "M30", "M33", "M36"], CL = ["4.6", "4.8", "5.6", "5.8", "6.8", "8.8", "10.9"];
  for (const type of ["L", "U"]) for (const prof of type === "L" ? L : U) for (const nb of [1, 2]) for (const boulon of BL) for (const classe of CL)
    for (const n of [1, 2, 3, 4]) for (const jeu of [undefined, 1, 2, 3]) for (const filete of [true, false]) for (const nuance of ["S235", "S355"]) for (const tg of [0, 8]) {
      const d = +boulon.slice(1), o = { type, prof, nb, nuance, NEd: 50, boulon, classe, n, nr: type === "U" ? (n % 2) + 1 : 1, jeu, filete, e1: Math.round(1.5 * d) + 5, p1: 3 * d, e2: type === "U" ? 50 : Math.round(prof.h * 0.45), p2: 3 * d, tg, e1g: 40, e2g: 40, nuanceG: "S235" };
      let r; try { const R = TENDUES.calculer(o); r = { R: R.lignes.map((l) => [l.n, l.R, l.lim]), NRd: R.NRd, d0: R.d0, al: R.alertes, g: R.gouv.n }; } catch (e) { r = { err: e.message }; }
      out.push([`${type} ${prof.n} nb${nb} ${boulon} ${classe} n${n} jeu${jeu} ${filete ? "fil" : "lisse"} ${nuance} tg${tg}`, r]);
    }
  out.push(["A1 défaut", (() => { const R = TENDUES.calculer(TENDUES.defaut(P("L 70x70x7"), "S235", 40)); return { NRd: R.NRd, R: R.lignes.map((l) => l.R) }; })()]);
  return out;
};

/* ---------- AN1 : états de la page ---------- */
async function an1(p) {
  return p.evaluate(async () => {
    const out = [], $ = (i) => document.getElementById(i), set = (i, v) => { const e = $(i); if (!e) return; e.value = v; e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); };
    const etat = () => { calculer(); return JSON.parse(JSON.stringify(RES, (k, v) => (typeof v === "number" && !isFinite(v) ? String(v) : v))); };
    const fams = [...$("fam").options].map((o) => o.value);
    C = [{ nom: "C1", N: 6393, Vx: 25, Vy: 91, Mx: 171, My: 47, Mz: 0, sis: false }, { nom: "C2", N: -4000, Vx: 300, Vy: -150, Mx: 600, My: -250, Mz: 40, sis: false },
      { nom: "C3", N: 2500, Vx: -120, Vy: 80, Mx: -90, My: 320, Mz: -25, sis: true }];
    const profs = [["HEA", "HEA 200"], ["IPE", "IPE 240"], ["UPN", "UPN 160"]];
    for (const fam of fams) for (const meth of ["rigide", "cbfem"]) for (const nu of ["S235", "S275", "S355"]) for (const [pf, pn] of profs) for (const tp of [15, 45]) {
      if (meth === "rigide" && (tp === 45 || pf !== "HEA")) continue;
      set("fam", fam); set("meth", meth); set("nuP", nu); set("rdNu", nu); set("tp", tp); set("pfam", pf); majProfils(); set("pnom", pn);
      RD = []; out.push([`${fam} ${meth} ${nu} ${pn} tp${tp} sans raidisseur`, etat()]);
      if (meth === "cbfem") { const P = presetsRaid(profilAN()); if (P.length) { RD = P[0][2].map((o) => raidDefaut({ ...o })); out.push([`${fam} ${meth} ${nu} ${pn} tp${tp} raidisseurs ${P[0][0]}`, etat()]); } }
    }
    return out;
  });
}

/* ---------- S1 : fixations ---------- */
async function s1(p) {
  return p.evaluate(async () => {
    const out = [], $ = (i) => document.getElementById(i), fire = (e) => { e.dispatchEvent(new Event("input", { bubbles: true })); e.dispatchEvent(new Event("change", { bubbles: true })); };
    const setT = (t) => { const r = document.querySelector(`input[name=type][value="${t}"]`); if (!r) return false; r.checked = true; fire(r); return true; };
    const set = (i, v) => { const e = $(i); if (!e) return false; if (![...(e.options || [])].length || [...e.options].some((o) => (o.value || o.text) === String(v))) { e.value = v; fire(e); return true; } return false; };
    for (const typ of ["mur", "murJ", "plafond", "U", "T", "Lmur"]) {
      if (!setT(typ)) continue; calc();
      for (const mode of ["tige", "sand", "crap"]) {
        if (!set("fix", mode)) continue;
        const cas = mode === "crap" ? [["crType", "maison"]].flatMap(() => [["8.8", 12, "0.2"], ["8.8", 16, "0.3"], ["10.9", 20, "0.5"]]) : [["4.6", 10], ["5.6", 16], ["8.8", 12], ["8.8", 24]];
        for (const c of cas) {
          if (mode === "crap") { set("crType", "maison"); set("crCl", c[0]); set("crD", c[1]); set("crMu", c[2]); set("crKs", "1"); } else { set("tCl", c[0]); set("tD", c[1]); }
          calc(); if (!dernier) { out.push([`${typ} ${mode} ${c}`, "pas de calcul"]); continue; }
          const F = fixations(dernier.D, dernier.V).map((o) => { const { ap, ...r } = o; return { k: ap.k, ...r }; });
          out.push([`${typ} ${mode} ${c}`, JSON.parse(JSON.stringify(F))]);
        }
      }
    }
    return out;
  });
}

async function extraire(nav, racine) {
  const srv = await serveur(racine), base = `http://127.0.0.1:${srv.address().port}/`, err = [], ctxs = [];
  try {
    const a = await page(nav, base, "barres-tendues/", err, ctxs), as1 = await a.evaluate(`(${AS1.toString()})()`);
    const b = await page(nav, base, "ancrages/", err, ctxs), an = await an1(b);
    const c = await page(nav, base, "supports/", err, ctxs), s = await s1(c);
    return { as1, an1: an, s1: s, err };
  } finally { for (const x of ctxs) await x.close(); srv.close(); }
}

function comparer(a, b, chemin, ecarts) {
  if (ecarts.length > 40) return;
  if (typeof a === "number" && typeof b === "number") { if (!(a === b || Math.abs(a - b) <= TOL * Math.max(Math.abs(a), Math.abs(b)))) ecarts.push(`${chemin} : ${a} → ${b}`); return; }
  if (a && b && typeof a === "object" && typeof b === "object") {
    const k = new Set([...Object.keys(a), ...Object.keys(b)]);
    for (const x of k) comparer(a[x], b[x], `${chemin}.${x}`, ecarts); return;
  }
  if (a !== b) ecarts.push(`${chemin} : ${JSON.stringify(a)?.slice(0, 120)} → ${JSON.stringify(b)?.slice(0, 120)}`);
}

(async () => {
  const [ref, test] = process.argv.slice(2).map((r) => path.resolve(r || "."));
  if (!ref || !test) { console.error("usage : node outils/nonreg-assemblages.js <référence> <version testée>"); process.exit(2); }
  const nav = await chromium.launch();
  try {
    const R = await extraire(nav, ref), T = ref === test ? R : await extraire(nav, test);
    if (process.env.NONREG_JSON) fs.writeFileSync(process.env.NONREG_JSON, JSON.stringify(T));
    let ko = false;
    for (const m of ["as1", "an1", "s1"]) {
      const A = new Map(R[m]), B = new Map(T[m]), ecarts = [];
      let exclus = 0;
      for (const [k, v] of A) { if (EXCLURE && EXCLURE.test(k)) { exclus++; continue; } if (!B.has(k)) ecarts.push(`${k} : absent de la version testée`); else comparer(v, B.get(k), k, ecarts); }
      console.log(`${m.toUpperCase()} : ${A.size - exclus} cas comparés${exclus ? " (" + exclus + " exclus : modification voulue)" : ""}, ${ecarts.length ? ecarts.length + (ecarts.length > 40 ? "+" : "") + " écart(s)" : "identiques"}`);
      ecarts.slice(0, 40).forEach((e) => console.log("   " + e)); if (ecarts.length || !A.size) ko = true;
    }
    if (T.err.length) { ko = true; console.log("Erreurs de la version testée :"); T.err.forEach((e) => console.log("   " + e)); }
    if (R.err.length && R !== T) { console.log("(erreurs de la référence :"); R.err.forEach((e) => console.log("   " + e)); }
    process.exit(ko ? 1 : 0);
  } finally { await nav.close(); }
})();
