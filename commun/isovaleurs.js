/* =====================================================================
   ISO — isovaleurs des résultats d'un modèle en plaques (commun/cbfem.js) : échelle de couleurs, champs affichés,
   image du champ, légendes SVG / HTML / canvas, maillage 3D coloré et déformé (three.js). Créé en 3.36 pour AS2 sur le modèle
   de l'affichage d'AN1 (même échelle bleu → cyan → vert → jaune → rouge, violet = plastifié), pour servir aux autres modules.
   F : résultat de CBFEM.calculer (X, Y : lignes de la grille ; Wn, Pn, Rn : valeurs aux nœuds, indice i·ny + j ; fy, sigMax, eplMax,
   wmax, wmin, pmax, pmoy, C). Unités : N, mm.
   ===================================================================== */
const ISO = (() => {
  const ES = 210000, CMAP = [[0, [31, 63, 191]], [0.25, [30, 160, 225]], [0.5, [46, 184, 92]], [0.75, [244, 200, 40]], [1, [220, 38, 30]]], VIOLET = [142, 36, 170];
  const fm = (v, d) => (typeof fmtN === "function" ? fmtN(v, d) : (+v).toFixed(d));
  function coul(t) { t = Math.max(0, Math.min(1, isFinite(t) ? t : 0)); let k = 1; while (k < CMAP.length - 1 && t > CMAP[k][0]) k++; const [a, ca] = CMAP[k - 1], [b, cb] = CMAP[k], u = (t - a) / (b - a); return ca.map((v, i) => Math.round(v + (cb[i] - v) * u)); }
  const rgb = (c) => `rgb(${c[0]},${c[1]},${c[2]})`;
  const t01 = (L, v) => (v == null ? null : (v - L.min) / ((L.max - L.min) || 1));
  const couleurVal = (L, v) => (v == null ? VIOLET : coul(t01(L, v)));
  /* champ : { titre, court, unite, min, max, plast (violet au-delà de f_y), raw (valeurs aux nœuds), val (valeur affichée ; null = plastifié), note }
     modes : sig (contrainte équivalente de von Mises), eps (déformation plastique), w (déplacement normal à la platine), p (pression de contact) ;
     o : { appui (nom de la pièce en contact, pour la pression), epsLim (déformation limite, 5 %) } */
  function champ(F, mode, o = {}) {
    const lim = o.epsLim || 0.05;
    if (mode === "sig") return { titre: "Contrainte équivalente σ<sub>Ed</sub>", court: "σEd", unite: "N/mm²", min: 0, max: F.fy, plast: true, raw: F.Rn, val: (r) => (r > 1.0005 ? null : Math.min(r, 1) * F.fy),
      note: `f<sub>y</sub> = ${fm(F.fy, 0)} N/mm² ; maxi ${fm(F.sigMax, 0)} N/mm²${F.eplMax > 0 ? " (plastifié)" : ""}` };
    if (mode === "eps") { const mx = Math.max(F.eplMax * 100, 0.05); return { titre: "Déformation plastique ε<sub>pl</sub>", court: "εpl", unite: "%", min: 0, max: mx, raw: F.Rn, val: (r) => Math.max(0, r - 1) * F.fy / ES * 100,
      note: `maxi ${fm(F.eplMax * 100, 2)} % ; limite ε<sub>lim</sub> = ${fm(lim * 100, 0)} %` }; }
    if (mode === "w") return { titre: "Déplacement w (déformée)", court: "w", unite: "mm", min: Math.min(F.wmin, 0), max: Math.max(F.wmax, 1e-6), raw: F.Wn, val: (v) => v,
      note: `w &gt; 0 : décollement${o.appui ? " de " + o.appui : ""} ; w &lt; 0 : enfoncement (contact) ; maxi ${fm(F.wmax, 3)} mm` };
    if (mode === "p") return { titre: "Pression de contact", court: "p", unite: "N/mm²", min: 0, max: Math.max(F.pmax, 1e-6), raw: F.Pn, val: (v) => v,
      note: `${o.appui ? "sur " + o.appui + " ; " : ""}moyenne ${fm(F.pmoy, 1)} N/mm² ; résultante ${fm(F.C / 10, 0)} daN` };
    return null;
  }
  /* valeur interpolée (bilinéaire) du tableau aux nœuds R au point (x, y) de la platine */
  function valeur(F, R, x, y) {
    const X = F.X, Y = F.Y, ny = Y.length; let i = 0, j = 0; while (i < X.length - 2 && x > X[i + 1]) i++; while (j < ny - 2 && y > Y[j + 1]) j++;
    const u = Math.max(0, Math.min(1, (x - X[i]) / (X[i + 1] - X[i]))), v = Math.max(0, Math.min(1, (y - Y[j]) / (Y[j + 1] - Y[j])));
    return (1 - u) * (1 - v) * R[i * ny + j] + u * (1 - v) * R[(i + 1) * ny + j] + u * v * R[(i + 1) * ny + j + 1] + (1 - u) * v * R[i * ny + j + 1];
  }
  /* image du champ (data URL PNG) : vue « xh » (x vers la droite, y vers le haut) ou « xv » (x vers le bas, y vers la droite : platine verticale) */
  function image(F, L, lx, ly, vue) {
    const xv = vue === "xv", ppm = Math.min(3, 700 / Math.max(lx, ly)), W = Math.max(2, Math.round((xv ? ly : lx) * ppm)), H = Math.max(2, Math.round((xv ? lx : ly) * ppm));
    const cv = document.createElement("canvas"); cv.width = W; cv.height = H; const g = cv.getContext("2d"), im = g.createImageData(W, H);
    for (let r = 0; r < H; r++) for (let c = 0; c < W; c++) {
      const x = xv ? -lx / 2 + (r + 0.5) / ppm : -lx / 2 + (c + 0.5) / ppm, y = xv ? -ly / 2 + (c + 0.5) / ppm : ly / 2 - (r + 0.5) / ppm;
      const col = couleurVal(L, L.val(valeur(F, L.raw, x, y))), o = 4 * (r * W + c); im.data[o] = col[0]; im.data[o + 1] = col[1]; im.data[o + 2] = col[2]; im.data[o + 3] = 255; }
    g.putImageData(im, 0, 0); return cv.toDataURL("image/png");
  }
  function graduations(L, n = 6) { const R = [], ec = L.max - L.min, dec = ec >= 50 ? 0 : ec >= 5 ? 1 : ec >= 0.5 ? 2 : 3; for (let k = 0; k < n; k++) { const v = L.max - ec * k / (n - 1); R.push(fm(Math.abs(v) < 1e-12 ? 0 : v, dec)); } return R; }
  /* légende SVG (plan 2D, impression) */
  function legSVG(L, x, y, hb) {
    const g = graduations(L), id = "iso" + Math.random().toString(36).slice(2, 7);
    let s = `<defs><linearGradient id="${id}" x1="0" y1="1" x2="0" y2="0">${[...Array(11)].map((_, k) => `<stop offset="${k / 10}" stop-color="${rgb(coul(k / 10))}"/>`).join("")}</linearGradient></defs>`;
    s += `<g font-size="10" fill="#171a1e" pointer-events="none"><text x="${x}" y="${y - 22}" font-weight="700" fill="#114088">${L.court}</text><text x="${x}" y="${y - 9}" fill="#5f6670">(${L.unite})</text><rect x="${x}" y="${y}" width="12" height="${hb}" fill="url(#${id})" stroke="#8a929c"/>`;
    g.forEach((t, k) => { const yy = y + hb * k / (g.length - 1); s += `<line x1="${x + 12}" y1="${yy}" x2="${x + 16}" y2="${yy}" stroke="#8a929c"/><text x="${x + 18}" y="${yy + 3.5}">${t}</text>`; });
    if (L.plast) s += `<rect x="${x}" y="${y + hb + 10}" width="12" height="10" fill="${rgb(VIOLET)}" stroke="#8a929c"/><text x="${x + 18}" y="${y + hb + 19}">&gt; f<tspan font-size="8" dy="2">y</tspan></text>`;
    return s + "</g>";
  }
  /* légende HTML (vue 3D ; style : classe .leg3d de la page) */
  function legHTML(L, inf) { const g = graduations(L); return `<b>${L.titre}</b><div class="lg"><div class="bar" style="background:linear-gradient(to top,${[...Array(11)].map((_, k) => rgb(coul(k / 10))).join(",")})"></div><div class="tk">${g.map((t) => `<span>${t}</span>`).join("")}</div><div class="tk" style="justify-content:center;color:#5f6670">${L.unite}</div></div>${L.plast ? `<div class="pl"><i></i><span>plastifié (σ = f<sub>y</sub>)</span></div>` : ""}<div class="inf">${L.note}${inf ? "<br>" + inf : ""}</div>`; }
  /* maillage three.js de la platine, coloré selon le champ, déformé de amp·w selon la normale : géométrie dans le repère local (x, y, n),
     à placer par l'appelant (position, rotation) ; dn : décalage selon la normale (face de la platine) */
  function maillage3D(T, F, L, amp, dn) {
    const X = F.X, Y = F.Y, nx = X.length, ny = Y.length, pos = [], col = [], idx = [];
    for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) { const k = i * ny + j, c = couleurVal(L, L.val(L.raw[k])); pos.push(X[i], Y[j], (dn || 0) + amp * F.Wn[k]); col.push(c[0] / 255, c[1] / 255, c[2] / 255); }
    for (let i = 0; i < nx - 1; i++) for (let j = 0; j < ny - 1; j++) { const a = i * ny + j, b = (i + 1) * ny + j, c = (i + 1) * ny + j + 1, d = i * ny + j + 1; idx.push(a, b, c, a, c, d); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(pos, 3)); g.setAttribute("color", new T.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals();
    return new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  }
  /* amplification de la déformée : plus grand déplacement affiché à 4 % de la plus grande dimension (au plus × 500) */
  const amplification = (F, lx, ly) => { const w = Math.max(Math.abs(F.wmax), Math.abs(F.wmin), 1e-9); return Math.max(1, Math.min(500, Math.round(0.04 * Math.max(lx, ly) / w))); };
  return { CMAP, VIOLET, coul, rgb, couleurVal, champ, valeur, image, graduations, legSVG, legHTML, maillage3D, amplification };
})();
