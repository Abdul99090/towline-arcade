// Tiny WebAudio bleeps for Towline, all synthesised in code: no audio files,
// no network, just an oscillator, a gain envelope and a frequency slide.
// Every sound is a short function; the game calls them at the moment the
// thing they name happens, so the ear always knows why it heard something.
export class Sfx {
  constructor() {
    this.ctx = null;
    this.muted = false;
  }

  // Lazily created on first user gesture, so browsers allow it.
  ensure() {
    if (!this.ctx) {
      try {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (AC) this.ctx = new AC();
      } catch {
        this.ctx = null;
      }
    }
    if (this.ctx && this.ctx.state === 'suspended') void this.ctx.resume();
    return this.ctx;
  }

  // One blip: a sine or square wave sliding from `from` Hz to `to` Hz.
  blip(from, to, seconds, type, volume) {
    if (this.muted) return;
    const ctx = this.ensure();
    if (!ctx) return;
    const t0 = ctx.currentTime;
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = type || 'sine';
    osc.frequency.setValueAtTime(from, t0);
    osc.frequency.exponentialRampToValueAtTime(Math.max(1, to), t0 + seconds);
    gain.gain.setValueAtTime(volume || 0.12, t0);
    gain.gain.exponentialRampToValueAtTime(0.0001, t0 + seconds);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t0);
    osc.stop(t0 + seconds + 0.02);
  }

  // Hook snap: a short rising chirp when a pod joins the line.
  hook() {
    this.blip(520, 880, 0.09, 'square', 0.07);
  }

  // Bank arpeggio: one note per pod in the chain, climbing with the length,
  // scheduled on the audio clock so the notes land evenly even under load.
  bank(chainLength) {
    const ctx = this.ensure();
    if (!ctx) return;
    const base = 392;
    const t0 = ctx.currentTime + 0.01;
    for (let i = 0; i < chainLength; i++) {
      const freq = base * Math.pow(1.122, i);
      const at = t0 + i * 0.07;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, at);
      osc.frequency.exponentialRampToValueAtTime(freq * 1.5, at + 0.12);
      gain.gain.setValueAtTime(0.1, at);
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.12);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(at);
      osc.stop(at + 0.14);
    }
  }

  // Graze tick: a thin high tick for skimming a mine's ring.
  graze() {
    this.blip(1400, 1800, 0.05, 'sine', 0.08);
  }

  // Flare whoosh: a falling sawtooth that sounds like a flare lighting.
  flare() {
    this.blip(900, 160, 0.35, 'sawtooth', 0.06);
  }

  // Explosion: a low thud with a noise-ish falling square wave.
  explosion() {
    this.blip(220, 38, 0.45, 'square', 0.16);
    this.blip(110, 30, 0.6, 'sine', 0.18);
  }

  // Wave banner: two rising notes when a wave clears or a storm is announced.
  banner() {
    this.blip(330, 330, 0.1, 'triangle', 0.09);
    setTimeout(() => this.blip(494, 494, 0.16, 'triangle', 0.09), 110);
  }

  // Game over: three descending notes, low and final.
  gameOver() {
    const notes = [392, 311, 233];
    notes.forEach((f, i) => setTimeout(() => this.blip(f, f * 0.94, 0.3, 'triangle', 0.1), i * 180));
  }

  // Start: a single bright note when a run begins.
  start() {
    this.blip(523, 784, 0.14, 'triangle', 0.09);
  }
}
