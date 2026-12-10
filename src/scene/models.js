// Low-poly cute models built from primitives. Everything faces +Z, feet at y=0.
import * as THREE from 'three';

const matCache = new Map();
export function mat(color) {
  if (!matCache.has(color)) {
    matCache.set(color, new THREE.MeshLambertMaterial({ color, flatShading: true }));
  }
  return matCache.get(color);
}

const geo = {
  ball0: new THREE.IcosahedronGeometry(1, 0),
  ball1: new THREE.IcosahedronGeometry(1, 1),
  cone4: new THREE.ConeGeometry(1, 1, 4),
  cone5: new THREE.ConeGeometry(1, 1, 5),
  cone6: new THREE.ConeGeometry(1, 1, 6),
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  cyl8: new THREE.CylinderGeometry(1, 1, 1, 8),
  box: new THREE.BoxGeometry(1, 1, 1),
  ring: new THREE.TorusGeometry(1, 0.28, 4, 10),
  smile: new THREE.TorusGeometry(1, 0.22, 3, 7, Math.PI), // half ring, opens up after rot
};

export function part(g, color, [x, y, z], [sx, sy, sz], rot) {
  const m = new THREE.Mesh(geo[g], mat(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  return m;
}

const INK = '#2d2433';
const BLUSH = '#ff9fb2';

const PALETTES = {
  cat:     { body: '#f7b977', light: '#fff1dc', ear: '#f7b977', inner: '#ffb3b3', stripe: '#e8955a' },
  dog:     { body: '#f0d2ad', light: '#fff8ee', ear: '#a9744f', inner: '#a9744f', stripe: '#b98258' },
  frog:    { body: '#93d77e', light: '#eafbcf', ear: '#93d77e', inner: '#93d77e', stripe: '#7cc266' },
  bunny:   { body: '#fdf4f1', light: '#ffffff', ear: '#fdf4f1', inner: '#ffbfcc', stripe: '#f2e2dc' },
  raccoon: { body: '#a3a1b0', light: '#efecf3', ear: '#6f6c7c', inner: '#3d3a46', stripe: '#3d3a46' },
};

export const ACCENTS = ['#ff8fab', '#7ec8e3', '#ffd166', '#9be08f', '#c3a6ff'];
const DEFAULT_ACCENT = { cat: '#ff8fab', dog: '#7ec8e3', frog: '#ffd166', bunny: '#c3a6ff' };

// Cute eye: dark bead + white sparkle.
function eye(head, x, y, z, s = 1, lo = false) {
  head.add(part(lo ? 'ball0' : 'ball1', INK, [x, y, z], [0.085 * s, 0.11 * s, 0.06 * s]));
  head.add(part('ball0', '#ffffff', [x + 0.03 * s, y + 0.04 * s, z + 0.045 * s], [0.03 * s, 0.03 * s, 0.02 * s]));
}

// Returns { root, body, head, feet:[l,r], kind } so the game can animate parts.
// opts.accent: scarf/bow color for telling players apart.
export function makeAnimal(kind, opts = {}) {
  const p = PALETTES[kind];
  const isR = kind === 'raccoon', isFrog = kind === 'frog';
  const accent = opts.accent || DEFAULT_ACCENT[kind];
  const root = new THREE.Group();
  const body = new THREE.Group();   // bobs while walking
  root.add(body);

  // small round torso + belly
  body.add(part('ball1', p.body, [0, 0.52, 0], [0.42, 0.42, 0.38]));
  body.add(part('ball1', p.light, [0, 0.48, 0.18], [0.29, 0.3, 0.24]));

  // big chibi head
  const head = new THREE.Group();
  head.position.y = 1.2;
  body.add(head);
  const hw = isFrog ? 0.74 : 0.62;
  head.add(part('ball1', p.body, [0, 0, 0], [hw, isFrog ? 0.5 : 0.56, 0.55]));

  if (isFrog) {
    // big eye bumps on top
    for (const s of [-1, 1]) {
      head.add(part('ball1', p.body, [0.34 * s, 0.38, 0.06], [0.24, 0.22, 0.22]));
      head.add(part('ball1', '#ffffff', [0.34 * s, 0.4, 0.2], [0.16, 0.16, 0.1]));
      eye(head, 0.34 * s, 0.4, 0.28, 1.05);
    }
    // wide smile
    head.add(part('ball1', p.light, [0, -0.3, 0.16], [0.5, 0.17, 0.32])); // chin
    head.add(part('smile', INK, [0, -0.06, 0.53], [0.3, 0.15, 0.1], [Math.PI, 0, 0]));
  } else {
    // muzzle
    head.add(part('ball1', p.light, [0, -0.17, 0.42], [0.27, 0.18, 0.16]));
    if (!isR) { eye(head, -0.23, 0.04, 0.5); eye(head, 0.23, 0.04, 0.5); }
    head.add(part('ball0', isR ? INK : '#6b3f3f', [0, -0.08, 0.58], [0.065, 0.05, 0.05])); // nose
    // little mouth (or a sneaky grin)
    if (isR) head.add(part('smile', INK, [0.03, -0.21, 0.56], [0.11, 0.06, 0.05], [Math.PI, 0, -0.25]));
    else head.add(part('smile', INK, [0, -0.19, 0.57], [0.06, 0.045, 0.04], [Math.PI, 0, 0]));
  }
  // blush
  head.add(part('ball0', BLUSH, [-0.4, -0.12, 0.36], [0.11, 0.06, 0.05]));
  head.add(part('ball0', BLUSH, [0.4, -0.12, 0.36], [0.11, 0.06, 0.05]));

  // ears
  if (kind === 'cat' || isR) {
    for (const s of [-1, 1]) {
      head.add(part('cone4', p.ear, [0.34 * s, 0.52, 0], [0.2, 0.36, 0.15], [0, Math.PI / 4, -0.32 * s]));
      head.add(part('cone4', p.inner, [0.33 * s, 0.5, 0.07], [0.1, 0.22, 0.06], [0, Math.PI / 4, -0.32 * s]));
    }
    if (kind === 'cat') { // little forehead stripes, flat on the head
      for (const [x, rz] of [[-0.13, 0.25], [0, 0], [0.13, -0.25]]) {
        head.add(part('box', p.stripe, [x, 0.4, 0.37], [0.045, 0.13, 0.03], [-0.85, 0, rz]));
      }
    }
  } else if (kind === 'dog') {
    for (const s of [-1, 1]) {
      head.add(part('ball1', p.ear, [0.6 * s, -0.04, -0.02], [0.15, 0.36, 0.24], [0, 0, 0.28 * s]));
    }
    head.add(part('ball1', p.stripe, [0.27, 0.25, 0.4], [0.2, 0.16, 0.07], [-0.4, 0.45, 0])); // eye spot
    body.add(part('ball1', p.stripe, [-0.2, 0.68, -0.22], [0.18, 0.15, 0.15]));             // back spot
  } else if (kind === 'bunny') {
    for (const s of [-1, 1]) {
      const ear = new THREE.Group();
      ear.position.set(0.2 * s, 0.45, -0.04);
      ear.rotation.set(-0.12, 0, -0.14 * s);
      ear.add(part('ball1', p.ear, [0, 0.4, 0], [0.13, 0.44, 0.09]));
      ear.add(part('ball1', p.inner, [0, 0.4, 0.05], [0.075, 0.33, 0.05]));
      head.add(ear);
    }
  }

  // raccoon mask
  if (isR) {
    for (const s of [-1, 1]) head.add(part('ball1', '#3d3a46', [0.22 * s, 0.05, 0.42], [0.21, 0.14, 0.14], [0, 0, 0.18 * s]));
    head.add(part('ball1', p.light, [0, 0.27, 0.42], [0.2, 0.08, 0.1])); // brow stripe
    // re-add eyes on top of the mask
    eye(head, -0.23, 0.05, 0.54, 1, true);
    eye(head, 0.23, 0.05, 0.54, 1, true);
    // sneaky slanted brows
    for (const s of [-1, 1]) head.add(part('box', INK, [0.22 * s, 0.22, 0.5], [0.18, 0.04, 0.04], [-0.3, 0, 0.35 * s]));
  }

  // tails
  if (kind === 'cat') { // curled tail: chain of beads curving up
    for (let i = 0; i < 6; i++) {
      const a = i / 5;
      body.add(part('ball0', i === 5 ? p.light : p.body,
        [0.12 * Math.sin(a * 3), 0.35 + a * 0.75, -0.4 - Math.sin(a * 2.4) * 0.28], [0.1, 0.1, 0.1]));
    }
  }
  if (kind === 'dog') body.add(part('ball1', p.ear, [0, 0.7, -0.4], [0.09, 0.22, 0.09], [-0.7, 0, 0]));
  if (kind === 'bunny') body.add(part('ball1', '#ffffff', [0, 0.42, -0.4], [0.17, 0.17, 0.17]));
  if (isR) {
    for (let i = 0; i < 5; i++) {
      body.add(part('ball0', i % 2 ? '#3d3a46' : p.body,
        [0, 0.36 + i * 0.13, -0.42 - i * 0.12], [0.19 - i * 0.012, 0.15, 0.17], [-0.6, 0, 0]));
    }
  }

  // arms
  for (const s of [-1, 1]) body.add(part('ball1', p.body, [0.38 * s, 0.52, 0.1], [0.11, 0.18, 0.11], [0, 0, 0.5 * s]));

  // accessory: scarf (players only)
  if (!isR && opts.accessory !== false) {
    body.add(part('ring', accent, [0, 0.86, 0], [0.36, 0.36, 0.5], [Math.PI / 2, 0, 0]));
    body.add(part('box', accent, [0.16, 0.7, 0.3], [0.13, 0.26, 0.05], [0.2, 0, 0.25]));
    if (kind === 'bunny') { // tiny bow on head
      const by = 0.46, bx = 0;
      head.add(part('cone4', accent, [bx - 0.1, by, 0.12], [0.08, 0.14, 0.06], [0, 0, Math.PI / 2]));
      head.add(part('cone4', accent, [bx + 0.1, by, 0.12], [0.08, 0.14, 0.06], [0, 0, -Math.PI / 2]));
      head.add(part('ball0', accent, [bx, by, 0.13], [0.05, 0.05, 0.05]));
    }
  }

  // feet (animated separately)
  const feet = [-1, 1].map((s) => {
    const f = part('ball1', isFrog ? '#7cc266' : isR ? '#5b5866' : p.light, [0.18 * s, 0.09, 0.08], [0.14, 0.09, 0.19]);
    root.add(f);
    return f;
  });

  // soft blob shadow helps readability on phones
  const shadow = new THREE.Mesh(
    new THREE.CircleGeometry(0.55, 10),
    new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.02;
  root.add(shadow);

  return { root, body, head, feet, kind };
}

// Raccoon variants: 'cub' (normal), 'quick' (backpack, fast), 'chubby' (tanky), 'boss'
export function makeRaccoon(variant = 'cub') {
  const a = makeAnimal('raccoon');
  const s = RACCOON_SCALE[variant];
  a.root.scale.setScalar(s);
  if (variant === 'chubby') {
    a.body.scale.set(1.3, 1.05, 1.25);
    a.body.add(part('ball1', '#efecf3', [0, 0.45, 0.22], [0.34, 0.32, 0.22])); // big round tummy
  }
  if (variant === 'quick') {
    a.body.add(part('box', '#f28b82', [0, 0.62, -0.38], [0.42, 0.44, 0.24]));      // backpack
    a.body.add(part('box', '#ffd166', [0, 0.52, -0.51], [0.28, 0.16, 0.04]));      // pocket
    for (const s2 of [-1, 1]) a.body.add(part('box', '#c8645c', [0.17 * s2, 0.66, 0.2], [0.05, 0.42, 0.42], [0.2, 0, 0]));
    a.head.add(part('cyl6', '#f28b82', [0, 0.3, 0.05], [0.6, 0.08, 0.56], [-0.15, 0, 0])); // headband
  }
  if (variant === 'boss') {
    a.body.add(part('ball1', '#d9b88f', [0.1, 0.95, -0.55], [0.5, 0.55, 0.42]));   // loot sack
    a.body.add(part('cone5', '#c9a57a', [0.1, 1.5, -0.55], [0.14, 0.2, 0.14]));     // sack knot
    a.body.add(part('ball0', '#ffd24a', [-0.1, 1.05, -0.24], [0.08, 0.08, 0.04]));  // coin peeking out
    a.head.add(part('cyl6', '#ffd24a', [0, 0.6, 0], [0.32, 0.16, 0.32]));          // crown
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      a.head.add(part('cone4', '#ffd24a', [Math.cos(ang) * 0.26, 0.76, Math.sin(ang) * 0.26], [0.07, 0.18, 0.07]));
    }
    a.head.add(part('ball0', '#ff6f91', [0, 0.62, 0.32], [0.06, 0.06, 0.04]));      // jewel
  }
  a.variant = variant;
  return a;
}

// Walk animation: t = time, moving = 0..1
export function animateWalk(a, t, moving) {
  const k = moving;
  a.body.position.y = Math.abs(Math.sin(t * 11)) * 0.12 * k + Math.sin(t * 2.5) * 0.015 * (1 - k);
  a.body.rotation.z = Math.sin(t * 11) * 0.08 * k;
  a.feet[0].position.z = 0.08 + Math.sin(t * 11) * 0.18 * k;
  a.feet[1].position.z = 0.08 - Math.sin(t * 11) * 0.18 * k;
  a.head.rotation.x = Math.sin(t * 2.2) * 0.04;
  a.head.rotation.z = Math.sin(t * 1.3) * 0.04 * (1 - k);
}

// Floating name label (canvas-texture sprite). Add to player.root; sits above the head.
export function makeNameTag(name, color = '#5b4636') {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 64;
  const g = c.getContext('2d');
  g.font = '800 34px Nunito, "Baloo 2", system-ui, sans-serif';
  const w = Math.min(244, g.measureText(name).width + 36);
  const x = (256 - w) / 2;
  g.fillStyle = 'rgba(255,250,240,0.95)';
  g.beginPath(); g.roundRect(x, 8, w, 48, 24); g.fill();
  g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(name, 128, 33, 220);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: false, transparent: true }));
  s.scale.set(2, 0.5, 1);
  s.position.y = 2.55;
  s.renderOrder = 10;
  return s;
}

