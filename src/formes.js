import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const boite = (l, h, p, y = h / 2) => new THREE.BoxGeometry(l, h, p).translate(0, y, 0);
const cyl = (r1, r2, h, y, n = 20) => new THREE.CylinderGeometry(r1, r2, h, n).translate(0, y, 0);
const boule = (r, sx = 1, sy = 1, sz = 1, n = 18) => new THREE.SphereGeometry(r, n, Math.round(n * 0.7)).scale(sx, sy, sz).translate(0, r * sy, 0);
const fusion = l => mergeGeometries(l.map(g => g.index ? g.toNonIndexed() : g));
const ceinture = (r, h, y) => new THREE.CylinderGeometry(r, r, h, 14, 1, true, -1.15, 2.3).translate(0, y, 0);
const queue = (y, c = '#5a6a2a') => [cyl(0.0025, 0.0035, 0.02, y, 5), c];

function mainDeBananes() {
  const doigts = [];
  for (let i = 0; i < 5; i++) {
    const c = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-0.075, 0.035, 0), new THREE.Vector3(0.01, 0.1, 0), new THREE.Vector3(0.09, 0.03, 0));
    const g = new THREE.TubeGeometry(c, 12, 0.0165, 7), pos = g.attributes.position;
    // Le doigt s'affine vers la pointe
    for (let k = 0; k < pos.count; k++) {
      const t = Math.floor(k / 8) / 12, o = c.getPointAt(Math.min(1, t)), f = t > 0.8 ? 1 - (t - 0.8) * 3 : t < 0.15 ? 0.6 + t * 2.6 : 1;
      pos.setXYZ(k, o.x + (pos.getX(k) - o.x) * f, o.y + (pos.getY(k) - o.y) * f, pos.getZ(k) * f);
    }
    g.computeVertexNormals();
    doigts.push(g.rotateY((i - 2) * 0.07).translate(0, 0, (i - 2) * 0.028));
  }
  return fusion(doigts);
}
function part() {
  const s = new THREE.Shape([new THREE.Vector2(-0.09, -0.06), new THREE.Vector2(0.1, 0), new THREE.Vector2(-0.09, 0.06)]);
  return new THREE.ExtrudeGeometry(s, { depth: 0.09, bevelEnabled: false }).rotateX(-Math.PI / 2);
}
function feuillage(r) {
  const g = new THREE.SphereGeometry(r, 22, 16), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i) / r, y = p.getY(i) / r, z = p.getZ(i) / r;
    const f = 1 + 0.13 * Math.sin(9 * Math.atan2(z, x) + 5 * y) * (1 - y * y) + 0.05 * Math.sin(17 * x + 13 * z);
    p.setXYZ(i, p.getX(i) * f, p.getY(i) * f * 0.78, p.getZ(i) * f);
  }
  g.computeVertexNormals(); return g.translate(0, r * 0.76, 0);
}
const tas = (n, r, l, p) => fusion(Array.from({ length: n }, (_, i) => {
  const a = i * 2.4, d = Math.sqrt((i % 14) / 14);
  return new THREE.SphereGeometry(r, 9, 7).translate(Math.cos(a) * d * l, 0.022 + r + Math.floor(i / 14) * r * 1.25, Math.sin(a) * d * p);
}));

