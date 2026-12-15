/* Aide de T1 — portée entre supports (contenu ; moteur : commun/aide.js) */
AIDE.init({
  titre: "Aide – T1 Portée entre supports",
  intro: "T1 calcule la portée maximale entre deux supports d'une tuyauterie (ou vérifie une portée donnée) en contrainte, en flèche et en fréquence, puis donne la charge sur chaque support.",
  etapes: [
    { t: "Projet et tube", html: "Choisir le DN, le schedule et le matériau (base de données), ou saisir un tube.", cible: "#resMain" },
    { t: "Fluide et calorifuge", html: "Fluide (masse volumique), épaisseur et masse volumique du calorifuge, charges ponctuelles éventuelles." },
    { t: "Modèle et critères", html: "Tuyau continu ou travée isolée, puis <b>type de réseau</b> : il coche les critères adaptés (flèche absolue, flèche relative, fréquence) et explique pourquoi. Un critère modifié à la main fait passer le type sur « Personnalisé ». Mode « portée maximale » ou « vérification ».", cible: "#reseau" },
    { t: "Résultats", html: "Portée retenue (arrondie), critère dimensionnant, charges par support (descente de charges) à reporter dans S1.", cible: "#resReact" },
  ],
  faq: [
    { q: "Quels critères activer selon le réseau ?", r: "<b>Contrainte soutenue</b> : toujours (NF EN 13480-3 §12.3.2, ASME B31.3 §302.3.5).<br><b>Flèche absolue (2,5 mm)</b> : ligne horizontale sans pente imposée – process liquide, eau, utilités, air comprimé et gaz en distribution. Elle limite les points bas et l'aspect ; c'est la base du Tab. 121.5 de l'ASME B31.1 (§121.5).<br><b>Flèche relative L/n</b> : ligne en pente à vidanger par gravité (condensats, purges, air comprimé humide en pente, vapeur avec purgeurs). Pas de poche si δ ≤ i·L/4 : L/400 pour une pente de 1 %, L/800 pour 0,5 %. Aussi quand le cahier des charges du client impose L/n.<br><b>Fréquence propre (≥ 4 Hz)</b> : seulement s'il y a une source de vibration – compresseur ou pompe à pistons, écoulement pulsé ou diphasique, aval d'une vanne de détente, ligne légère exposée au vent. Inutile sur un réseau de distribution calme." },
    { q: "Réseau d'air comprimé : que choisir ?", r: "Fluide « Gaz / air / vapeur », type « Air comprimé, gaz, vapeur » : contrainte et flèche absolue. Laisser le cas « rempli d'eau » si la ligne est éprouvée à l'eau. Si le réseau est en pente vers des purges de condensats, prendre « Ligne en pente » et saisir la pente. Sur les premières travées après un compresseur à pistons, prendre « Ligne soumise à vibrations »." },
    { q: "La fréquence de 4 Hz suffit-elle près d'un compresseur ?", r: "Non, c'est un minimum d'usage. Près d'une machine alternative, il faut écarter la fréquence propre des fréquences d'excitation (vitesse de rotation et harmoniques) : l'étude vibratoire ou pulsatoire du constructeur prime (API 618, à vérifier sur le texte). T1 calcule f₁ d'une travée droite sans la masse des vannes." },
    { q: "Quelle portée retenir dans S1 ?", r: "La portée réellement prévue entre supports (inférieure ou égale à celle de T1). Dans S1, la « portée » d'un tuyau est la longueur reprise par le support (moyenne des deux portées voisines)." },
    { q: "Pourquoi la flèche gouverne souvent ?", r: "Pour les petits diamètres, le tuyau est souple : il fléchit avant d'atteindre sa contrainte admissible. La flèche est limitée pour éviter les points bas (rétention, vidange)." },
  ],
  liens: [["#reseau", "portee", "Portée entre supports d'une tuyauterie"], ["#resMain", "portee", "Portée entre supports d'une tuyauterie"], ["#resCrit", "portee", "Portée entre supports d'une tuyauterie"], ["#resReact", "supportage", "Supportage et dilatation"]],
});
