// Every pixel of Cinder Clash: the dusk rooftop, the two fighters drawn as
// vector canvas paths (no sprites, no images), the projectiles, the sparks
// and the HUD. The renderer only reads the world — it never changes it —
// so the same draw call serves the live game and the screenshot stager.

import {
  ARENA_LEFT,
  ARENA_RIGHT,
  FIGHTER_HALF_WIDTH,
  FIGHTER_HEIGHT,
  FLOOR_Y,
  MAX_HP,
  MAX_METER,
  REMATCH_BUTTON,
  ROUNDS_TO_WIN,
  TITLE_BUTTONS,
  VIEW_HEIGHT,
  VIEW_WIDTH,
} from './config.js';
import { PHASE } from './world.js';
import { STATE } from './fighter.js';

// The skyline is drawn once per frame from a fixed table, so the windows
// never flicker: two layers, far and near, each a row of rooftops.
const FAR_BUILDINGS = [
  { x: 0, w: 90, h: 150 }, { x: 82, w: 70, h: 190 }, { x: 146, w: 110, h: 130 },
  { x: 250, w: 80, h: 175 }, { x: 324, w: 95, h: 140 }, { x: 414, w: 70, h: 205 },
  { x: 478, w: 105, h: 155 }, { x: 578, w: 85, h: 185 }, { x: 658, w: 100, h: 135 },
  { x: 752, w: 75, h: 195 }, { x: 822, w: 95, h: 145 }, { x: 912, w: 60, h: 170 },
];
const NEAR_BUILDINGS = [
  { x: -10, w: 150, h: 90 }, { x: 140, w: 120, h: 120 }, { x: 260, w: 170, h: 80 },
  { x: 430, w: 130, h: 110 }, { x: 560, w: 160, h: 85 }, { x: 720, w: 130, h: 115 },
  { x: 850, w: 130, h: 90 },
];
const LIT_WINDOWS = [
  [18, 300, 1], [48, 330, 0], [100, 260, 1], [168, 320, 1], [200, 290, 0],
  [268, 310, 1], [340, 280, 0], [360, 330, 1], [430, 250, 1], [500, 300, 0],
  [520, 340, 1], [600, 270, 1], [676, 320, 0], [700, 290, 1], [770, 250, 1],
  [840, 310, 0], [860, 280, 1], [920, 320, 1],
];

export function drawWorld(ctx, world) {
  ctx.save();
  if (world.shake > 0) {
    ctx.translate((Math.random() - 0.5) * world.shake, (Math.random() - 0.5) * world.shake);
  }
  drawStage(ctx, world.frame);
  for (const shot of world.projectiles) drawProjectile(ctx, shot);
  // The fighter further back (higher y) draws first; on a flat floor that
  // is simply the one standing behind, so draw P2 first when P1 is left.
  const [first, second] = world.p1.x <= world.p2.x ? [world.p2, world.p1] : [world.p1, world.p2];
  drawFighter(ctx, first, world.frame);
  drawFighter(ctx, second, world.frame);
  drawSparks(ctx, world.sparks);
  drawHud(ctx, world);
  if (world.phase === PHASE.TITLE) drawTitle(ctx, world);
  if (world.banner) drawBanner(ctx, world.banner, world.subBanner);
  if (world.phase === PHASE.MATCH_END) drawButton(ctx, REMATCH_BUTTON);
  ctx.restore();
}

