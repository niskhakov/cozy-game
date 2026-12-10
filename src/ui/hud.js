// DOM overlay: banners, upgrade cards, game over, HUD pills.
export const $ = (id) => document.getElementById(id);
let bannerTimer = 0;
export const ui = {
  banner(text, ms = 2000) {
    const b = $('banner');
    b.textContent = text;
    b.classList.remove('hidden');
    b.style.animation = 'none'; void b.offsetWidth; b.style.animation = '';
    clearTimeout(bannerTimer);
    bannerTimer = setTimeout(() => b.classList.add('hidden'), ms);
  },
  toast(text) { ui.banner(text, 1100); },
  upgradesOpen: () => !$('upgrades').classList.contains('hidden'),
  showUpgrades(pool, pick) {
    const el = $('upgrades');
    el.innerHTML = '<div class="title">Level up! Pick one ✨</div>';
    for (const u of pool) {
      const b = document.createElement('button');
      b.innerHTML = `<b>${u.icon}</b>${u.name}`;
      b.addEventListener('pointerdown', (e) => { e.stopPropagation(); pick(u); });
      el.appendChild(b);
    }
    el.classList.remove('hidden');
  },
  hideUpgrades() { $('upgrades').classList.add('hidden'); },
  gameOver(wave, kills) {
    $('over-text').textContent = `The raccoons took the whole picnic! You held out until wave ${wave} and bonked ${kills} raccoons.`;
    $('over').classList.remove('hidden');
  },
};

let hudT = 0;
export function updateHud(game, dt) {
  hudT -= dt;
  if (hudT > 0) return;
  hudT = 0.15;
  $('hud-picnic').textContent = `🧺 ${game.treatsLeft()}/12`;
  $('hud-wave').textContent = game.phase === 'break' && game.wave > 0
    ? `Next wave in ${Math.max(0, Math.ceil(game.phaseEnd - game.time))}`
    : `Wave ${Math.max(1, game.wave)}`;
  $('hud-online').textContent = `👥 ${game.players()}`;
  $('xpfill').style.width = `${(game.xp / game.need) * 100}%`;
  $('lvl').textContent = `Lv ${game.level} · 🦝 ${game.kills}`;
}

