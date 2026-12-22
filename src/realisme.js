// Rendu réaliste, chargé seulement à la demande (?rendu=realiste).
import * as THREE from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { Pass, FullScreenQuad } from 'three/addons/postprocessing/Pass.js';

// ---------- Matières ----------
const BRUIT = `
varying vec3 vObj;
float hacher(vec3 p) { p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float bruit(vec3 x) { vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f);
  return mix(mix(mix(hacher(i), hacher(i + vec3(1,0,0)), f.x), mix(hacher(i + vec3(0,1,0)), hacher(i + vec3(1,1,0)), f.x), f.y),
    mix(mix(hacher(i + vec3(0,0,1)), hacher(i + vec3(1,0,1)), f.x), mix(hacher(i + vec3(0,1,1)), hacher(i + vec3(1,1,1)), f.x), f.y), f.z); }
`;
/** Peau, croûte ou feuille : la teinte, le brillant et le relief varient d'un produit à l'autre. */
function irregulier(m) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;\n#ifdef USE_INSTANCING\nvObj += instanceMatrix[3].xyz * 7.;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + BRUIT)
      .replace('#include <color_fragment>', `#include <color_fragment>
        float net = 1. - smoothstep(.15, .9, length(fwidth(vObj)) * 160.);
        float large = bruit(vObj * 32.), fin = mix(.5, bruit(vObj * 210.), net);
        diffuseColor.rgb *= .8 + .28 * large + .16 * fin;
        diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.1, .97, .78), large * .5);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (fin - .5) * .35, .08, 1.);')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), r1 = cross(py, normal), r2 = cross(normal, px);
          float h = (fin * .0011 + large * .0022) * net, det = dot(px, r1);
          normal = normalize(abs(det) * normal - sign(det) * (dFdx(h) * r1 + dFdy(h) * r2)); }`);
  };
  m.customProgramCacheKey = () => 'irregulier';
  return m;
}
export function matiere(couleur, lisse, naturel) {
  const verni = lisse < 0.4;
  const m = new THREE.MeshPhysicalMaterial({ color: couleur, roughness: naturel ? Math.max(0.42, lisse) : lisse, clearcoat: verni ? (naturel ? 0.35 : 1) : 0, clearcoatRoughness: naturel ? 0.3 : 0.06 });
  return naturel ? irregulier(m) : m;
}

// ---------- Sol ciré ----------
const MIROIR = {
  name: 'SolCire',
  uniforms: { color: { value: null }, tDiffuse: { value: null }, textureMatrix: { value: null }, pixel: { value: new THREE.Vector2(0.001, 0.001) } },
  vertexShader: 'uniform mat4 textureMatrix; varying vec4 vUv4; varying float vLoin; void main() { vUv4 = textureMatrix * vec4(position, 1.); vec4 p = modelViewMatrix * vec4(position, 1.); vLoin = -p.z; gl_Position = projectionMatrix * p; }',
  fragmentShader: `uniform sampler2D tDiffuse; uniform vec2 pixel; varying vec4 vUv4; varying float vLoin;
    void main() { vec2 uv = vUv4.xy / vUv4.w; vec3 c = vec3(0.); float n = 0.;
      float tourne = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))) * 6.2832, flou = 18. / (1. + vLoin * .16);
      for (int i = 0; i < 32; i++) { float f = float(i) + .5, r = sqrt(f / 32.) * flou, a = f * 2.39996 + tourne; c += min(texture2D(tDiffuse, uv + vec2(cos(a) * .55, sin(a) * 1.5) * r * pixel).rgb, vec3(3.)); n += 1.; }
      gl_FragColor = vec4(c / n, 1.); }`,
};

