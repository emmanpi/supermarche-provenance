// Géographie et placement, sans Three.js : testable avec "npm run check".
// Demi-cercle : l'angle donne le type de produit (une allée de 30° chacun), la profondeur donne la distance.
export const GENEVE = { lat: 46.204, lon: 6.143 };
export const VIDE_CENTRE = 7;      // m libres devant l'arrivée ; il faut cette place pour six allées
export const PROFONDEUR = 40;      // m pour KM_MAX
export const KM_MAX = 19000;
export const RAYON_RESERVE = 51;
export const ALLEES = [            // de gauche à droite, de 0° à 180°
  { nom: 'Fruits et légumes', couleur: '#2f7d3b' },
  { nom: 'Épicerie salée et pain', couleur: '#8a5a1f' },
  { nom: 'Produits laitiers et œufs', couleur: '#2b6fa8' },
  { nom: 'Viande et poisson', couleur: '#a82c2c' },
  { nom: 'Boissons', couleur: '#5b3a86' },
  { nom: 'Épicerie sucrée', couleur: '#b0467a' },
];
export const OUVERTURE = Math.PI / ALLEES.length;
const PASSAGE = 0.7;               // demi-largeur du passage au milieu de chaque allée
const ECART = 1.7;                 // m entre deux meubles qui se suivent
const rad = Math.PI / 180;

export function distanceKm(a, b = GENEVE) {
  const s = Math.sin((a.lat - b.lat) * rad / 2) ** 2
    + Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin((a.lon - b.lon) * rad / 2) ** 2;
  return 12742 * Math.asin(Math.min(1, Math.sqrt(s)));
}
export const kmVersMetres = km => VIDE_CENTRE + PROFONDEUR * Math.sqrt(km / KM_MAX);
export const metresVersKm = m => m <= VIDE_CENTRE ? 0 : KM_MAX * ((m - VIDE_CENTRE) / PROFONDEUR) ** 2;
/** Angle depuis l'axe du magasin (droit devant), positif vers la droite. */
export const surCercle = (r, a) => ({ x: r * Math.sin(a), z: -r * Math.cos(a) });
export const axe = i => -Math.PI / 2 + (i + 0.5) * OUVERTURE;

/** Nombre de produits côte à côte sur l'étagère la plus chargée. */
export const parNiveau = m => Math.max(...[...'ABCDE'].map(n => m.produits.filter(p => p.niveauSante === n).length));

export function calculerPlan(produits) {
  const infos = new Map(produits.map(p => {
    const km = p.provenance ? distanceKm(p.provenance) : null;
    return [p.id, { km, r: km === null ? RAYON_RESERVE : kmVersMetres(km) }];
  }));
  const r = p => infos.get(p.id).r, meubles = [];
  const charge = (m, p) => m.produits.filter(q => q.niveauSante === p.niveauSante).length * 100 + m.produits.length;
  ALLEES.forEach((allee, i) => {
    const cotes = [[], []];        // meubles à gauche et à droite du passage
    const liste = produits.filter(p => p.provenance && p.categorie === allee.nom).sort((a, b) => r(a) - r(b));
    let prochain = 0;
    for (const p of liste) {
      const ordre = [prochain, 1 - prochain];
      const neuf = ordre.find(c => !cotes[c].length || r(p) - r(cotes[c].at(-1).produits.at(-1)) >= ECART);
      const c = neuf ?? ordre.sort((a, b) => charge(cotes[a].at(-1), p) - charge(cotes[b].at(-1), p))[0];
      // Un meuble ne couvre jamais plus de 2 m de profondeur : au-delà on en ouvre un autre, un peu plus serré.
      if (neuf === undefined && r(p) - r(cotes[c].at(-1).produits[0]) <= 2) cotes[c].at(-1).produits.push(p);
      else cotes[c].push({ produits: [p], allee: i, cote: c ? 1 : -1 });
      prochain = 1 - c;
    }
    meubles.push(...cotes.flat());
  });
  for (const m of meubles) {
    m.r = m.produits.reduce((s, p) => s + r(p), 0) / m.produits.length;
    const max = (m.r - 0.35) * Math.tan(OUVERTURE / 2) - PASSAGE - 0.08;
    m.largeur = Math.min(max, 1.2 + (m.r - VIDE_CENTRE) / PROFONDEUR * 2.2 + (parNiveau(m) - 1) * 0.7);
    const a = axe(m.allee), lateral = m.cote * (PASSAGE + m.largeur / 2), long = Math.sqrt(m.r ** 2 - lateral ** 2);
    m.x = long * Math.sin(a) + lateral * Math.cos(a);
    m.z = -long * Math.cos(a) + lateral * Math.sin(a);
    m.rot = -a;
  }
  const inconnus = produits.filter(p => !p.provenance);
  if (inconnus.length) {
    const allee = ALLEES.findIndex(a => a.nom === inconnus[0].categorie), a = axe(allee);
    meubles.push({ produits: inconnus, allee, r: RAYON_RESERVE, largeur: 3.4, reserve: true, ...surCercle(RAYON_RESERVE, a), rot: -a });
  }
  return { meubles, infos };
}

