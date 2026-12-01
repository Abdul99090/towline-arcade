// Rendering for Towline: one bold hand-drawn canvas look. Deep-teal night
// water with sonar rings breathing out from the dock, a white-and-orange tug
// with a foam wake, amber pods, magenta-ringed mines. The HUD is part of the
// game: score top centre, wave and quota top right, hull and flares bottom
// left, and a CHAIN xN tag that follows a loaded tug.
import { DOCK, MINE, POD, TUG, VIEW } from './constants.js';
import { nearestMine } from './harbour.js';

// Draw one frame of the whole game: water, field, HUD, banners and screens.
export function draw(g, ctx) {
  ctx.save();
  if (g.shake > 0.3) {
    ctx.translate((Math.random() - 0.5) * g.shake, (Math.random() - 0.5) * g.shake);
  }
  drawWater(g, ctx);
  drawDock(g, ctx);
  drawPods(g, ctx);
  drawMines(g, ctx);
  drawFlares(g, ctx);
  drawChain(g, ctx);
  drawTug(g, ctx);
  drawParticles(g, ctx);
  drawFloaters(g, ctx);
  if (g.storm && g.mode === 'playing') drawRain(g, ctx);
  ctx.restore();
  drawHud(g, ctx);
  if (g.banner) drawBanner(g, ctx);
  if (g.mode === 'title') drawTitle(g, ctx);
  if (g.mode === 'paused') drawPaused(ctx);
  if (g.mode === 'over') drawGameOver(g, ctx);
  if (g.flash > 0) {
    ctx.fillStyle = `rgba(255,60,60,${Math.min(0.35, g.flash * 0.5)})`;
    ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  }
}

// Night water: a deep-teal gradient, faint grid chop, and sonar rings
// breathing out from the dock mouth.
function drawWater(g, ctx) {
  const grad = ctx.createLinearGradient(0, 0, 0, VIEW.h);
  grad.addColorStop(0, '#04222e');
  grad.addColorStop(0.55, '#06303d');
  grad.addColorStop(1, '#031a24');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.strokeStyle = 'rgba(120,220,255,0.05)';
  ctx.lineWidth = 1;
  for (let x = 0; x <= VIEW.w; x += 64) {
    ctx.beginPath();
    ctx.moveTo(x, 0);
    ctx.lineTo(x, VIEW.h);
    ctx.stroke();
  }
  for (let y = 0; y <= VIEW.h; y += 64) {
    ctx.beginPath();
    ctx.moveTo(0, y);
    ctx.lineTo(VIEW.w, y);
    ctx.stroke();
  }
  // Sonar rings breathing out from the dock.
  const period = 3.2;
  for (let i = 0; i < 3; i++) {
    const phase = ((g.time / period) + i / 3) % 1;
    const r = 30 + phase * 260;
    ctx.strokeStyle = `rgba(80,220,255,${0.22 * (1 - phase)})`;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(DOCK.x + 10, DOCK.y + DOCK.h / 2, r, -Math.PI / 2.6, Math.PI / 2.6);
    ctx.stroke();
  }
}

