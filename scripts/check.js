import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { ALLEES, LIGNE, calculerLigne, calculerEnsemble, calculerEventail, ligneVersKm, kmVersLigne, calculerPlan, parNiveau, distanceKm, kmVersMetres, metresVersKm } from '../src/plan.js';
const produits = JSON.parse(readFileSync(new URL('../src/produits.json', import.meta.url)));
const ids = new Map(produits.map(p => [p.id, p]));
assert.equal(ids.size, produits.length, 'identifiants uniques');
for (const p of produits) {
  assert.match(p.niveauSante, /^[A-E]$/);
  if (p.paire) assert.equal(ids.get(p.paire).paire, p.id, p.id);
  if (p.alternative) assert.ok(ids.has(p.alternative), p.id);
}
assert.ok(Math.abs(distanceKm({ lat: 48.857, lon: 2.352 }) - 411) < 10, 'Genève-Paris');
assert.ok(Math.abs(metresVersKm(kmVersMetres(9500)) - 9500) < 1e-6);
const { meubles, infos } = calculerPlan(produits);
for (const p of produits) assert.ok(ALLEES.some(a => a.nom === p.categorie), p.id + ' : allée inconnue');
assert.equal(meubles.flatMap(m => m.produits).length, produits.length, 'chaque produit est placé une fois');
for (const m of meubles) for (const p of m.produits) assert.ok(Math.abs(infos.get(p.id).r - m.r) < 1.2, p.id + ' : trop loin de sa distance');
// Rectangles orientés : aucun chevauchement (axes séparateurs)
const coins = (m, p) => [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a,b]) => {
  const u = a*m.largeur/2, v = b*.27; return [p.x+u*Math.cos(p.rot)+v*Math.sin(p.rot), p.z-u*Math.sin(p.rot)+v*Math.cos(p.rot)];
});
const separes = (A, B) => [A, B].some(P => [0,1].some(i => {
  const n = [P[i+1][1]-P[i][1], P[i][0]-P[i+1][0]], pr = Q => Q.map(q => q[0]*n[0]+q[1]*n[1]);
  const a = pr(A), b = pr(B); return Math.max(...a) < Math.min(...b) || Math.max(...b) < Math.min(...a);
}));
for (let i = 0; i < meubles.length; i++) for (let j = 0; j < i; j++) {
  const [a, b] = [meubles[i], meubles[j]];
  assert.ok(separes(coins(a, a), coins(b, b)), a.produits[0].id + ' / ' + b.produits[0].id);
}
for (const m of meubles) console.log(ALLEES[m.allee].nom.slice(0, 18).padEnd(19), m.r.toFixed(1).padStart(5) + ' m', 'largeur ' + m.largeur.toFixed(1), m.produits.length + ' produits, ' + parNiveau(m) + ' de front');
console.log('écart max à la distance exacte : ' + Math.max(...meubles.flatMap(m => m.produits.map(p => Math.abs(infos.get(p.id).r - m.r)))).toFixed(2) + ' m');
const suite = meubles.flatMap(m => meubles.filter(o => o !== m && o.allee === m.allee && o.cote === m.cote && o.r >= m.r).map(o => o.r - m.r));
console.log('passage minimal entre meubles : ' + (Math.min(...suite) - 0.5).toFixed(2) + ' m');
console.log(produits.length + ' produits, ' + produits.filter(p => p.source === 'off').length + ' sourcés, ' + produits.filter(p => p.paire).length / 2 + ' paires');
// Plan à l'échelle
assert.equal(LIGNE.pas * LIGNE.kmParMetre, LIGNE.kmParPas, '1 pas = 20 km');
assert.ok(Math.abs(ligneVersKm(kmVersLigne(9500)) - 9500) < 1e-6);
for (const [nom, calculer] of [['avec catégories', calculerLigne], ['ensemble', calculerEnsemble], ['éventail', calculerEventail]]) {
  const droit = calculer(produits);
  assert.equal(new Set(droit.meubles.flatMap(m => m.produits)).size, produits.length, nom + ' : chaque produit est placé');
  assert.equal(droit.meubles.flatMap(m => m.produits).length, produits.length, nom + ' : une seule fois');
  for (let i = 0; i < droit.meubles.length; i++) for (let j = 0; j < i; j++) {
    const [a, b] = [droit.meubles[i], droit.meubles[j]];
    assert.ok(separes(coins(a, a), coins(b, b)), nom + ' : ' + a.produits[0].id + ' / ' + b.produits[0].id);
  }
  const ecart = Math.max(...droit.meubles.flatMap(m => m.produits.map(p => Math.abs(droit.infos.get(p.id).r - m.r))));
  console.log(nom + ' : ' + droit.meubles.length + ' meubles, écart max ' + ecart.toFixed(2) + ' m');
  assert.ok(ecart < 2 * LIGNE.pas, nom + ' : un meuble à plus de 1,6 m de sa distance');
}
console.log('OK');
