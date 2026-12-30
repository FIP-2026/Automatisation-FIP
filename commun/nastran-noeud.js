/* =====================================================================
   MODÈLE NASTRAN D'UN NŒUD D'AS2 (4.06), objet NASTR
   ---------------------------------------------------------------------
   Écrit un fichier de données Nastran (.nas, champs libres, N – mm – MPa) du nœud saisi dans AS2, pour Inventor Nastran :
   coques CQUAD4 au plan moyen de chaque tôle, boulons en barres, contact unilatéral et acier élasto-plastique (SOL 106).
   Démarche « éléments finis + composants » : Nastran donne les efforts des boulons et des soudures et la déformation plastique des tôles ;
   la vérification des composants reste celle de l'Eurocode (NF EN 1993-1-8 Tab. 3.4 et §4.5.3 ; déformation limite de 5 % : NF EN 1993-1-5 annexe C, §C.8).
   Une charge de ruine du modèle n'est pas une résistance (calage du 28/12/2026 : tronçon en T 17 % au-dessus du Tab. 6.2).
   Types : platine d'about poutre – poteau (I / H, une poutre, sans pente ni jarret), tête de poteau (I / H), poutre en U soudée (sans pente), poutre I, H ou U soudée sur tube carré ou rectangulaire (4.07).
   Repère : x le long de la barre attachée (0 = face du support), y transversal, z le long du support (vers la semelle haute de la barre attachée).
   Hypothèses : congés négligés ; platine et support au contact par leurs plans moyens ; tête et écrou rigides sur la rondelle ; pièces soudées par nœuds communs.
   Contrôle hors Nastran : outils/controle-nastran.js.
   ===================================================================== */
