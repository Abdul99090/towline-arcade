// Towline: the main loop and the game state it owns. The state is one plain
// object that every module reads and writes: the tug, its chain, the pods and
// mines in the water, the score, the wave, the storm. ?shot=cover|chain|
// storm|over&seed=N stages a screenshot scene instead of starting a run.
import { FLARE, HULL_START, TUG, VIEW } from './constants.js';
import { seedWave, topUpPods, updateMines, updatePods } from './harbour.js';
import { createInput } from './input.js';
import { makeRng } from './random.js';
import { draw } from './render.js';
import { stageShot } from './shots.js';
import { Sfx } from './audio.js';
import {
  checkGraze,
  checkPodHits,
  checkTugHits,
  tryBank,
  tryHook,
  updateChain,
  updateFlares,
  useFlare,
} from './tow.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

// One fresh game state: a new run, a new seed, the tug at its berth.
export function createGame() {
  const g = {
    mode: 'title',
    score: 0,
    best: 0,
    wave: 1,
    quota: 5,
    banked: 0,
    totalBanked: 0,
    longestChain: 0,
    hull: HULL_START,
    flares: FLARE.count,
    tug: { x: 640, y: 400, vx: 0, vy: 0, angle: 0, invuln: 0 },
    chain: [],
    pods: [],
    mines: [],
    flaresActive: [],
    floaters: [],
    parts: [],
    storm: false,
    current: { x: 0, y: 0 },
    banner: null,
    calm: 0,
    flash: 0,
    shake: 0,
    time: 0,
    rng: makeRng((Date.now() ^ 0x9e3779b9) >>> 0),
    sfx: new Sfx(),
    input: createInput(canvas),
  };
  try {
    g.best = Number(localStorage.getItem('towline-best') || 0) || 0;
  } catch {
    g.best = 0;
  }
  seedWave(g, 1);
  g.banner = { text: 'WAVE 1', sub: 'tow the pods home', t: 0, life: 2.0 };
  return g;
}

// Start a fresh run from the title screen or after a game over.
export function startRun(g) {
  g.rng = makeRng((Date.now() ^ 0x51ed27) >>> 0);
  g.score = 0;
  g.banked = 0;
  g.totalBanked = 0;
  g.longestChain = 0;
  g.hull = HULL_START;
  g.flares = FLARE.count;
  g.chain = [];
  g.floaters = [];
  g.parts = [];
  g.flaresActive = [];
  g.tug = { x: 640, y: 400, vx: 0, vy: 0, angle: 0, invuln: 0 };
  g.flash = 0;
  g.shake = 0;
  seedWave(g, 1);
  g.banner = { text: 'WAVE 1', sub: 'tow the pods home', t: 0, life: 2.0 };
  g.mode = 'playing';
  g.sfx.start();
}

// Steer the tug: keys thrust, holding the mouse steers toward the pointer.
// The storm current pushes the tug with the water.
function updateTug(g, dt) {
  const t = g.tug;
  const thrust = g.input.thrust();
  if (g.input.mouse.down) {
    const dx = g.input.mouse.x - t.x;
    const dy = g.input.mouse.y - t.y;
    const d = Math.hypot(dx, dy);
    if (d > 12) {
      t.vx += (dx / d) * TUG.accel * dt;
      t.vy += (dy / d) * TUG.accel * dt;
    }
  } else {
    t.vx += thrust.x * TUG.accel * dt;
    t.vy += thrust.y * TUG.accel * dt;
  }
  // Drag: stops feel clean, with only a whisper of drift.
  const drag = Math.exp(-TUG.drag * dt);
  t.vx *= drag;
  t.vy *= drag;
  const speed = Math.hypot(t.vx, t.vy);
  if (speed > TUG.maxSpeed) {
    t.vx = (t.vx / speed) * TUG.maxSpeed;
    t.vy = (t.vy / speed) * TUG.maxSpeed;
  }
  t.x += (t.vx + g.current.x) * dt;
  t.y += (t.vy + g.current.y) * dt;
  // Soft walls: the harbour keeps the tug in the water.
  if (t.x < TUG.radius) {
    t.x = TUG.radius;
    t.vx = Math.abs(t.vx) * 0.4;
  }
  if (t.x > VIEW.w - TUG.radius) {
    t.x = VIEW.w - TUG.radius;
    t.vx = -Math.abs(t.vx) * 0.4;
  }
  if (t.y < TUG.radius) {
    t.y = TUG.radius;
    t.vy = Math.abs(t.vy) * 0.4;
  }
  if (t.y > VIEW.h - TUG.radius) {
    t.y = VIEW.h - TUG.radius;
    t.vy = -Math.abs(t.vy) * 0.4;
  }
  // Face where the tug is going.
  if (speed > 30) {
    const want = Math.atan2(t.vy, t.vx);
    let diff = want - t.angle;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    t.angle += diff * Math.min(1, dt * 10);
  }
}

