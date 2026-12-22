// Recherche de chemin sur une grille, sans Three.js.
const PAS = 0.35;
/** bloque(x, z) dit si l'on peut se tenir là. Seules les cases atteignables depuis l'entrée comptent. */
export function creerGrille(bloque, { x0, x1, z0, z1 }) {
  const nx = Math.ceil((x1 - x0) / PAS), nz = Math.ceil((z1 - z0) / PAS), ok = new Uint8Array(nx * nz);
  const cx = k => x0 + (k % nx + 0.5) * PAS, cz = k => z0 + (Math.floor(k / nx) + 0.5) * PAS;
  const caseDe = (x, z) => Math.min(nz - 1, Math.max(0, Math.floor((z - z0) / PAS))) * nx + Math.min(nx - 1, Math.max(0, Math.floor((x - x0) / PAS)));
  const pile = [caseDe(0, 0)], vu = new Uint8Array(nx * nz); vu[pile[0]] = 1;
  while (pile.length) {
    const k = pile.pop(); if (bloque(cx(k), cz(k))) continue;
    ok[k] = 1; const i = k % nx;
    for (const v of [i ? k - 1 : -1, i < nx - 1 ? k + 1 : -1, k - nx, k + nx]) if (v >= 0 && v < ok.length && !vu[v]) { vu[v] = 1; pile.push(v); }
  }
  const proche = (x, z) => {
    const c = caseDe(x, z); if (ok[c]) return c;
    let mieux = -1, d = Infinity; const i0 = c % nx, j0 = Math.floor(c / nx);
    for (let r = 1; r < 14; r++) for (let j = j0 - r; j <= j0 + r; j++) for (let i = i0 - r; i <= i0 + r; i++) {
      if (i < 0 || j < 0 || i >= nx || j >= nz) continue;
      const k = j * nx + i; if (!ok[k]) continue;
      const e = Math.hypot(cx(k) - x, cz(k) - z); if (e < d) { d = e; mieux = k; }
    }
    return mieux;
  };
  const droit = (a, b) => {
    const n = Math.ceil(Math.hypot(b.x - a.x, b.z - a.z) / 0.15);
    for (let i = 1; i < n; i++) if (!ok[caseDe(a.x + (b.x - a.x) * i / n, a.z + (b.z - a.z) * i / n)]) return false;
    return true;
  };
  /** Points {x, z} du départ à l'arrivée, ou null. */
  return function chemin(de, vers) {
    const s = proche(de.x, de.z), t = proche(vers.x, vers.z); if (s < 0 || t < 0) return null;
    const g = new Float32Array(ok.length).fill(Infinity), d = new Int32Array(ok.length).fill(-1), tas = [[0, s]]; g[s] = 0;
    const h = k => { const a = Math.abs(k % nx - t % nx), b = Math.abs(Math.floor(k / nx) - Math.floor(t / nx)); return Math.max(a, b) + 0.41421 * Math.min(a, b); };
    const monter = e => { let i = tas.push(e) - 1; while (i) { const p = (i - 1) >> 1; if (tas[p][0] <= e[0]) break; tas[i] = tas[p]; i = p; } tas[i] = e; };
    const sortir = () => { const r = tas[0], e = tas.pop(); if (tas.length) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= tas.length) break; if (c + 1 < tas.length && tas[c + 1][0] < tas[c][0]) c++; if (tas[c][0] >= e[0]) break; tas[i] = tas[c]; i = c; } tas[i] = e; } return r; };
    while (tas.length) {
      const [f, k] = sortir(); if (k === t) break; if (f > g[k] + h(k) + 1e-3) continue;
      const i = k % nx, j = Math.floor(k / nx);
      for (let a = -1; a <= 1; a++) for (let b = -1; b <= 1; b++) {
        if (!a && !b || i + a < 0 || i + a >= nx || j + b < 0 || j + b >= nz) continue;
        const v = k + b * nx + a; if (!ok[v] || a && b && (!ok[k + a] || !ok[k + b * nx])) continue;
        const c = g[k] + (a && b ? 1.41421 : 1); if (c < g[v] - 1e-4) { g[v] = c; d[v] = k; monter([c + h(v), v]); }
      }
    }
    if (s !== t && d[t] < 0) return null;
    const pts = []; for (let k = t; k >= 0; k = d[k]) pts.push({ x: cx(k), z: cz(k) });
    pts.reverse(); pts[0] = { x: de.x, z: de.z };
    const net = [pts[0]]; let i = 0;
    while (i < pts.length - 1) { let j = pts.length - 1; while (j > i + 1 && !droit(pts[i], pts[j])) j--; net.push(pts[j]); i = j; }
    return net;
  };
}
