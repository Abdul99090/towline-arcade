// The towline: hooking pods onto the chain, flying the chain behind the tug,
// banking it at the dock, and everything that can take it away — mines,
// grazes and flares. One rule drives the whole game: a chain pays ten times
// its length squared, so every extra pod is a bigger prize and a bigger risk.
import { CHAIN_SCORE, FLARE, GRAZE_SCORE, MINE, POD, TUG } from './constants.js';
import { inDock } from './harbour.js';

// Fly within hook reach of a free pod and it snaps onto the end of the line.
export function tryHook(g) {
  for (let i = g.pods.length - 1; i >= 0; i--) {
    const p = g.pods[i];
    const d = Math.hypot(p.x - g.tug.x, p.y - g.tug.y);
    if (d < TUG.hookReach + p.r) {
      g.pods.splice(i, 1);
      p.vx = 0;
      p.vy = 0;
      g.chain.push(p);
      if (g.chain.length > g.longestChain) g.longestChain = g.chain.length;
      g.sfx.hook();
      addFloater(g, p.x, p.y - 18, 'HOOKED', '#ffc857');
      burst(g, p.x, p.y, '#ffc857', 6);
      return true;
    }
  }
  return false;
}

// Each chained pod follows the point ahead of it at a rope's length, so a
// long chain swings wide on turns: a tail you must fly for two.
export function updateChain(g, dt) {
  let ax = g.tug.x;
  let ay = g.tug.y;
  for (const p of g.chain) {
    const dx = p.x - ax;
    const dy = p.y - ay;
    const d = Math.hypot(dx, dy);
    if (d > POD.rope) {
      const k = POD.rope / d;
      p.x = ax + dx * k;
      p.y = ay + dy * k;
    }
    // The storm current tugs the whole line sideways with the water.
    p.x += g.current.x * 0.5 * dt;
    p.y += g.current.y * 0.5 * dt;
    ax = p.x;
    ay = p.y;
  }
}

// The tug crosses into the berth with pods on the line: the whole chain banks
// at once, ten times the chain length squared, with a floater and an arpeggio
// that climbs higher the longer the chain was.
export function tryBank(g) {
  if (g.chain.length === 0) return false;
  if (!inDock(g.tug.x, g.tug.y)) return false;
  const n = g.chain.length;
  const take = CHAIN_SCORE * n * n;
  g.score += take;
  g.banked += n;
  g.totalBanked += n;
  addFloater(g, g.tug.x + 60, g.tug.y - 30, `+${take} CHAIN x${n}`, '#7dff9e');
  g.sfx.bank(n);
  burst(g, g.tug.x, g.tug.y, '#7dff9e', 10 + n * 2);
  g.chain = [];
  if (g.banked >= g.quota) {
    g.banner = { text: `WAVE ${g.wave} CLEAR`, sub: 'next wave coming', t: 0, life: 2.2 };
    g.sfx.banner();
    g.calm = 2.2;
  }
  return true;
}

// Skim a mine's ring without touching it: +5 GRAZE, once per approach.
export function checkGraze(g) {
  for (const m of g.mines) {
    if (m.grazed) continue;
    const d = Math.hypot(m.x - g.tug.x, m.y - g.tug.y);
    if (d < MINE.graze + TUG.radius && d > MINE.ring + TUG.radius + 2) {
      m.grazed = true;
      g.score += GRAZE_SCORE;
      addFloater(g, g.tug.x, g.tug.y - 30, `+${GRAZE_SCORE} GRAZE`, '#ff7ad9');
      g.sfx.graze();
    }
  }
}

// A mine touching the tug detonates: one hull gone, the chain blown off the
// line, a red flash, a shake, and a short mercy invulnerability.
export function checkTugHits(g) {
  if (g.tug.invuln > 0) return false;
  for (let i = g.mines.length - 1; i >= 0; i--) {
    const m = g.mines[i];
    const d = Math.hypot(m.x - g.tug.x, m.y - g.tug.y);
    if (d < m.r + TUG.radius) {
      g.mines.splice(i, 1);
      detonate(g, m.x, m.y);
      g.hull -= 1;
      // The blast throws the chain off: chained pods scatter as free pods,
      // on the seeded stream so a staged scene scatters the same way twice.
      for (const p of g.chain) {
        p.vx = (g.rng() - 0.5) * 120;
        p.vy = (g.rng() - 0.5) * 120;
        g.pods.push(p);
      }
      g.chain = [];
      g.tug.invuln = 2.5;
      g.flash = 0.5;
      g.shake = 14;
      addFloater(g, g.tug.x, g.tug.y - 34, 'HULL DOWN', '#ff5a5a');
      if (g.hull <= 0) {
        endRun(g);
      }
      return true;
    }
  }
  return false;
}

// A mine touching only a towed pod detonates that mine and destroys the
// chain — the blast takes the cargo, not the boat: no hull is lost.
export function checkPodHits(g) {
  for (let i = g.mines.length - 1; i >= 0; i--) {
    const m = g.mines[i];
    for (let j = 0; j < g.chain.length; j++) {
      const p = g.chain[j];
      const d = Math.hypot(m.x - p.x, m.y - p.y);
      if (d < m.r + p.r) {
        g.mines.splice(i, 1);
        detonate(g, m.x, m.y);
        addFloater(g, p.x, p.y - 24, 'CHAIN LOST', '#ff5a5a');
        g.chain = [];
        g.shake = 10;
        return true;
      }
    }
  }
  return false;
}

// Spend a flare: for three seconds every mine in a wide radius forgets the
// tug and drifts toward the burning flare instead.
export function useFlare(g) {
  if (g.flares <= 0) return false;
  if (g.mode !== 'playing') return false;
  g.flares -= 1;
  g.flaresActive.push({ x: g.tug.x, y: g.tug.y - 40, t: 0, life: FLARE.life });
  g.sfx.flare();
  addFloater(g, g.tug.x, g.tug.y - 52, 'FLARE', '#ffd166');
  return true;
}

// Burn the active flares down; a dead flare stops pulling mines.
export function updateFlares(g, dt) {
  for (let i = g.flaresActive.length - 1; i >= 0; i--) {
    const f = g.flaresActive[i];
    f.t += dt;
    if (f.t >= f.life) g.flaresActive.splice(i, 1);
  }
}

// End the run: record the best score and show the game-over screen.
export function endRun(g) {
  g.mode = 'over';
  if (g.score > g.best) {
    g.best = g.score;
    try {
      localStorage.setItem('towline-best', String(g.best));
    } catch {
      // Storage may be unavailable; the best score is a nicety, not a rule.
    }
  }
  g.sfx.gameOver();
}

// A floating score label that rises and fades where the thing happened.
export function addFloater(g, x, y, text, color) {
  g.floaters.push({ x, y, text, color, t: 0, life: 1.4 });
}

// A burst of sparks at a point, for hooks, banks and detonations.
export function burst(g, x, y, color, count) {
  for (let i = 0; i < count; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 60 + Math.random() * 160;
    g.parts.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, t: 0, life: 0.5 + Math.random() * 0.4, color, r: 2 + Math.random() * 2 });
  }
}

// An explosion: flash, shake, particles and the low thud.
export function detonate(g, x, y) {
  g.sfx.explosion();
  g.flash = Math.max(g.flash, 0.35);
  g.shake = Math.max(g.shake, 12);
  burst(g, x, y, '#ff5a5a', 22);
  burst(g, x, y, '#ffb347', 14);
}