const NASTR = (() => {
  const E = 210000, estU = (p) => /^UP/.test(p.f || "");
  /* nombre sur 8 caractères au plus, avec point décimal */
  const n8 = (v) => { if (Math.abs(v) < 1e-9) return "0.0"; for (let d = 5; d >= 0; d--) { let s = v.toFixed(d); if (d === 0) s += "."; if (s.length <= 8 && (d === 0 || Math.abs(+s - v) <= 1e-3 * Math.abs(v))) return s; }
    let s = v.toExponential(3).replace("e", "").replace(/([+-])0*(\d)/, "$1$2"); if (s.length > 8) s = v.toExponential(2).replace("e", ""); return s; };
  const nets = (s) => String(s).normalize("NFD").replace(/[^\x20-\x7e]/g, "").replace(/[$,|]/g, " ").slice(0, 60);

  function domaine(D) {
    if (!D || !D.poutre || !D.poteau) return "nœud non disponible.";
    if (D.sou) { if (+D.alpha) return "poutre soudée inclinée : non couverte par l'export."; return PSO.geo(D).err || ""; }
    if (D.tu || D.u || estU(D.poutre) || estU(D.poteau)) return "profilé en U boulonné : non couvert par l'export.";
    if (!D.platine) return "type de nœud non couvert par l'export (platine d'about, tête de poteau, poutre soudée).";
    if (D.continu) return "faîtage / continuité : non couvert par l'export.";
    if (+D.angle) return "poutre inclinée : non couverte par l'export."; if (D.jarret) return "jarret : non couvert par l'export."; if (D.deux) return "deux poutres opposées : non couvertes par l'export.";
    return "";
  }

  /* lignes de maillage : cotes imposées (fusionnées à moins de 1,5 mm), puis division selon la taille visée taille(x) */
  function lignes(req, taille) {
    const R = []; [...req].sort((a, b) => a - b).forEach((x) => { if (!R.length || x - R[R.length - 1] > 1.5) R.push(x); });
    const L = [R[0]]; for (let i = 1; i < R.length; i++) { let a = R[i - 1]; const b = R[i]; if (taille(a) === taille(b) && taille((a + b) / 2) === taille(a)) { const n = Math.max(1, Math.ceil((b - a) / taille(a) - 0.2)); for (let k = 1; k <= n; k++) L.push(a + (b - a) * k / n); }
      else { const P = []; const vers = taille(a) <= taille(b); let x = vers ? a : b; const fin = vers ? b : a, s = vers ? 1 : -1; while (Math.abs(fin - x) > 1.6 * taille(x)) { x += s * taille(x); P.push(x); } P.push(fin); if (!vers) P.reverse(); (vers ? P : [...P.slice(1), b]).forEach((v) => L.push(v)); } }
    return L; }
  const cale = (L, x) => L.reduce((a, b) => (Math.abs(b - x) < Math.abs(a - x) ? b : a));

  /* D : données du moteur (comme PLAB / PSO) ; c : combinaison { nom, M (daN·m), V, N (daN) } ; o : { angle (support arrêté au niveau de la barre), maille, titre } */
  function modele(D, c, o = {}) {
    const err = domaine(D); if (err) return { err };
    const sou = !!D.sou, tete = !!D.tete, A = tete ? D.poteau : D.poutre, S0 = tete ? D.poutre : D.poteau, TB = sou && PTU.estT(S0) ? PTU.geo(D) : null, S = TB ? { ...S0, h: TB.h0, b: TB.b0 - TB.t0, tf: TB.t0, tw: TB.t0 } : S0, U = estU(A), US = estU(S), m = o.maille || 10, H2 = A.h / 2;
    const nuA = String(tete ? D.nuP || D.nuB : D.nuB).replace(/\s.*$/, ""), nuS = String(D.nuC || D.nuB).replace(/\s.*$/, ""), M = (c.M || 0) * 1e4, V = (c.V || 0) * 10, N = (c.N || 0) * 10;
    const G = sou ? PSO.geo(D) : null, yA = U ? (TB ? -A.b / 2 : G.colH ? G.H.y1 : 0) : 0;                      // y du dos de l'âme de la barre en U
    const wA = U ? yA + A.tw / 2 : 0, fA = (U ? [yA + A.tw / 2, yA + A.b] : [-A.b / 2, A.b / 2]).map((y) => (TB ? Math.max(-S.b / 2, Math.min(S.b / 2, y)) : y)), gA = U ? yA + PSO.ysU(A) : 0;
    const wS = US ? S.tw / 2 : 0, fS = US ? [S.tw / 2, S.b] : [-S.b / 2, S.b / 2], gS = US ? PSO.ysU(S) : 0;
    const zf = (A.h - A.tf) / 2, pl = D.platine, tp = sou ? 0 : pl.tp, x0 = -S.tf / 2, x1 = -(S.h - S.tf / 2), xp = sou ? x0 : tp / 2, L = Math.max(1.5 * A.h, 200);
    const pz = sou ? [-H2, H2] : [H2 + pl.haut - pl.hp, H2 + pl.haut], zj = Math.max(-pz[0], pz[1]) + 20, zS = zj + Math.max(1.2 * S.h, 120), zT = o.angle && !tete ? Math.max(H2, pz[1]) : zS;
    const rh = TB ? null : tete ? D.raid : sou ? D.rh : (M >= 0 ? D.raid?.t : D.raid?.c) ? D.raid : null, rb = TB ? null : tete ? D.raid : sou ? D.rb : (M >= 0 ? D.raid?.c : D.raid?.t) ? D.raid : null;
    const B = sou ? null : ASM.boulon(D.boulon), dw = B ? ASM.dm(D.boulon) : 0, rang = sou ? [] : D.rangees.map((r) => H2 - r), bl = [];
    rang.forEach((z) => [-1, 1].forEach((s) => bl.push({ y: s * D.w / 2, z })));
    /* lignes : 1. cotes des tôles et des boulons (exactes), 2. bord des rondelles si la place le permet */
    const add = (req, xs) => xs.forEach((x) => { if (req.every((r) => Math.abs(r - x) > 2.5)) req.push(x); });
    const yr = [wA, wS, ...fA, ...fS, ...(sou ? [] : [-pl.bp / 2, pl.bp / 2, -D.w / 2, D.w / 2])], zr = [zf, -zf, -zS, zT, ...(sou ? [] : pz), ...rang];
    if (!sou) { add(yr, [-1, 1].flatMap((s) => [s * D.w / 2 - 0.38 * dw, s * D.w / 2 + 0.38 * dw])); add(zr, rang.flatMap((z) => [z - 0.38 * dw, z + 0.38 * dw])); }
    const Y = lignes(yr, () => m), Z = lignes(zr, (z) => (Math.abs(z) <= zj ? m : 2.5 * m)), XS = lignes([x1, x0], () => m), XA = lignes([xp, xp + L], (x) => (x < xp + 0.6 * A.h ? m : 2.5 * m));
    const ids = new Map(), noeuds = [], qd = [], barres = [], rbe = [], pieces = [];
    const nd = (x, y, z) => { const k = [x, y, z].map((v) => Math.round(v * 1000)).join("|"); let i = ids.get(k); if (!i) { i = noeuds.push([x, y, z]); ids.set(k, i); } return i; };
    const entre = (T, a, b) => { const p = cale(T, a), q = cale(T, b); return T.filter((x) => x >= p - 1e-6 && x <= q + 1e-6); };
    /* tôle plane perpendiculaire à l'axe ax, en c0 ; u, v : lignes dans les deux autres directions */
    const tole = (nom, ax, c0, u, v, t, nu) => { const pid = pieces.length + 1, P = (a, b) => (ax === "x" ? nd(c0, a, b) : ax === "y" ? nd(a, c0, b) : nd(a, b, c0)), el = [];
      for (let i = 0; i + 1 < u.length; i++) for (let j = 0; j + 1 < v.length; j++) { const e = { id: 1000000 * pid + el.length + 1, pid, n: [P(u[i], v[j]), P(u[i + 1], v[j]), P(u[i + 1], v[j + 1]), P(u[i], v[j + 1])], a: (u[i + 1] - u[i]) * (v[j + 1] - v[j]) }; el.push(e); qd.push(e); }
      const p = { pid, nom, t, nu, el, noeuds: new Set(el.flatMap((e) => e.n)) }; pieces.push(p); return p; };
    const ySf = entre(Y, ...fS), yAf = entre(Y, ...fA), zA = entre(Z, -zf, zf), zSe = entre(Z, -zS, zT), ywA = cale(Y, wA), ywS = cale(Y, wS);
    const att = tete ? "Poteau" : "Poutre", sup = tete ? "Poutre" : "Poteau";
    const semS = tole(`${sup} semelle chargee`, "x", x0, ySf, zSe, S.tf, nuS); tole(`${sup} semelle opposee`, "x", x1, ySf, zSe, S.tf, nuS); if (TB) [-1, 1].forEach((q, i) => tole(`${sup} paroi laterale ${i + 1}`, "y", cale(Y, q * S.b / 2), XS, zSe, S.tw, nuS)); else tole(`${sup} ame`, "y", ywS, XS, zSe, S.tw, nuS);   // tube (4.07) : quatre parois, angles vifs
    const plq = sou ? semS : tole("Platine", "x", xp, entre(Y, -pl.bp / 2, pl.bp / 2), entre(Z, ...pz), tp, nuA);
    const aH = tole(`${att} semelle haute`, "z", cale(Z, zf), XA, yAf, A.tf, nuA), aB = tole(`${att} semelle basse`, "z", cale(Z, -zf), XA, yAf, A.tf, nuA), aW = tole(`${att} ame`, "y", ywA, XA, zA, A.tw, nuA);
    const raid = [[rh, zf, "haut"], [rb, -zf, "bas"]].filter((r) => r[0]).map(([r, z, n]) => ({ r, n, p: tole(`Raidisseurs ${n}`, "z", cale(Z, z), XS, ySf, r.ts, nuS) }));
    /* boulons et contact */
    const boul = [], cont = [];
    if (!sou) { const Lg = (tp + S.tf) / 2, Lb = tp + S.tf + 8 + 0.75 * B.d, autres = new Set(pieces.filter((p) => p !== plq && p !== semS).flatMap((p) => [...p.noeuds]));
      const pris = new Set();
      const tetB = (P, y, z) => { const x = P === plq ? xp : x0, ct = nd(x, cale(Y, y), cale(Z, z)), S2 = [...P.noeuds].filter((n) => n !== ct && !autres.has(n) && !pris.has(n) && Math.hypot(noeuds[n - 1][1] - y, noeuds[n - 1][2] - z) <= dw / 2 + 1e-6); S2.forEach((n) => pris.add(n)); return { ct, S2 }; };
      for (const [i, b] of bl.entries()) { const p = tetB(plq, b.y, b.z), q = tetB(semS, b.y, b.z); if (!plq.noeuds.has(p.ct) || !semS.noeuds.has(q.ct)) return { err: `boulon ${i + 1} hors de la platine ou de la semelle.` };
        [p, q].forEach((t) => { if (t.S2.length) rbe.push({ m: t.ct, s: t.S2 }); }); const id = 900001 + i; barres.push({ id, n: [q.ct, p.ct], A: B.As * Lg / Lb, I: Math.PI * B.d ** 4 / 64 }); boul.push({ id, y: b.y, z: b.z }); }
      const aire = new Map(); plq.el.forEach((e) => { const q = e.n.map((n) => ids.get([x0, noeuds[n - 1][1], noeuds[n - 1][2]].map((v) => Math.round(v * 1000)).join("|"))); if (q.every((n) => n && semS.noeuds.has(n))) e.n.forEach((n, k) => { const a = aire.get(n) || { q: q[k], a: 0 }; a.a += e.a / 4; aire.set(n, a); }); });
      aire.forEach((a, n) => cont.push({ id: 800000 + cont.length + 1, n: [a.q, n], A: a.a })); }
    /* extrémités : section rigide, effort au centre de gravité (ramené de la face du support), appui du support */
    const bout = (x, y, z, S2) => { const i = noeuds.push([x, y, z]); rbe.push({ m: i, s: S2 }); return i; };
    const xL = XA[XA.length - 1], nA = noeuds.map((p, i) => i + 1), charge = bout(xL, gA, 0, nA.filter((i) => Math.abs(noeuds[i - 1][0] - xL) < 1e-6)), appuis = [];
    const xc = -S.h / 2; [-zS, ...(tete ? [zT] : [])].forEach((z) => { const q = cale(Z, z); appuis.push(bout(xc, gS, q, nA.filter((i) => noeuds[i - 1][0] <= x0 + 1e-6 && Math.abs(noeuds[i - 1][2] - q) < 1e-6))); });
    /* cordons : éléments de la pièce attachée le long de chaque ligne soudée */
    const sd = [], bord = (p, k, val, nom, a, nb) => { const el = p.el.filter((e) => e.n.filter((n) => Math.abs(noeuds[n - 1][k] - val) < 1e-6).length === 2).map((e) => { const q = e.n.filter((n) => Math.abs(noeuds[n - 1][k] - val) < 1e-6).map((n) => noeuds[n - 1]); return [e.id, Math.hypot(q[0][0] - q[1][0], q[0][1] - q[1][1], q[0][2] - q[1][2])]; }); sd.push({ nom, a, nb, axe: "xyz"[k], cote: val, el }); };
    bord(aH, 0, xp, `${att} semelle haute`, D.af, 2); bord(aB, 0, xp, `${att} semelle basse`, D.af, 2); bord(aW, 0, xp, `${att} ame`, D.aw, 2);
    raid.forEach((r) => { const nb = sou && r.r.dbl === false ? 1 : 2; bord(r.p, 0, x0, `Raidisseurs ${r.n} semelle chargee`, r.r.a, nb); bord(r.p, 0, x1, `Raidisseurs ${r.n} semelle opposee`, r.r.a, nb); bord(r.p, 1, ywS, `Raidisseurs ${r.n} ame`, r.r.aa || r.r.a, nb); });
    /* écriture */
    const F = { charge: [N, 0, -V], moment: [0, M - V * xL, 0] }, T = [], w = (...x) => T.push(x.join(",")), com = (s) => T.push("$ " + nets(s));
    com("FIP Etudes - AS2 - modele du noeud (N, mm, MPa) - predimensionnement"); com(o.titre || ""); if (TB) com("Poteau en tube : quatre parois aux plans moyens, angles vifs, tube continu de part et d'autre du noeud"); com(`Combinaison ${c.nom || ""} : M ${n8(M / 1e6)} kN.m, V ${n8(V / 1e3)} kN, N ${n8(N / 1e3)} kN a la face du support`);
    T.push("SOL 106", "CEND", "TITLE = " + nets(`AS2 ${A.n} sur ${S.n}`).toUpperCase(), "SPC = 1", "LOAD = 1", "NLPARM = 1", "DISPLACEMENT(PRINT) = ALL", "STRESS(PRINT) = ALL", "STRAIN(PRINT) = ALL", "FORCE(PRINT) = ALL", "GPFORCE(PRINT) = ALL", "SPCFORCES(PRINT) = ALL", "BEGIN BULK");
    pieces.forEach((p) => T.push(`$FIP,PIECE,${p.pid},${p.nom},${n8(p.t)},${p.nu}`)); boul.forEach((b, i) => T.push(`$FIP,BOULON,${b.id},${i + 1},${D.boulon},${D.classe},${n8(b.y)},${n8(b.z)}`));
    sd.forEach((s, i) => { T.push(`$FIP,CORDON,${i + 1},${s.nom},${s.a},${s.nb},${s.axe},${n8(s.cote)}`); for (let k = 0; k < s.el.length; k += 3) T.push(`$FIP,CORDEL,${i + 1},` + s.el.slice(k, k + 3).map((e) => e[0] + "," + n8(e[1])).join(",")); });
    w("NLPARM", 1, 10, "", "AUTO", "", 50, "PW"); w("PARAM", "LGDISP", "OFF");
    noeuds.forEach((p, i) => w("GRID", i + 1, "", ...p.map(n8))); 
    pieces.forEach((p) => { w("MAT1", p.pid, n8(E), "", "0.3"); w("MATS1", p.pid, "", "PLASTIC", n8(E / 1e4), 1, 1, n8(ASM.acier(p.nu, p.t).fy / ASM.GAMMA.M0)); w("PSHELL", p.pid, p.pid, n8(p.t), p.pid, "", p.pid); p.el.forEach((e) => w("CQUAD4", e.id, p.pid, ...e.n)); });
    if (barres.length) { w("MAT1", 70, n8(E), "", "0.3"); w("PBAR", 70, 70, n8(barres[0].A), n8(barres[0].I), n8(barres[0].I), n8(2 * barres[0].I)); barres.forEach((b) => w("CBAR", b.id, 70, ...b.n, "0.0", "1.0", "0.0"));
      w("MAT1", 60, n8(E), "", "0.3"); w("MATS1", 60, 60, "NLELAST"); T.push("TABLES1,60,,,,,,,,+", "+,-1.0,-210000.,0.0,0.0,1.0,0.21,ENDT");
      const pr = new Map(); cont.forEach((k) => { const a = n8(k.A); if (!pr.has(a)) { pr.set(a, 1000 + pr.size); w("PROD", pr.get(a), 60, a); } w("CROD", k.id, pr.get(a), ...k.n); }); }
    rbe.forEach((r, i) => { const q = [910001 + i, r.m, 123456, ...r.s]; T.push(["RBE2", ...q.slice(0, 8)].join(",") + (q.length > 8 ? ",+" : "")); for (let k = 8; k < q.length; k += 8) T.push(["+", ...q.slice(k, k + 8)].join(",") + (k + 8 < q.length ? ",+" : "")); });
    w("SPC1", 1, 123456, ...appuis); w("FORCE", 1, charge, 0, "1.0", ...F.charge.map(n8)); w("MOMENT", 1, charge, 0, "1.0", ...F.moment.map(n8)); T.push("ENDDATA", "");
    return { texte: T.join("\r\n"), noeuds, elements: qd.length, boulons: boul, cordons: sd, pieces, contacts: cont.length, xL, F, appuis, charge };
  }
  /* lancement en série (essai du 28/12/2026) */
  const LANCEUR = `# Lance les modeles Nastran du dossier, 2 a la fois. Usage : .\\lancer.ps1 -Filtre '0*.nas'
param([string]$Filtre='*.nas',[int]$LimiteMin=20)
$exe='C:\\Program Files\\Autodesk\\Inventor Nastran 2027\\Nastran\\Nastran.exe'
if(-not (Test-Path $exe)){ throw "Nastran introuvable : $exe" }
$ici=Split-Path -Parent $MyInvocation.MyCommand.Path
$file=New-Object System.Collections.Queue
Get-ChildItem $ici -Filter $Filtre | Where-Object {$_.Extension -eq '.nas'} | Sort-Object Length | ForEach-Object {$file.Enqueue($_)}
$actifs=@()
while($file.Count -gt 0 -or $actifs.Count -gt 0){
  while($actifs.Count -lt 2 -and $file.Count -gt 0){
    $f=$file.Dequeue()
    $p=Start-Process $exe -ArgumentList ('"'+$f.FullName+'"') -WorkingDirectory $ici -PassThru -WindowStyle Hidden
    $actifs+=[pscustomobject]@{P=$p;N=$f.BaseName;T=Get-Date}
  }
  Start-Sleep 1
  $reste=@()
  foreach($a in $actifs){
    $s=[int]((Get-Date)-$a.T).TotalSeconds
    if($a.P.HasExited){
      $o=Join-Path $ici ($a.N+'.OUT'); $e=''
      if(Test-Path $o){ $e=(Select-String -Path $o -Pattern 'FATAL|E\\d{4}:' | Select-Object -First 2 | ForEach-Object {$_.Line.Trim()}) -join ' / ' } else { $e='pas de fichier .OUT' }
      "$($a.N) ; $s s ; $e"
    } elseif($s -gt 60*$LimiteMin){ Stop-Process -Id $a.P.Id; "$($a.N) ; arret apres $LimiteMin min" }
    else { $reste+=$a }
  }
  $actifs=$reste
}
`.replace(/\n/g, "\r\n");
  const notice = (D, L) => ["Modèles Nastran du nœud (FIP Études, AS2) – N, mm, MPa – prédimensionnement, non valable pour exécution.", "", ...L, "",
    "Lancer (PowerShell, dans ce dossier) : powershell -ExecutionPolicy Bypass -File lancer.ps1", "Résultats : un fichier .OUT (texte) par modèle.", "",
    "Efforts appliqués en bout de barre, équivalents à M, V, N à la face du support. Support encastré en pied (tête de poteau : poutre encastrée aux deux bouts).",
    "Repérage dans le .nas : lignes $FIP,PIECE (tôles), $FIP,BOULON (CBAR 900001 et suivants), $FIP,CORDON et $FIP,CORDEL (éléments le long de chaque cordon).", "",
    "À vérifier avec les résultats :", "- boulons : traction et cisaillement des CBAR, NF EN 1993-1-8 Tab. 3.4 ;", "- cordons : forces nodales des éléments du cordon (GPFORCE), méthode directionnelle du §4.5.3.2 ;", "- tôles : déformation plastique principale limitée à 5 %, NF EN 1993-1-5 annexe C (§C.8).",
    "Ne pas prendre la charge de ruine du modèle comme résistance : sur un tronçon en T, elle dépassait de 17 % la valeur du Tab. 6.2 de la NF EN 1993-1-8.",
    "Non modélisés : congés de laminage, jeux des trous, précontrainte, effort normal et moment propres du support, moment hors plan et torsion de la barre."].join("\r\n");
  return { modele, domaine, n8, LANCEUR, notice };
})();
if (typeof module !== "undefined") module.exports = NASTR;
