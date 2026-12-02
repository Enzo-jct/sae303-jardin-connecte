const COULEURS_ETAT = { ok: '#2e8b47', dry: '#c9711e', wet: '#2f74c9', unknown: '#7c877f' };
const PARTICULES = {
  ok: { couleur: '#e3f2d9', montee: 0.35 },
  dry: { couleur: '#e0913f', montee: -0.25 },
  wet: { couleur: '#5b9be0', montee: -0.45 },
  unknown: { couleur: '#c5ccc7', montee: 0.2 },
};
const RAYON_JAUGE = 0.76;

function sansAccents(texte) {
  return texte.normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[–—·]/g, '-');
}

function entite(parent, attributs, balise = 'a-entity') {
  const element = document.createElement(balise);
  for (const [nom, valeur] of Object.entries(attributs)) element.setAttribute(nom, valeur);
  parent.append(element);
  return element;
}

function forme(parent, geometrie, couleur, attributs) {
  return entite(parent, { geometry: geometrie, material: `color: ${couleur}; flatShading: true`, ...attributs });
}

function animer(element, nom, animation) {
  element.removeAttribute(nom);
  element.setAttribute(nom, animation);
}

function creerPlaque(ancre, titre, couleur) {
  const plaque = entite(ancre, { position: '0 -0.97 0.02' });
  entite(plaque, { geometry: 'primitive: plane; width: 1.1; height: 0.54', material: `color: ${couleur}; shader: flat` });
  entite(plaque, { value: sansAccents(titre), align: 'center', width: 1.05, 'wrap-count': 26, color: '#ffffff', position: '0 0.19 0.01' }, 'a-text');
  entite(plaque, { class: 'plaque-valeur', value: '...', align: 'center', width: 1, 'wrap-count': 9, font: 'exo2bold', color: '#ffffff', position: '0 0.02 0.01' }, 'a-text');
  entite(plaque, { class: 'plaque-legende', value: 'Lecture des mesures', align: 'center', width: 1.05, 'wrap-count': 30, color: '#c5e0b8', position: '0 -0.18 0.01' }, 'a-text');
}

function construireDecor(ancre, plants) {
  const decor = entite(ancre, { class: 'decor' });
  creerJauge(decor);
  plants.forEach((plant, i) => creerFleur(decor, plant, i, plants.length));
  for (let i = 0; i < 14; i++) creerParticule(decor);
  return decor;
}

function arcJauge(parent, classe, rayons, couleur, z) {
  return entite(parent, {
    class: classe,
    position: `0 0 ${z}`,
    geometry: `primitive: ring; radiusInner: ${rayons[0]}; radiusOuter: ${rayons[1]}; thetaStart: -45; thetaLength: 270; segmentsTheta: 64`,
    material: `color: ${couleur}; shader: flat; side: double`,
  });
}

function creerJauge(decor) {
  const jauge = entite(decor, { position: '0 0 0.01', scale: '-1 1 1' });
  arcJauge(jauge, 'jauge-piste', [0.72, 0.8], '#c5e0b8', 0);
  arcJauge(jauge, 'jauge-valeur', [0.72, 0.8], '#2d6a3e', 0.004).setAttribute('visible', false);
  for (const cle of ['dry', 'ok', 'wet']) {
    arcJauge(jauge, 'jauge-' + cle, [0.84, 0.87], COULEURS_ETAT[cle], 0).setAttribute('visible', false);
  }
}

function creerFleur(decor, plant, i, nombre) {
  const x = (i - (nombre - 1) / 2) * 0.42;
  const y = Math.sqrt(Math.max(0, RAYON_JAUGE * RAYON_JAUGE - x * x));
  const hauteur = 0.3 + 0.05 * ((i * 7) % 3);
  const fleur = entite(decor, {
    class: 'fleur',
    'data-code': plant.code,
    position: `${x.toFixed(3)} ${y.toFixed(3)} 0.08`,
    animation__balance: `property: rotation; from: 0 0 -3; to: 0 0 3; dir: alternate; loop: true; dur: ${2200 + i * 400}; easing: easeInOutSine`,
  });

  const tige = entite(fleur, {
    scale: '1 0.001 1',
    'data-pousse': `property: scale; from: 1 0.001 1; to: 1 1 1; dur: 900; delay: ${i * 150}; easing: easeOutCubic`,
  });
  forme(tige, `primitive: cylinder; radius: 0.014; height: ${hauteur}; segmentsRadial: 6`, '#5b8c52', { position: `0 ${hauteur / 2} 0` });
  for (const cote of [-1, 1]) {
    forme(tige, 'primitive: sphere; radius: 1; segmentsWidth: 8; segmentsHeight: 4', '#8fb38a', {
      scale: '0.09 0.03 0.02',
      position: `${cote * 0.05} ${(hauteur * 0.3).toFixed(3)} 0`,
      rotation: `0 0 ${cote * 25}`,
    });
  }

  const tete = entite(fleur, {
    position: `0 ${hauteur} 0`,
    scale: '0.001 0.001 0.001',
    'data-pousse': `property: scale; from: 0.001 0.001 0.001; to: 1 1 1; dur: 700; delay: ${600 + i * 150}; easing: easeOutBack`,
  });
  entite(tete, {
    class: 'halo',
    position: '0 0 -0.01',
    geometry: 'primitive: ring; radiusInner: 0.125; radiusOuter: 0.15; segmentsTheta: 32',
    material: `color: ${COULEURS_ETAT.unknown}; shader: flat`,
  });
  for (let k = 0; k < 12; k++) {
    const angle = k * 30;
    const radians = (angle * Math.PI) / 180;
    forme(tete, 'primitive: sphere; radius: 1; segmentsWidth: 6; segmentsHeight: 4', '#a3a0e6', {
      scale: '0.065 0.026 0.015',
      rotation: `0 0 ${angle}`,
      position: `${(Math.cos(radians) * 0.07).toFixed(3)} ${(Math.sin(radians) * 0.07).toFixed(3)} 0`,
    });
  }
  forme(tete, 'primitive: sphere; radius: 0.045; segmentsWidth: 8; segmentsHeight: 6', '#eeecff', { scale: '1 1 0.7', position: '0 0 0.012' });

  const nom = sansAccents(plant.name);
  entite(tete, {
    position: '0 0.22 0',
    geometry: `primitive: plane; width: ${(0.038 * nom.length + 0.07).toFixed(3)}; height: 0.085`,
    material: 'color: #0e1a12; shader: flat',
  });
  entite(tete, { value: nom, align: 'center', width: 1.2, 'wrap-count': 28, color: '#ffffff', position: '0 0.22 0.005' }, 'a-text');
}

