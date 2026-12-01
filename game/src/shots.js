// Staged screenshot scenes for Towline. Each scene builds a real game state
// with the game's own constructors (seedWave, makePod, makeMine, tryBank),
// plays the real rules a few seconds with scripted hands, and freezes a frame
// a player's game could show. ?shot=cover|chain|storm|over&seed=N
import { FLARE, VIEW, waveQuota } from './constants.js';
import { makeMine, makePod, seedWave } from './harbour.js';
import { makeRng } from './random.js';
import { tryBank } from './tow.js';

// Place a chain of `n` pods trailing behind the tug, one rope-length apart.
function stageChain(g, n, tugX, tugY, tailAngle) {
  g.tug.x = tugX;
  g.tug.y = tugY;
  g.tug.vx = 0;
  g.tug.vy = 0;
  g.tug.angle = Math.PI; // facing the dock, towing the line home
  g.chain = [];
  for (let i = 0; i < n; i++) {
    const d = 36 * (i + 1);
    g.chain.push({
      x: tugX + Math.cos(tailAngle) * d,
      y: tugY + Math.sin(tailAngle) * d,
      vx: 0,
      vy: 0,
      r: 11,
      phase: 0,
      kind: 'pod',
    });
  }
  if (n > g.longestChain) g.longestChain = n;
}

// Scatter a few mines around a point, closing in.
function stageMines(g, cx, cy, count, spread) {
  g.mines = [];
  for (let i = 0; i < count; i++) {
    const m = makeMine(g.rng, g.wave);
    const a = (i / count) * Math.PI * 2 + 0.4;
    m.x = cx + Math.cos(a) * spread;
    m.y = cy + Math.sin(a) * spread * 0.7;
    m.x = Math.max(60, Math.min(VIEW.w - 30, m.x));
    m.y = Math.max(40, Math.min(VIEW.h - 40, m.y));
    g.mines.push(m);
  }
}

// Build the staged state for one scene. Returns the number of fixed update
// steps the caller should run before freezing the frame.
export function stageShot(g, scene, seed) {
  g.rng = makeRng(seed);
  g.score = 0;
  g.totalBanked = 0;
  g.longestChain = 0;
  g.floaters = [];
  g.parts = [];
  g.flaresActive = [];
  g.banner = null;
  g.flash = 0;
  g.shake = 0;
  g.calm = 0;
  g.tug.invuln = 0;
  g.tug.vx = 0;
  g.tug.vy = 0;
  g.mode = 'playing';

  if (scene === 'cover') {
    // Wave 3, mid-harbour, a chain of four being towed toward the dock,
    // mines closing, everything the HUD shows on screen.
    seedWave(g, 3);
    g.score = 340;
    g.banked = 3;
    g.totalBanked = 12;
    g.hull = 3;
    g.flares = 3;
    stageChain(g, 4, 700, 400, 0.35);
    stageMines(g, 700, 400, 5, 260);
    g.pods = [makePod(g.rng, 'right'), makePod(g.rng, 'top')];
    return 90; // a second and a half of real play before the freeze
  }

  if (scene === 'chain') {
    // The instant a chain of five banks at the dock: the tug is inside the
    // berth, the bank fires now, and the frame freezes on the floater and
    // the score mid-jump.
    seedWave(g, 3);
    g.score = 120;
    g.banked = 2;
    g.totalBanked = 9;
    g.hull = 3;
    g.flares = 2;
    stageChain(g, 5, 40, 400, 0.2);
    stageMines(g, 500, 400, 5, 220);
    g.pods = [makePod(g.rng, 'right')];
    tryBank(g); // +250 CHAIN x5, floater up, score now 370
    return 24; // a short beat, so the floater is still rising
  }

  if (scene === 'storm') {
    // A storm wave: the current streaks, hull down to one tug, a flare
    // burning and the mines turning toward it.
    seedWave(g, 6);
    g.score = 890;
    g.banked = 5;
    g.totalBanked = 31;
    g.hull = 1;
    g.flares = 1;
    g.longestChain = 4;
    // The tug flies low and left, clear of the centre storm banner, towing
    // its two pods while the flare burns up and right.
    stageChain(g, 2, 470, 580, 0.35);
    g.flaresActive.push({ x: 760, y: 300, t: 0.6, life: FLARE.life });
    // Mines seeded near the flare so the frame shows them turning to it.
    stageMines(g, 760, 300, 8, 190);
    g.pods = [makePod(g.rng, 'left'), makePod(g.rng, 'bottom')];
    g.banner = { text: 'STORM WAVE', sub: 'the current is against you', t: 0.4, life: 2.2 };
    return 60; // a second of real play: mines visibly turn to the flare
  }

  // 'over': the game-over screen. The HUD quota line behind it shows this
  // staged wave's own quota (wave 4 asks for 8), not a fresh game's quota.
  seedWave(g, 4);
  g.score = 1230;
  g.best = 1230;
  g.banked = 3;
  g.quota = waveQuota(4);
  g.totalBanked = 17;
  g.longestChain = 5;
  g.hull = 0;
  g.flares = 0;
  g.tug.x = 620;
  g.tug.y = 430;
  stageMines(g, 620, 430, 4, 300);
  g.mode = 'over';
  return 0;
}
