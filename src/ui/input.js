// Input: floating virtual joystick (touch), hold-left-mouse to walk toward the cursor
// (desktop), WASD/arrow keys. Plus desktop shortcuts: Enter = Play/Restart, 1/2/3 = upgrade.
export const input = { x: 0, z: 0 };

const joy = document.getElementById('joystick');
const stick = document.getElementById('stick');
const keys = new Set();
let origin = null; // touch joystick origin
let pid = null;
let mouse = null; // { pid } while left mouse button held
const MAX = 45;
const MOVE_KEYS = new Set(['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright']);
const FINE = matchMedia('(pointer: fine)').matches;

const typing = (e) => {
  const t = e.target;
  return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};
const visible = (id) => {
  const el = document.getElementById(id);
  return el && !el.classList.contains('hidden');
};

function mouseAxis(e) {
  // walk from the screen centre (the camera follows the player) toward the cursor
  const dx = e.clientX - innerWidth / 2;
  const dy = e.clientY - innerHeight / 2;
  const len = Math.hypot(dx, dy);
  if (len < 12) { input.x = 0; input.z = 0; return; }
  const mag = Math.min(1, len / 80);
  input.x = (dx / len) * mag;
  input.z = (dy / len) * mag;
}

export function initInput(canvas) {
  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse') {
      if (e.button !== 0) return;
      mouse = { pid: e.pointerId };
      mouseAxis(e);
      return;
    }
    pid = e.pointerId;
    origin = { x: e.clientX, y: e.clientY };
    joy.style.left = `${e.clientX}px`;
    joy.style.top = `${e.clientY}px`;
    joy.classList.remove('hidden');
    stick.style.transform = 'translate(0,0)';
  });
  window.addEventListener('pointermove', (e) => {
    if (mouse && e.pointerId === mouse.pid) { mouseAxis(e); return; }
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
    if (mouse && e.pointerId === mouse.pid) { mouse = null; keyAxis(); return; }
    if (e.pointerId !== pid) return;
    origin = null; pid = null;
    joy.classList.add('hidden');
    keyAxis();
  };
  window.addEventListener('pointerup', end);
  window.addEventListener('pointercancel', end);

  window.addEventListener('keydown', (e) => {
    if (typing(e)) {
      if (e.key === 'Enter' && e.target.id === 'nickname') { e.preventDefault(); e.target.blur(); clickId('play'); }
      return;
    }
    const k = e.key.toLowerCase();
    if (MOVE_KEYS.has(k)) {
      e.preventDefault();
      keys.add(k); keyAxis();
      return;
    }
    if (e.repeat) return;
    if (k === 'enter' && e.target.tagName !== 'BUTTON') {
      if (visible('start')) { e.preventDefault(); clickId('play'); }
      else if (visible('over')) { e.preventDefault(); clickId('restart'); }
      return;
    }
    if (k >= '1' && k <= '9' && visible('upgrades')) {
      const btn = document.querySelectorAll('#upgrades button')[Number(k) - 1];
      if (btn) {
        e.preventDefault();
        btn.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerType: 'mouse' }));
      }
    }
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    keyAxis();
  });
  const reset = () => {
    keys.clear(); mouse = null;
    if (!origin) { input.x = 0; input.z = 0; }
  };
  window.addEventListener('blur', reset);
  document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  if (FINE) showDesktopHint();
}

function clickId(id) {
  const el = document.getElementById(id);
  if (el && !el.disabled) el.click();
}

function keyAxis() {
  if (origin || mouse) return;
  let x = 0, z = 0;
  if (keys.has('a') || keys.has('arrowleft')) x -= 1;
  if (keys.has('d') || keys.has('arrowright')) x += 1;
  if (keys.has('w') || keys.has('arrowup')) z -= 1;
  if (keys.has('s') || keys.has('arrowdown')) z += 1;
  const l = Math.hypot(x, z) || 1;
  input.x = x / l; input.z = z / l;
}

// "WASD / arrows to walk" hint, shown once the game starts, fades after a few seconds.
function showDesktopHint() {
  const hint = document.createElement('div');
  hint.id = 'desktop-hint';
  hint.className = 'hidden';
  hint.innerHTML = '<b>WASD / ←↑↓→</b> walk · <b>hold mouse</b> walk to cursor · <b>1 2 3</b> pick upgrade';
  document.body.appendChild(hint);
  const play = document.getElementById('play');
  if (!play) return;
  play.addEventListener('click', () => {
    hint.classList.remove('hidden', 'fade');
    setTimeout(() => hint.classList.add('fade'), 5000);
    setTimeout(() => hint.classList.add('hidden'), 6000);
  }, { once: true });
}