/** pieces : [géométrie, couleur | 'etiquette' | null (couleur du produit)] ; l, p : pas en m ; h : hauteur de couche ; vrac : deux couches ; lisse : rugosité. */
export const FORMES = {
  rond: () => ({ pieces: [[boule(0.042, 1, 0.92, 1), null], queue(0.081)], l: 0.088, p: 0.088, h: 0.07, vrac: true, tourne: true, lisse: 0.32 }),
  boule: () => ({ pieces: [[boule(0.042), null]], l: 0.088, p: 0.088, h: 0.072, vrac: true, tourne: true, lisse: 0.5 }),
  ovale: () => ({ pieces: [[boule(0.042, 1.35, 0.95, 0.95), null]], l: 0.118, p: 0.085, h: 0.07, vrac: true, tourne: true, lisse: 0.6 }),
  petits: () => ({ pieces: [[boite(0.15, 0.03, 0.11), '#dfe5e3'], [tas(28, 0.0135, 0.058, 0.04), null]], l: 0.165, p: 0.125, lisse: 0.3 }),
  grappe: () => ({ pieces: [[tas(40, 0.0145, 0.062, 0.045).translate(0, -0.018, 0), null], [cyl(0.003, 0.004, 0.05, 0.075, 5).rotateZ(0.5), '#6d6a35']], l: 0.165, p: 0.13, lisse: 0.3 }),
  fraise: () => ({ pieces: [[boite(0.15, 0.03, 0.11), '#dfe5e3'], [fusion(Array.from({ length: 12 }, (_, i) => new THREE.SphereGeometry(0.019, 9, 8).scale(0.9, 1.15, 0.9).rotateZ(i % 2 ? 1.1 : -0.9).translate((i % 4 - 1.5) * 0.035, 0.045 + (i > 8 ? 0.02 : 0), (Math.floor(i / 4) - 1) * 0.032))), null], [fusion(Array.from({ length: 6 }, (_, i) => new THREE.ConeGeometry(0.011, 0.008, 5).translate((i % 3 - 1) * 0.045, 0.069, (Math.floor(i / 3) - 0.5) * 0.05))), '#4f8a35']], l: 0.165, p: 0.125, lisse: 0.35 }),
  champignon: () => ({ pieces: [[fusion([new THREE.SphereGeometry(0.036, 16, 8, 0, 6.3, 0, 1.75).scale(1, 0.8, 1).translate(0, 0.03, 0), cyl(0.014, 0.017, 0.03, 0.015, 10)]), null]], l: 0.076, p: 0.076, h: 0.045, vrac: true, tourne: true, lisse: 0.8 }),
  laitue: () => ({ pieces: [[feuillage(0.082), null]], l: 0.17, p: 0.17, tourne: true, lisse: 0.75 }),
  brocoli: () => ({ pieces: [[fusion(Array.from({ length: 13 }, (_, i) => new THREE.SphereGeometry(0.026, 9, 7).translate(Math.cos(i * 2.4) * 0.043 * Math.sqrt(i / 12), 0.085 - 0.022 * i / 12, Math.sin(i * 2.4) * 0.043 * Math.sqrt(i / 12)))), null], [cyl(0.03, 0.019, 0.06, 0.03, 9), '#9db56b']], l: 0.145, p: 0.145, tourne: true, lisse: 0.9 }),
  ananas: () => ({ pieces: [[new THREE.SphereGeometry(0.055, 12, 9).scale(1, 1.35, 1).translate(0, 0.074, 0), null], [fusion(Array.from({ length: 9 }, (_, i) => new THREE.ConeGeometry(0.011, 0.1, 4).translate(0, 0.05, 0).rotateX(0.16 + (i % 3) * 0.2).rotateY(i * 0.7).translate(0, 0.135, 0))), '#4d7a3d']], l: 0.135, p: 0.135, tourne: true, lisse: 0.75, plat: true }),
  cone: () => ({ pieces: [[new THREE.ConeGeometry(0.02, 0.2, 12).rotateX(Math.PI / 2).translate(0, 0.02, 0.03), null], [new THREE.ConeGeometry(0.012, 0.06, 6).rotateX(Math.PI / 2).translate(0, 0.02, -0.1), '#4f8a35']], l: 0.044, p: 0.24, h: 0.034, vrac: true, lisse: 0.6 }),
  tiges: () => ({ pieces: [[fusion(Array.from({ length: 9 }, (_, i) => new THREE.CapsuleGeometry(0.0075, 0.3, 3, 7).rotateX(Math.PI / 2).rotateY((i % 3 - 1) * 0.05).translate((i % 5 - 2) * 0.017, 0.01 + Math.floor(i / 5) * 0.014, 0))), null]], l: 0.1, p: 0.36, h: 0.03, vrac: true, lisse: 0.55 }),
  banane: () => ({ pieces: [[mainDeBananes(), null], [boite(0.014, 0.018, 0.075).translate(-0.079, 0.026, 0), '#a08c35']], l: 0.195, p: 0.17, h: 0.07, vrac: true, lisse: 0.5 }),
  bocal: () => ({ pieces: [[fusion([cyl(0.042, 0.042, 0.09, 0.047), cyl(0.037, 0.042, 0.01, 0.097), cyl(0.042, 0.038, 0.004, 0.002)]), null], [cyl(0.04, 0.04, 0.02, 0.112), '#f0ece0'], [ceinture(0.0428, 0.058, 0.047), 'etiquette']], l: 0.094, p: 0.094, lisse: 0.18, ratio: [2.3 * 0.043, 0.058, 0.6] }),
  bouteille: () => ({ pieces: [[fusion([cyl(0.034, 0.034, 0.15, 0.075), cyl(0.013, 0.034, 0.04, 0.17), cyl(0.012, 0.013, 0.05, 0.215)]), null], [cyl(0.0145, 0.0145, 0.024, 0.236), '#e9e4d6'], [ceinture(0.0348, 0.075, 0.08), 'etiquette']], l: 0.08, p: 0.08, lisse: 0.12, ratio: [2.3 * 0.035, 0.075, 0.6] }),
  boite: () => ({ pieces: [[boite(0.12, 0.2, 0.065), null], [new THREE.PlaneGeometry(0.119, 0.199).translate(0, 0.1, 0.0332), 'etiquette']], l: 0.128, p: 0.075, lisse: 0.55, ratio: [0.12, 0.2] }),
  barquette: () => ({ pieces: [[fusion([boite(0.2, 0.012, 0.13), boite(0.2, 0.03, 0.006).translate(0, 0, 0.062), boite(0.2, 0.03, 0.006).translate(0, 0, -0.062), boite(0.006, 0.03, 0.13).translate(0.097, 0, 0), boite(0.006, 0.03, 0.13).translate(-0.097, 0, 0)]), '#f4f5f3'], [new THREE.CapsuleGeometry(0.04, 0.085, 5, 14).rotateZ(Math.PI / 2).scale(1, 0.55, 1.15).translate(-0.004, 0.028, 0), null], [new THREE.PlaneGeometry(0.066, 0.05).rotateX(-1.35).translate(0.055, 0.053, 0.022), 'etiquette']], l: 0.212, p: 0.14, h: 0.052, vrac: true, lisse: 0.3, ratio: [0.066, 0.05] }),
  part: () => ({ pieces: [[part(), null]], l: 0.22, p: 0.14, h: 0.092, vrac: true, lisse: 0.6 }),
  oeufs: () => ({ pieces: [[boite(0.2, 0.04, 0.12), '#7f8f94'], [fusion([-0.066, 0, 0.066].flatMap(x => [-0.03, 0.03].map(z => boule(0.024, 1, 1.28, 1, 12).translate(x, 0.022, z)))), null]], l: 0.215, p: 0.14, lisse: 0.6 }),
  pain: () => ({ pieces: [[new THREE.SphereGeometry(0.09, 22, 12, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 1, 0.82), null], [fusion([-0.05, 0, 0.05].map(x => new THREE.TorusGeometry(0.07, 0.004, 5, 14, 1.5).rotateZ(0.82).rotateY(Math.PI / 2 + 0.35).scale(1, 1.12, 1).translate(x, 0.006, 0))), '#e8cfa0']], l: 0.245, p: 0.165, lisse: 0.85 }),
};