// ---------- Occlusion ambiante, calculée depuis la profondeur ----------
const PLEIN = 'varying vec2 vUv; void main() { vUv = uv; gl_Position = vec4(position.xy, 0., 1.); }';
class ScenePass extends Pass {
  constructor(scene, camera) {
    super(); this.scene = scene; this.camera = camera;
    this.cible = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) });
    this.creux = new THREE.WebGLRenderTarget(4, 4, { type: THREE.UnsignedByteType, depthBuffer: false });
    const commun = { tDepth: { value: this.cible.depthTexture }, inverse: { value: camera.projectionMatrixInverse }, taille: { value: new THREE.Vector2() } };
    const position = 'uniform sampler2D tDepth; uniform mat4 inverse; uniform vec2 taille; varying vec2 vUv; vec3 pos(vec2 uv) { vec4 p = inverse * vec4(vec3(uv, texture2D(tDepth, uv).x) * 2. - 1., 1.); return p.xyz / p.w; }';
    this.ao = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...commun, echelle: { value: 1 } }, vertexShader: PLEIN, depthTest: false, depthWrite: false, fragmentShader: position + `
      uniform float echelle;
      void main() {
        vec3 p = pos(vUv); if (-p.z > 60.) { gl_FragColor = vec4(1.); return; }
        vec2 e = 1. / taille; vec3 d = pos(vUv + vec2(e.x, 0.)) - p, g = p - pos(vUv - vec2(e.x, 0.)), h = pos(vUv + vec2(0., e.y)) - p, b = p - pos(vUv - vec2(0., e.y));
        vec3 n = normalize(cross(abs(d.z) < abs(g.z) ? d : g, abs(h.z) < abs(b.z) ? h : b));
        ivec2 k = ivec2(gl_FragCoord.xy) & 3; // motif 4 x 4, effacé exactement par le flou 4 x 4
        float tourne = float((((k.x ^ k.y) & 1) << 3) | ((k.y & 1) << 2) | ((k.x ^ k.y) & 2) | ((k.y & 2) >> 1)) / 16. * 6.2832, somme = 0.;
        const float RAYON = .3; float ecran = min(RAYON * echelle / -p.z, .22);
        for (int i = 0; i < 18; i++) {
          float f = (float(i) + .5) / 18., a = f * 6.2832 * 7. + tourne;
          vec3 v = pos(vUv + vec2(cos(a) * taille.y / taille.x, sin(a)) * f * ecran) - p; float vv = dot(v, v), vn = dot(v, n);
          float q = max(RAYON * RAYON - vv, 0.); somme += q * q * q * max((vn - .004 + p.z * .0009) / (vv + .0008), 0.);
        }
        float r2 = RAYON * RAYON, o = clamp(1. - somme * 5. / (r2 * r2 * r2 * 18.) * RAYON * .42, 0., 1.);
        gl_FragColor = vec4(mix(o, 1., smoothstep(25., 60., -p.z)));
      }` }));
    this.fin = new FullScreenQuad(new THREE.ShaderMaterial({ uniforms: { ...commun, tScene: { value: this.cible.texture }, tCreux: { value: this.creux.texture } }, vertexShader: PLEIN, depthTest: false, depthWrite: false, fragmentShader: position + `
      uniform sampler2D tScene, tCreux;
      void main() {
        vec4 c = texture2D(tScene, vUv); float z = pos(vUv).z, s = 0., t = 0.;
        for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 uv = vUv + vec2(x, y) / taille; float k = .02 + exp(-abs(pos(uv).z - z) * 8. / (1. - z * .15)); s += texture2D(tCreux, uv).r * k; t += k; }
        float o = s / max(t, .001);
        // Les creux restent un peu colorés, comme dans la réalité
        gl_FragColor = vec4(c.rgb * mix(vec3(o), pow(vec3(o), vec3(.8, .9, 1.)), .6), 1.);
      }` }));
  }
  setSize(l, h) { this.cible.setSize(l, h); this.creux.setSize(l, h); this.ao.material.uniforms.taille.value.set(l, h); }
  render(renderer, ecrit) {
    this.ao.material.uniforms.echelle.value = this.camera.projectionMatrix.elements[5] / 2;
    renderer.setRenderTarget(this.cible); renderer.clear(); renderer.render(this.scene, this.camera);
    renderer.setRenderTarget(this.creux); this.ao.render(renderer);
    renderer.setRenderTarget(this.renderToScreen ? null : ecrit); this.fin.render(renderer);
  }
}

