// Low-poly forest village with a picnic in the middle.
import * as THREE from 'three';
import { mat, part } from './models.js';

export const ISLAND_R = 26;
export const PICNIC_R = 3.2;
export const colliders = []; // { x, z, r }

function rng(seed) {
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function ground(scene) {
  const g = new THREE.CircleGeometry(ISLAND_R + 2, 48, 0, Math.PI * 2);
  g.rotateX(-Math.PI / 2);
  const pos = g.attributes.position;
  const colors = [];
  const r = rng(7);
  const c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), z = pos.getZ(i);
    const d = Math.hypot(x, z);
    if (d > 4) pos.setY(i, (r() - 0.5) * 0.25);
    c.set(d > ISLAND_R ? '#f3dfaa' : r() > 0.5 ? '#a6d96a' : '#97cf5e');
    colors.push(c.r, c.g, c.b);
  }
  g.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true }));
  m.receiveShadow = true;
  scene.add(m);

  // water
  const water = new THREE.Mesh(
    new THREE.CircleGeometry(120, 32).rotateX(-Math.PI / 2),
    new THREE.MeshLambertMaterial({ color: '#86d4e8' })
  );
  water.position.y = -0.25;
  scene.add(water);

  // dirt paths from forest gaps to the picnic
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    const path = new THREE.Mesh(new THREE.PlaneGeometry(2.4, ISLAND_R - 3).rotateX(-Math.PI / 2), mat('#e3c99a'));
    path.position.set(Math.cos(a) * (ISLAND_R / 2 + 1), 0.03, Math.sin(a) * (ISLAND_R / 2 + 1));
    path.rotation.y = -a + Math.PI / 2;
    path.receiveShadow = true;
    scene.add(path);
  }
}

function checkerTexture() {
  const c = document.createElement('canvas');
  c.width = c.height = 64;
  const x = c.getContext('2d');
  for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) {
    x.fillStyle = (i + j) % 2 ? '#ff8f8f' : '#fff6ee';
    x.fillRect(i * 8, j * 8, 8, 8);
  }
  const t = new THREE.CanvasTexture(c);
  t.magFilter = THREE.NearestFilter;
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

// Treats are separate objects so raccoons can carry them away.
export function makeTreat(type) {
  const g = new THREE.Group();
  if (type === 'hotteok') {
    g.add(part('cyl6', '#d99a4e', [0, 0.08, 0], [0.32, 0.12, 0.32]));
    g.add(part('cyl6', '#b8732f', [0, 0.15, 0], [0.18, 0.02, 0.18]));
  } else if (type === 'kimbap') {
    g.add(part('cyl6', '#2f3b2f', [0, 0.14, 0], [0.18, 0.26, 0.18], [Math.PI / 2, 0, 0]));
    g.add(part('cyl6', '#fff8ee', [0, 0.14, 0.01], [0.13, 0.26, 0.13], [Math.PI / 2, 0, 0]));
  } else if (type === 'berry') {
    g.add(part('cone5', '#ff5c6c', [0, 0.18, 0], [0.18, 0.3, 0.18], [Math.PI, 0, 0]));
    g.add(part('cone5', '#5fbf5a', [0, 0.36, 0], [0.14, 0.08, 0.14]));
  } else {
    g.add(part('cyl6', '#fff3e0', [0, 0.16, 0], [0.3, 0.3, 0.3]));
    g.add(part('cyl6', '#ffb7c5', [0, 0.34, 0], [0.31, 0.08, 0.31]));
    g.add(part('ball0', '#ff5c6c', [0, 0.44, 0], [0.07, 0.07, 0.07]));
  }
  return g;
}

function picnic(scene) {
  const blanket = new THREE.Mesh(
    new THREE.BoxGeometry(PICNIC_R * 2, 0.06, PICNIC_R * 2),
    new THREE.MeshLambertMaterial({ map: checkerTexture() })
  );
  blanket.position.y = 0.06;
  blanket.rotation.y = 0.2;
  blanket.receiveShadow = true;
  scene.add(blanket);
  // basket
  const basket = new THREE.Group();
  basket.add(part('cyl6', '#c98b4f', [0, 0.35, 0], [0.7, 0.6, 0.5]));
  basket.add(part('box', '#a96f3b', [0, 0.9, 0], [0.08, 0.6, 0.9], [0, 0, 0]));
  basket.position.set(0, 0.06, 0);
  scene.add(basket);
  colliders.push({ x: 0, z: 0, r: 0.9 });
}

export function treatSlots() {
  const slots = [];
  const types = ['hotteok', 'kimbap', 'berry', 'cake'];
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    const r = i % 2 ? 2.4 : 1.7;
    slots.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, type: types[i % 4] });
  }
  return slots;
}