export const TEXTE = '"Archivo Variable", Helvetica, Arial, sans-serif', ETROIT = '"Archivo Narrow", "Archivo Variable", Arial, sans-serif';
export function toile(l, h, dessiner) {
  const c = document.createElement('canvas'); c.width = l; c.height = h;
  dessiner(c.getContext('2d'), l, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16;
  return t;
}
export function ajuster(x, texte, max, taille, graisse = 700, police = ETROIT) {
  do x.font = graisse + ' ' + taille + 'px ' + police; while (x.measureText(texte).width > max && (taille -= 2) > 8);
  return taille;
}

const clair = c => { const k = new THREE.Color(c).getRGB({}, THREE.SRGBColorSpace); return k.r * 0.3 + k.g * 0.59 + k.b * 0.11 > 0.6; };
const nuance = (c, f) => '#' + new THREE.Color(c).lerp(new THREE.Color(f > 0 ? '#ffffff' : '#000000'), Math.abs(f)).getHexString();
/** Emballage sans marque : quatre gabarits, tirés de l'identifiant pour rester stables. */
export function emballage(p, [rl, rh, utile = 0.86]) {
  const H = 320, W = Math.round(H * rl / rh), g = [...p.id].reduce((s, c) => (s * 31 + c.charCodeAt(0)) >>> 0, 7) % 4;
  return toile(W, H, x => {
    const fond = p.couleur, creme = '#f8f3e6', encre = '#1d1b19';
    const mots = p.nom.replace(/ (en|de|d'|du|des|à|au|aux) .*/, '').split(' '), nom = (y0, y1, coul) => {
      const pas = Math.min((y1 - y0) / mots.length, 74); x.fillStyle = coul; x.textAlign = 'center'; x.textBaseline = 'middle';
      mots.forEach((m, i) => { ajuster(x, m, W * utile, Math.min(pas * 0.98, 70)); x.fillText(m, W / 2, (y0 + y1) / 2 + (i - (mots.length - 1) / 2) * pas); });
    };
    const surFond = clair(fond) ? encre : '#fff';
    if (g === 0) { x.fillStyle = fond; x.fillRect(0, 0, W, H); x.fillStyle = creme; x.fillRect(0, H * 0.3, W, H * 0.42); nom(H * 0.3, H * 0.72, encre); }
    if (g === 1) { x.fillStyle = creme; x.fillRect(0, 0, W, H); x.fillStyle = fond; x.beginPath(); x.arc(W / 2, H * 0.98, W * 0.62, 0, 7); x.fill(); nom(H * 0.06, H * 0.5, encre); }
    if (g === 2) { x.fillStyle = fond; x.fillRect(0, 0, W, H); x.fillStyle = nuance(fond, clair(fond) ? -0.35 : 0.3); for (let i = 0; i < 4; i++) x.fillRect(0, H * (0.68 + i * 0.075), W, H * 0.035); nom(H * 0.08, H * 0.6, surFond); }
    if (g === 3) { x.fillStyle = nuance(fond, clair(fond) ? -0.5 : -0.2); x.fillRect(0, 0, W, H); x.fillStyle = fond; x.fillRect(0, H * 0.62, W, H * 0.38); nom(H * 0.06, H * 0.6, '#fff'); }
  });
}
