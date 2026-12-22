import '@fontsource-variable/archivo';
import '@fontsource/archivo-narrow/500.css';
import '@fontsource/archivo-narrow/700.css';
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import produits from './produits.json';
import { ALLEES, OUVERTURE, axe, calculerPlan, kmVersMetres, metresVersKm, surCercle, RAYON_RESERVE, LIGNE, calculerLigne, calculerEnsemble, calculerEventail, colonne, kmVersLigne, ligneVersKm } from './plan.js';
import { creerGrille } from './chemin.js';
import { FORMES, ETROIT, TEXTE, toile, ajuster, emballage } from './formes.js';

// Les textures dessinées ont besoin des polices : on les attend avant de construire le magasin.
await Promise.all(['700 40px "Archivo Narrow"', '500 40px "Archivo Narrow"', '800 40px "Archivo Variable"'].map(f => document.fonts.load(f, 'Éœ')));

const $ = s => document.querySelector(s);
const parId = new Map(produits.map(p => [p.id, p]));
// Deux réglages : la forme (demi-cercle ou avenue à l'échelle) et les catégories (avec ou sans)
const PLANS = { cercle: calculerPlan, eventail: calculerEventail, ligne: calculerLigne, ensemble: calculerEnsemble };
const demande = new URLSearchParams(location.search).get('plan'), plan = Object.hasOwn(PLANS, demande ?? '') ? demande : 'eventail';
// Le rendu réaliste (?rendu=realiste) est un réglage à part, valable pour tous les plans
const realiste = new URLSearchParams(location.search).get('rendu') === 'realiste', realisme = realiste ? await import('./realisme.js') : null;
const droite = plan === 'ligne' || plan === 'ensemble', melange = plan === 'eventail' || plan === 'ensemble', ensemble = droite && melange;
const { meubles, infos } = PLANS[plan](produits);
const kmDe = p => infos.get(p.id).km, rayonDe = p => infos.get(p.id).r;
const meubleDe = new Map(meubles.flatMap(m => m.produits.map(p => [p.id, m])));
const NBSP = String.fromCharCode(160);
const fmt = n => String(Math.round(n)).replace(/(\d)(?=(\d{3})+$)/g, (_, c) => c + NBSP);
const kmTexte = km => km === null ? 'Provenance inconnue' : fmt(km < 100 ? km : Math.round(km / 10) * 10) + ' km';
const reduit = matchMedia('(prefers-reduced-motion: reduce)').matches;
const HAUT = 4.6, OEIL = 1.66, ENTREE = 3.5; // ENTREE : mur derrière l'arrivée
const LARG = ensemble ? 2 * Math.ceil(Math.max(...meubles.map(m => Math.abs(m.x) + m.largeur / 2)) + 3) : droite ? 32 : 112, ZFOND = droite ? -LIGNE.reserve - 8 : -56, ZAVANT = droite ? ENTREE : 56, LONG = ZAVANT - ZFOND, ZMILIEU = (ZAVANT + ZFOND) / 2;
const BOUT = droite ? LIGNE.reserve : RAYON_RESERVE;
/** Une longueur du magasin, en pas à l'échelle ou en mètres. */
const longueur = m => droite ? fmt(Math.max(1, m / LIGNE.pas)) + NBSP + 'pas' : fmt(Math.max(1, m)) + NBSP + 'm';
const depuisEntree = r => longueur(droite ? r - LIGNE.depart : r);

const canvas = $('#scene');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
const scene = new THREE.Scene();
scene.background = new THREE.Color('#dfe3e4');
scene.fog = droite ? new THREE.Fog('#dfe3e4', 40, 280) : new THREE.Fog('#dfe3e4', 32, 105);
const camera = new THREE.PerspectiveCamera(68, 1, 0.05, droite ? 300 : 160);
camera.rotation.order = 'YXZ';
renderer.toneMapping = THREE.NeutralToneMapping;
scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), 0.04).texture;
scene.environmentIntensity = 0.42;
const ciel = new THREE.HemisphereLight('#ffffff', '#c3c0b6', 1.55); scene.add(ciel);
const soleil = new THREE.DirectionalLight('#fffaf0', 0.95); soleil.position.set(2, 10, 6); scene.add(soleil);

