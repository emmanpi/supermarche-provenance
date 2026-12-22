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