function drawStage(ctx, frame) {
  // Dusk sky: deep violet at the top melting into ember orange at the floor.
  const sky = ctx.createLinearGradient(0, 0, 0, FLOOR_Y);
  sky.addColorStop(0, '#241536');
  sky.addColorStop(0.45, '#5b2a4a');
  sky.addColorStop(0.8, '#c65a2e');
  sky.addColorStop(1, '#f08a3c');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, VIEW_WIDTH, FLOOR_Y + 2);

  // The low sun, half-sunk behind the far skyline, with a soft halo.
  const sunX = 700;
  const sunY = 330;
  const halo = ctx.createRadialGradient(sunX, sunY, 10, sunX, sunY, 130);
  halo.addColorStop(0, 'rgba(255, 214, 120, 0.85)');
  halo.addColorStop(0.5, 'rgba(255, 150, 70, 0.35)');
  halo.addColorStop(1, 'rgba(255, 150, 70, 0)');
  ctx.fillStyle = halo;
  ctx.fillRect(sunX - 130, sunY - 130, 260, 260);
  ctx.fillStyle = '#ffd97a';
  ctx.beginPath();
  ctx.arc(sunX, sunY, 46, 0, Math.PI * 2);
  ctx.fill();

  // Far skyline: dark violet slabs, a few windows lit gold.
  ctx.fillStyle = '#3a2340';
  for (const b of FAR_BUILDINGS) ctx.fillRect(b.x, FLOOR_Y - b.h, b.w, b.h);
  for (const [x, y, lit] of LIT_WINDOWS) {
    if (!lit) continue;
    ctx.fillStyle = 'rgba(255, 205, 110, 0.9)';
    ctx.fillRect(x, y, 10, 14);
  }
  ctx.fillStyle = '#241536';
  for (const b of NEAR_BUILDINGS) ctx.fillRect(b.x, FLOOR_Y - b.h, b.w, b.h);

  // String lights sagging between two poles above the rooftop.
  ctx.strokeStyle = '#2c1b33';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(60, 210);
  ctx.quadraticCurveTo(480, 268, 900, 210);
  ctx.stroke();
  for (let i = 0; i <= 14; i++) {
    const t = i / 14;
    const x = 60 + (900 - 60) * t;
    const y = 210 + Math.sin(t * Math.PI) * 34;
    const glow = 0.7 + 0.3 * Math.sin(frame * 0.06 + i * 1.7);
    ctx.fillStyle = i % 2 === 0 ? `rgba(255, 190, 90, ${glow})` : `rgba(140, 240, 220, ${glow})`;
    ctx.beginPath();
    ctx.arc(x, y + 8, 4, 0, Math.PI * 2);
    ctx.fill();
  }

  // The rooftop floor: dark slabs, a pale edge, and a sunset puddle that
  // catches the sky.
  ctx.fillStyle = '#33222e';
  ctx.fillRect(0, FLOOR_Y, VIEW_WIDTH, VIEW_HEIGHT - FLOOR_Y);
  ctx.fillStyle = '#4a3040';
  ctx.fillRect(0, FLOOR_Y, VIEW_WIDTH, 6);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
  ctx.lineWidth = 1;
  for (let x = 30; x < VIEW_WIDTH; x += 90) {
    ctx.beginPath();
    ctx.moveTo(x, FLOOR_Y + 8);
    ctx.lineTo(x, VIEW_HEIGHT);
    ctx.stroke();
  }
  const puddle = ctx.createLinearGradient(0, 486, 0, 522);
  puddle.addColorStop(0, 'rgba(255, 150, 70, 0.5)');
  puddle.addColorStop(1, 'rgba(120, 50, 80, 0.25)');
  ctx.fillStyle = puddle;
  ctx.beginPath();
  ctx.ellipse(480, 504, 190, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  // Arena bounds: two faint rooftop vents mark the edges fighters cannot pass.
  ctx.fillStyle = '#241722';
  ctx.fillRect(ARENA_LEFT - 18, FLOOR_Y - 26, 22, 26);
  ctx.fillRect(ARENA_RIGHT - 4, FLOOR_Y - 26, 22, 26);
  ctx.fillStyle = '#5b3a4d';
  ctx.fillRect(ARENA_LEFT - 18, FLOOR_Y - 26, 22, 4);
  ctx.fillRect(ARENA_RIGHT - 4, FLOOR_Y - 26, 22, 4);
}

