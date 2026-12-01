// Towline tuning: every number the game balances on lives in this one file,
// so a balance change is a one-line edit here and nowhere else.
export const VIEW = { w: 1280, h: 800 };

// The tug: quick to answer, quick to stop. A whisper of drift only.
export const TUG = {
  radius: 16,
  accel: 1500,
  maxSpeed: 430,
  drag: 2.6,
  hookReach: 40,
};

// Cargo pods: amber, slow, blinking, drifting in on the tide.
export const POD = {
  radius: 11,
  drift: 26,
  rope: 36,
  blinkPeriod: 1.6,
};

// Mines: dark spiked spheres. The ring is the trigger radius the eye reads.
export const MINE = {
  radius: 14,
  ring: 38,
  graze: 58,
  baseSpeed: 42,
  speedPerWave: 5,
  baseTurn: 0.9,
  turnPerWave: 0.22,
  senseRange: 230,
};

// The dock berth: a lit gate on the left edge, mid-height.
export const DOCK = { x: 0, y: 300, w: 78, h: 200 };

// Scoring: a lone pod pays 10; a chain pays ten times its length squared.
export const CHAIN_SCORE = 10;
export const GRAZE_SCORE = 5;

// Flares: three a game, three seconds each, mines inside the radius forget the tug.
export const FLARE = { count: 3, life: 3, radius: 280 };

// A storm wave pushes everything sideways with this much current.
export const STORM_CURRENT = { min: 34, max: 52 };

export const HULL_START = 3;
export const FREE_PODS_KEPT = 5;

// Wave N asks for 4 + N pods banked, and fields 2 + N mines.
export function waveQuota(wave) {
  return 4 + wave;
}
export function waveMines(wave) {
  return 2 + wave;
}
export function isStormWave(wave) {
  return wave % 3 === 0;
}