// ---------- Le local ----------
const basique = o => new THREE.MeshBasicMaterial({ toneMapped: false, ...o });
/** Une surface éclairée en rendu réaliste, peinte à plat sinon. */
const surface = (o, roughness = 0.75) => realiste ? new THREE.MeshStandardMaterial({ roughness, ...o }) : basique(o);
const decor = {};
const mat = (c, r = 0.7) => new THREE.MeshStandardMaterial({ color: c, roughness: r });
{
  const carreau = toile(512, 512, x => {
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) {
      x.fillStyle = (i + j) % 2 ? '#dfded6' : '#e7e6df'; x.fillRect(i * 128, j * 128, 128, 128);
      for (let k = 0; k < 26; k++) { x.fillStyle = k % 2 ? 'rgba(120,115,100,.16)' : 'rgba(255,255,255,.45)'; x.fillRect(i * 128 + (k * 47 + i * 31) % 126, j * 128 + (k * 83 + j * 59) % 126, 2, 2); }
      x.strokeStyle = '#c8c6bc'; x.lineWidth = 1.5; x.strokeRect(i * 128, j * 128, 128, 128);
    }
  });
  carreau.wrapS = carreau.wrapT = THREE.RepeatWrapping; carreau.repeat.set(LARG / 2.4, LONG / 2.4);
  // Sol légèrement transparent au-dessus de néons en miroir : le reflet ciré d'un vrai supermarché
  const sol = new THREE.Mesh(new THREE.PlaneGeometry(LARG, LONG).rotateX(-Math.PI / 2), surface({ map: carreau, transparent: true, opacity: 0.72, depthWrite: false }, 0.5)); decor.sol = sol; sol.position.z = ZMILIEU; sol.renderOrder = -3; scene.add(sol);
  const dalle = toile(256, 256, x => { x.fillStyle = '#d3d6d5'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#bfc4c4'; x.lineWidth = 6; x.strokeRect(0, 0, 256, 256); });
  dalle.wrapS = dalle.wrapT = THREE.RepeatWrapping; dalle.repeat.set(LARG / 1.2, LONG / 1.2);
  const plafond = new THREE.Mesh(new THREE.PlaneGeometry(LARG, LONG).rotateX(Math.PI / 2), surface({ map: dalle }, 0.95)); plafond.userData.enveloppe = true; plafond.position.set(0, HAUT, ZMILIEU); scene.add(plafond);
  const mur = toile(8, 256, (x, l, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#d6d9d7'); g.addColorStop(0.35, '#eceeeb'); g.addColorStop(0.93, '#dfe1de'); x.fillStyle = g; x.fillRect(0, 0, l, h); x.fillStyle = '#8d9595'; x.fillRect(0, h - 9, l, 9); });
  for (let i = 0; i < 4; i++) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(i % 2 ? LONG : LARG, HAUT), surface({ map: mur }, 0.9)), a = i * Math.PI / 2; m.userData.enveloppe = true;
    m.position.set(Math.sin(a) * -LARG / 2, HAUT / 2, i === 2 ? ENTREE : i ? ZMILIEU : ZFOND); m.rotation.y = a; scene.add(m);
  }
  const pas = 6, nx = Math.floor(LARG / pas), nz = Math.floor(LONG / pas), n = nx * nz, M = new THREE.Matrix4();
  const neons = new THREE.InstancedMesh(new THREE.BoxGeometry(0.2, 0.05, 3.4), basique({ color: '#ffffff', fog: droite }), n);
  const reflets = new THREE.InstancedMesh(new THREE.PlaneGeometry(1.1, 4.6).rotateX(-Math.PI / 2), basique({ map: toile(64, 128, (x, l, h) => {
    x.filter = 'blur(9px)'; x.fillStyle = '#fff'; x.fillRect(l * 0.36, h * 0.13, l * 0.28, h * 0.74);
  }), transparent: true, depthWrite: false }), n);
  reflets.renderOrder = -4;
  for (let i = 0; i < nx; i++) for (let j = 0; j < nz; j++) {
    const x = (i + 0.5 - nx / 2) * pas, z = ZMILIEU + (j + 0.5 - nz / 2) * pas;
    neons.setMatrixAt(i * nz + j, M.makeTranslation(x, HAUT - 0.06, z)); reflets.setMatrixAt(i * nz + j, M.makeTranslation(x, -HAUT, z));
  }
  neons.frustumCulled = reflets.frustumCulled = false; decor.neons = neons; scene.add(neons); if (!realiste) scene.add(reflets);
}

// ---------- Marquage au sol : de la géométrie, nette à toute distance ----------
const REPERES = [100, 500, 1000, 2000, 5000, 10000, 15000];
const BLEU = '#1b3a7a';
const auSol = (geo, m, y = 0.006) => { m.depthWrite = false; m.transparent = true; const o = new THREE.Mesh(geo, m); o.position.y = y; o.renderOrder = -2; scene.add(o); return o; };
const couche = g => g.rotateX(-Math.PI / 2);
const peint = (texte, h, coul, police, graisse) => {
  let ratio = 1; const mesure = document.createElement('canvas').getContext('2d'); mesure.font = graisse + ' 160px ' + police; ratio = (mesure.measureText(texte).width + 20) / 200;
  const t = toile(Math.ceil(200 * ratio), 200, (x, l) => { x.font = mesure.font; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = coul; x.fillText(texte, l / 2, 108); });
  return { geo: couche(new THREE.PlaneGeometry(h * ratio, h)), t, l: h * ratio };
};
if (!droite) for (const km of REPERES) {
  const r = kmVersMetres(km);
  auSol(couche(new THREE.RingGeometry(r - 0.035, r + 0.035, 160, 1, 0, Math.PI)), basique({ color: BLEU }));
  const { geo, t } = peint(fmt(km) + ' km', 0.34 + r * 0.012, BLEU, ETROIT, 700);
  ALLEES.forEach((_, i) => { const q = surCercle(r + 0.36, axe(i)), o = auSol(geo, basique({ map: t })); o.position.set(q.x, 0.007, q.z); o.rotation.y = -axe(i); });
}
if (plan === 'eventail') auSol(couche(new THREE.RingGeometry(6.03, 6.1, 96, 1, 0, Math.PI)), basique({ color: BLEU }));
if (plan === 'cercle') ALLEES.forEach((al, i) => {
  const debut = Math.PI - (i + 1) * OUVERTURE;
  auSol(couche(new THREE.RingGeometry(5, 6.1, 32, 1, debut + 0.004, OUVERTURE - 0.008)), basique({ color: al.couleur }));
  // Le nom suit la courbe du seuil
  const t = toile(1400, 512, (x, l) => {
    const R = 5.42, ech = l / 2.95; x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'alphabetic';
    const taille = ajuster(x, al.nom, l * 0.86, 170), large = x.measureText(al.nom).width; let a = -large / 2 / (R * ech);
    for (const c of al.nom) { const w = x.measureText(c).width / (R * ech); a += w / 2; x.save(); x.translate(l / 2, 40 + (6.1) * ech - 40); x.rotate(a); x.fillText(c, 0, -(R * ech) + taille * 0.0); x.restore(); a += w / 2; }
  });
  const q = surCercle(6.1 - 512 / (1400 / 2.95) / 2, axe(i)), o = auSol(couche(new THREE.PlaneGeometry(2.95, 512 / (1400 / 2.95))), basique({ map: t }), 0.009);
  o.position.set(q.x, 0.009, q.z); o.rotation.y = -axe(i); o.renderOrder = -1;
  if (i) { const a = -Math.PI / 2 + i * OUVERTURE, m = surCercle(29, a), f = auSol(couche(new THREE.PlaneGeometry(0.03, 45.6)), basique({ color: BLEU, opacity: 0.25 })); f.position.set(m.x, 0.005, m.z); f.rotation.y = -a; }
});
{ const { geo, t } = peint('Genève', 1.35, BLEU, TEXTE, 800), o = auSol(geo, basique({ map: t })); o.position.z = -2.9; }

// Plan à l'échelle : l'avenue est une règle, une graduation par pas
if (droite) {
  const pasTotal = 19000 / LIGNE.kmParPas, M = new THREE.Matrix4(), S = new THREE.Vector3(), T = new THREE.Vector3(), Q = new THREE.Quaternion();
  const traits = auSol(new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basique({ color: BLEU })); scene.remove(traits);
  const regle = new THREE.InstancedMesh(traits.geometry, traits.material, (pasTotal + 1) * 2); regle.renderOrder = -2; regle.frustumCulled = false; scene.add(regle);
  for (let i = 0; i <= pasTotal; i++) for (const s of [0, 1]) {
    const entier = i % 25 === 0, l = entier ? LIGNE.avenue : i % 5 ? 0.2 : 0.42;
    regle.setMatrixAt(i * 2 + s, M.compose(T.set((s ? 1 : -1) * ((entier ? LIGNE.avenue : LIGNE.avenue - 0.24) - l / 2), 0.006, -kmVersLigne(i * LIGNE.kmParPas)), Q, S.set(l, 1, entier ? 0.07 : i % 5 ? 0.025 : 0.045)));
  }
  // Tous les 100 km, une ligne fine traverse tout le magasin ; plus marquée tous les 500 km
  const lignesM = new THREE.InstancedMesh(traits.geometry, basique({ color: BLEU, transparent: true, opacity: 0.3, depthWrite: false }), 190); lignesM.renderOrder = -2; lignesM.frustumCulled = false; scene.add(lignesM);
  for (let i = 1; i <= 190; i++) lignesM.setMatrixAt(i - 1, M.compose(T.set(0, 0.004, -kmVersLigne(i * 100)), Q, S.set(LARG, 1, i % 5 ? 0.03 : 0.09)));
  for (let km = 100; km <= 19000; km += km < 1000 ? 100 : 500) {
    const a = peint(fmt(km) + ' km', 0.72, BLEU, ETROIT, 700), b = peint(fmt(km / LIGNE.kmParPas) + ' pas', 0.4, BLEU, ETROIT, 500), z = -kmVersLigne(km);
    const o = auSol(a.geo, basique({ map: a.t })), q = auSol(b.geo, basique({ map: b.t })); o.position.z = z + 0.95; q.position.z = z + 0.38;
  }
  const milieu = -(LIGNE.depart + 380);
  if (ensemble) for (const s of [-1, 1]) { const bande = auSol(couche(new THREE.PlaneGeometry(0.1, 760)), basique({ color: BLEU })); bande.position.set(s * (LIGNE.avenue - 0.14), 0.005, milieu); }
  else ALLEES.forEach((al, i) => {
    const { cote, bord } = colonne(i), bande = auSol(couche(new THREE.PlaneGeometry(0.16, 760)), basique({ color: al.couleur })); bande.position.set(cote * (bord - 0.14), 0.005, milieu);
    const seuil = auSol(couche(new THREE.PlaneGeometry(LIGNE.meuble, 0.6)), basique({ map: toile(1280, 240, (x, l, h) => { x.fillStyle = al.couleur; x.fillRect(0, 0, l, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; ajuster(x, al.nom, l - 90, 150); x.fillText(al.nom, l / 2, h / 2 + 10); }) }));
    seuil.position.set(cote * (bord + LIGNE.meuble / 2), 0.007, -3.75);
  });
}

// ---------- Les meubles ----------
const ETAGERES = [1.28, 0.98, 0.68, 0.38, 0.08];
const FOND = 0.5, cibles = [];
const ombreT = toile(128, 128, x => { x.filter = 'blur(14px)'; x.fillStyle = 'rgba(28,30,34,.62)'; x.fillRect(26, 34, 76, 60); });
let graine = 7; const alea = () => (graine = graine * 16807 % 2147483647) / 2147483647;
const kmCourt = km => km === null ? '? km' : kmTexte(km);

function panneau(titre, sous, sombre) { // sous : la grande ligne
  return toile(1024, 320, (x, l, h) => {
    x.fillStyle = sombre ? '#22252b' : BLEU; x.fillRect(0, 0, l, h);
    x.fillStyle = '#fff'; x.textAlign = 'left'; x.textBaseline = 'alphabetic';
    ajuster(x, sous, l - 80, 176); x.fillText(sous, 40, 172);
    ajuster(x, titre, l - 80, 84, 500); x.fillText(titre, 40, 274);
  });
}
function prix(p) {
  return toile(480, 176, (x, l, h) => {
    x.fillStyle = '#ffe26a'; x.fillRect(0, 0, l, h); x.fillStyle = '#17191d'; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    ajuster(x, p.nom, l - 36, 50, 500); x.fillText(p.nom, 18, 50);
    ajuster(x, kmCourt(kmDe(p)), l - 36, 118); x.fillText(kmCourt(kmDe(p)), 16, 154);
  });
}
// Mobilier répété : un seul lot d'instances par pièce
const lots = {};
function piece(cle, geo, m, M, terne, ordre) { const l = lots[cle] ??= { geo, m, M: [], C: [], ordre }; l.M.push(M); l.C.push(new THREE.Color().setScalar(terne)); }
const DEG = toile(16, 512, (x, l, h) => {
  x.fillStyle = '#c9cecd'; x.fillRect(0, 0, l, h);
  for (const y of ETAGERES) { const v = (1 - (y - 0.03) / 1.56) * h, g = x.createLinearGradient(0, v, 0, v + 80); g.addColorStop(0, 'rgba(35,42,48,.6)'); g.addColorStop(1, 'rgba(35,42,48,0)'); x.fillStyle = g; x.fillRect(0, v, l, 80); }
});
const FONDU = toile(16, 128, (x, l, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(35,42,48,.5)'); g.addColorStop(0.75, 'rgba(35,42,48,.06)'); g.addColorStop(1, 'rgba(35,42,48,0)'); x.fillStyle = g; x.fillRect(0, 0, l, h); });
const NIVEAUX = ['#1f7a45', '#6a9a2c', '#d9a413', '#d9731f', '#b9322b'];
const LETTRES = toile(80, 1560, x => {
  ETAGERES.forEach((y, i) => { const v = 1560 - y * 1000 + 17; x.fillStyle = NIVEAUX[i]; x.fillRect(0, v - 32, 80, 64); x.fillStyle = i === 2 ? '#17191d' : '#fff'; x.font = '700 54px ' + ETROIT; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('ABCDE'[i], 40, v + 3); });
});
const enseignes = [], placeDe = new Map(); // produit → où se tenir, où regarder
function enseigne(parent, l, h, y, t, rang) {
  const m = surface({ map: t, transparent: true }, 0.55), fil = basique({ color: '#9da4a5', transparent: true }), g = new THREE.Group(); g.position.y = y;
  for (const s of [-1, 1]) {
    const f = new THREE.Mesh(new THREE.PlaneGeometry(l, h), m); f.position.z = s * 0.012; if (s < 0) f.rotation.y = Math.PI; g.add(f);
    const c = new THREE.Mesh(new THREE.CylinderGeometry(0.005, 0.005, HAUT - y - h / 2, 4), fil); c.position.set(s * l * 0.42, (HAUT - y + h / 2) / 2, 0); g.add(c);
  }
  parent.add(g); enseignes.push({ g, m, fil, l, h, rang, a: 1, cible: 1 });
}

for (const m of meubles) {
  const g = m.groupe = new THREE.Group(), W = m.largeur, terne = m.reserve ? 0.3 : 1;
  g.position.set(m.x, 0, m.z); g.rotation.y = m.rot; g.updateMatrix(); scene.add(g);
  const place = (x, y, z, sx = 1, sy = 1, sz = 1) => new THREE.Matrix4().multiplyMatrices(g.matrix, new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion(), new THREE.Vector3(sx, sy, sz)));
  const pose = (geo, mm, x, y, z) => { const o = new THREE.Mesh(geo, mm); o.position.set(x, y, z); g.add(o); return o; };
  const cube = new THREE.BoxGeometry(1, 1, 1), plan = new THREE.PlaneGeometry(1, 1);
  piece('dos', cube, mat('#c4cac9'), place(0, 0.78, -FOND / 2 + 0.01, W, 1.56, 0.025), terne);
  piece('fond', plan, realiste ? mat('#c9cecd', 0.55) : basique({ map: DEG }), place(0, 0.78, -FOND / 2 + 0.024, W, 1.56), terne);
  piece('plinthe', cube, mat('#7d8586'), place(0, 0.03, 0, W - 0.02, 0.06, FOND - 0.04), terne);
  for (const s of [-1, 1]) piece('montant', cube, mat('#e3e6e4', 0.45), place(s * (W / 2 - 0.012), 0.79, -FOND / 2 + 0.045, 0.024, 1.58, 0.07), terne);
  for (const y of ETAGERES) {
    piece('etagere', cube, mat('#e6e8e5', 0.5), place(0, y - 0.012, 0, W, 0.024, FOND), terne);
    piece('rail', cube, mat('#aeb6b7', 0.4), place(0, y - 0.017, FOND / 2 + 0.003, W, 0.042, 0.01), terne);
    if (!realiste) piece('ombre', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basique({ map: FONDU, transparent: true, depthWrite: false }), place(0, y + 0.002, 0, W - 0.02, 1, FOND - 0.02), 1, 0);
  }
  piece('lettres', plan, basique({ map: LETTRES, transparent: true, alphaTest: 0.5 }), place(-W / 2 + 0.027, 0.78, FOND / 2 + 0.0135, 0.05, 1.56), m.reserve ? 0.5 : 1);
  if (!realiste) piece('halo', new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), basique({ map: ombreT, transparent: true, depthWrite: false }), place(0, 0.012, 0.03, W * 1.55, 1, 1.5), 1, 0);

  const pw = Math.min(3.4, W, 1.05 + m.r * 0.05), signales = m.panneau ?? m.produits, kms = signales.map(kmDe), a = kmCourt(Math.min(...kms)), b = kmCourt(Math.max(...kms));
  const lieux = [...new Set(signales.map(p => p.provenance?.nom.split(', ').at(-1)))].join(', ');
  if (m.panneau !== null) enseigne(g, pw, pw * 0.3125, m.r > 18 ? 2.9 : 2.3, m.reserve ? panneau('Réserve : provenance inconnue', '? km', true) : panneau(lieux, a === b ? a : a.replace(/.km$/, '') + ' à ' + b), 1);

  m.produits.forEach(p => {
    const rang = m.produits.filter(q => q.niveauSante === p.niveauSante), pas = (W - 0.12) / rang.length, w = pas - 0.04, cx = 0.03 + (rang.indexOf(p) - (rang.length - 1) / 2) * pas;
    const y = ETAGERES['ABCDE'.indexOf(p.niveauSante)], f = FORMES[p.forme]();
    const nx = Math.max(1, Math.floor(w / f.l)), nz = Math.max(1, Math.floor((FOND - 0.05) / f.p)), couches = f.vrac ? 2 : 1;
    const M = [], teintes = [], o = new THREE.Object3D(), pasX = Math.min(w / nx, f.l * 1.12);
    for (let c = 0; c < couches; c++) for (let a = 0; a < nx - c; a++) for (let b = 0; b < Math.max(1, nz - c); b++) {
      o.position.set(cx + (a - (nx - c - 1) / 2) * pasX + (alea() - 0.5) * 0.006, y + c * (f.h || 0), 0.012 + (b - (Math.max(1, nz - c) - 1) / 2) * f.p);
      o.rotation.y = (alea() - 0.5) * (f.tourne ? 6 : f.vrac ? 0.16 : 0.05); o.updateMatrix(); M.push(o.matrix.clone());
      teintes.push(new THREE.Color().setScalar((f.ratio ? 1 : 0.86 + alea() * 0.2) * terne));
    }
    for (const [geo, c] of f.pieces) {
      const mm = c === 'etiquette' ? new THREE.MeshStandardMaterial({ map: emballage(p, f.ratio), roughness: 0.6 }) : realiste ? realisme.matiere(c || p.couleur, c ? 0.6 : f.lisse, !f.ratio) : mat(c || p.couleur, c ? 0.6 : f.lisse);
      if (f.plat) mm.flatShading = true;
      const inst = new THREE.InstancedMesh(geo, mm, M.length); M.forEach((k, n) => { inst.setMatrixAt(n, k); inst.setColorAt(n, teintes[n]); }); inst.computeBoundingSphere(); g.add(inst);
    }
    const lp = Math.min(0.32, w); pose(new THREE.PlaneGeometry(lp, lp * 0.3667), surface({ map: prix(p), color: new THREE.Color().setScalar(m.reserve ? 0.55 : 1) }), cx, Math.max(y - 0.045, 0.07), FOND / 2 + 0.016);
    const cible = pose(new THREE.BoxGeometry(w, 0.34, FOND + 0.06), basique({ visible: false }), cx, y + 0.1, 0.02); cible.userData = { p, m }; cibles.push(cible);
    placeDe.set(p.id, { devant: new THREE.Vector3(cx, 0, FOND / 2 + 0.95).applyMatrix4(g.matrix), rayon: new THREE.Vector3(cx, y, 0).applyMatrix4(g.matrix) });
  });
  if (m.reserve) {
    const nuit = basique({ color: '#17191d' });
    pose(new THREE.BoxGeometry(W + 2, 2.6, 0.08), nuit, 0, 1.3, -0.9);
    for (const s of [-1, 1]) pose(new THREE.BoxGeometry(0.08, 2.6, 2.4), nuit, s * (W / 2 + 1), 1.3, 0.3);
    pose(new THREE.PlaneGeometry(W + 2, 2.4).rotateX(-Math.PI / 2), basique({ color: '#3a3d42' }), 0, 0.01, 0.3);
  }
}
for (const l of Object.values(lots)) {
  const i = new THREE.InstancedMesh(l.geo, l.m, l.M.length); l.M.forEach((k, n) => { i.setMatrixAt(n, k); i.setColorAt(n, l.C[n]); });
  i.frustumCulled = false; if (l.ordre !== undefined) i.renderOrder = l.ordre; scene.add(i);
}

// ---------- La borne d'entrée ----------
const BORNE = droite ? { x: -2.5, z: -2.3 } : { x: -2.95, z: -1.62 };
{
  const g = new THREE.Group(); g.position.set(BORNE.x, 0, BORNE.z); g.rotation.y = Math.atan2(-BORNE.x, -BORNE.z); scene.add(g);
  const bloc = (l, h, p, c, y, z = 0, r = 0.5) => { const o = new THREE.Mesh(new THREE.BoxGeometry(l, h, p), mat(c, r)); o.position.set(0, y, z); g.add(o); return o; };
  bloc(0.7, 0.04, 0.5, '#8d9595', 0.02); bloc(0.42, 0.95, 0.16, BLEU, 0.5, -0.04);
  const tete = new THREE.Group(); tete.position.set(0, 1.16, 0.02); tete.rotation.x = -0.5; g.add(tete);
  tete.add(new THREE.Mesh(new THREE.BoxGeometry(1.02, 0.7, 0.05), mat('#22252b', 0.35)));
  const ecran = new THREE.Mesh(new THREE.PlaneGeometry(0.95, 0.63), basique({ map: toile(1140, 756, (x, l, h) => {
    x.fillStyle = '#fff'; x.fillRect(0, 0, l, h); x.fillStyle = BLEU; x.fillRect(0, 0, l, 205);
    x.fillStyle = '#fff'; x.fillRect(48, 48, l - 96, 110); x.fillStyle = '#17191d'; x.textBaseline = 'middle'; x.font = '700 66px ' + ETROIT; x.fillText('Chercher un produit', 80, 106);
    if (ensemble) { x.fillStyle = BLEU; x.fillRect(60, 400, l - 120, 160); x.fillStyle = '#ffe26a'; x.beginPath(); x.arc(74, 480, 30, 0, 7); x.fill(); return; }
    if (droite) { ALLEES.forEach((al, i) => { x.fillStyle = al.couleur; x.fillRect(60, 245 + i * 74 + (i > 2 ? 34 : 0), l - 120, 68); }); x.fillStyle = '#ffe26a'; x.beginPath(); x.arc(74, 481, 30, 0, 7); x.fill(); return; }
    if (melange) { x.fillStyle = BLEU; x.beginPath(); x.arc(l / 2, h - 28, 470, Math.PI, 0); x.fill(); }
    else ALLEES.forEach((al, i) => { x.fillStyle = al.couleur; x.beginPath(); x.moveTo(l / 2, h - 28); x.arc(l / 2, h - 28, 470, Math.PI + i * OUVERTURE + 0.012, Math.PI + (i + 1) * OUVERTURE - 0.012); x.fill(); });
    x.strokeStyle = 'rgba(255,255,255,.75)'; x.lineWidth = 5; for (const r of [170, 270, 370]) { x.beginPath(); x.arc(l / 2, h - 28, r, Math.PI, 0); x.stroke(); }
    x.fillStyle = '#ffe26a'; x.beginPath(); x.arc(l / 2, h - 34, 34, 0, 7); x.fill();
  }) })); ecran.position.z = 0.027; tete.add(ecran);
  const t = toile(640, 200, (x, l, h) => { x.fillStyle = BLEU; x.fillRect(0, 0, l, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = '700 128px ' + ETROIT; x.fillText('Où est… ?', l / 2, h / 2 + 8); });
  for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.025, 1.0, 0.025), mat('#8d9595')); p.position.set(s * 0.42, 1.5, -0.13); g.add(p); }
  for (const s of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.96, 0.3), basique({ map: t })); p.position.set(0, 2.0, -0.13 + s * 0.016); if (s < 0) p.rotation.y = Math.PI; g.add(p); }
  const tableau = new THREE.Group(); tableau.position.set(0, 2, -0.13); g.add(tableau); enseignes.push({ g: tableau, m: {}, fil: {}, l: 0.96, h: 0.3, rang: -1, a: 1, cible: 1, fixe: true });
  if (!realiste) { const pied = auSol(new THREE.PlaneGeometry(1.7, 1.4).rotateX(-Math.PI / 2), basique({ map: ombreT }), 0.011); pied.position.x = BORNE.x; pied.position.z = BORNE.z; pied.rotation.y = g.rotation.y; }
  const cible = new THREE.Mesh(new THREE.BoxGeometry(1.1, 2.2, 0.8), basique({ visible: false })); cible.position.y = 1.1; cible.userData = { borne: true }; g.add(cible); cibles.push(cible);
}