function creerParticule(decor) {
  const depart = [(Math.random() - 0.5) * 1.4, 0.75 + Math.random() * 0.65, 0.05 + Math.random() * 0.25].map((v) => v.toFixed(3)).join(' ');
  entite(decor, {
    class: 'particule',
    position: depart,
    geometry: 'primitive: sphere; radius: 0.022; segmentsWidth: 6; segmentsHeight: 4',
    material: 'shader: flat; transparent: true; opacity: 0',
    'data-depart': depart,
    'data-duree': 2600 + Math.round(Math.random() * 1800),
    'data-retard': Math.round(Math.random() * 2500),
  });
}

function faireApparaitre(ancre, plants) {
  const decor = ancre.querySelector('.decor') || construireDecor(ancre, plants);
  for (const element of decor.querySelectorAll('[data-pousse]')) {
    animer(element, 'animation__pousse', element.dataset.pousse);
  }
}

function humiditeDeZone(plants) {
  const parSonde = {};
  let unite = '%';
  for (const plant of plants) {
    const m = mesure(plant, 'soil_moisture');
    if (!m || m.v === null) continue;
    parSonde[plant.device ? plant.device.device_id : plant.code] = m.v;
    if (m.unit) unite = m.unit;
  }
  const valeurs = Object.values(parSonde);
  const valeur = valeurs.length ? valeurs.reduce((somme, v) => somme + v, 0) / valeurs.length : null;
  return { valeur, unite };
}

function etatZone(plants) {
  const etats = plants.map((plant) => cleEtat(plant.soil_status));
  return ['dry', 'wet', 'ok'].find((cle) => etats.includes(cle)) || 'unknown';
}

function angleJauge(valeur, echelle) {
  return 270 * Math.max(0, Math.min(1, valeur / echelle));
}

function mettreAJourJauge(decor, valeur, zone) {
  const echelle = echelleHumidite(zone);
  const arc = decor.querySelector('.jauge-valeur');
  const angle = valeur === null ? 0 : Math.max(1, angleJauge(valeur, echelle));
  arc.setAttribute('visible', angle > 0);
  arc.dataset.pousse = `property: geometry.thetaLength; from: 1; to: ${angle}; dur: 1400; easing: easeOutCubic`;
  if (angle > 0 && arc.dataset.angle !== String(angle)) animer(arc, 'animation__pousse', arc.dataset.pousse);
  arc.dataset.angle = angle;
  if (!zone) return;

  const bornes = { dry: [0, zone[0]], ok: [zone[0], zone[1]], wet: [zone[1], echelle] };
  for (const [cle, [min, max]] of Object.entries(bornes)) {
    const debut = angleJauge(min, echelle) + 1;
    const fin = angleJauge(max, echelle) - 1;
    const segment = decor.querySelector('.jauge-' + cle);
    segment.setAttribute('geometry', { thetaStart: -45 + debut, thetaLength: Math.max(0.5, fin - debut) });
    segment.setAttribute('visible', true);
  }
}

function mettreAJourParticules(decor, cle) {
  const style = PARTICULES[cle];
  for (const particule of decor.querySelectorAll('.particule')) {
    if (particule.dataset.style === cle) continue;
    particule.dataset.style = cle;
    const [x, y, z] = particule.dataset.depart.split(' ').map(Number);
    const rythme = `dur: ${particule.dataset.duree}; delay: ${particule.dataset.retard}; loop: true`;
    particule.setAttribute('material', 'color', style.couleur);
    animer(particule, 'animation__monte', `property: position; from: ${x} ${y} ${z}; to: ${x} ${(y + style.montee).toFixed(3)} ${z}; easing: linear; ${rythme}`);
    animer(particule, 'animation__fondu', `property: material.opacity; from: 0.9; to: 0; easing: easeInQuad; ${rythme}`);
  }
}

function mettreAJourDecor(ancre, plants) {
  const humidite = humiditeDeZone(plants);
  const cle = etatZone(plants);
  const texte = humidite.valeur === null ? '-' : nombreFr(humidite.valeur, 1) + ' ' + humidite.unite;
  ancre.querySelector('.plaque-valeur').setAttribute('value', texte);
  ancre.querySelector('.plaque-legende').setAttribute('value', sansAccents('Humidité du sol · ' + ETATS[cle].toLowerCase()));

  const decor = ancre.querySelector('.decor');
  if (!decor) return;
  mettreAJourJauge(decor, humidite.valeur, plants.length ? zoneIdeale(plants[0]) : null);
  mettreAJourParticules(decor, cle);
  for (const plant of plants) {
    const halo = decor.querySelector(`.fleur[data-code="${plant.code}"] .halo`);
    if (halo) halo.setAttribute('material', 'color', COULEURS_ETAT[cleEtat(plant.soil_status)]);
  }
}