// ---- Baking: merge a model into ONE mesh with vertex colors (cheap to draw in crowds) ----
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const bakedMat = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
export const flashMat = new THREE.MeshLambertMaterial({ color: '#ffffff', emissive: '#ffe8f0', emissiveIntensity: 0.7, flatShading: true });
const shadowGeo = new THREE.CircleGeometry(0.55, 10).rotateX(-Math.PI / 2);
const shadowMat = new THREE.MeshBasicMaterial({ color: '#000000', transparent: true, opacity: 0.18, depthWrite: false });

function bake(group) {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const geos = [];
  group.traverse((m) => {
    if (!m.isMesh || m.material.transparent) return;
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone();
    g.applyMatrix4(new THREE.Matrix4().multiplyMatrices(inv, m.matrixWorld));
    const c = m.material.color, n = g.attributes.position.count, arr = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { arr[i * 3] = c.r; arr[i * 3 + 1] = c.g; arr[i * 3 + 2] = c.b; }
    g.setAttribute('color', new THREE.BufferAttribute(arr, 3));
    for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'color'].includes(k)) g.deleteAttribute(k);
    geos.push(g);
  });
  return mergeGeometries(geos);
}

const bakeCache = {};
const RACCOON_SCALE = { cub: 0.8, quick: 0.7, chubby: 1.05, boss: 2.1 };
export function makeRaccoonBaked(variant) {
  if (!bakeCache[variant]) {
    const a = makeRaccoon(variant);
    a.root.scale.setScalar(1);
    bakeCache[variant] = bake(a.root);
  }
  const root = new THREE.Group();
  const mesh = new THREE.Mesh(bakeCache[variant], bakedMat);
  mesh.castShadow = true;
  const shadow = new THREE.Mesh(shadowGeo, shadowMat);
  shadow.position.y = 0.02;
  root.add(mesh, shadow);
  root.scale.setScalar(RACCOON_SCALE[variant]);
  return { root, mesh };
}