// ---------- La flèche ----------
const FLECHE = '#2563ff';
const chevrons = toile(128, 128, (x, l, h) => {
  x.fillStyle = 'rgba(37,99,255,.46)'; x.fillRect(0, 0, l, h);
  x.fillStyle = 'rgba(255,255,255,.62)'; x.beginPath(); x.moveTo(20, 84); x.lineTo(64, 40); x.lineTo(108, 84); x.lineTo(108, 106); x.lineTo(64, 62); x.lineTo(20, 106); x.fill();
});
chevrons.wrapT = THREE.RepeatWrapping;
const ruban = auSol(new THREE.BufferGeometry(), basique({ map: chevrons, side: THREE.DoubleSide, fog: false }), 0.02);
const pointe = auSol(new THREE.BufferGeometry(), basique({ color: FLECHE, opacity: 0.6, side: THREE.DoubleSide, fog: false }), 0.02);
ruban.frustumCulled = pointe.frustumCulled = false; ruban.renderOrder = pointe.renderOrder = 1;
// Au-dessus du produit, une flèche visible même derrière les étagères
const reperes = new THREE.Group(); {
  const s = new THREE.Shape(); [[0, 0], [0.42, 0.46], [0.17, 0.46], [0.17, 1.05], [-0.17, 1.05], [-0.17, 0.46], [-0.42, 0.46]].forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y));
  const f = new THREE.Mesh(new THREE.ShapeGeometry(s), basique({ color: FLECHE, transparent: true, opacity: 0.72, side: THREE.DoubleSide, depthTest: false, depthWrite: false, fog: false })); f.renderOrder = 5; reperes.add(f);
  scene.add(reperes);
}
ruban.visible = pointe.visible = reperes.visible = false;
const LARGEUR = 0.8;
/** Dessine le ruban au sol le long du chemin, puis une grande pointe. Renvoie la longueur restante. */
function tracer(pts) {
  let l = pts;
  for (let n = 0; n < 2 && l.length > 2; n++) l = [l[0], ...l.slice(0, -1).flatMap((a, i) => { const b = l[i + 1]; const u = Math.min(0.25, 0.8 / (Math.hypot(b.x - a.x, b.z - a.z) || 1)), v = 1 - u; return [{ x: a.x * v + b.x * u, z: a.z * v + b.z * u }, { x: a.x * u + b.x * v, z: a.z * u + b.z * v }]; }), l.at(-1)];
  const cumul = [0]; for (let i = 1; i < l.length; i++) cumul.push(cumul[i - 1] + Math.hypot(l[i].x - l[i - 1].x, l[i].z - l[i - 1].z));
  const total = cumul.at(-1), en = d => { let i = 1; while (i < l.length - 1 && cumul[i] < d) i++; const u = (d - cumul[i - 1]) / Math.max(1e-6, cumul[i] - cumul[i - 1]); return { x: l[i - 1].x + (l[i].x - l[i - 1].x) * u, z: l[i - 1].z + (l[i].z - l[i - 1].z) * u }; };
  const debut = Math.min(0.9, total * 0.4), fin = Math.max(debut + 0.05, total - 1.05), vu = Math.min(fin, debut + 150), n = Math.max(2, Math.ceil((vu - debut) / 0.22)), P = [], U = [], I = [];
  const normale = d => { const a = en(Math.max(0, d - 0.12)), b = en(Math.min(total, d + 0.12)), k = Math.hypot(b.x - a.x, b.z - a.z) || 1; return { x: -(b.z - a.z) / k, z: (b.x - a.x) / k }; };
  for (let i = 0; i <= n; i++) {
    const d = debut + (vu - debut) * i / n, c = en(d), v = normale(d);
    for (const s of [-1, 1]) { P.push(c.x + v.x * s * LARGEUR / 2, 0, c.z + v.z * s * LARGEUR / 2); U.push((s + 1) / 2, (d - total) / LARGEUR); }
    if (i) { const k = i * 2; I.push(k - 2, k - 1, k, k - 1, k + 1, k); }
  }
  const poser = (o, p, u, i) => { o.geometry.dispose(); const g = o.geometry = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); if (u) g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setIndex(i); };
  poser(ruban, P, U, I);
  const b = en(fin), e = en(total), v = normale(fin);
  poser(pointe, [b.x + v.x * 0.85, 0, b.z + v.z * 0.85, b.x - v.x * 0.85, 0, b.z - v.z * 0.85, e.x, 0, e.z], null, [0, 1, 2]);
  return { total, devant: en(Math.min(total, 2.5)) };
}