function tree(scene, x, z, r, kind) {
  const g = new THREE.Group();
  const s = 0.8 + r() * 0.6;
  g.add(part('cyl6', '#9b6b43', [0, 0.6, 0], [0.22, 1.2, 0.22]));
  if (kind === 'pine') {
    g.add(part('cone5', '#4f9e5a', [0, 1.7, 0], [1.1, 1.4, 1.1]));
    g.add(part('cone5', '#5fb36a', [0, 2.5, 0], [0.8, 1.1, 0.8]));
  } else {
    const greens = ['#6cc05c', '#7ccb63', '#5db35a'];
    g.add(part('ball0', greens[Math.floor(r() * 3)], [0, 1.9, 0], [1.2, 1.0, 1.2]));
    g.add(part('ball0', greens[Math.floor(r() * 3)], [0.5, 2.3, 0.2], [0.7, 0.6, 0.7]));
    if (kind === 'fruit') {
      for (let i = 0; i < 5; i++) {
        const a = r() * Math.PI * 2;
        g.add(part('ball0', r() > 0.5 ? '#ff7a59' : '#ffcc4d',
          [Math.cos(a) * 1.05, 1.6 + r() * 0.7, Math.sin(a) * 1.05], [0.16, 0.16, 0.16]));
      }
    }
  }
  g.scale.setScalar(s);
  g.position.set(x, 0, z);
  g.rotation.y = r() * Math.PI;
  scene.add(g);
  colliders.push({ x, z, r: 0.6 * s });
}

function house(scene, x, z, roof, rotY) {
  const g = new THREE.Group();
  g.add(part('box', '#fff1d6', [0, 0.9, 0], [2.2, 1.8, 2.0]));
  g.add(part('cone4', roof, [0, 2.5, 0], [2.0, 1.4, 2.0], [0, Math.PI / 4, 0]));
  g.add(part('box', '#a8714a', [0, 0.55, 1.01], [0.6, 1.1, 0.05]));
  g.add(part('box', '#9ad7f0', [-0.65, 1.1, 1.01], [0.4, 0.4, 0.05]));
  g.add(part('box', '#9ad7f0', [0.65, 1.1, 1.01], [0.4, 0.4, 0.05]));
  g.add(part('cyl6', '#c98b4f', [0.6, 2.9, 0.3], [0.15, 0.6, 0.15]));
  g.position.set(x, 0, z);
  g.rotation.y = rotY;
  g.traverse((m) => { if (m.isMesh) m.receiveShadow = true; });
  scene.add(g);
  colliders.push({ x, z, r: 1.6 });
}

function mushroom(scene, x, z, r) {
  const g = new THREE.Group();
  g.add(part('cyl6', '#fff6e6', [0, 0.15, 0], [0.08, 0.3, 0.08]));
  g.add(part('ball0', r() > 0.5 ? '#ff6b6b' : '#ffb15c', [0, 0.32, 0], [0.22, 0.14, 0.22]));
  g.position.set(x, 0, z);
  scene.add(g);
}

function flower(scene, x, z, color) {
  scene.add(part('cyl6', '#5fae4f', [x, 0.12, z], [0.02, 0.24, 0.02]));
  scene.add(part('ball0', color, [x, 0.27, z], [0.09, 0.07, 0.09]));
}

function rock(scene, x, z, r) {
  const s = 0.3 + r() * 0.5;
  scene.add(part('ball0', r() > 0.5 ? '#b9b4ad' : '#a7a29a', [x, s * 0.4, z], [s, s * 0.7, s]));
}

export function buildWorld(scene) {
  const r = rng(42);
  ground(scene);
  picnic(scene);

  // houses around the plaza
  house(scene, -10, -1, '#f28b82', Math.PI / 2);
  house(scene, 10, -1, '#7fb7e6', -Math.PI / 2);
  house(scene, 0, -10, '#c3a0e6', 0);

  // forest ring with gaps at the 4 diagonal paths
  for (let i = 0; i < 70; i++) {
    const a = r() * Math.PI * 2;
    const gap = Math.min(...[0, 1, 2, 3].map((k) => {
      const d = Math.abs(((a - (k / 4) * Math.PI * 2 - Math.PI / 4) + Math.PI * 3) % (Math.PI * 2) - Math.PI);
      return d;
    }));
    if (gap < 0.17) continue;
    const d = 15 + r() * (ISLAND_R - 16);
    const kind = r() < 0.35 ? 'pine' : r() < 0.3 ? 'fruit' : 'round';
    tree(scene, Math.cos(a) * d, Math.sin(a) * d, r, kind);
  }
  // a few fruit trees in the village
  for (const [x, z] of [[-4, 7], [5, 7], [-13, 4], [13, 4], [-4, -12], [4, -12]]) tree(scene, x, z, r, 'fruit');

  const flowerColors = ['#ff9fb2', '#ffd36e', '#ffffff', '#b9a3ff', '#ff8f6b'];
  for (let i = 0; i < 90; i++) {
    const a = r() * Math.PI * 2, d = 4.5 + r() * 18;
    flower(scene, Math.cos(a) * d, Math.sin(a) * d, flowerColors[i % flowerColors.length]);
  }
  for (let i = 0; i < 18; i++) {
    const a = r() * Math.PI * 2, d = 6 + r() * 18;
    mushroom(scene, Math.cos(a) * d, Math.sin(a) * d, r);
  }
  for (let i = 0; i < 14; i++) {
    const a = r() * Math.PI * 2, d = 8 + r() * 18;
    rock(scene, Math.cos(a) * d, Math.sin(a) * d, r);
  }
}