function drawProjectile(ctx, shot) {
  ctx.save();
  ctx.shadowColor = shot.color;
  ctx.shadowBlur = 18;
  ctx.fillStyle = shot.color;
  ctx.beginPath();
  ctx.ellipse(shot.x, shot.y, 26, 12, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = shot.core;
  ctx.beginPath();
  ctx.ellipse(shot.x, shot.y, 14, 6, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawSparks(ctx, sparks) {
  ctx.save();
  for (const s of sparks) {
    ctx.globalAlpha = Math.max(0, s.life / s.maxLife);
    ctx.fillStyle = s.color;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

// --- the fighters: vector figures with distinct silhouettes ---
//
// Ember is broad and spiky-haired, drawn in warm reds; Gale is lean and
// hooded, in teal. Both are built from the same skeleton (legs, torso,
// head, arms) so the poses stay comparable: the arms extend on a strike,
// the body leans into a walk, and a block raises both forearms.

function drawFighter(ctx, fighter, frame) {
  const def = fighter.def;
  const f = fighter.facing;
  const x = fighter.x;
  const ground = fighter.y;
  ctx.save();
  ctx.translate(x, ground);

  if (fighter.state === STATE.KO) {
    // Lying flat on the floor, with circling stars above the head.
    ctx.translate(0, -14);
    ctx.scale(f, 1);
    drawLyingBody(ctx, def);
    ctx.restore();
    ctx.save();
    ctx.translate(x - f * 46, ground - 52);
    drawStars(ctx, frame);
    ctx.restore();
    return;
  }

  const bob = fighter.state === STATE.WALK ? Math.sin(fighter.walkPhase) * 2 : Math.sin(frame * 0.04) * 1.2;
  const lean = fighter.state === STATE.WALK ? 0.07 * f : 0;
  ctx.scale(f, 1);
  ctx.rotate(lean);
  ctx.translate(0, bob);

  const height = FIGHTER_HEIGHT;
  const hipY = -62;
  const shoulderY = -height + 26;
  const headY = -height + 8;
  const crouch = fighter.blocking ? 10 : 0;

  // Shadow on the floor, shrinking as the fighter jumps.
  const airHeight = FLOOR_Y - ground;
  const shadowScale = Math.max(0.4, 1 - airHeight / 320);
  ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
  ctx.beginPath();
  ctx.ellipse(0, -bob + (fighter.airborne ? airHeight : 0) + 2, 30 * shadowScale, 6 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();

  drawLegs(ctx, fighter, hipY, crouch);
  drawTorso(ctx, def, shoulderY, hipY, crouch);
  drawArms(ctx, fighter, shoulderY, crouch);
  drawHead(ctx, fighter, headY, crouch);
  ctx.restore();
}

function drawLegs(ctx, fighter, hipY, crouch) {
  const step = fighter.state === STATE.WALK ? Math.sin(fighter.walkPhase) * 12 : 0;
  const air = fighter.airborne;
  ctx.strokeStyle = '#221722';
  ctx.lineWidth = 11;
  ctx.lineCap = 'round';
  // Back leg, front leg: one plants, one swings.
  ctx.beginPath();
  ctx.moveTo(0, hipY + crouch);
  ctx.lineTo(-10 - step * 0.4, air ? -34 : 0);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(0, hipY + crouch);
  ctx.lineTo(12 + step * 0.6, air ? -30 : 0);
  ctx.stroke();
  ctx.fillStyle = '#f5ead6';
  ctx.beginPath();
  ctx.ellipse(-10 - step * 0.4, air ? -32 : -3, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.ellipse(12 + step * 0.6, air ? -28 : -3, 10, 5, 0, 0, Math.PI * 2);
  ctx.fill();
}

function drawTorso(ctx, def, shoulderY, hipY, crouch) {
  ctx.fillStyle = def.body;
  ctx.beginPath();
  ctx.moveTo(-16, hipY + crouch);
  ctx.quadraticCurveTo(-20, shoulderY + 14, -13, shoulderY);
  ctx.lineTo(13, shoulderY);
  ctx.quadraticCurveTo(20, shoulderY + 14, 16, hipY + crouch);
  ctx.closePath();
  ctx.fill();
  // Belt and trim.
  ctx.fillStyle = def.dark;
  ctx.fillRect(-17, hipY + crouch - 6, 34, 7);
  ctx.fillStyle = def.trim;
  ctx.fillRect(-4, hipY + crouch - 6, 8, 7);
}

function drawArms(ctx, fighter, shoulderY, crouch) {
  const def = fighter.def;
  const attacking = fighter.state === STATE.ATTACK && fighter.move;
  const blocking = fighter.blocking;
  ctx.strokeStyle = def.body;
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  if (attacking) {
    // The striking arm extends toward the foe; the other tucks back.
    const progress = attackExtension(fighter);
    const reach = fighter.move.name === 'kick' ? 0 : progress * 46;
    const armY = shoulderY + 12 + crouch * 0.5;
    if (fighter.move.name === 'kick') {
      // A kick extends the front leg instead of an arm.
      ctx.strokeStyle = '#221722';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(0, -62 + crouch);
      ctx.lineTo(progress * 58, -58);
      ctx.stroke();
      ctx.fillStyle = '#f5ead6';
      ctx.beginPath();
      ctx.ellipse(progress * 58, -58, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.body;
      ctx.lineWidth = 9;
    }
    ctx.beginPath();
    ctx.moveTo(-4, armY);
    ctx.lineTo(14 + reach, armY - 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(-6, armY + 8);
    ctx.lineTo(-16, armY + 20);
    ctx.stroke();
    // Fist or, for a special, a glowing palm.
    if (fighter.move.name === 'special' && progress > 0.6) {
      ctx.fillStyle = def.projectile;
      ctx.shadowColor = def.projectile;
      ctx.shadowBlur = 16;
      ctx.beginPath();
      ctx.arc(16 + reach, armY - 4, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.shadowBlur = 0;
    } else {
      ctx.fillStyle = '#f5ead6';
      ctx.beginPath();
      ctx.arc(16 + reach, armY - 4, 7, 0, Math.PI * 2);
      ctx.fill();
    }
    return;
  }
  if (blocking) {
    // Both forearms raised vertical in front of the face.
    ctx.beginPath();
    ctx.moveTo(-2, shoulderY + 12);
    ctx.lineTo(16, shoulderY - 6);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(2, shoulderY + 20);
    ctx.lineTo(20, shoulderY + 2);
    ctx.stroke();
    ctx.fillStyle = '#f5ead6';
    ctx.beginPath();
    ctx.arc(16, shoulderY - 6, 6, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(20, shoulderY + 2, 6, 0, Math.PI * 2);
    ctx.fill();
    return;
  }
  // Guard: fists up, elbows in.
  const sway = Math.sin(fighter.walkPhase) * 2;
  ctx.beginPath();
  ctx.moveTo(-4, shoulderY + 12);
  ctx.lineTo(14, shoulderY + 2 + sway);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-6, shoulderY + 20);
  ctx.lineTo(10, shoulderY + 16 - sway);
  ctx.stroke();
  ctx.fillStyle = '#f5ead6';
  ctx.beginPath();
  ctx.arc(15, shoulderY + 2 + sway, 6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(11, shoulderY + 16 - sway, 6, 0, Math.PI * 2);
  ctx.fill();
}

function attackExtension(fighter) {
  const move = fighter.move;
  const t = fighter.stateFrame;
  if (t <= move.startup) return t / move.startup;
  if (t <= move.startup + move.active) return 1;
  return Math.max(0, 1 - (t - move.startup - move.active) / move.recover);
}

function drawHead(ctx, fighter, headY, crouch) {
  const def = fighter.def;
  const y = headY + crouch * 0.6;
  if (fighter.def.id === 'ember') {
    // Spiky yellow hair, swept back.
    ctx.fillStyle = def.hair;
    ctx.beginPath();
    ctx.moveTo(-14, y - 2);
    ctx.lineTo(-20, y - 22);
    ctx.lineTo(-10, y - 14);
    ctx.lineTo(-6, y - 28);
    ctx.lineTo(2, y - 15);
    ctx.lineTo(10, y - 26);
    ctx.lineTo(12, y - 12);
    ctx.lineTo(16, y - 4);
    ctx.lineTo(-14, y - 2);
    ctx.closePath();
    ctx.fill();
  } else {
    // A hood, pointed at the back.
    ctx.fillStyle = def.dark;
    ctx.beginPath();
    ctx.moveTo(-14, y + 6);
    ctx.quadraticCurveTo(-20, y - 16, -6, y - 20);
    ctx.lineTo(10, y - 18);
    ctx.quadraticCurveTo(16, y - 6, 12, y + 6);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = def.trim;
    ctx.fillRect(-14, y + 4, 28, 3);
  }
  // Face: skin, one determined eye, a headband for Ember, a mask for Gale.
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(2, y, 11, 0, Math.PI * 2);
  ctx.fill();
  if (fighter.def.id === 'ember') {
    ctx.fillStyle = def.body;
    ctx.fillRect(-9, y - 8, 22, 4);
  } else {
    ctx.fillStyle = def.dark;
    ctx.fillRect(-6, y + 2, 18, 7);
  }
  ctx.fillStyle = '#1d1420';
  ctx.beginPath();
  ctx.arc(7, y - 2, 2.2, 0, Math.PI * 2);
  ctx.fill();
  // Hit flash: a white blink on the frame a strike lands.
  if (fighter.state === STATE.HITSTUN && fighter.stateFrame <= 3) {
    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(2, y - 4, 13, 0, Math.PI * 2);
    ctx.fill();
  }
}

function drawLyingBody(ctx, def) {
  ctx.fillStyle = def.body;
  ctx.beginPath();
  ctx.roundRect(-52, -12, 104, 24, 10);
  ctx.fill();
  ctx.fillStyle = '#f2c89b';
  ctx.beginPath();
  ctx.arc(58, -2, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = def.hair;
  ctx.beginPath();
  ctx.arc(58, -2, 11, Math.PI, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#221722';
  ctx.lineWidth = 9;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(-46, 4);
  ctx.lineTo(-58, 12);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(-40, 6);
  ctx.lineTo(-30, 12);
  ctx.stroke();
}

function drawStars(ctx, frame) {
  ctx.fillStyle = '#ffe08a';
  for (let i = 0; i < 3; i++) {
    const angle = frame * 0.08 + (i * Math.PI * 2) / 3;
    const x = Math.cos(angle) * 14;
    const y = Math.sin(angle) * 6 - 8;
    drawStar(ctx, x, y, 5);
  }
}

function drawStar(ctx, x, y, r) {
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i * Math.PI * 2) / 5 - Math.PI / 2;
    const a2 = a + Math.PI / 5;
    ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    ctx.lineTo(x + Math.cos(a2) * r * 0.45, y + Math.sin(a2) * r * 0.45);
  }
  ctx.closePath();
  ctx.fill();
}

// --- HUD ---

function drawHud(ctx, world) {
  const p1 = world.p1;
  const p2 = world.p2;
  drawHealthBar(ctx, 40, 26, 380, p1, true);
  drawHealthBar(ctx, 540, 26, 380, p2, false);
  // Centre timer.
  ctx.fillStyle = 'rgba(20, 12, 26, 0.85)';
  ctx.beginPath();
  ctx.roundRect(438, 18, 84, 52, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffb02e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(world.timeLeftSeconds), 480, 46);
  // Round-win pips under each bar.
  drawPips(ctx, 40, 84, p1.wins, p1.def.trim);
  drawPips(ctx, 920, 84, p2.wins, p2.def.trim, true);
  // Round label and controls hint.
  ctx.fillStyle = 'rgba(255, 233, 196, 0.9)';
  ctx.font = 'bold 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`ROUND ${world.round} · FIRST TO ${ROUNDS_TO_WIN}`, 480, 92);
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillStyle = 'rgba(255, 233, 196, 0.55)';
  ctx.textAlign = 'left';
  ctx.fillText('P1: A/D move · W jump · S block · F jab · G kick · H special', 40, 524);
  ctx.textAlign = 'right';
  ctx.fillText('P2: ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special', 920, 524);
}

function drawHealthBar(ctx, x, y, w, fighter, leftSide) {
  const def = fighter.def;
  ctx.fillStyle = 'rgba(20, 12, 26, 0.85)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 26, 6);
  ctx.fill();
  const ratio = Math.max(0, fighter.hp / MAX_HP);
  const fillW = (w - 8) * ratio;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#ffcf3d');
  grad.addColorStop(0.6, '#ff7a2e');
  grad.addColorStop(1, '#e8442e');
  ctx.fillStyle = grad;
  ctx.beginPath();
  if (leftSide) {
    ctx.roundRect(x + 4, y + 4, Math.max(0, fillW), 18, 4);
  } else {
    ctx.roundRect(x + w - 4 - fillW, y + 4, Math.max(0, fillW), 18, 4);
  }
  ctx.fill();
  // Names and meter sit on the bar's edges.
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.textAlign = leftSide ? 'left' : 'right';
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(`${def.name} — ${def.title}`, leftSide ? x + 2 : x + w - 2, y - 6);
  drawMeter(ctx, x, y + 32, w, fighter);
}

function drawMeter(ctx, x, y, w, fighter) {
  const ratio = fighter.meter / MAX_METER;
  ctx.fillStyle = 'rgba(20, 12, 26, 0.7)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, 8, 4);
  ctx.fill();
  const ready = fighter.meter >= 50;
  const grad = ctx.createLinearGradient(x, 0, x + w, 0);
  grad.addColorStop(0, '#2ee6c8');
  grad.addColorStop(1, '#8ef2e4');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.roundRect(x, y, Math.max(0, w * ratio), 8, 4);
  ctx.fill();
  if (ready) {
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.9)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x - 1, y - 1, w + 2, 10, 5);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('SPECIAL READY', x + w / 2, y + 20);
  }
}

function drawPips(ctx, x, y, wins, color, right = false) {
  for (let i = 0; i < 2; i++) {
    const px = right ? x - i * 22 : x + i * 22;
    ctx.beginPath();
    ctx.arc(px, y, 7, 0, Math.PI * 2);
    if (i < wins) {
      ctx.fillStyle = color;
      ctx.fill();
    } else {
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.5)';
      ctx.lineWidth = 2;
      ctx.stroke();
    }
  }
}

function drawBanner(ctx, text, sub) {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(20, 10, 24, 0.55)';
  ctx.fillRect(0, 196, VIEW_WIDTH, 118);
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.shadowColor = '#ff7a1a';
  ctx.shadowBlur = 24;
  ctx.fillText(text, VIEW_WIDTH / 2, 240);
  ctx.shadowBlur = 0;
  if (sub) {
    ctx.fillStyle = '#ffd94a';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(sub, VIEW_WIDTH / 2, 292);
  }
  ctx.restore();
}

function drawTitle(ctx, world) {
  ctx.save();
  ctx.fillStyle = 'rgba(18, 10, 28, 0.55)';
  ctx.fillRect(0, 0, VIEW_WIDTH, VIEW_HEIGHT);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffb02e';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('T W O   P L A Y E R S  ·  O N E   R O O F T O P', VIEW_WIDTH / 2, 148);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 84px system-ui, sans-serif';
  ctx.shadowColor = '#ff7a1a';
  ctx.shadowBlur = 30;
  ctx.fillText('CINDER CLASH', VIEW_WIDTH / 2, 232);
  ctx.shadowBlur = 0;
  ctx.fillStyle = '#ffe9c4';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText('— Rooftop Rumble —', VIEW_WIDTH / 2, 282);
  ctx.fillStyle = 'rgba(255, 233, 196, 0.85)';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Kira Ember, the Fire Brawler  vs  Rook Gale, the Wind Duelist', VIEW_WIDTH / 2, 322);
  ctx.fillText('First to 2 round wins takes the match. Block to stay safe, build meter, spend it on a special.', VIEW_WIDTH / 2, 348);
  drawButton(ctx, TITLE_BUTTONS.twoPlayers);
  drawButton(ctx, TITLE_BUTTONS.vsCpu);
  ctx.fillStyle = 'rgba(255, 233, 196, 0.6)';
  ctx.font = '13px system-ui, sans-serif';
  ctx.fillText('Click a mode, or press Enter for 2 Players · M mutes', VIEW_WIDTH / 2, 486);
  ctx.restore();
}

function drawButton(ctx, button) {
  ctx.save();
  ctx.fillStyle = '#e8442e';
  ctx.beginPath();
  ctx.roundRect(button.x, button.y, button.w, button.h, 10);
  ctx.fill();
  ctx.strokeStyle = '#ffb02e';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(button.label, button.x + button.w / 2, button.y + button.h / 2 + 1);
  ctx.restore();
}
