// Core loop: waves of raccoon thieves, auto-attacks, treats stolen & rescued, berries & upgrades.
import * as THREE from 'three';
import { makeRaccoonBaked, bakedMat, flashMat, part } from './models.js';
import { ISLAND_R, makeTreat, treatSlots } from './world.js';
import { burst, sfx } from './fx.js';

export function mulberry32(a) {
  return () => {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Wave size scales with the number of people playing right now.
export function waveSize(wave, players) {
  return Math.min(140, Math.round(4 + wave * 2 + players * (2 + wave * 1.2)));
}

const BASE = { fireCd: 0.75, shots: 1, dmg: 1, range: 9, speed: 6, magnet: 2.4, orbit: 0 };
const WEAPON = {
  cat:   { proj: 'yarn',   speed: 17, cdMul: 0.8 },
  dog:   { proj: 'ball',   speed: 14, bounce: 1 },
  frog:  { proj: 'bubble', speed: 9,  pierce: 2, cdMul: 1.1 },
  bunny: { proj: 'carrot', speed: 14, fan: 2, cdMul: 1.3 },
};
const RACCOON = {
  cub:    { hp: 3,  speed: 3.0, radius: 0.55, berries: 1 },
  quick:  { hp: 2,  speed: 4.6, radius: 0.5,  berries: 1 },
  chubby: { hp: 9,  speed: 2.0, radius: 0.75, berries: 3 },
  boss:   { hp: 40, speed: 1.5, radius: 1.5,  berries: 14 },
};
const PATHS = [0, 1, 2, 3].map((k) => (k / 4) * Math.PI * 2 + Math.PI / 4);

const UPGRADES = [
  { id: 'shots', icon: '✨', name: '+1 shot', apply: (s) => { s.shots += 1; } },
  { id: 'rate', icon: '⚡', name: 'Faster', apply: (s) => { s.fireCd *= 0.8; } },
  { id: 'dmg', icon: '💪', name: 'Stronger', apply: (s) => { s.dmg += 1; } },
  { id: 'speed', icon: '🐾', name: 'Zoomies', apply: (s) => { s.speed *= 1.12; } },
  { id: 'magnet', icon: '🧲', name: 'Berry magnet', apply: (s) => { s.magnet += 1.6; } },
  { id: 'orbit', icon: '🍪', name: 'Cookie orbit', apply: (s) => { s.orbit += 1; } },
  { id: 'range', icon: '🎯', name: 'Long range', apply: (s) => { s.range += 2; } },
];

const projGeo = {
  yarn: (m) => part('ball1', '#ff9ecb', [0, 0, 0], [0.2, 0.2, 0.2]),
  ball: (m) => part('ball1', '#d8f25a', [0, 0, 0], [0.18, 0.18, 0.18]),
  bubble: () => {
    const b = new THREE.Mesh(new THREE.IcosahedronGeometry(0.32, 1),
      new THREE.MeshLambertMaterial({ color: '#bff0ff', transparent: true, opacity: 0.65, flatShading: true }));
    return b;
  },
  carrot: () => {
    const g = new THREE.Group();
    g.add(part('cone4', '#ff9a3c', [0, 0, 0], [0.1, 0.45, 0.1], [Math.PI / 2, 0, 0]));
    g.add(part('cone4', '#6cc05c', [0, 0, -0.28], [0.08, 0.15, 0.08], [-Math.PI / 2, 0, 0]));
    return g;
  },
};

export function createGame(scene, ui) {
  const G = {
    phase: 'idle', wave: 0, time: 0, phaseEnd: 0, waveStart: 0,
    raccoons: [], projs: [], berries: [], orbiters: [], queue: [],
    stats: { ...BASE }, kind: 'cat', level: 1, xp: 0, need: 5, kills: 0, saves: 0,
    pendingUpgrades: 0, fireT: 0, nextId: 1, players: () => 1,
  };

  // treats
  G.treats = treatSlots().map((s, i) => {
    const mesh = makeTreat(s.type);
    mesh.position.set(s.x, 0.09, s.z);
    scene.add(mesh);
    return { i, home: { x: s.x, z: s.z }, x: s.x, z: s.z, mesh, state: 'home', carrier: null, anim: 0 };
  });
  const treatsLeft = () => G.treats.filter((t) => t.state !== 'lost').length;
  G.treatsLeft = treatsLeft;

  function setTreatHome(t) {
    t.state = 'home'; t.carrier = null; t.x = t.home.x; t.z = t.home.z;
    t.mesh.visible = true;
    t.mesh.position.set(t.x, 0.09, t.z);
    t.mesh.rotation.set(0, 0, 0);
  }

  // ---------- waves ----------
  G.start = (kind) => {
    G.kind = kind;
    G.phase = 'break';
    G.phaseEnd = G.time + 3;
    ui.banner('Protect the picnic! 🧺', 2500);
  };

  G.startWave = (wave, seed, players) => {
    G.wave = wave;
    G.phase = 'wave';
    G.waveStart = G.time;
    const r = mulberry32(seed);
    const n = waveSize(wave, players);
    const spread = 10 + wave * 1.5;
    const hpMul = 1 + (wave - 1) * 0.18;
    G.queue = [];
    for (let i = 0; i < n; i++) {
      const v = r();
      const variant = v < 0.18 + Math.min(0.12, wave * 0.02) ? 'quick'
        : (wave >= 2 && v < 0.4) ? 'chubby' : 'cub';
      G.queue.push({ variant, delay: (i / n) * spread + r() * 1.2, path: Math.floor(r() * 4), jitter: r() - 0.5, hpMul });
    }
    if (wave % 5 === 0) {
      G.queue.push({ variant: 'boss', delay: spread * 0.35, path: Math.floor(r() * 4), jitter: 0, hpMul: (1 + players * 0.6) * (wave / 5) });
    }
    G.queue.sort((a, b) => a.delay - b.delay);
    sfx.wave();
    ui.banner(wave % 5 === 0 ? `Wave ${wave} — BOSS RACCOON! 👑` : `Wave ${wave} — raccoons incoming! 🦝`, 2200);
  };

  function endWave() {
    G.phase = 'break';
    G.phaseEnd = G.time + 7;
    // villagers bake 2 more treats between waves
    let regrow = 2;
    for (const t of G.treats) if (t.state === 'lost' && regrow > 0) {
      regrow--; setTreatHome(t);
      burst(t.x, 0.5, t.z, '#ffd36e', 8, 3);
    }
    ui.banner(`Wave ${G.wave} cleared! 🌸 Short break…`, 2500);
  }

  function gameOver() {
    G.phase = 'over';
    ui.gameOver(G.wave, G.kills);
  }

  G.reset = () => {
    for (const rc of G.raccoons) scene.remove(rc.root);
    for (const p of G.projs) scene.remove(p.mesh);
    for (const b of G.berries) scene.remove(b.mesh);
    G.raccoons = []; G.projs = []; G.berries = []; G.queue = [];
    G.treats.forEach(setTreatHome);
    Object.assign(G, { wave: 0, stats: { ...BASE }, level: 1, xp: 0, need: 5, kills: 0, saves: 0, pendingUpgrades: 0 });
    ui.hideUpgrades();
    G.start(G.kind);
  };

  // ---------- raccoons ----------
  function spawn(q) {
    const def = RACCOON[q.variant];
    const a = PATHS[q.path] + q.jitter * 0.25;
    const { root, mesh } = makeRaccoonBaked(q.variant);
    const x = Math.cos(a) * (ISLAND_R + 1.5), z = Math.sin(a) * (ISLAND_R + 1.5);
    root.position.set(x, 0, z);
    scene.add(root);
    const hp = Math.ceil(def.hp * q.hpMul);
    G.raccoons.push({
      id: G.nextId++, variant: q.variant, root, mesh, x, z, y: 0, hp, maxHp: hp,
      speed: def.speed * (0.9 + Math.random() * 0.2), radius: def.radius, berries: def.berries,
      state: 'in', target: null, treat: null, kx: 0, kz: 0, vy: 0, hitT: 0, orbCd: 0, bonkT: 0,
    });
  }

  function exitPoint(x, z) {
    const ang = Math.atan2(z, x);
    let best = PATHS[0], bd = 9;
    for (const p of PATHS) {
      const d = Math.abs(Math.atan2(Math.sin(ang - p), Math.cos(ang - p)));
      if (d < bd) { bd = d; best = p; }
    }
    return { x: Math.cos(best) * (ISLAND_R + 2), z: Math.sin(best) * (ISLAND_R + 2) };
  }

  function damage(rc, dmg, dx, dz) {
    if (rc.state === 'bonk') return;
    rc.hp -= dmg;
    rc.hitT = 0.1;
    const kb = rc.variant === 'boss' ? 0.6 : rc.variant === 'chubby' ? 2 : 4.5;
    rc.kx += dx * kb; rc.kz += dz * kb;
    if (rc.hp > 0) { sfx.hit(); return; }
    // bonked! tumble away with stars, drop the loot
    rc.state = 'bonk';
    rc.vy = 7; rc.kx = dx * 5; rc.kz = dz * 5;
    G.kills++;
    sfx.bonk();
    burst(rc.x, 1.2, rc.z, '#ffd36e', 10, 5);
    burst(rc.x, 1.2, rc.z, '#ffffff', 5, 3);
    if (rc.treat) {
      const t = rc.treat;
      t.state = 'ground'; t.carrier = null; t.x = rc.x; t.z = rc.z;
      t.mesh.position.set(t.x, 0.09, t.z);
      rc.treat = null;
    }
    for (let i = 0; i < rc.berries; i++) dropBerry(rc.x, rc.z);
  }

  function updateRaccoons(dt) {
    for (let i = G.raccoons.length - 1; i >= 0; i--) {
      const rc = G.raccoons[i];
      if (rc.state === 'bonk') {
        rc.bonkT += dt;
        rc.vy -= 20 * dt;
        rc.y += rc.vy * dt;
        rc.x += rc.kx * dt; rc.z += rc.kz * dt;
        rc.root.position.set(rc.x, Math.max(0, rc.y), rc.z);
        rc.mesh.rotation.x -= dt * 14;
        const s = Math.max(0, 1 - Math.max(0, rc.bonkT - 0.6) * 2);
        rc.mesh.scale.setScalar(s);
        if (rc.bonkT > 1.1) { scene.remove(rc.root); G.raccoons.splice(i, 1); }
        continue;
      }
      let tx, tz;
      if (rc.state === 'in') {
        if (!rc.target || (rc.target.state !== 'home' && rc.target.state !== 'ground')) {
          let best = null, bd = 1e9;
          for (const t of G.treats) {
            if (t.state !== 'home' && t.state !== 'ground') continue;
            const d = (t.x - rc.x) ** 2 + (t.z - rc.z) ** 2;
            if (d < bd) { bd = d; best = t; }
          }
          rc.target = best;
        }
        if (!rc.target) { rc.state = 'out'; rc.exit = exitPoint(rc.x, rc.z); }
        else {
          tx = rc.target.x; tz = rc.target.z;
          if (Math.hypot(tx - rc.x, tz - rc.z) < 0.6) {
            const t = rc.target;
            t.state = 'carried'; t.carrier = rc; rc.treat = t; rc.target = null;
            rc.state = 'out'; rc.exit = exitPoint(rc.x, rc.z);
            sfx.steal();
            ui.toast('🦝 A treat was snatched!');
          }
        }
      }
      if (rc.state === 'out') {
        tx = rc.exit.x; tz = rc.exit.z;
        if (Math.hypot(rc.x, rc.z) > ISLAND_R + 1.2) {
          if (rc.treat) { rc.treat.state = 'lost'; rc.treat.mesh.visible = false; rc.treat.carrier = null; }
          scene.remove(rc.root); G.raccoons.splice(i, 1);
          if (treatsLeft() === 0) gameOver();
          continue;
        }
      }
      const dx = tx - rc.x, dz = tz - rc.z, d = Math.hypot(dx, dz) || 1;
      const spd = rc.speed * (rc.treat ? 0.85 : 1);
      rc.x += ((dx / d) * spd + rc.kx) * dt;
      rc.z += ((dz / d) * spd + rc.kz) * dt;
      const damp = Math.exp(-7 * dt);
      rc.kx *= damp; rc.kz *= damp;
      rc.root.position.set(rc.x, 0, rc.z);
      rc.root.rotation.y = Math.atan2(dx, dz);
      const ph = G.time * (8 + spd) + rc.id;
      rc.mesh.position.y = Math.abs(Math.sin(ph)) * 0.15;
      rc.mesh.rotation.z = Math.sin(ph) * 0.12;
      rc.hitT -= dt; rc.orbCd -= dt;
      rc.mesh.material = rc.hitT > 0 ? flashMat : bakedMat;
      const sq = rc.hitT > 0 ? 0.8 : 1;
      rc.mesh.scale.set(1 / Math.sqrt(sq), sq, 1 / Math.sqrt(sq));
      if (rc.treat) {
        const s = rc.root.scale.x;
        rc.treat.x = rc.x; rc.treat.z = rc.z;
        rc.treat.mesh.position.set(rc.x, 2.25 * s + rc.mesh.position.y * s, rc.z);
      }
    }
  }

  // ---------- treats on the ground: walk over them to bring them home ----------
  function updateTreats(dt, me) {
    for (const t of G.treats) {
      if (t.state === 'ground') {
        t.mesh.position.y = 0.09 + Math.abs(Math.sin(G.time * 5)) * 0.25;
        t.mesh.rotation.y += dt * 3;
        if (Math.hypot(t.x - me.x, t.z - me.z) < 1.1) {
          t.state = 'returning'; t.anim = 0; t.from = { x: t.x, z: t.z };
          G.saves++;
          sfx.save();
          burst(t.x, 0.8, t.z, '#ff9fb2', 10, 4);
          ui.toast('💖 Treat saved!');
        }
      } else if (t.state === 'returning') {
        t.anim += dt * 2.2;
        const k = Math.min(1, t.anim);
        t.x = t.from.x + (t.home.x - t.from.x) * k;
        t.z = t.from.z + (t.home.z - t.from.z) * k;
        t.mesh.position.set(t.x, 0.09 + Math.sin(k * Math.PI) * 3, t.z);
        if (k >= 1) setTreatHome(t);
      }
    }
  }

  // ---------- player weapons ----------
  function fire(me) {
    const w = WEAPON[G.kind];
    const targets = G.raccoons
      .filter((rc) => rc.state !== 'bonk')
      .map((rc) => ({ rc, d: Math.hypot(rc.x - me.x, rc.z - me.z) }))
      .filter((o) => o.d < G.stats.range)
      .sort((a, b) => a.d - b.d);
    if (!targets.length) return false;
    for (let k = 0; k < G.stats.shots; k++) {
      const tg = targets[k % targets.length].rc;
      const base = Math.atan2(tg.z - me.z, tg.x - me.x) + (k >= targets.length ? (k * 0.2) : 0);
      const fan = w.fan || 0;
      for (let f = -fan / 2; f <= fan / 2; f++) {
        const a = base + f * 0.28;
        spawnProj(me, a, w);
      }
    }
    sfx.shoot();
    return true;
  }

  function spawnProj(me, a, w) {
    const mesh = projGeo[w.proj]();
    mesh.position.set(me.x, 1, me.z);
    mesh.rotation.y = Math.PI / 2 - a;
    scene.add(mesh);
    G.projs.push({
      mesh, x: me.x, z: me.z, vx: Math.cos(a) * w.speed, vz: Math.sin(a) * w.speed,
      life: G.stats.range / w.speed + 0.15, dmg: G.stats.dmg, pierce: w.pierce || 0, bounce: w.bounce || 0,
      hit: new Set(), spin: w.proj !== 'carrot',
    });
  }

  function updateProjs(dt) {
    for (let i = G.projs.length - 1; i >= 0; i--) {
      const p = G.projs[i];
      p.life -= dt;
      p.x += p.vx * dt; p.z += p.vz * dt;
      p.mesh.position.set(p.x, 1, p.z);
      if (p.spin) { p.mesh.rotation.x += dt * 12; p.mesh.rotation.z += dt * 9; }
      let dead = p.life <= 0;
      for (const rc of G.raccoons) {
        if (dead || rc.state === 'bonk' || p.hit.has(rc.id)) continue;
        const rr = rc.radius * rc.root.scale.x + 0.3;
        if ((rc.x - p.x) ** 2 + (rc.z - p.z) ** 2 < rr * rr) {
          const sp = Math.hypot(p.vx, p.vz) || 1;
          damage(rc, p.dmg, p.vx / sp, p.vz / sp);
          p.hit.add(rc.id);
          burst(p.x, 1, p.z, '#ffffff', 3, 2, 0.08);
          if (p.bounce > 0) {
            p.bounce--;
            const next = G.raccoons.filter((o) => o.state !== 'bonk' && !p.hit.has(o.id))
              .sort((a, b) => ((a.x - p.x) ** 2 + (a.z - p.z) ** 2) - ((b.x - p.x) ** 2 + (b.z - p.z) ** 2))[0];
            if (next) {
              const a = Math.atan2(next.z - p.z, next.x - p.x);
              p.vx = Math.cos(a) * sp; p.vz = Math.sin(a) * sp; p.life = 0.8;
            } else dead = true;
          } else if (p.pierce > 0) p.pierce--;
          else dead = true;
        }
      }
      if (dead) { scene.remove(p.mesh); G.projs.splice(i, 1); }
    }
  }

  // cookies orbiting the player
  function updateOrbit(dt, me) {
    while (G.orbiters.length < G.stats.orbit) {
      const c = new THREE.Group();
      c.add(part('cyl6', '#d9a066', [0, 0, 0], [0.3, 0.08, 0.3]));
      c.add(part('ball0', '#6b3f2a', [0.1, 0.05, 0.05], [0.06, 0.04, 0.06]));
      c.add(part('ball0', '#6b3f2a', [-0.1, 0.05, -0.08], [0.06, 0.04, 0.06]));
      scene.add(c);
      G.orbiters.push(c);
    }
    while (G.orbiters.length > G.stats.orbit) scene.remove(G.orbiters.pop());
    const n = G.orbiters.length;
    G.orbiters.forEach((c, k) => {
      const a = G.time * 3 + (k / n) * Math.PI * 2;
      const x = me.x + Math.cos(a) * 1.8, z = me.z + Math.sin(a) * 1.8;
      c.position.set(x, 0.8, z);
      c.rotation.y += dt * 6;
      for (const rc of G.raccoons) {
        if (rc.state === 'bonk' || rc.orbCd > 0) continue;
        const rr = rc.radius * rc.root.scale.x + 0.35;
        if ((rc.x - x) ** 2 + (rc.z - z) ** 2 < rr * rr) {
          rc.orbCd = 0.45;
          damage(rc, G.stats.dmg, -Math.sin(a), Math.cos(a));
        }
      }
    });
  }

  // ---------- berries (xp) ----------
  function dropBerry(x, z) {
    const mesh = new THREE.Group();
    mesh.add(part('ball1', '#ff5c8a', [0, 0, 0], [0.16, 0.16, 0.16]));
    mesh.add(part('cone4', '#5fbf5a', [0, 0.16, 0], [0.08, 0.08, 0.08]));
    const a = Math.random() * Math.PI * 2, s = 1 + Math.random() * 2;
    mesh.position.set(x, 0.5, z);
    scene.add(mesh);
    G.berries.push({ mesh, x, z, y: 0.5, vx: Math.cos(a) * s, vz: Math.sin(a) * s, vy: 5, pull: false });
  }

  function updateBerries(dt, me) {
    for (let i = G.berries.length - 1; i >= 0; i--) {
      const b = G.berries[i];
      const d = Math.hypot(me.x - b.x, me.z - b.z);
      if (d < G.stats.magnet) b.pull = true;
      if (b.pull) {
        const sp = 14 * dt;
        b.x += ((me.x - b.x) / (d || 1)) * Math.min(d, sp);
        b.z += ((me.z - b.z) / (d || 1)) * Math.min(d, sp);
        b.y += (0.8 - b.y) * Math.min(1, dt * 8);
      } else {
        b.vy -= 18 * dt;
        b.y += b.vy * dt;
        b.x += b.vx * dt; b.z += b.vz * dt;
        if (b.y < 0.2) { b.y = 0.2; b.vy = 0; b.vx *= 0.8; b.vz *= 0.8; }
      }
      b.mesh.position.set(b.x, b.y + Math.sin(G.time * 4 + i) * 0.05, b.z);
      if (d < 0.6) {
        scene.remove(b.mesh); G.berries.splice(i, 1);
        sfx.berry();
        G.xp++;
        if (G.xp >= G.need) {
          G.xp = 0; G.level++; G.need = Math.round(G.need * 1.35 + 2);
          G.pendingUpgrades++;
          sfx.level();
          burst(me.x, 1.5, me.z, '#ff9fb2', 14, 5);
          offerUpgrade();
        }
      }
    }
  }

  function offerUpgrade() {
    if (ui.upgradesOpen()) return;
    const pool = UPGRADES.slice().sort(() => Math.random() - 0.5).slice(0, 3);
    ui.showUpgrades(pool, (u) => {
      u.apply(G.stats);
      G.pendingUpgrades--;
      ui.hideUpgrades();
      if (G.pendingUpgrades > 0) setTimeout(offerUpgrade, 150);
    });
  }

  // ---------- main update ----------
  G.update = (dt, me) => {
    G.time += dt;
    if (G.phase === 'break' && G.time >= G.phaseEnd) {
      // single-player: we are the leader. Multiplayer: net layer calls G.startWave instead.
      if (!G.remoteLeader) G.startWave(G.wave + 1, (Math.random() * 1e9) | 0, G.players());
    }
    if (G.phase === 'wave') {
      const t = G.time - G.waveStart;
      while (G.queue.length && G.queue[0].delay <= t) spawn(G.queue.shift());
      if (!G.queue.length && G.raccoons.length === 0) endWave();
    }
    if (G.phase !== 'idle' && G.phase !== 'over') {
      G.fireT -= dt;
      if (G.fireT <= 0) {
        const cd = G.stats.fireCd * (WEAPON[G.kind].cdMul || 1);
        G.fireT = fire(me) ? cd : 0.1;
      }
      updateOrbit(dt, me);
    }
    updateRaccoons(dt);
    updateProjs(dt);
    updateTreats(dt, me);
    updateBerries(dt, me);
  };

  return G;
}
