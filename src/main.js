import * as THREE from 'three';
import { makeAnimal, makeRaccoon, animateWalk } from './models.js';
import { buildWorld, colliders, ISLAND_R, makeTreat, treatSlots } from './world.js';
import { input, initInput } from './input.js';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfe6ff');
scene.fog = new THREE.Fog('#bfe6ff', 28, 60);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
const CAM_OFFSET = new THREE.Vector3(0, 15, 10);
const CAM_PORTRAIT = new THREE.Vector3(0, 19, 13);

scene.add(new THREE.HemisphereLight('#fffaf0', '#7fb069', 1.6));
const sun = new THREE.DirectionalLight('#fff1d6', 1.6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
sun.shadow.bias = -0.0005;
scene.add(sun, sun.target);

buildWorld(scene);

// ---- treats on the picnic blanket ----
const treats = treatSlots().map((s) => {
  const mesh = makeTreat(s.type);
  mesh.position.set(s.x, 0.09, s.z);
  scene.add(mesh);
  return { ...s, mesh, carrier: null };
});

// ---- player ----
let player = null;
const me = { x: 0, z: 5, speed: 6, face: 0, moving: 0 };

function spawnPlayer(kind) {
  if (player) scene.remove(player.root);
  player = makeAnimal(kind);
  scene.add(player.root);
}

// ---- demo raccoons: run from the forest, grab a treat, run back ----
const raccoons = [];
const VARIANT_SPEED = { cub: 3.2, quick: 4.6, chubby: 2.2, boss: 1.6 };
function spawnRaccoon(variant) {
  const a = (Math.floor(Math.random() * 4) / 4) * Math.PI * 2 + Math.PI / 4 + (Math.random() - 0.5) * 0.3;
  const r = makeRaccoon(variant);
  const x = Math.cos(a) * (ISLAND_R + 1), z = Math.sin(a) * (ISLAND_R + 1);
  r.root.position.set(x, 0, z);
  scene.add(r.root);
  raccoons.push({ a: r, x, z, home: { x, z }, state: 'in', treat: null, speed: VARIANT_SPEED[variant] });
}

function updateRaccoons(dt, t) {
  for (const rc of raccoons) {
    let tx, tz;
    if (rc.state === 'in') {
      if (!rc.treat || rc.treat.carrier) rc.treat = treats.find((tr) => !tr.carrier) || null;
      if (!rc.treat) { rc.state = 'out'; continue; }
      tx = rc.treat.x; tz = rc.treat.z;
      if (Math.hypot(tx - rc.x, tz - rc.z) < 0.4) { rc.treat.carrier = rc; rc.state = 'out'; }
    } else {
      tx = rc.home.x; tz = rc.home.z;
      if (Math.hypot(tx - rc.x, tz - rc.z) < 0.5) {
        // demo loop: drop the treat back and try again
        if (rc.treat) { rc.treat.carrier = null; rc.treat.mesh.position.set(rc.treat.x, 0.09, rc.treat.z); }
        rc.treat = null; rc.state = 'in';
      }
    }
    const dx = tx - rc.x, dz = tz - rc.z, d = Math.hypot(dx, dz) || 1;
    rc.x += (dx / d) * rc.speed * dt;
    rc.z += (dz / d) * rc.speed * dt;
    rc.a.root.position.set(rc.x, 0, rc.z);
    rc.a.root.rotation.y = Math.atan2(dx, dz);
    animateWalk(rc.a, t * (rc.speed / 3) + rc.home.x, 1);
    if (rc.treat && rc.treat.carrier === rc) {
      const s = rc.a.root.scale.x;
      rc.treat.mesh.position.set(rc.x, 2.6 * s + Math.abs(Math.sin(t * 11)) * 0.12, rc.z);
    }
  }
}

// ---- loop ----
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 46 : 40;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

function movePlayer(dt) {
  const mag = Math.min(1, Math.hypot(input.x, input.z));
  me.moving += ((mag > 0.05 ? 1 : 0) - me.moving) * Math.min(1, dt * 10);
  if (mag > 0.05) {
    me.x += input.x * me.speed * dt;
    me.z += input.z * me.speed * dt;
    const target = Math.atan2(input.x, input.z);
    let diff = target - me.face;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    me.face += diff * Math.min(1, dt * 14);
  }
  for (const c of colliders) {
    const dx = me.x - c.x, dz = me.z - c.z, d = Math.hypot(dx, dz), min = c.r + 0.45;
    if (d < min && d > 0.0001) { me.x = c.x + (dx / d) * min; me.z = c.z + (dz / d) * min; }
  }
  const d = Math.hypot(me.x, me.z);
  if (d > ISLAND_R - 0.5) { me.x *= (ISLAND_R - 0.5) / d; me.z *= (ISLAND_R - 0.5) / d; }
}

const clock = new THREE.Clock();
const camTarget = new THREE.Vector3(0, 0, 4);
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;

  if (player) {
    movePlayer(dt);
    player.root.position.set(me.x, 0, me.z);
    player.root.rotation.y = me.face;
    animateWalk(player, t, me.moving);
    camTarget.lerp(new THREE.Vector3(me.x, 0, me.z), Math.min(1, dt * 6));
  } else {
    // title screen: slow orbit
    camTarget.set(Math.sin(t * 0.15) * 4, 0, Math.cos(t * 0.15) * 4);
  }
  updateRaccoons(dt, t);

  const portrait = innerWidth < innerHeight;
  camera.position.copy(camTarget).add(portrait ? CAM_PORTRAIT : CAM_OFFSET);
  camera.lookAt(camTarget.x, 0.8, camTarget.z - (portrait ? 1.5 : 0));
  sun.position.set(camTarget.x + 8, 18, camTarget.z + 6);
  sun.target.position.copy(camTarget);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---- start screen ----
let kind = 'cat';
document.querySelectorAll('#pick button').forEach((b) => {
  b.addEventListener('click', () => {
    document.querySelectorAll('#pick button').forEach((x) => x.classList.remove('sel'));
    b.classList.add('sel');
    kind = b.dataset.kind;
  });
});
document.getElementById('play').addEventListener('click', () => {
  document.getElementById('start').classList.add('hidden');
  document.getElementById('hud').classList.remove('hidden');
  spawnPlayer(kind);
});

initInput(canvas);
['cub', 'cub', 'quick', 'chubby', 'cub', 'boss'].forEach((v, i) => setTimeout(() => spawnRaccoon(v), i * 900));
requestAnimationFrame(frame);