if (!melange) ALLEES.forEach((al, i) => {
  const t = toile(1280, 256, (x, l, h) => {
    x.fillStyle = al.couleur; x.fillRect(0, 0, l, h); x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle';
    ajuster(x, al.nom, l - 90, 156); x.fillText(al.nom, l / 2, h / 2 + 10);
  });
  if (droite) { // le nom de l'allée revient tous les 2 000 km, juste après l'entrée puis plus haut
    const { cote, bord } = colonne(i);
    for (let km = 0; km < 19000; km += 2000) { const g = new THREE.Group(); g.position.set(cote * (bord + 1.6), 0, -kmVersLigne(km) + 0.6); scene.add(g); enseigne(g, 3.1, 0.62, km ? 3.6 : 3.32, t, km ? 2 : 0); }
    return;
  }
  const g = new THREE.Group(), q = surCercle(7, axe(i)); g.position.set(q.x, 0, q.z); g.rotation.y = -axe(i); scene.add(g);
  enseigne(g, 3.3, 0.66, 3.35, t, 0);
});
// Au-dessus de l'avenue, un panneau jaune tous les 500 km traduit les kilomètres en pas
if (droite) for (let km = 500; km <= 19000; km += 500) {
  const g = new THREE.Group(); g.position.z = -kmVersLigne(km); scene.add(g);
  enseigne(g, 2.3, 0.72, 3.5, toile(920, 288, (x, l, h) => {
    x.fillStyle = '#ffe26a'; x.fillRect(0, 0, l, h); x.fillStyle = '#17191d'; x.textAlign = 'center'; x.textBaseline = 'middle';
    x.font = '700 158px ' + ETROIT; x.fillText(fmt(km) + ' km', l / 2, 104); x.font = '500 84px ' + ETROIT; x.fillText(fmt(km / LIGNE.kmParPas) + ' pas', l / 2, 226);
  }), 1);
}
scene.updateMatrixWorld();

