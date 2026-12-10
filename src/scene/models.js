// Low-poly cute models built from primitives. Everything faces +Z.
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
  cyl6: new THREE.CylinderGeometry(1, 1, 1, 6),
  box: new THREE.BoxGeometry(1, 1, 1),
};

export function part(g, color, [x, y, z], [sx, sy, sz], rot) {
  const m = new THREE.Mesh(geo[g], mat(color));
  m.position.set(x, y, z);
  m.scale.set(sx, sy, sz);
  if (rot) m.rotation.set(rot[0], rot[1], rot[2]);
  m.castShadow = true;
  return m;
}

const PALETTES = {
  cat:     { body: '#f6b26b', light: '#fff1dc', ear: '#f6b26b', inner: '#ffb3b3' },
  dog:     { body: '#e8c39e', light: '#fff6ea', ear: '#a9744f', inner: '#a9744f' },
  frog:    { body: '#8fd47a', light: '#e9f9c9', ear: '#8fd47a', inner: '#8fd47a' },
  bunny:   { body: '#fdf3f0', light: '#ffffff', ear: '#fdf3f0', inner: '#ffc2cf' },
  raccoon: { body: '#9a98a6', light: '#ece9f0', ear: '#6f6c7c', inner: '#3d3a46' },
};

// Returns { root, body, head, feet:[l,r], kind } so the game can animate parts.
export function makeAnimal(kind) {
  const p = PALETTES[kind];
  const root = new THREE.Group();
  const body = new THREE.Group();   // bobs while walking
  root.add(body);

  // torso + belly
  body.add(part('ball1', p.body, [0, 0.62, 0], [0.5, 0.48, 0.45]));
  body.add(part('ball1', p.light, [0, 0.58, 0.22], [0.34, 0.32, 0.26]));

  // big chibi head
  const head = new THREE.Group();
  head.position.y = 1.35;
  body.add(head);
  const hw = kind === 'frog' ? 0.78 : 0.62;
  head.add(part('ball1', p.body, [0, 0, 0], [hw, kind === 'frog' ? 0.5 : 0.56, 0.56]));
  // muzzle
  if (kind !== 'frog') head.add(part('ball1', p.light, [0, -0.14, 0.42], [0.3, 0.2, 0.18]));
  // eyes
  const eyeY = kind === 'frog' ? 0.42 : 0.06;
  const eyeZ = kind === 'frog' ? 0.3 : 0.5;
  if (kind === 'frog') {
    head.add(part('ball1', '#ffffff', [-0.32, 0.38, 0.12], [0.2, 0.2, 0.2]));
    head.add(part('ball1', '#ffffff', [0.32, 0.38, 0.12], [0.2, 0.2, 0.2]));
  }
  head.add(part('ball0', '#2d2433', [-0.22, eyeY, eyeZ], [0.08, 0.1, 0.06]));
  head.add(part('ball0', '#2d2433', [0.22, eyeY, eyeZ], [0.08, 0.1, 0.06]));
  // nose
  if (kind !== 'frog') head.add(part('ball0', '#5a3a3a', [0, -0.06, 0.6], [0.06, 0.05, 0.05]));
  // blush
  head.add(part('ball0', '#ff9fb2', [-0.38, -0.12, 0.38], [0.11, 0.06, 0.05]));
  head.add(part('ball0', '#ff9fb2', [0.38, -0.12, 0.38], [0.11, 0.06, 0.05]));

  // ears
  if (kind === 'cat' || kind === 'raccoon') {
    for (const s of [-1, 1]) {
      head.add(part('cone4', p.ear, [0.34 * s, 0.5, 0], [0.18, 0.34, 0.14], [0, Math.PI / 4, -0.35 * s]));
      head.add(part('cone4', p.inner, [0.33 * s, 0.47, 0.06], [0.09, 0.2, 0.06], [0, Math.PI / 4, -0.35 * s]));
    }
  } else if (kind === 'dog') {
    for (const s of [-1, 1]) {
      head.add(part('ball1', p.ear, [0.6 * s, -0.05, -0.02], [0.14, 0.34, 0.24], [0, 0, 0.25 * s]));
    }
  } else if (kind === 'bunny') {
    for (const s of [-1, 1]) {
      head.add(part('ball1', p.ear, [0.22 * s, 0.82, -0.05], [0.13, 0.42, 0.09], [0, 0, -0.12 * s]));
      head.add(part('ball1', p.inner, [0.22 * s, 0.82, 0.02], [0.07, 0.32, 0.04], [0, 0, -0.12 * s]));
    }
  }

  // raccoon mask
  if (kind === 'raccoon') {
    head.add(part('ball1', '#3d3a46', [0, 0.06, 0.38], [0.5, 0.15, 0.22]));
    head.add(part('ball0', '#ffffff', [-0.22, 0.08, 0.56], [0.05, 0.05, 0.03]));
    head.add(part('ball0', '#ffffff', [0.22, 0.08, 0.56], [0.05, 0.05, 0.03]));
  }

  // tails
  if (kind === 'cat') body.add(part('ball1', p.body, [0, 0.75, -0.5], [0.09, 0.4, 0.09], [-0.6, 0, 0]));
  if (kind === 'dog') body.add(part('ball1', p.ear, [0, 0.8, -0.45], [0.1, 0.22, 0.1], [-0.8, 0, 0]));
  if (kind === 'bunny') body.add(part('ball1', '#ffffff', [0, 0.5, -0.45], [0.16, 0.16, 0.16]));
  if (kind === 'raccoon') {
    for (let i = 0; i < 4; i++) {
      body.add(part('ball1', i % 2 ? '#3d3a46' : p.body,
        [0, 0.45 + i * 0.12, -0.5 - i * 0.14], [0.18, 0.15, 0.16], [-0.5, 0, 0]));
    }
  }

  // arms
  for (const s of [-1, 1]) body.add(part('ball1', p.body, [0.45 * s, 0.62, 0.12], [0.12, 0.2, 0.12], [0, 0, 0.5 * s]));

  // feet (animated separately)
  const feet = [-1, 1].map((s) => {
    const f = part('ball1', kind === 'frog' ? '#7cc266' : p.light, [0.2 * s, 0.1, 0.08], [0.15, 0.1, 0.2]);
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
  const s = { cub: 0.8, quick: 0.7, chubby: 1.05, boss: 2.1 }[variant];
  a.root.scale.setScalar(s);
  if (variant === 'chubby') a.body.scale.set(1.25, 1, 1.2);
  if (variant === 'quick') a.body.add(part('box', '#f28b82', [0, 0.75, -0.42], [0.42, 0.45, 0.22]));
  if (variant === 'boss') {
    a.body.add(part('ball0', '#d9b88f', [0, 1.0, -0.6], [0.55, 0.6, 0.45])); // loot sack
    a.head.add(part('cyl6', '#ffd24a', [0, 0.62, 0], [0.32, 0.18, 0.32]));    // crown
    for (let i = 0; i < 5; i++) {
      const ang = (i / 5) * Math.PI * 2;
      a.head.add(part('cone4', '#ffd24a', [Math.cos(ang) * 0.26, 0.8, Math.sin(ang) * 0.26], [0.07, 0.18, 0.07]));
    }
  }
  a.variant = variant;
  return a;
}

// Walk animation: t = time, moving = 0..1
export function animateWalk(a, t, moving) {
  const k = moving;
  a.body.position.y = Math.abs(Math.sin(t * 11)) * 0.12 * k;
  a.body.rotation.z = Math.sin(t * 11) * 0.08 * k;
  a.feet[0].position.z = 0.08 + Math.sin(t * 11) * 0.18 * k;
  a.feet[1].position.z = 0.08 - Math.sin(t * 11) * 0.18 * k;
  a.head.rotation.x = Math.sin(t * 2.2) * 0.04;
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
