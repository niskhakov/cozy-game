// Start screen: live 3D character preview, animal pick, nickname + scarf color.
// Exposes window.playerProfile = { name, kind, accent }.
import * as THREE from 'three';
import { makeAnimal, animateWalk, ACCENTS } from '../scene/models.js';
import { $ } from './hud.js';

const WEAPONS = {
  cat: '🧶 Throws fast yarn balls',
  dog: '🎾 Throws bouncing tennis balls',
  frog: '🫧 Shoots piercing bubbles',
  bunny: '🥕 Throws carrot fans',
};
const NAMES = ['Mochi', 'Tofu', 'Boba', 'Dango', 'Pudding', 'Bori', 'Kimbap', 'Hotteok', 'Maru', 'Nuri'];

function load() {
  try { return JSON.parse(localStorage.getItem('pd-profile') || 'null'); } catch { return null; }
}
function save(p) {
  try { localStorage.setItem('pd-profile', JSON.stringify(p)); } catch { /* private mode */ }
}
const randomName = () => NAMES[Math.floor(Math.random() * NAMES.length)] + Math.floor(Math.random() * 90 + 10);

export function initStart() {
  const saved = load() || {};
  const profile = {
    name: (saved.name || randomName()).slice(0, 12),
    kind: WEAPONS[saved.kind] ? saved.kind : 'cat',
    accent: ACCENTS.includes(saved.accent) ? saved.accent : null,
  };
  window.playerProfile = profile;

  // --- preview renderer ---
  const canvas = $('preview');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  const scene = new THREE.Scene();
  scene.add(new THREE.HemisphereLight('#fffaf0', '#9cc98a', 2.0));
  const sun = new THREE.DirectionalLight('#fff1d6', 1.4);
  sun.position.set(3, 5, 4);
  scene.add(sun);
  const cam = new THREE.PerspectiveCamera(32, 1, 0.1, 50);
  cam.position.set(0, 1.6, 5.4);
  cam.lookAt(0, 1.0, 0);

  let model = null;
  function rebuild() {
    if (model) scene.remove(model.root);
    model = makeAnimal(profile.kind, { accent: profile.accent || undefined });
    scene.add(model.root);
  }

  function sync() {
    document.querySelectorAll('#pick button').forEach((b) => b.classList.toggle('sel', b.dataset.kind === profile.kind));
    document.querySelectorAll('#accents button').forEach((b) => b.classList.toggle('sel', b.dataset.c === profile.accent));
    const w = $('weapon-desc');
    w.textContent = WEAPONS[profile.kind];
    w.classList.remove('pop'); void w.offsetWidth; w.classList.add('pop');
    save(profile);
    rebuild();
  }

  // --- controls ---
  document.querySelectorAll('#pick button').forEach((b) => {
    b.addEventListener('click', () => { profile.kind = b.dataset.kind; sync(); });
  });
  const acc = $('accents');
  for (const c of ACCENTS) {
    const b = document.createElement('button');
    b.dataset.c = c;
    b.style.background = c;
    b.setAttribute('aria-label', 'Scarf color');
    b.addEventListener('click', () => { profile.accent = c; sync(); });
    acc.appendChild(b);
  }
  const input = $('nickname');
  input.value = profile.name;
  input.addEventListener('input', () => {
    profile.name = input.value.trim().slice(0, 12) || profile.name;
    save(profile);
  });
  input.addEventListener('blur', () => {
    if (!input.value.trim()) input.value = profile.name;
  });
  sync();

  // --- render loop (only while start screen is visible) ---
  const t0 = performance.now();
  function tick() {
    if ($('start').classList.contains('hidden')) { renderer.dispose(); return; }
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.floor(w * renderer.getPixelRatio())) {
      renderer.setSize(w, h, false);
      cam.aspect = w / Math.max(1, h);
      cam.updateProjectionMatrix();
    }
    const t = (performance.now() - t0) / 1000;
    if (model) {
      model.root.rotation.y = Math.sin(t * 0.6) * 0.9;
      model.root.position.y = Math.abs(Math.sin(t * 2.2)) * 0.08;
      animateWalk(model, t, 0);
    }
    renderer.render(scene, cam);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);

  return profile;
}