/** Les panneaux ne se recouvrent jamais à l'écran : le plus proche gagne, les autres s'effacent. */
const coin = new THREE.Vector3();
function trierEnseignes() {
  // La zone du compteur est réservée ; un panneau coupé par le haut de l'écran n'apprend plus rien
  const h = $('#position').getBoundingClientRect(), compteur = [-1, h.right / innerWidth * 2 - 1, 1 - h.bottom / innerHeight * 2, 2], pris = [];
  for (const e of enseignes) { e.g.getWorldPosition(coin); e.d = Math.hypot(coin.x - camera.position.x, coin.z - camera.position.z); }
  for (const e of enseignes.sort((a, b) => a.rang - b.rang || a.d - b.d)) {
    let x0 = 9, x1 = -9, y0 = 9, y1 = -9, devant = true;
    for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      coin.set(i * e.l / 2, j * e.h / 2, 0).applyMatrix4(e.g.matrixWorld).project(camera);
      if (coin.z > 1) devant = false;
      x0 = Math.min(x0, coin.x); x1 = Math.max(x1, coin.x); y0 = Math.min(y0, coin.y); y1 = Math.max(y1, coin.y);
    }
    const loin = (y1 - y0) * innerHeight / 2 < 13, r = [x0 - 0.008, x1 + 0.008, y0 - 0.008, y1 + 0.008];
    e.cible = e.fixe ? 1 : devant && !loin && e.d > 2.4 && !(y1 > 1.03 && e.rang) && !(e.rang && h.width ? [compteur, ...pris] : pris).some(p => p[0] < r[1] && p[1] > r[0] && p[2] < r[3] && p[3] > r[2]) ? 1 : 0;
    if (e.cible && devant && x1 > -1 && x0 < 1) pris.push(r);
  }
}
function fondreEnseignes(dt) {
  for (const e of enseignes) {
    e.a += (e.cible - e.a) * Math.min(1, dt * 9); if (Math.abs(e.cible - e.a) < 0.01) e.a = e.cible;
    e.m.opacity = e.a; e.fil.opacity = e.a * 0.8; e.g.visible = e.a > 0.02;
  }
}

const joueur = { x: 0, z: 0, yaw: droite ? 0 : melange ? 0.2 : 0.72, pitch: -0.03, marche: 0 };
const profondeur = () => droite ? Math.max(0, -joueur.z) : Math.hypot(joueur.x, joueur.z);

