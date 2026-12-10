// Floating virtual joystick (touch anywhere) + WASD/arrow keys.
export const input = { x: 0, z: 0 };

const joy = document.getElementById('joystick');
const stick = document.getElementById('stick');
const keys = new Set();
let origin = null;
let pid = null;
const MAX = 45;

export function initInput(canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    pid = e.pointerId;
    origin = { x: e.clientX, y: e.clientY };
    joy.style.left = `${e.clientX}px`;
    joy.style.top = `${e.clientY}px`;
    joy.classList.remove('hidden');
    stick.style.transform = 'translate(0,0)';
  });
  window.addEventListener('pointermove', (e) => {
    if (e.pointerId !== pid || !origin) return;
    let dx = e.clientX - origin.x, dy = e.clientY - origin.y;
    const len = Math.hypot(dx, dy);
    if (len > MAX) { dx = (dx / len) * MAX; dy = (dy / len) * MAX; }
    stick.style.transform = `translate(${dx}px, ${dy}px)`;
    const dead = 6;
    input.x = len > dead ? dx / MAX : 0;
    input.z = len > dead ? dy / MAX : 0;
  });
  const end = (e) => {
    if (e.pointerId !== pid) return;
    origin = null; pid = null; input.x = 0; input.z = 0;
    joy.classList.add('hidden');
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  window.addEventListener('keydown', (e) => { keys.add(e.key.toLowerCase()); keyAxis(); });
  window.addEventListener('keyup', (e) => { keys.delete(e.key.toLowerCase()); keyAxis(); });
}

function keyAxis() {
  if (origin) return;
  let x = 0, z = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) z -= 1;
  if (keys.has('s') || keys.has('arrowdown')) z += 1;
  const l = Math.hypot(x, z) || 1;
  input.x = x / l; input.z = z / l;
}
