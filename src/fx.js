// Particles (pooled low-poly bits) + tiny synth sounds.
import * as THREE from 'three';

const geo = new THREE.IcosahedronGeometry(1, 0);
const mats = {};
const live = [];
let scene = null;

export function initFx(s) { scene = s; }

export function burst(x, y, z, color, count = 8, speed = 4, size = 0.12) {
  if (!mats[color]) mats[color] = new THREE.MeshBasicMaterial({ color });
  for (let i = 0; i < count; i++) {
    const m = new THREE.Mesh(geo, mats[color]);
    m.position.set(x, y, z);
    const a = Math.random() * Math.PI * 2, up = 0.5 + Math.random();
    m.userData = {
      vx: Math.cos(a) * speed * (0.4 + Math.random() * 0.6),
      vz: Math.sin(a) * speed * (0.4 + Math.random() * 0.6),
      vy: up * speed, life: 0.5 + Math.random() * 0.4, size,
    };
    m.scale.setScalar(size);
    scene.add(m);
    live.push(m);
  }
}

export function updateFx(dt) {
  for (let i = live.length - 1; i >= 0; i--) {
    const m = live[i], d = m.userData;
    d.life -= dt;
    d.vy -= 14 * dt;
    m.position.x += d.vx * dt; m.position.y += d.vy * dt; m.position.z += d.vz * dt;
    if (m.position.y < 0.05) { m.position.y = 0.05; d.vy *= -0.4; }
    m.rotation.x += dt * 8; m.rotation.y += dt * 6;
    m.scale.setScalar(d.size * Math.max(0, Math.min(1, d.life * 2.5)));
    if (d.life <= 0) { scene.remove(m); live.splice(i, 1); }
  }
}

// ---- sound ----
let ac = null;
export function initAudio() {
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); ac.resume(); } catch { ac = null; }
}
function tone(f1, f2, dur, type = 'sine', vol = 0.08) {
  if (!ac) return;
  const t = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
  o.type = type;
  o.frequency.setValueAtTime(f1, t);
  o.frequency.exponentialRampToValueAtTime(f2, t + dur);
  g.gain.setValueAtTime(vol, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g).connect(ac.destination);
  o.start(t); o.stop(t + dur);
}
let lastShot = 0;
export const sfx = {
  shoot() { const n = performance.now(); if (n - lastShot < 90) return; lastShot = n; tone(900, 1300, 0.06, 'sine', 0.025); },
  hit() { tone(520, 260, 0.08, 'triangle', 0.05); },
  bonk() { tone(700, 1400, 0.12, 'square', 0.035); setTimeout(() => tone(1400, 1800, 0.08, 'sine', 0.04), 60); },
  berry() { tone(1200, 1600, 0.07, 'sine', 0.04); },
  steal() { tone(400, 200, 0.25, 'sawtooth', 0.03); },
  save() { tone(660, 990, 0.1, 'sine', 0.06); setTimeout(() => tone(990, 1320, 0.14, 'sine', 0.06), 90); },
  level() { [523, 659, 784, 1047].forEach((f, i) => setTimeout(() => tone(f, f * 1.01, 0.12, 'triangle', 0.06), i * 70)); },
  wave() { tone(300, 450, 0.3, 'triangle', 0.06); },
};
