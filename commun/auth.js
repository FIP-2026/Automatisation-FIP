/* =====================================================================
   IDENTIFICATION DE L'UTILISATEUR (sans mot de passe) — 3.14
   ---------------------------------------------------------------------
   Site statique public (GitHub Pages) : aucun contrôle d'accès n'est
   possible sans serveur, et tout fichier du dépôt est lisible par tous.
   L'ancienne connexion par mot de passe (comptes et empreintes dans
   commun/utilisateurs.js) a été retirée à la demande du service
   informatique : aucune donnée d'authentification ne doit figurer dans
   le dépôt. On demande seulement le nom de l'utilisateur, pour
   l'« État du projet » (colonne « Modifié par », journal).
   Pour un vrai contrôle d'accès : hébergement protégé (voir README).
   ===================================================================== */
const CALC_CLE = "calculettes.session";
const CALC_DUREE_H = 12;          // durée de session (« Se souvenir de moi » : 30 jours)

function calcLire(store) {
  try { const s = JSON.parse(store.getItem(CALC_CLE)); return s && s.u && s.exp > Date.now() ? s : null; }
  catch (e) { return null; }
}

function calcSession() {
  let s = null;
  try { s = calcLire(sessionStorage) || calcLire(localStorage); } catch (e) {}
  return s;
}

/* enregistre le nom de l'utilisateur (aucune vérification : identification, pas authentification) */
function calcConnexion(u, memoriser) {
  const nom = String(u || "").trim().replace(/\s+/g, " ").slice(0, 60);
  if (!nom) return false;
  const s = JSON.stringify({ u: nom, exp: Date.now() + (memoriser ? 30 * 24 : CALC_DUREE_H) * 3600e3 });
  try { (memoriser ? localStorage : sessionStorage).setItem(CALC_CLE, s); } catch (e) {}
  return true;
}

function calcDeconnexion(racine) {
  try { localStorage.removeItem(CALC_CLE); } catch (e) {}
  try { sessionStorage.removeItem(CALC_CLE); } catch (e) {}
  location.href = (racine || "") + "index.html";
}

/* À appeler en tête de chaque page : calcProteger("../") — renvoie vers la saisie du nom si elle n'a pas été faite */
function calcProteger(racine) {
  if (calcSession()) return;
  document.documentElement.style.visibility = "hidden";
  location.replace((racine || "") + "index.html?retour=" + encodeURIComponent(location.pathname + location.search));
}