// ---------- Plan à l'échelle : une avenue droite, 1 pas = 20 km ----------
// Un pas de 80 cm pour 20 km, soit 1:25'000, l'échelle des cartes de randonnée suisses.
export const LIGNE = { depart: 5, kmParMetre: 25, pas: 0.8, kmParPas: 20, avenue: 1.5, colonne: 4.4, meuble: 3.2, reserve: 777 };
const PASSAGE_EVENTAIL = 1;       // demi-largeur du passage au milieu de l'éventail
const ESPACE = 2;                  // m entre deux meubles d'une même colonne, et profondeur max regroupée
export const kmVersLigne = km => LIGNE.depart + km / LIGNE.kmParMetre;
export const ligneVersKm = m => Math.max(0, (m - LIGNE.depart) * LIGNE.kmParMetre);
/** Côté (-1 gauche, 1 droite) et bord intérieur de la colonne d'une allée. */
export const colonne = i => { const k = i < 3 ? 2 - i : i - 3; return { cote: i < 3 ? -1 : 1, bord: LIGNE.avenue + k * LIGNE.colonne }; };

export function calculerLigne(produits) {
  const infos = new Map(produits.map(p => {
    const km = p.provenance ? distanceKm(p.provenance) : null;
    return [p.id, { km, r: km === null ? LIGNE.reserve : kmVersLigne(km) }];
  }));
  const r = p => infos.get(p.id).r, meubles = [];
  ALLEES.forEach((al, allee) => {
    const suite = [];
    for (const p of produits.filter(q => q.provenance && q.categorie === al.nom).sort((a, b) => r(a) - r(b))) {
      if (suite.length && r(p) - r(suite.at(-1).produits[0]) <= ESPACE) suite.at(-1).produits.push(p);
      else suite.push({ produits: [p], allee });
    }
    const { cote, bord } = colonne(allee); let precedent = -Infinity;
    for (const m of suite) {
      m.r = precedent = Math.max(precedent + ESPACE, m.produits.reduce((s, p) => s + r(p), 0) / m.produits.length);
      m.largeur = Math.min(LIGNE.meuble, 1.5 + (parNiveau(m) - 1) * 0.45);
      Object.assign(m, { x: cote * (bord + m.largeur / 2), z: -m.r, rot: 0 });
    }
    meubles.push(...suite);
  });
  const inconnus = produits.filter(p => !p.provenance);
  if (inconnus.length) meubles.push({ produits: inconnus, allee: ALLEES.findIndex(a => a.nom === inconnus[0].categorie), r: LIGNE.reserve, largeur: 3.4, reserve: true, x: 0, z: -LIGNE.reserve, rot: 0 });
  return { meubles, infos };
}

