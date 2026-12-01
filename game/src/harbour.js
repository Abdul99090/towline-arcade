// The harbour: pods, mines, the dock and the waves that seed them.
// This file owns everything that lives in the water except the tug and its
// towline (see tow.js) and everything that draws it (see render.js).
import { DOCK, FLARE, FREE_PODS_KEPT, MINE, POD, STORM_CURRENT, VIEW, isStormWave, waveMines, waveQuota } from './constants.js';
import { heading, pick, range } from './random.js';

// A free cargo pod drifting in on the tide, blinking amber.
export function makePod(rng, edge) {
  const side = edge || pick(rng, ['left', 'right', 'top', 'bottom']);
  let x;
  let y;
  let vx;
  let vy;
  const drift = range(rng, POD.drift * 0.6, POD.drift * 1.2);
  if (side === 'left') {
    x = -20;
    y = range(rng, 60, VIEW.h - 60);
    vx = drift;
    vy = range(rng, -12, 12);
  } else if (side === 'right') {
    x = VIEW.w + 20;
    y = range(rng, 60, VIEW.h - 60);
    vx = -drift;
    vy = range(rng, -12, 12);
  } else if (side === 'top') {
    x = range(rng, 120, VIEW.w - 60);
    y = -20;
    vx = range(rng, -12, 12);
    vy = drift;
  } else {
    x = range(rng, 120, VIEW.w - 60);
    y = VIEW.h + 20;
    vx = range(rng, -12, 12);
    vy = -drift;
  }
  return {
    x,
    y,
    vx,
    vy,
    r: POD.radius,
    phase: rng() * Math.PI * 2,
    kind: 'pod',
  };
}

// A mine: a dark spiked sphere with a pulsing red trigger ring.
export function makeMine(rng, wave) {
  const angle = heading(rng);
  const speed = MINE.baseSpeed + wave * MINE.speedPerWave;
  // Mines seed away from the dock and away from the tug's starting berth.
  let x = range(rng, 260, VIEW.w - 60);
  let y = range(rng, 70, VIEW.h - 70);
  if (Math.hypot(x - 640, y - 400) < 200) {
    x = range(rng, 900, VIEW.w - 60);
    y = range(rng, 70, VIEW.h - 70);
  }
  return {
    x,
    y,
    vx: Math.cos(angle) * speed,
    vy: Math.sin(angle) * speed,
    speed,
    angle,
    r: MINE.radius,
    ring: MINE.ring,
    grazed: false,
    turn: MINE.baseTurn + wave * MINE.turnPerWave,
    kind: 'mine',
  };
}

// Seed one wave: quota, mines, storm flag and current, and a fresh pod field.
export function seedWave(g, wave) {
  g.wave = wave;
  g.quota = waveQuota(wave);
  g.banked = 0;
  g.storm = isStormWave(wave);
  // A storm wave pushes everything sideways; calm waves have no current.
  g.current = g.storm
    ? { x: range(g.rng, STORM_CURRENT.min, STORM_CURRENT.max) * (g.rng() < 0.5 ? 1 : -1), y: range(g.rng, -10, 10) }
    : { x: 0, y: 0 };
  g.mines = [];
  for (let i = 0; i < waveMines(wave); i++) g.mines.push(makeMine(g.rng, wave));
  g.pods = [];
  for (let i = 0; i < FREE_PODS_KEPT; i++) g.pods.push(makePod(g.rng));
  g.calm = 0;
  return g;
}

// Keep about five free pods drifting while the wave's quota is unmet.
export function topUpPods(g) {
  if (g.banked >= g.quota) return;
  while (g.pods.length < FREE_PODS_KEPT) g.pods.push(makePod(g.rng));
}

// Drift the free pods; the tide wraps them back in at the far edge.
export function updatePods(g, dt) {
  for (const p of g.pods) {
    p.x += (p.vx + g.current.x * 0.6) * dt;
    p.y += (p.vy + g.current.y * 0.6) * dt;
    p.phase += dt * 2;
    if (p.x < -40) p.x = VIEW.w + 30;
    if (p.x > VIEW.w + 40) p.x = -30;
    if (p.y < -40) p.y = VIEW.h + 30;
    if (p.y > VIEW.h + 40) p.y = -30;
  }
}

