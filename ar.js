const scene = document.querySelector('a-scene');
const statut = document.querySelector('#statut');
const statutTitre = document.querySelector('#statut-titre');
const statutAide = document.querySelector('#statut-aide');
const viseur = document.querySelector('#viseur');
const panneau = document.querySelector('#panneau');
const erreurCamera = document.querySelector('#erreur-camera');

const MESURES_AR = [
  ['soil_moisture', 'Humidité'],
  ['soil_temperature', 'Température'],
  ['soil_EC', 'Conductivité'],
];
const AIDE = 'Approchez-vous à 40 ou 50 cm et cadrez le tracker en entier.';
const AIDE_INSISTANTE = 'Toujours rien ? Évitez les reflets et le contre-jour, et gardez le téléphone immobile quelques secondes.';

let consigne = 'Visez un tracker du jardin';
let visible = null;
let cameraLancee = false;
let attenteAide;
let panneauOuvert = false;
const memoire = {};
const ancres = {};

const scenePrete = new Promise((ok) => {
  if (scene.hasLoaded) ok();
  else scene.addEventListener('loaded', ok, { once: true });
});

function montrerStatut(titre, aide) {
  statutTitre.textContent = titre;
  statutAide.textContent = aide || '';
  statut.hidden = false;
}

async function demarrerAR() {
  let pack;
  try {
    pack = await lireApi('/ar/packs/' + PACK);
  } catch (erreur) {
    montrerStatut('Chargement des trackers…', "L'API du jardin est saturée. Nouvel essai dans 10 secondes.");
    setTimeout(demarrerAR, 10 * 1000);
    return;
  }
  await scenePrete;

  for (const cible of pack.targets) {
    scene.append(creerAncre(cible));
  }
  const notre = pack.targets.find((cible) => cible.tracker.slug === MON_TRACKER);
  if (notre) consigne = 'Visez le tracker ' + codeTracker(notre.tracker.name);

  const systeme = scene.systems['mindar-image-system'];
  systeme.imageTargetSrc = pack.mind.file_url;
  systeme.start();
  montrerStatut('Ouverture de la caméra…', 'Le chargement des trackers peut prendre quelques secondes.');
}

function creerAncre(cible) {
  const notre = cible.tracker.slug === MON_TRACKER;

  const ancre = document.createElement('a-entity');
  ancre.setAttribute('mindar-image-target', 'targetIndex: ' + cible.target_index);
  creerPlaque(ancre, notre ? cible.tracker.name : cible.tracker.group, notre ? '#2d6a3e' : '#0e1a12');

  ancres[cible.tracker.slug] = ancre;
  ancre.addEventListener('targetFound', () => trackerTrouve(cible));
  ancre.addEventListener('targetLost', () => trackerPerdu(cible));
  return ancre;
}

function attendreTracker() {
  viseur.hidden = false;
  montrerStatut(consigne, AIDE);
  clearTimeout(attenteAide);
  attenteAide = setTimeout(() => montrerStatut(consigne, AIDE_INSISTANTE), 10 * 1000);
}

async function trackerTrouve(cible) {
  visible = cible;
  clearTimeout(attenteAide);
  statut.hidden = true;
  viseur.hidden = true;
  const ancre = ancres[cible.tracker.slug];
  faireApparaitre(ancre, cible.plants);
  if (memoire[cible.tracker.slug]) mettreAJourDecor(ancre, memoire[cible.tracker.slug].plants);
  else panneau.replaceChildren(creerTetePanneau(cible, null));
  panneau.hidden = false;
  await remplirPanneau(cible, false);
}

function trackerPerdu(cible) {
  if (visible !== cible) return;
  visible = null;
  panneau.hidden = true;
  attendreTracker();
}

async function lirePlantsDe(cible, forcer) {
  const deja = memoire[cible.tracker.slug];
  if (deja && !forcer && Date.now() - deja.quand < 60 * 1000) return deja.plants;
  const plants = await lirePlants(cible.plants);
  memoire[cible.tracker.slug] = { plants, quand: Date.now() };
  return plants;
}