// ---------- Fiche ----------
const el = (t, texte, cls) => { const e = document.createElement(t); if (texte) e.textContent = texte; if (cls) e.className = cls; return e; };
const fiche = $('#fiche');
function fermer() { fiche.hidden = true; }
function ouvrir(p) {
  const dl = el('dl');
  const ligne = (a, b) => dl.append(el('dt', a), el('dd', b));
  ligne('Provenance', p.provenance ? p.provenance.nom + (p.provenance.precision === 'pays' ? ' (centre du pays)' : '') : 'Trop vague : ' + p.mention);
  if (p.autresPays) ligne('Vient aussi de', p.autresPays.join(', '));
  if (p.marque) ligne('Marque', p.marque);
  ligne('Ingrédient principal', p.ingredientPrincipal);
  if (p.lieuFabrication) ligne('Lieu de fabrication', p.lieuFabrication);
  ligne('Niveau santé', '');
  const echelle = el('span', '', 'echelle'); echelle.setAttribute('role', 'img'); echelle.setAttribute('aria-label', p.niveauSante + ' sur une échelle de A à E');
  for (const n of 'ABCDE') echelle.append(el('span', n, n === p.niveauSante ? 'actif n' + n : ''));
  dl.lastChild.append(echelle, p.sourceSante === 'maison' ? 'Classement maison' : 'Nutri-Score');
  ligne('Source', p.source === 'provisoire' ? 'Provisoire, à vérifier en magasin' : 'Open Food Facts, ' + p.codeBarres);
  const nom = el('h2', p.nom); nom.id = 'fiche-nom';
  const x = el('button', '', 'fermer'); x.innerHTML = '<svg viewBox="0 0 20 20" width="20" height="20" aria-hidden="true"><path d="M4 4l12 12M16 4L4 16" stroke="currentColor" stroke-width="2" stroke-linecap="square"/></svg>'; x.setAttribute('aria-label', 'Fermer la fiche'); x.onclick = fermer;
  fiche.replaceChildren(x, nom, el('p', kmTexte(kmDe(p)), 'km'), dl);
  const autre = parId.get(p.paire || p.alternative);
  if (autre) {
    const ma = meubleDe.get(autre.id), bas = el('div', '', 'plus-pres'), pres = rayonDe(autre) < rayonDe(p);
    bas.append(el('p', pres
      ? autre.nom + ' de ' + autre.provenance.nom.split(',')[0] + ' : à ' + depuisEntree(rayonDe(autre)) + ' de l\'entrée. Vous êtes allé·e jusqu\'à ' + depuisEntree(rayonDe(p)) + '.'
      : 'Les mêmes existent aussi en version ' + autre.provenance.nom + ', ' + longueur(rayonDe(autre) - rayonDe(p)) + ' plus loin.'));
    const b = el('button', pres ? 'Me montrer, je fais demi-tour' : 'Me montrer où');
    b.onclick = () => guider(autre);
    bas.append(b); fiche.append(bas);
  }
  fiche.hidden = false; touches.clear(); x.focus({ preventScroll: true });
}
let regarder = null;