// Drift the mines; near the tug they turn slowly toward it, faster on later
// waves. A burning flare inside its radius pulls them toward the flare instead.
export function updateMines(g, dt) {
  const flare = g.flaresActive[0];
  for (const m of g.mines) {
    let tx = m.vx;
    let ty = m.vy;
    let target = null;
    if (flare) {
      const d = Math.hypot(flare.x - m.x, flare.y - m.y);
      if (d < FLARE.radius) target = flare;
    }
    if (!target) {
      const d = Math.hypot(g.tug.x - m.x, g.tug.y - m.y);
      if (d < MINE.senseRange) target = g.tug;
    }
    if (target) {
      const want = Math.atan2(target.y - m.y, target.x - m.x);
      let diff = want - m.angle;
      while (diff > Math.PI) diff -= Math.PI * 2;
      while (diff < -Math.PI) diff += Math.PI * 2;
      const step = Math.max(-m.turn * dt, Math.min(m.turn * dt, diff));
      m.angle += step;
      tx = Math.cos(m.angle) * m.speed;
      ty = Math.sin(m.angle) * m.speed;
    }
    m.vx = tx;
    m.vy = ty;
    m.x += (m.vx + g.current.x) * dt;
    m.y += (m.vy + g.current.y) * dt;
    // Mines bounce softly off the walls instead of leaving the harbour, and
    // the bounce rewrites the velocity from the new heading, so a mine never
    // slides along a wall on a stale velocity.
    if (m.x < m.r + 4) {
      m.x = m.r + 4;
      m.angle = Math.PI - m.angle;
      m.vx = Math.cos(m.angle) * m.speed;
      m.vy = Math.sin(m.angle) * m.speed;
    }
    if (m.x > VIEW.w - m.r - 4) {
      m.x = VIEW.w - m.r - 4;
      m.angle = Math.PI - m.angle;
      m.vx = Math.cos(m.angle) * m.speed;
      m.vy = Math.sin(m.angle) * m.speed;
    }
    if (m.y < m.r + 4) {
      m.y = m.r + 4;
      m.angle = -m.angle;
      m.vx = Math.cos(m.angle) * m.speed;
      m.vy = Math.sin(m.angle) * m.speed;
    }
    if (m.y > VIEW.h - m.r - 4) {
      m.y = VIEW.h - m.r - 4;
      m.angle = -m.angle;
      m.vx = Math.cos(m.angle) * m.speed;
      m.vy = Math.sin(m.angle) * m.speed;
    }
    // A mine that drifted far from the tug forgets its graze, so a new
    // approach pays again.
    if (Math.hypot(g.tug.x - m.x, g.tug.y - m.y) > MINE.graze + 60) m.grazed = false;
  }
}

// True when a point is inside the lit dock berth on the left edge.
export function inDock(x, y) {
  return x >= DOCK.x && x <= DOCK.x + DOCK.w && y >= DOCK.y && y <= DOCK.y + DOCK.h;
}

// The nearest mine to the tug: the one the warning chevron marks.
export function nearestMine(g) {
  let best = null;
  let bestD = Infinity;
  for (const m of g.mines) {
    const d = Math.hypot(m.x - g.tug.x, m.y - g.tug.y);
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  }
  return best;
}

// A random open-water point, clear of the dock and of the tug's berth.
export function openWater(rng, clearX, clearY, clearR) {
  for (let tries = 0; tries < 40; tries++) {
    const x = range(rng, 180, VIEW.w - 60);
    const y = range(rng, 70, VIEW.h - 70);
    if (x < DOCK.x + DOCK.w + 40 && y > DOCK.y - 40 && y < DOCK.y + DOCK.h + 40) continue;
    if (clearX !== undefined && Math.hypot(x - clearX, y - clearY) < clearR) continue;
    return { x, y };
  }
  return { x: VIEW.w - 200, y: 120 };
}