async function remplirPanneau(cible, forcer) {
  try {
    const plants = await lirePlantsDe(cible, forcer);
    mettreAJourDecor(ancres[cible.tracker.slug], plants);
    if (visible !== cible) return;
    const liste = creer('div', 'panneau__plantes');
    liste.append(...plants.map(creerCarteAR));
    panneau.replaceChildren(creerTetePanneau(cible, plants), liste);
    if (cible.tracker.slug === MON_TRACKER) panneau.append(creerLienTableau());
    panneau.dataset.ouvert = panneauOuvert;
  } catch (erreur) {
    if (visible !== cible) return;
    const message = creer('p', 'alerte', "Mesures indisponibles : l'API du jardin est saturée. Nouvel essai dans 15 secondes.");
    panneau.querySelector('.alerte')?.remove();
    if (memoire[cible.tracker.slug]) panneau.prepend(message);
    else panneau.replaceChildren(creerTetePanneau(cible, null), message);
    setTimeout(() => {
      if (visible === cible) remplirPanneau(cible, true);
    }, 15 * 1000);
  }
}

function creerTetePanneau(cible, plants) {
  const notre = cible.tracker.slug === MON_TRACKER;
  const titre = creer('div', 'panneau__titre');
  titre.append(creer('h2', null, nomZone(cible.tracker.name)), creer('span', 'panneau__groupe', notre ? 'Notre tracker' : cible.tracker.group));

  let detail = 'Lecture des mesures…';
  if (plants) {
    const dates = plants.flatMap((p) => (p.latest || []).map((m) => m.t)).filter(Boolean).sort();
    const nombre = plants.length + (plants.length > 1 ? ' plants suivis' : ' plant suivi');
    detail = dates.length ? nombre + ', dernière mesure ' + momentParis(dates[dates.length - 1]) : nombre + ', aucune mesure reçue';
  }
  const tete = creer('div', 'panneau__tete');
  tete.append(titre, creer('p', 'sous-titre', detail));
  if (plants) tete.append(creerBascule());
  return tete;
}

function creerBascule() {
  const bouton = creer('button', 'panneau__bascule', panneauOuvert ? 'Masquer les mesures' : 'Voir les mesures');
  bouton.type = 'button';
  bouton.setAttribute('aria-expanded', String(panneauOuvert));
  bouton.addEventListener('click', () => {
    panneauOuvert = !panneauOuvert;
    panneau.dataset.ouvert = panneauOuvert;
    bouton.textContent = panneauOuvert ? 'Masquer les mesures' : 'Voir les mesures';
    bouton.setAttribute('aria-expanded', String(panneauOuvert));
  });
  return bouton;
}

function creerCarteAR(plant) {
  const tete = creer('div', 'carte__tete');
  tete.append(creer('h3', null, plant.name), creerPastille(plant.soil_status));

  const mesures = creer('dl', 'carte-ar__mesures');
  for (const [capteur, nom] of MESURES_AR) {
    const bloc = creer('div');
    bloc.append(creer('dt', null, nom), creer('dd', null, valeurEtUnite(mesure(plant, capteur))));
    mesures.append(bloc);
  }

  const carte = creer('article', 'carte-ar');
  carte.append(tete, mesures);
  return carte;
}

function creerLienTableau() {
  const lien = creer('a', 'bouton bouton--secondaire panneau__lien', 'Voir tout le tableau de bord');
  lien.href = 'index.html';
  return lien;
}

function arreterCamera() {
  if (!cameraLancee) return;
  cameraLancee = false;
  scene.systems['mindar-image-system'].stop();
}

scene.addEventListener('arReady', () => {
  cameraLancee = true;
  attendreTracker();
});

scene.addEventListener('arError', () => {
  clearTimeout(attenteAide);
  statut.hidden = true;
  viseur.hidden = true;
  erreurCamera.hidden = false;
});

document.querySelector('#reessayer').addEventListener('click', () => location.reload());

setInterval(() => {
  if (visible) remplirPanneau(visible, true);
}, 60 * 1000);

window.addEventListener('pagehide', arreterCamera);
window.addEventListener('pageshow', (evenement) => {
  if (evenement.persisted) location.reload();
});

demarrerAR();