/** Même échelle, sans catégories : à chaque distance, une seule rangée de meubles collés les uns aux autres. */
export function calculerEnsemble(produits) {
  const { infos, meubles: avec } = calculerLigne(produits), r = p => infos.get(p.id).r, rangees = [], meubles = [];
  const ordre = p => ALLEES.findIndex(a => a.nom === p.categorie);
  for (const p of produits.filter(q => q.provenance).sort((a, b) => r(a) - r(b))) {
    if (rangees.length && r(p) - r(rangees.at(-1)[0]) <= ESPACE) rangees.at(-1).push(p); else rangees.push([p]);
  }
  let precedent = -Infinity, cote = 1;
  for (const rangee of rangees) {
    const pos = precedent = Math.max(precedent + ESPACE, rangee.reduce((s, p) => s + r(p), 0) / rangee.length);
    const n = Math.ceil(parNiveau({ produits: rangee }) / 6), lot = Array.from({ length: n }, () => ({ produits: [], allee: 0, r: pos, z: -pos, rot: 0, panneau: null }));
    for (const niveau of 'ABCDE') {
      const l = rangee.filter(p => p.niveauSante === niveau).sort((a, b) => ordre(a) - ordre(b));
      l.forEach((p, i) => lot[Math.floor((i + 0.5) * n / l.length)].produits.push(p));
    }
    const bords = { '-1': LIGNE.avenue, 1: LIGNE.avenue }, premier = {};
    for (const m of lot.filter(q => q.produits.length)) {
      m.largeur = Math.min(LIGNE.meuble, 1.1 + (parNiveau(m) - 1) * 0.45);
      m.x = cote * (bords[cote] + m.largeur / 2); bords[cote] += m.largeur + 0.01;
      // Un seul panneau par côté, pour tous les meubles collés
      (premier[cote] ??= m).panneau = [...(premier[cote].panneau ?? []), ...m.produits];
      meubles.push(m); cote = -cote;
    }
  }
  meubles.push(...avec.filter(m => m.reserve));
  return { meubles, infos };
}

/** Demi-cercle sans catégories : à chaque distance, un arc de meubles collés, ouvert au milieu pour passer. */
export function calculerEventail(produits) {
  const { infos, meubles: avec } = calculerPlan(produits), r = p => infos.get(p.id).r, arcs = [], meubles = [];
  for (const p of produits.filter(q => q.provenance).sort((a, b) => r(a) - r(b))) {
    if (arcs.length && r(p) - r(arcs.at(-1)[0]) <= ESPACE) arcs.at(-1).push(p); else arcs.push([p]);
  }
  let precedent = -Infinity, cote = 1;
  for (const arc of arcs) {
    const pos = precedent = Math.max(precedent + ESPACE, arc.reduce((s, p) => s + r(p), 0) / arc.length);
    const n = Math.ceil(arc.length / 5), lot = Array.from({ length: n }, () => ({ produits: [], allee: 0, r: pos, panneau: null }));
    const poids = (m, p) => m.produits.filter(q => q.niveauSante === p.niveauSante).length * 100 + m.produits.length;
    for (const p of [...arc].sort((a, b) => a.niveauSante.localeCompare(b.niveauSante))) lot.reduce((a, b) => poids(b, p) < poids(a, p) ? b : a).produits.push(p);
    // Les meubles se touchent par l'avant, là où l'arc est le plus serré
    const avant = pos - 0.28, depart = Math.asin(PASSAGE_EVENTAIL / avant), bords = { '-1': depart, 1: depart }, groupes = {};
    for (const m of lot) {
      m.largeur = Math.min(2.9, 1.5 + (parNiveau(m) - 1) * 0.5);
      const demi = Math.atan((m.largeur / 2 + 0.01) / avant), a = cote * (bords[cote] + demi); bords[cote] += 2 * demi;
      Object.assign(m, surCercle(pos, a), { rot: -a }); meubles.push(m); (groupes[cote] ??= []).push(m); cote = -cote;
    }
    // Un panneau tous les trois meubles suffit
    for (const g of Object.values(groupes)) for (let i = 0; i < g.length; i += 3) g[Math.min(i + 1, g.length - 1)].panneau = g.slice(i, i + 3).flatMap(m => m.produits);
  }
  for (const m of avec.filter(q => q.reserve)) meubles.push({ ...m, x: 0, z: -RAYON_RESERVE, rot: 0 });
  return { meubles, infos };
}
