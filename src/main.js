import * as THREE from 'three';
import { makeAnimal, animateWalk, makeNameTag } from './scene/models.js';
import { initStart } from './ui/start.js';
import { buildWorld, colliders, ISLAND_R } from './scene/world.js';
import { initFx, updateFx, initAudio } from './scene/fx.js';
import { createGame } from './game/game.js';
import { input, initInput } from './ui/input.js';
import { ui, updateHud, $ } from './ui/hud.js';
import '../style.css';

const canvas = document.getElementById('game');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;

const scene = new THREE.Scene();
scene.background = new THREE.Color('#bfe6ff');
scene.fog = new THREE.Fog('#bfe6ff', 30, 65);

const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 200);
const CAM_OFFSET = new THREE.Vector3(0, 15, 10);
const CAM_PORTRAIT = new THREE.Vector3(0, 19, 13);

const hemi = new THREE.HemisphereLight('#fffaf0', '#7fb069', 1.6);
const sun = new THREE.DirectionalLight('#fff1d6', 1.6);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
Object.assign(sun.shadow.camera, { left: -16, right: 16, top: 16, bottom: -16, near: 1, far: 60 });
sun.shadow.bias = -0.0005;
scene.add(hemi, sun, sun.target);

buildWorld(scene);
initFx(scene);

const game = createGame(scene, ui);
window.game = game; // handy for debugging and for the net layer

// ---------- player ----------
let player = null;
const me = { x: 0, z: 5, face: Math.PI, moving: 0 };

function spawnPlayer(kind, profile = window.playerProfile || {}) {
  if (player) scene.remove(player.root);
  player = makeAnimal(kind, { accent: profile.accent || undefined });
  if (profile.name) player.root.add(makeNameTag(profile.name));
  scene.add(player.root);
}

function movePlayer(dt) {
  const mag = Math.min(1, Math.hypot(input.x, input.z));
  me.moving += ((mag > 0.05 ? 1 : 0) - me.moving) * Math.min(1, dt * 10);
  if (mag > 0.05) {
    const sp = game.stats.speed;
    me.x += input.x * sp * dt;
    me.z += input.z * sp * dt;
    let diff = Math.atan2(input.x, input.z) - me.face;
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

// ---------- loop ----------
function resize() {
  const w = innerWidth, h = innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.fov = w < h ? 46 : 40;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
resize();

const clock = new THREE.Clock();
const camTarget = new THREE.Vector3(0, 0, 4);
const tmp = new THREE.Vector3();
const DAY = new THREE.Color('#fff1d6'), DUSK = new THREE.Color('#ffc490');
function frame() {
  const dt = Math.min(0.05, clock.getDelta());
  const t = clock.elapsedTime;

  if (player) {
    movePlayer(dt);
    player.root.position.set(me.x, 0, me.z);
    player.root.rotation.y = me.face;
    animateWalk(player, t, me.moving);
    camTarget.lerp(tmp.set(me.x, 0, me.z), Math.min(1, dt * 6));
  } else {
    camTarget.set(Math.sin(t * 0.15) * 4, 0, Math.cos(t * 0.15) * 4);
  }
  game.update(dt, me);
  updateFx(dt);
  if (player) updateHud(game, dt);

  // warm sunset tint during waves, bright day during breaks
  const dusk = game.phase === 'wave' ? 1 : 0;
  hemi.intensity += ((1.6 - dusk * 0.35) - hemi.intensity) * dt * 2;
  sun.color.lerp(dusk ? DUSK : DAY, Math.min(1, dt * 2));

  const portrait = innerWidth < innerHeight;
  camera.position.copy(camTarget).add(portrait ? CAM_PORTRAIT : CAM_OFFSET);
  camera.lookAt(camTarget.x, 0.8, camTarget.z - (portrait ? 1.5 : 0));
  sun.position.set(camTarget.x + 8, 18, camTarget.z + 6);
  sun.target.position.copy(camTarget);

  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

// ---------- start / restart ----------
const profile = initStart(); // window.playerProfile = { name, kind, accent }
$('play').addEventListener('click', () => {
  initAudio();
  $('start').classList.add('hidden');
  $('hud').classList.remove('hidden');
  $('xpbar').classList.remove('hidden');
  spawnPlayer(profile.kind);
  game.start(profile.kind);
});
$('restart').addEventListener('click', () => {
  $('over').classList.add('hidden');
  me.x = 0; me.z = 5;
  game.reset();
});

initInput(canvas);
requestAnimationFrame(frame);