/** Branche les ombres, le sol, les néons et les effets. Renvoie de quoi dessiner et redimensionner. */
export function activer({ renderer, scene, camera, sol, neons, ciel, soleil, joueur, larg, long }) {
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  neons.material.color.setScalar(5);
  ciel.intensity = 0.8; ciel.groundColor.set('#a8a294');
  // Deux nappes de néons décalées : les ombres se croisent et s'adoucissent
  const nappe = new THREE.DirectionalLight('#f3f6ff', 0); scene.add(nappe);
  const lumieres = [[soleil, new THREE.Vector3(3.4, 10, 7.6), 2.1], [nappe, new THREE.Vector3(-5.6, 12, 2.4), 1.15]];
  const finesse = matchMedia('(pointer: coarse)').matches ? 2048 : 4096; // un téléphone a moins de mémoire
  for (const [l, , force] of lumieres) {
    l.intensity = force; l.castShadow = true; scene.add(l.target);
    l.shadow.mapSize.setScalar(finesse); l.shadow.radius = 2; l.shadow.bias = -0.0003; l.shadow.normalBias = 0.012;
    Object.assign(l.shadow.camera, { left: -15, right: 15, top: 15, bottom: -15, near: 1, far: 40 }); l.shadow.camera.updateProjectionMatrix();
  }
  scene.traverse(o => {
    if (!o.isMesh || Array.isArray(o.material) || !o.material.isMeshStandardMaterial) return;
    o.receiveShadow = true; o.castShadow = !o.material.transparent && !o.userData.enveloppe;
  });

  // Le sol laisse voir le reflet surtout en regardant au loin, comme un vrai carrelage ciré
  sol.material.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', 'diffuseColor.a = mix(.9, .3, pow(1. - saturate(dot(normal, normalize(vViewPosition))), 1.8));\n#include <opaque_fragment>'); };
  sol.material.color.set('#cfccc4'); sol.material.roughness = 0.62;
  const miroir = new Reflector(new THREE.PlaneGeometry(larg, long), { shader: MIROIR, textureWidth: 1024, textureHeight: 640, multisample: 2, clipBias: 0.001 });
  miroir.rotation.x = -Math.PI / 2; miroir.position.set(sol.position.x, -0.004, sol.position.z); scene.add(miroir);

  // Les reflets des bouteilles et des vernis montrent le magasin lui-même
  scene.updateMatrixWorld(); miroir.visible = false;
  const pmrem = new THREE.PMREMGenerator(renderer), env = pmrem.fromScene(scene, 0.01, 0.1, 120, { size: 256, position: new THREE.Vector3(0, 1.9, -3) }).texture;
  scene.environment = env; scene.environmentIntensity = 0.7; miroir.visible = true;

  const composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType }));
  composer.addPass(new ScenePass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(256, 256), 0.11, 0.5, 1.4));
  composer.addPass(new OutputPass());

  let ratio = Math.min(devicePixelRatio, 1.5), images = 0, temps = 0, ax = Infinity, az = Infinity;
  const taille = () => { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight);
    const l = Math.round(innerWidth * ratio * 0.6), h = Math.round(innerHeight * ratio * 0.6); miroir.getRenderTarget().setSize(l, h); miroir.material.uniforms.pixel.value.set(1 / l, 1 / h); };
  return {
    taille,
    rendre(dt) {
      // Les ombres suivent le visiteur par pas de 2 m : inutile de les recalculer à chaque image
      const x = Math.round((joueur.x - Math.sin(joueur.yaw) * 7) / 2) * 2, z = Math.round((joueur.z - Math.cos(joueur.yaw) * 7) / 2) * 2;
      if (x !== ax || z !== az) { ax = x; az = z; for (const [l, d] of lumieres) { l.target.position.set(x, 0, z); l.position.copy(d).multiplyScalar(1.5).add(l.target.position); l.target.updateMatrixWorld(); l.updateMatrixWorld(); } renderer.shadowMap.needsUpdate = true; }
      composer.render(dt);
      // Sur une machine lente, on baisse la définition plutôt que la fluidité
      temps += dt; if (++images === 45) { if (temps / images > 0.042 && ratio > 0.7) { ratio = Math.max(0.7, ratio * 0.8); taille(); } images = 0; temps = 0; }
    },
    get ratio() { return ratio; },
  };
}