// One fixed step of the live game.
function update(g, dt) {
  g.time += dt;
  if (g.tug.invuln > 0) g.tug.invuln -= dt;
  if (g.flash > 0) g.flash -= dt;
  if (g.shake > 0) g.shake = Math.max(0, g.shake - dt * 26);
  if (g.banner) {
    g.banner.t += dt;
    if (g.banner.t >= g.banner.life) g.banner = null;
  }
  for (let i = g.floaters.length - 1; i >= 0; i--) {
    const f = g.floaters[i];
    f.t += dt;
    if (f.t >= f.life) g.floaters.splice(i, 1);
  }
  for (let i = g.parts.length - 1; i >= 0; i--) {
    const p = g.parts[i];
    p.t += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (p.t >= p.life) g.parts.splice(i, 1);
  }
  if (g.mode !== 'playing') return;

  // A cleared wave rests a beat, then the next wave seeds.
  if (g.calm > 0) {
    g.calm -= dt;
    if (g.calm <= 0 && g.banked >= g.quota) {
      const next = g.wave + 1;
      seedWave(g, next);
      g.banner = {
        text: g.storm ? `STORM WAVE ${next}` : `WAVE ${next}`,
        sub: g.storm ? 'the current is against you' : `bank ${g.quota} pods`,
        t: 0,
        life: 2.2,
      };
      g.sfx.banner();
    }
  }

  updateTug(g, dt);
  updatePods(g, dt);
  updateMines(g, dt);
  updateChain(g, dt);
  updateFlares(g, dt);
  tryHook(g);
  tryBank(g);
  checkGraze(g);
  checkTugHits(g);
  checkPodHits(g);
  topUpPods(g);
  if (g.score > g.best) g.best = g.score;
}

// Edge-triggered keys: Enter starts, P pauses, R restarts, Space flares.
function handleKeys(g) {
  const input = g.input;
  if (input.wasPressed('KeyR')) {
    startRun(g);
    return;
  }
  if (g.mode === 'title' && input.wasPressed('Enter')) {
    startRun(g);
    return;
  }
  if (g.mode === 'over' && input.wasPressed('Enter')) {
    startRun(g);
    return;
  }
  if (g.mode === 'playing' && input.wasPressed('KeyP')) {
    g.mode = 'paused';
    return;
  }
  if (g.mode === 'paused' && input.wasPressed('KeyP')) {
    g.mode = 'playing';
    return;
  }
  if (g.mode === 'playing' && input.wasPressed('Space')) {
    useFlare(g);
  }
}

const game = createGame();

// The live game state, exposed for the maker's own playtests and screenshots.
// `step` advances the simulation one fixed step without rendering, so a test
// can drive the real rules deterministically.
window.__towline = {
  game,
  startRun: () => startRun(game),
  step: (dt) => update(game, dt || 1 / 60),
  createGame,
  version: 'towline-1.0',
};

const params = new URLSearchParams(location.search);
const shot = params.get('shot');
if (shot) {
  // Screenshot scene: stage the state, play the real rules a few seconds
  // with scripted hands, freeze one frame, and stop. No loop, no input.
  const seed = Number(params.get('seed') || 7);
  const steps = stageShot(game, shot, seed);
  const dt = 1 / 60;
  for (let i = 0; i < steps; i++) update(game, dt);
  draw(game, ctx);
} else {
  let last = performance.now();
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    handleKeys(game);
    update(game, dt);
    draw(game, ctx);
    game.input.clearPressed();
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
}