// The dock berth: a lit gate on the left edge with light spilling out.
function drawDock(g, ctx) {
  const cx = DOCK.x + 14;
  const cy = DOCK.y + DOCK.h / 2;
  const glow = ctx.createRadialGradient(cx, cy, 8, cx, cy, 190);
  glow.addColorStop(0, 'rgba(255,214,120,0.5)');
  glow.addColorStop(1, 'rgba(255,214,120,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, DOCK.y - 90, 260, DOCK.h + 180);
  ctx.fillStyle = '#ffd166';
  ctx.fillRect(0, DOCK.y, 10, DOCK.h);
  ctx.fillStyle = '#8a6d1f';
  ctx.fillRect(10, DOCK.y, 6, DOCK.h);
  ctx.fillStyle = '#1a1206';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.textAlign = 'center';
  // Centred inside the 78px gate so no letter is clipped by the screen edge.
  ctx.fillText('DOCK', 40, DOCK.y + DOCK.h / 2 + 7);
  // Berth lights along the gate.
  for (let i = 0; i < 5; i++) {
    const y = DOCK.y + 22 + i * ((DOCK.h - 44) / 4);
    ctx.fillStyle = i % 2 === 0 ? '#fff3c4' : '#ffd166';
    ctx.beginPath();
    ctx.arc(5, y, 3, 0, Math.PI * 2);
    ctx.fill();
  }
}

// Free pods: amber crates blinking on the tide.
function drawPods(g, ctx) {
  for (const p of g.pods) {
    const blink = 0.55 + 0.45 * Math.sin(p.phase);
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = `rgba(255,184,77,${0.25 * blink})`;
    ctx.beginPath();
    ctx.arc(0, 0, p.r + 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffb84d';
    ctx.strokeStyle = '#7a4d00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = '#7a4d00';
    ctx.beginPath();
    ctx.moveTo(-p.r, 0);
    ctx.lineTo(p.r, 0);
    ctx.moveTo(0, -p.r);
    ctx.lineTo(0, p.r);
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(-3, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// Mines: dark spiked spheres with a pulsing red trigger ring; the nearest
// mine wears a small warning chevron so the eye lands on the real threat.
function drawMines(g, ctx) {
  const near = nearestMine(g);
  for (const m of g.mines) {
    const pulse = 0.55 + 0.35 * Math.sin(g.time * 4 + m.x * 0.01);
    ctx.save();
    ctx.translate(m.x, m.y);
    // Trigger ring.
    ctx.strokeStyle = `rgba(255,60,120,${pulse})`;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(0, 0, m.ring, 0, Math.PI * 2);
    ctx.stroke();
    // Spikes.
    ctx.strokeStyle = '#3a3f4a';
    ctx.lineWidth = 3;
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + m.angle * 0.3;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a) * m.r * 0.7, Math.sin(a) * m.r * 0.7);
      ctx.lineTo(Math.cos(a) * (m.r + 7), Math.sin(a) * (m.r + 7));
      ctx.stroke();
    }
    // Dark body with a red glint.
    const body = ctx.createRadialGradient(-4, -5, 2, 0, 0, m.r + 2);
    body.addColorStop(0, '#4a5160');
    body.addColorStop(0.6, '#1c2027');
    body.addColorStop(1, '#0a0c10');
    ctx.fillStyle = body;
    ctx.beginPath();
    ctx.arc(0, 0, m.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ff3c78';
    ctx.beginPath();
    ctx.arc(-4, -5, 3, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    // Warning chevron above the nearest mine.
    if (m === near && g.mode === 'playing') {
      const bob = Math.sin(g.time * 6) * 3;
      ctx.fillStyle = '#ff3c78';
      ctx.beginPath();
      ctx.moveTo(m.x, m.y - m.ring - 16 + bob);
      ctx.lineTo(m.x - 9, m.y - m.ring - 28 + bob);
      ctx.lineTo(m.x + 9, m.y - m.ring - 28 + bob);
      ctx.closePath();
      ctx.fill();
      ctx.font = 'bold 13px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('!', m.x, m.y - m.ring - 32 + bob);
    }
  }
}

// Burning flares: a bright point of light mines drift toward.
function drawFlares(g, ctx) {
  for (const f of g.flaresActive) {
    const left = 1 - f.t / f.life;
    const glow = ctx.createRadialGradient(f.x, f.y, 2, f.x, f.y, 60);
    glow.addColorStop(0, `rgba(255,220,120,${0.9 * left})`);
    glow.addColorStop(1, 'rgba(255,120,40,0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(f.x, f.y, 60, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(f.x, f.y, 5 + 2 * left, 0, Math.PI * 2);
    ctx.fill();
  }
}

// The towline: a rope from tug to pod to pod, then the chained pods.
function drawChain(g, ctx) {
  if (g.chain.length === 0) return;
  ctx.strokeStyle = '#e8dcc0';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(g.tug.x, g.tug.y);
  for (const p of g.chain) ctx.lineTo(p.x, p.y);
  ctx.stroke();
  for (const p of g.chain) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.fillStyle = '#ffb84d';
    ctx.strokeStyle = '#7a4d00';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(0, 0, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#fff3c4';
    ctx.beginPath();
    ctx.arc(-3, -3, 2.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
}

// The tug: a white-and-orange salvage boat, blinking while invulnerable,
// with a foam wake trailing behind it.
function drawTug(g, ctx) {
  const t = g.tug;
  if (t.invuln > 0 && Math.floor(g.time * 12) % 2 === 0) return; // mercy blink
  ctx.save();
  ctx.translate(t.x, t.y);
  ctx.rotate(t.angle);
  // Foam wake.
  ctx.fillStyle = 'rgba(200,240,255,0.35)';
  ctx.beginPath();
  ctx.ellipse(-22, 0, 12 + Math.random() * 4, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(200,240,255,0.22)';
  ctx.beginPath();
  ctx.ellipse(-32, 0, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Hull: white with an orange stripe.
  ctx.fillStyle = '#f4f6f8';
  ctx.strokeStyle = '#22303a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(20, 0);
  ctx.lineTo(8, -11);
  ctx.lineTo(-14, -11);
  ctx.lineTo(-18, 0);
  ctx.lineTo(-14, 11);
  ctx.lineTo(8, 11);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(-14, -11, 22, 5);
  // Cabin and funnel.
  ctx.fillStyle = '#ff7a1a';
  ctx.fillRect(-6, -6, 12, 12);
  ctx.fillStyle = '#22303a';
  ctx.fillRect(-4, -4, 6, 8);
  ctx.fillStyle = '#ffd166';
  ctx.beginPath();
  ctx.arc(14, 0, 3, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // The floating CHAIN xN tag follows a loaded tug, clamped inside the screen
  // so it never slips off the top edge when the tug flies high.
  if (g.chain.length > 0 && g.mode === 'playing') {
    const label = `CHAIN x${g.chain.length}`;
    ctx.font = 'bold 17px system-ui, sans-serif';
    const w = ctx.measureText(label).width + 18;
    const x = t.x - w / 2;
    const y = Math.max(8, t.y - 52);
    ctx.fillStyle = 'rgba(6,26,34,0.85)';
    ctx.strokeStyle = '#ffc857';
    ctx.lineWidth = 1.5;
    roundRect(ctx, x, y, w, 26, 8);
    ctx.fill();
    ctx.stroke();
    ctx.fillStyle = '#ffc857';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, t.x, y + 14);
    ctx.textBaseline = 'alphabetic';
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawParticles(g, ctx) {
  for (const p of g.parts) {
    ctx.globalAlpha = Math.max(0, 1 - p.t / p.life);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function drawFloaters(g, ctx) {
  ctx.textAlign = 'center';
  ctx.font = 'bold 18px system-ui, sans-serif';
  for (const f of g.floaters) {
    const k = f.t / f.life;
    ctx.globalAlpha = 1 - k;
    ctx.fillStyle = f.color;
    ctx.fillText(f.text, f.x, f.y - k * 34);
  }
  ctx.globalAlpha = 1;
}

// Storm rain: slanted streaks blown sideways by the current.
function drawRain(g, ctx) {
  ctx.strokeStyle = 'rgba(170,220,255,0.28)';
  ctx.lineWidth = 1.5;
  const slant = Math.sign(g.current.x || 1) * 0.45;
  for (let i = 0; i < 90; i++) {
    const x = ((i * 137.5 + g.time * 420) % (VIEW.w + 80)) - 40;
    const y = (i * 89.3 + g.time * 620) % VIEW.h;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + slant * 26, y + 26);
    ctx.stroke();
  }
}

// HUD: score top centre with best beneath, wave and quota top right,
// hull tugs and flare icons bottom left.
function drawHud(g, ctx) {
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f4f6f8';
  ctx.font = 'bold 44px system-ui, sans-serif';
  ctx.fillText(String(g.score), VIEW.w / 2, 52);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText(`BEST ${g.best}`, VIEW.w / 2, 76);
  ctx.textAlign = 'right';
  ctx.fillStyle = '#f4f6f8';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`WAVE ${g.wave}`, VIEW.w - 24, 40);
  ctx.fillStyle = '#ffc857';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`PODS ${g.banked}/${g.quota}`, VIEW.w - 24, 68);
  if (g.storm) {
    ctx.fillStyle = '#7dd8ff';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.fillText('STORM', VIEW.w - 24, 92);
  }
  // Hull: little tug icons; flares: little flame icons beside them.
  drawHullIcons(g, ctx);
  drawFlareIcons(g, ctx);
}

function drawHullIcons(g, ctx) {
  for (let i = 0; i < g.hull; i++) {
    const x = 34 + i * 34;
    const y = VIEW.h - 30;
    ctx.save();
    ctx.translate(x, y);
    ctx.fillStyle = '#f4f6f8';
    ctx.beginPath();
    ctx.moveTo(12, 0);
    ctx.lineTo(5, -7);
    ctx.lineTo(-9, -7);
    ctx.lineTo(-11, 0);
    ctx.lineTo(-9, 7);
    ctx.lineTo(5, 7);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#ff7a1a';
    ctx.fillRect(-9, -7, 14, 3.5);
    ctx.restore();
  }
  ctx.textAlign = 'left';
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('HULL', 24, VIEW.h - 48);
}

function drawFlareIcons(g, ctx) {
  const startX = 34 + g.hull * 34 + 18;
  for (let i = 0; i < g.flares; i++) {
    const x = startX + i * 22;
    const y = VIEW.h - 30;
    ctx.fillStyle = '#ffd166';
    ctx.beginPath();
    ctx.moveTo(x, y - 9);
    ctx.quadraticCurveTo(x + 7, y + 2, x + 3, y + 7);
    ctx.quadraticCurveTo(x, y + 10, x - 3, y + 7);
    ctx.quadraticCurveTo(x - 7, y + 2, x, y - 9);
    ctx.fill();
  }
  if (g.flares > 0) {
    ctx.textAlign = 'left';
    ctx.fillStyle = '#9fd8e8';
    ctx.font = '13px system-ui, sans-serif';
    ctx.fillText('FLARES', startX - 6, VIEW.h - 48);
  }
}

function drawBanner(g, ctx) {
  const b = g.banner;
  const k = b.t / b.life;
  const alpha = k < 0.15 ? k / 0.15 : k > 0.75 ? (1 - k) / 0.25 : 1;
  ctx.save();
  ctx.globalAlpha = Math.max(0, Math.min(1, alpha));
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText(b.text, VIEW.w / 2, VIEW.h / 2 - 10);
  if (b.sub) {
    ctx.fillStyle = '#e8f6fa';
    ctx.font = '22px system-ui, sans-serif';
    ctx.fillText(b.sub, VIEW.w / 2, VIEW.h / 2 + 30);
  }
  ctx.restore();
}

function drawTitle(g, ctx) {
  ctx.fillStyle = 'rgba(3,20,28,0.72)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.fillText('TOWLINE', VIEW.w / 2, 250);
  ctx.fillStyle = '#e8f6fa';
  ctx.font = '26px system-ui, sans-serif';
  ctx.fillText('Tow the pods. Bank the chain. Dodge the mines.', VIEW.w / 2, 300);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillText('WASD / arrows to thrust  •  hold mouse to steer', VIEW.w / 2, 380);
  ctx.fillText('SPACE drops a flare  •  P pauses  •  R restarts', VIEW.w / 2, 412);
  ctx.fillText('Hook pods onto your line — a chain of N banks 10 x N x N.', VIEW.w / 2, 444);
  ctx.fillText('A mine on the tug costs a hull; a mine on a pod takes the chain.', VIEW.w / 2, 476);
  const pulse = 0.6 + 0.4 * Math.sin(g.time * 4);
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('press ENTER to begin', VIEW.w / 2, 560);
}

function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(3,20,28,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#e8f6fa';
  ctx.font = 'bold 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2);
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText('press P to resume', VIEW.w / 2, VIEW.h / 2 + 40);
}

// Game over: final score, wave reached, pods banked, longest chain, restart.
function drawGameOver(g, ctx) {
  ctx.fillStyle = 'rgba(3,16,22,0.78)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ff5a5a';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText('GAME OVER', VIEW.w / 2, 240);
  ctx.fillStyle = '#f4f6f8';
  ctx.font = 'bold 40px system-ui, sans-serif';
  ctx.fillText(`SCORE ${g.score}`, VIEW.w / 2, 320);
  ctx.fillStyle = '#9fd8e8';
  ctx.font = '24px system-ui, sans-serif';
  ctx.fillText(`reached WAVE ${g.wave}  •  banked ${g.totalBanked} pods  •  longest chain x${g.longestChain}`, VIEW.w / 2, 372);
  ctx.fillText(`BEST ${g.best}`, VIEW.w / 2, 410);
  const pulse = 0.6 + 0.4 * Math.sin(g.time * 4);
  ctx.fillStyle = `rgba(255,255,255,${pulse})`;
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('press R to restart', VIEW.w / 2, 500);
}