// ---------- Commandes ----------
const touches = new Set(); let actif = false, glisse = null;
const MARCHE = { KeyW: [0, 1], ArrowUp: [0, 1], KeyS: [0, -1], ArrowDown: [0, -1], KeyA: [-1, 0], KeyD: [1, 0] };
addEventListener('keydown', e => {
  if (consoleEl.open) return;
  if (actif && (e.key === '/' || e.code === 'KeyF') && !e.metaKey && !e.ctrlKey) { e.preventDefault(); return ouvrirConsole(); }
  if (e.code === 'Escape') { fermer(); $('#affichage').open = false; }
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  if (actif && (MARCHE[e.code] || e.code.startsWith('Arrow'))) e.preventDefault();
  touches.add(e.code);
});
addEventListener('keyup', e => touches.delete(e.code));
addEventListener('blur', () => touches.clear());
const rayon = new THREE.Raycaster(); rayon.far = 6;
const souris = new THREE.Vector2();
function vise(e) {
  souris.set(e.clientX / innerWidth * 2 - 1, 1 - e.clientY / innerHeight * 2); rayon.setFromCamera(souris, camera);
  return rayon.intersectObjects(cibles, false)[0]?.object.userData;
}
const bulle = $('#bulle');
canvas.addEventListener('pointerdown', e => { if (!actif) return; glisse = { x: e.clientX, y: e.clientY, total: 0 }; canvas.setPointerCapture(e.pointerId); canvas.classList.add('glisse'); regarder = null; });
canvas.addEventListener('pointermove', e => {
  if (!actif) return;
  if (glisse) {
    const dx = e.clientX - glisse.x, dy = e.clientY - glisse.y; glisse.total += Math.abs(dx) + Math.abs(dy); glisse.x = e.clientX; glisse.y = e.clientY;
    joueur.yaw += dx * 0.0036; joueur.pitch = THREE.MathUtils.clamp(joueur.pitch + dy * 0.0036, -1.2, 1.1); bulle.hidden = true; return;
  }
  const v = vise(e); canvas.classList.toggle('produit', !!v); bulle.hidden = !v;
  if (v) { bulle.textContent = v.borne ? 'Chercher un produit' : v.p.nom + ', ' + kmTexte(kmDe(v.p)); bulle.style.left = e.clientX + 'px'; bulle.style.top = e.clientY + 'px'; }
});
canvas.addEventListener('pointerup', e => { if (glisse && glisse.total < 6) { const v = vise(e); v?.borne ? ouvrirConsole() : v ? ouvrir(v.p) : fermer(); } glisse = null; canvas.classList.remove('glisse'); });
canvas.addEventListener('pointercancel', () => { glisse = null; canvas.classList.remove('glisse'); });
canvas.addEventListener('pointerleave', () => { bulle.hidden = true; });
for (const [id, touche] of [['#avancer', 'KeyW'], ['#reculer', 'KeyS']]) {
  const b = $(id), stop = () => touches.delete(touche);
  b.addEventListener('pointerdown', e => { e.preventDefault(); b.setPointerCapture(e.pointerId); touches.add(touche); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) b.addEventListener(t, stop);
  b.addEventListener('contextmenu', e => e.preventDefault());
}
// Deux familles de réglages à ne pas mélanger : la disposition déplace les produits, le rendu change seulement l'image
const nomPlan = (echelle, sansAllees) => echelle ? (sansAllees ? 'ensemble' : 'ligne') : (sansAllees ? 'eventail' : 'cercle');
const REGLAGES = [
  ['Disposition', [
    [['Demi-cercle', !droite, { plan: nomPlan(false, melange) }], ['À l\'échelle', droite, { plan: nomPlan(true, melange) }]],
    [['Par catégories', !melange, { plan: nomPlan(droite, false) }], ['Tout ensemble', melange, { plan: nomPlan(droite, true) }]],
  ]],
  ['Rendu', [[['Simple', !realiste, { realiste: false }], ['Réaliste', realiste, { realiste: true }]]]],
];
function regler(choix) {
  const vers = { plan, realiste, ...choix }, q = new URLSearchParams();
  if (vers.plan !== 'eventail') q.set('plan', vers.plan);
  if (vers.realiste) q.set('rendu', 'realiste');
  // Changer de rendu ne déplace rien : on se retrouve au même endroit après le rechargement
  if (actif && vers.plan === plan) try { sessionStorage.setItem('reprise', JSON.stringify({ plan, joueur, guide: guide?.p.id })); } catch { /* stockage refusé : on repart de l'entrée */ }
  location.search = q;
}
for (const zone of document.querySelectorAll('.reglages')) for (const [titre, lignes] of REGLAGES) {
  const groupe = el('fieldset'); groupe.append(el('legend', titre));
  for (const ligne of lignes) {
    const choix = el('div', '', 'choix');
    for (const [texte, choisi, vers] of ligne) { const b = el('button', texte); b.type = 'button'; b.setAttribute('aria-pressed', choisi); b.onclick = () => { if (!choisi) regler(vers); }; choix.append(b); }
    groupe.append(choix);
  }
  zone.append(groupe);
}
if (plan === 'eventail') $('#intro p').textContent = 'Tous les produits s\'ouvrent en éventail autour de vous. Plus vous avancez, plus ils viennent de loin. Les pommes de Genève sont à ' + longueur(meubleDe.get('pomme-ge').r) + '. Pour les bananes, il va falloir marcher.';
if (droite) {
  const pasDe = id => depuisEntree(rayonDe(parId.get(id))), banane = produits.filter(p => p.nom === 'Bananes').sort((a, b) => kmDe(a) - kmDe(b))[0];
  $('#intro p').textContent = 'Ici, les distances sont à l\'échelle : un pas vaut ' + LIGNE.kmParPas + ' km. Les pommes de Genève sont à ' + pasDe('pomme-ge') + ', les bananes à ' + pasDe(banane.id) + ', tout droit. Comptez environ ' + Math.round((rayonDe(banane) - LIGNE.depart) / 2.2 / 60) + ' minutes de marche.';
}
$('#entrer').disabled = false; $('#entrer').textContent = 'Entrer dans le magasin';
$('#entrer').onclick = () => { actif = true; $('#intro').hidden = true; $('#hud').hidden = false; $('#entrer').blur(); };

function bloque(x, z) {
  if (Math.abs(x) > LARG / 2 - 0.5 || z < ZFOND + 0.5 || z > ENTREE - 0.5) return true;
  if (Math.hypot(x - BORNE.x, z - BORNE.z) < 0.72) return true;
  return meubles.some(m => {
    const g = m.groupe, dx = x - g.position.x, dz = z - g.position.z, c = Math.cos(g.rotation.y), s = Math.sin(g.rotation.y);
    const lx = dx * c - dz * s, lz = dx * s + dz * c;
    if (Math.abs(lx) < m.largeur / 2 + 0.28 && lz > -FOND / 2 - 0.28 && lz < FOND / 2 + 0.6) return true;
    return !!m.reserve && ((Math.abs(lx) < m.largeur / 2 + 1.3 && Math.abs(lz + 0.9) < 0.35) || (Math.abs(Math.abs(lx) - m.largeur / 2 - 1) < 0.3 && Math.abs(lz - 0.3) < 1.45));
  });
}
const distanceA = m => Math.hypot(joueur.x - m.groupe.position.x, joueur.z - m.groupe.position.z);
let dit = false, finMessage = 0;
function avancer(dt, t) {
  let ax = 0, az = 0;
  for (const k of touches) if (MARCHE[k]) { ax += MARCHE[k][0]; az += MARCHE[k][1]; }
  const tour = (touches.has('ArrowLeft') ? 1 : 0) - (touches.has('ArrowRight') ? 1 : 0);
  if (tour) { joueur.yaw += tour * 1.7 * dt; regarder = null; }
  if (regarder) {
    const g = regarder, but = Math.atan2(joueur.x - g.x, joueur.z - g.z), d = Math.atan2(Math.sin(but - joueur.yaw), Math.cos(but - joueur.yaw));
    joueur.yaw += d * Math.min(1, dt * 4); joueur.pitch += (-0.03 - joueur.pitch) * Math.min(1, dt * 4); if (Math.abs(d) < 0.01) regarder = null;
  }
  const n = Math.hypot(ax, az);
  if (n) {
    const v = (touches.has('ShiftLeft') || touches.has('ShiftRight') ? 5 : 2.2) * dt / n, s = Math.sin(joueur.yaw), c = Math.cos(joueur.yaw);
    const dx = (ax * c - az * s) * v, dz = (-ax * s - az * c) * v, x0 = joueur.x, z0 = joueur.z;
    if (!bloque(joueur.x + dx, joueur.z)) joueur.x += dx;
    if (!bloque(joueur.x, joueur.z + dz)) joueur.z += dz;
    joueur.marche += Math.hypot(joueur.x - x0, joueur.z - z0);
  }
  if (joueur.marche > 10) $('#aide').classList.add('su');
  const km = (droite ? ligneVersKm : metresVersKm)(profondeur());
  $('#km').textContent = profondeur() > BOUT - 2.5 ? 'Bout du monde' : km < 5 ? 'Genève' : kmTexte(km);
  $('#marche').textContent = km < 5 ? 'Vous êtes à l\'entrée du magasin' : droite ? longueur(km / LIGNE.kmParMetre) + ' depuis Genève, 1 pas = ' + LIGNE.kmParPas + NBSP + 'km' : fmt(joueur.marche) + ' m marchés depuis l\'arrivée';
  if (!dit && km > 6000) { dit = true; $('#message').textContent = 'Les pommes de Genève sont à ' + longueur(distanceA(meubleDe.get('pomme-ge'))) + ' d\'ici.'; $('#message').classList.add('visible'); finMessage = t + 5; }
  if (finMessage && t > finMessage) { $('#message').classList.remove('visible'); finMessage = 0; }
  suivre(t);
}
// ---------- Guidage ----------
let grille = null, guide = null;
function annoncer(texte, t, duree = 5) { $('#message').textContent = texte; $('#message').classList.add('visible'); finMessage = t + duree; }
function arreterGuide() { guide = null; ruban.visible = pointe.visible = reperes.visible = false; $('#guide').hidden = true; }
function guider(p) {
  grille ??= creerGrille(bloque, { x0: -LARG / 2, x1: LARG / 2, z0: ZFOND, z1: ENTREE });
  const place = placeDe.get(p.id); guide = { p, place, x: Infinity, z: Infinity, arrive: 0 };
  fermer(); if (consoleEl.open) consoleEl.close();
  reperes.position.set(place.rayon.x, 0, place.rayon.z); reperes.visible = true;
  $('#aide').classList.add('su'); $('#guide').hidden = false; $('#guide-nom').textContent = p.nom + (p.provenance ? ', ' + p.provenance.nom : '');
  recalculer(); if (guide?.devant) regarder = guide.devant;
}
function recalculer() {
  // Tant qu'on suit le trajet connu, on le raccourcit ; on n'en cherche un autre que si on s'écarte
  let pts = guide.pts;
  if (pts) {
    while (pts.length > 2 && Math.hypot(pts[1].x - joueur.x, pts[1].z - joueur.z) < 0.5) pts.splice(0, 1);
    const [a, b] = pts, dx = b.x - a.x, dz = b.z - a.z, n = Math.hypot(dx, dz) || 1, ecart = Math.abs((joueur.x - a.x) * dz - (joueur.z - a.z) * dx) / n, le = ((joueur.x - a.x) * dx + (joueur.z - a.z) * dz) / n;
    if (ecart > 0.45 || le < -0.5 || le > n) pts = null;
  }
  pts ??= grille(joueur, guide.place.devant); if (!pts) return arreterGuide();
  guide.pts = pts; pts = [{ x: joueur.x, z: joueur.z }, ...pts.slice(1)];
  guide.x = joueur.x; guide.z = joueur.z; Object.assign(guide, tracer(pts)); ruban.visible = pointe.visible = true;
  $('#guide-reste').textContent = longueur(guide.total);
}
function suivre(t) {
  if (!guide) return;
  if (!reduit) chevrons.offset.y = -(t * 0.9) % 1;
  const d = Math.hypot(guide.place.rayon.x - camera.position.x, guide.place.rayon.z - camera.position.z), k = THREE.MathUtils.clamp(d / 9, 0.55, 2.4);
  reperes.scale.setScalar(k); reperes.position.y = 1.78 + (reduit ? 0 : Math.sin(t * 3) * 0.06 * k); reperes.rotation.y = Math.atan2(camera.position.x - reperes.position.x, camera.position.z - reperes.position.z);
  if (guide.arrive) { if (t > guide.arrive) arreterGuide(); return; }
  if (Math.hypot(joueur.x - guide.x, joueur.z - guide.z) > 0.3) recalculer();
  if (guide && guide.total < 1.3) {
    guide.arrive = t + 5; ruban.visible = pointe.visible = false; $('#guide').hidden = true;
    regarder = guide.place.rayon; annoncer(guide.p.nom + ' : ' + (kmDe(guide.p) === null ? 'provenance inconnue' : kmTexte(kmDe(guide.p))) + '.', t); dit = true;
  }
}
$('#guide-stop').onclick = arreterGuide;

// ---------- Console : plan et recherche ----------
const NS = 'http://www.w3.org/2000/svg', svg = (n, a, parent) => { const e = document.createElementNS(NS, n); for (const k in a) e.setAttribute(k, a[k]); parent?.append(e); return e; };
const carte = $('#carte'), points = new Map(), lignes = new Map();
// À l'échelle, le plan se lit de gauche (Genève) à droite (le bout du monde)
const surCarte = q => droite ? { x: -54 + -q.z * 0.137, z: -27 + q.x * 1.45 } : { x: q.x, z: q.z };
const choisirAllee = al => { champ.value = al.nom; filtrer(); champ.focus(); };
if (droite) {
  carte.setAttribute('aria-label', 'Plan du magasin à l\'échelle : Genève à gauche, les produits le long d\'une avenue droite');
  if (ensemble) svg('rect', { x: -54, y: -48, width: 108, height: 42, fill: BLEU }, carte);
  else ALLEES.forEach((al, i) => {
    const { cote, bord } = colonne(i), y = -27 + Math.min(cote * bord, cote * (bord + 4.2)) * 1.45;
    const part = svg('rect', { x: -54, y, width: 108, height: 4.2 * 1.45, fill: al.couleur, class: 'part' }, carte); part.addEventListener('click', () => choisirAllee(al)); svg('title', {}, part).textContent = al.nom;
    svg('text', { x: 46, y: y + 4.1, class: 'nom-allee', style: 'text-anchor:end;pointer-events:none', fill: '#fff' }, carte).textContent = al.nom;
  });
  for (const km of [1000, 5000, 10000, 15000]) { const x = surCarte({ x: 0, z: -kmVersLigne(km) }).x; svg('path', { d: 'M' + x + ' -48V-6', class: 'cercle' }, carte); svg('text', { x, y: -2, class: 'km-carte' }, carte).textContent = fmt(km) + ' km'; }
} else if (melange) {
  carte.setAttribute('aria-label', 'Plan du magasin en éventail, Genève au centre');
  svg('path', { d: 'M-53 0A53 53 0 0 1 53 0Z', fill: BLEU }, carte);
} else ALLEES.forEach((al, i) => {
  const a0 = -Math.PI / 2 + i * OUVERTURE, a = surCercle(53, a0), b = surCercle(53, a0 + OUVERTURE);
  const part = svg('path', { d: 'M0 0L' + a.x + ' ' + a.z + 'A53 53 0 0 1 ' + b.x + ' ' + b.z + 'Z', fill: al.couleur, class: 'part' }, carte);
  part.addEventListener('click', () => choisirAllee(al)); svg('title', {}, part).textContent = al.nom;
  const c = surCercle(54.4, a0), d = surCercle(54.4, a0 + OUVERTURE); svg('path', { id: 'arc' + i, d: 'M' + c.x + ' ' + c.z + 'A54.4 54.4 0 0 1 ' + d.x + ' ' + d.z, fill: 'none' }, carte);
  const nom = svg('textPath', { href: '#arc' + i, startOffset: '50%' }, svg('text', { class: 'nom-allee', fill: al.couleur }, carte)); nom.textContent = al.nom;
});
if (!droite) for (const km of [1000, 5000, 10000]) { const r = kmVersMetres(km); svg('path', { d: 'M' + -r + ' 0A' + r + ' ' + r + ' 0 0 1 ' + r + ' 0', class: 'cercle' }, carte); svg('text', { x: r, y: 3.2, class: 'km-carte' }, carte).textContent = fmt(km) + (km === 10000 ? ' km' : ''); }
if (!droite) for (const m of meubles) svg('rect', { x: -m.largeur / 2, y: -0.45, width: m.largeur, height: 0.9, class: 'meuble', transform: 'translate(' + m.x + ' ' + m.z + ') rotate(' + -m.rot * 180 / Math.PI + ')' }, carte);
for (const p of produits) {
  const q = surCarte(placeDe.get(p.id).rayon), c = svg('circle', { cx: q.x, cy: q.z, r: droite ? 0.8 : 1.1, class: 'point' }, carte);
  c.addEventListener('click', () => guider(p)); svg('title', {}, c).textContent = p.nom + ', ' + kmTexte(kmDe(p)); points.set(p.id, c);
}
const moi = svg('g', { class: 'moi' }, carte); svg('path', { d: 'M0 -3.4L2.3 2.4L0 1.2L-2.3 2.4Z' }, moi);
const consoleEl = $('#console'), champ = $('#champ'), liste = $('#resultats');
const simple = s => s.toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replace(/œ/g, 'oe').replace(/['’-]/g, ' ');
const index = new Map(produits.map(p => [p.id, { nom: simple(p.nom), tout: simple([p.nom, p.categorie, p.ingredientPrincipal, p.provenance?.nom ?? 'provenance inconnue reserve', ...(p.autresPays ?? [])].join(' ')) }]));
const parNom = [...produits].sort((a, b) => a.nom.localeCompare(b.nom, 'fr') || (kmDe(a) ?? 1e9) - (kmDe(b) ?? 1e9));
for (const p of parNom) {
  const li = el('li'), b = el('button'), lieu = el('span', p.provenance ? p.provenance.nom : 'Provenance inconnue', 'lieu');
  b.type = 'button'; b.append(el('span', p.nom, 'nom'), lieu, el('span', kmCourt(kmDe(p)), 'dist')); b.onclick = () => guider(p);
  const vif = v => () => { points.get(p.id).classList.toggle('vif', v); if (v) carte.append(points.get(p.id)); };
  for (const [n, v] of [['pointerenter', true], ['focus', true], ['pointerleave', false], ['blur', false]]) b.addEventListener(n, vif(v));
  li.append(b); liste.append(li); lignes.set(p.id, li);
}
function filtrer() {
  // Un « s » final ne doit pas empêcher de trouver le singulier
  const mots = simple(champ.value).split(/\s+/).filter(Boolean).map(m => m.length > 3 ? m.replace(/[sx]$/, '') : m); let n = 0;
  const trouve = p => mots.every(m => (' ' + index.get(p.id).tout).includes(' ' + m));
  // D'abord les produits qui portent ce nom, puis ceux qui en contiennent, puis les pays et les allées
  const rang = p => { const nom = index.get(p.id).nom; return nom.startsWith(mots[0]) ? 0 : (' ' + nom).includes(' ' + mots[0]) ? 1 : 2; };
  const tri = mots.length ? [...parNom].sort((a, b) => rang(a) - rang(b)) : parNom;
  for (const p of tri) { const o = trouve(p); points.get(p.id).classList.remove('vif'); lignes.get(p.id).hidden = !o; if (mots.length) liste.append(lignes.get(p.id)); n += o; points.get(p.id).classList.toggle('hors', !o); points.get(p.id).classList.toggle('trouve', o && mots.length > 0); }
  $('#compte').textContent = n ? fmt(n) + (n > 1 ? ' produits' : ' produit') : 'Aucun produit pour « ' + champ.value.trim() + ' ». Essayez « pomme », « Espagne » ou « boissons ».';
  liste.scrollTop = 0;
}
champ.addEventListener('input', filtrer);
$('#recherche').addEventListener('submit', e => { e.preventDefault(); if (champ.value.trim()) [...liste.children].find(l => !l.hidden)?.firstChild.click(); });
function ouvrirConsole() {
  if (!actif || consoleEl.open) return;
  touches.clear(); glisse = null; fermer(); bulle.hidden = true; champ.value = ''; parNom.forEach(p => liste.append(lignes.get(p.id))); filtrer();
  const ici = surCarte(joueur); moi.setAttribute('transform', 'translate(' + ici.x + ' ' + ici.z + ') rotate(' + ((droite ? 90 : 0) - joueur.yaw * 180 / Math.PI) + ')'); carte.append(moi);
  consoleEl.showModal(); champ.focus();
}
$('#ouvrir-plan').onclick = ouvrirConsole; $('#fermer-console').onclick = () => consoleEl.close();
consoleEl.addEventListener('click', e => { if (e.target === consoleEl) consoleEl.close(); });

const effets = realiste ? realisme.activer({ renderer, scene, camera, ...decor, ciel, soleil, joueur, larg: LARG, long: LONG }) : null;
function taille() { effets ? effets.taille() : renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', taille); taille();
try {
  const reprise = JSON.parse(sessionStorage.getItem('reprise')); sessionStorage.removeItem('reprise');
  if (reprise?.plan === plan) { Object.assign(joueur, reprise.joueur); $('#entrer').click(); $('#affichage').open = true; if (reprise.guide) guider(parId.get(reprise.guide)); }
} catch { /* pas de reprise possible : on commence à l'entrée */ }

let avant = performance.now(), image = 0;
renderer.setAnimationLoop(now => {
  const dt = Math.min(0.05, Math.max(0, (now - avant) / 1000)); avant = now;
  if (actif) avancer(dt, now / 1000);
  // Le pas se sent : un léger balancement au rythme de la marche
  const pasY = reduit ? 0 : Math.sin(joueur.marche * (droite ? 2 * Math.PI / LIGNE.pas : 4.4)) * 0.016;
  camera.position.set(joueur.x, OEIL + pasY, joueur.z); camera.rotation.set(joueur.pitch, joueur.yaw, 0);
  camera.updateMatrixWorld(); if (image++ % 4 === 0) trierEnseignes(); fondreEnseignes(dt);
  effets ? effets.rendre(dt) : renderer.render(scene, camera);
});
if (import.meta.env.DEV) window.__magasin = { effets, guider, placeDe, chemin: (a, b) => (grille ??= creerGrille(bloque, { x0: -LARG / 2, x1: LARG / 2, z0: ZFOND, z1: ENTREE }))(a, b), etat: () => guide, joueur, meubleDe, ouvrir, produits, renderer };
