// Cinder Clash — Rooftop Rumble: boot and the live game loop.
//
// The page has two modes. With ?shot= in the URL it stages one screenshot
// scene, draws it once and stops. Without it, it runs the live game on a
// fixed 1/60 s step driven by requestAnimationFrame, reading the keyboard
// through Input and announcing state changes on the screen-reader line.

import { VIEW_HEIGHT, VIEW_WIDTH } from './config.js';
import { SoundBank } from './audio.js';
import { Input } from './input.js';
import { drawWorld } from './render.js';
import { readShotRequest, stageShot } from './shots.js';
import { PHASE, World } from './world.js';
import { STATE } from './fighter.js';

const FRAME_SECONDS = 1 / 60;

function main() {
  const canvas = document.getElementById('game');
  const status = document.getElementById('status');
  const ctx = canvas.getContext('2d');
  const sounds = new SoundBank();
  const input = new Input(canvas);

  // --- screenshot staging: one deterministic draw, then stop ---
  const shotRequest = readShotRequest();
  if (shotRequest) {
    const world = stageShot(shotRequest.shot, shotRequest.seed);
    drawWorld(ctx, world);
    announce(status, describeWorld(world));
    return;
  }

  // --- live game ---
  const world = new World((Date.now() % 2147483647) | 0);
  let lastAnnounced = '';
  let accumulator = 0;
  let lastTime = performance.now();

  input.onAnyKey = () => sounds.unlock();
  input.onMute = () => {
    sounds.setMuted(!sounds.muted);
    announce(status, sounds.muted ? 'Sound muted.' : 'Sound on.');
  };
  input.onStart = (mode) => {
    if (world.phase !== PHASE.TITLE) return;
    sounds.unlock();
    sounds.playClick();
    world.startMatch(mode);
    announce(status, mode === 'cpu' ? 'Match started against the CPU.' : 'Two-player match started.');
  };
  input.onRematch = () => {
    if (world.phase !== PHASE.MATCH_END) return;
    sounds.playClick();
    world.startMatch(world.mode);
  };

  function announceState() {
    const text = describeWorld(world);
    if (text !== lastAnnounced) {
      lastAnnounced = text;
      announce(status, text);
    }
  }

  function frame(now) {
    const elapsed = Math.min(0.25, (now - lastTime) / 1000);
    lastTime = now;
    accumulator += elapsed;
    while (accumulator >= FRAME_SECONDS) {
      accumulator -= FRAME_SECONDS;
      input.tick(world.frame + 1);
      const commands = {
        p1: readCommands(input, world, 'p1'),
        p2: readCommands(input, world, 'p2'),
      };
      const event = world.step(commands);
      playEventSound(sounds, event);
    }
    drawWorld(ctx, world);
    announceState();
    requestAnimationFrame(frame);
  }

  drawWorld(ctx, world);
  announceState();
  requestAnimationFrame(frame);
}

function readCommands(input, world, player) {
  const fighter = player === 'p1' ? world.p1 : world.p2;
  // A press only leaves the queue when the fighter can act on it this
  // frame; otherwise it goes back and waits out the buffer window.
  const canAct = (fighter.state === STATE.IDLE || fighter.state === STATE.WALK) && !fighter.airborne;
  let press = input.takePress(player);
  if (press && !canAct) {
    input.returnPress(player, press);
    press = null;
  }
  return {
    move: input.moveDirection(player),
    block: input.isBlocking(player),
    jump: press !== null && press.move === 'jump',
    attack: press !== null && press.move !== 'jump' ? press.move : null,
  };
}

function playEventSound(sounds, event) {
  switch (event) {
    case 'strike':
      sounds.playHit();
      break;
    case 'blocked':
      sounds.playBlock();
      break;
    case 'special':
    case 'clash':
      sounds.playSpecial();
      break;
    case 'ko':
      sounds.playKo();
      break;
    case 'round':
      sounds.playBell();
      break;
    case 'jump':
      sounds.playJump();
      break;
    default:
      break;
  }
}

function describeWorld(world) {
  const p1 = world.p1;
  const p2 = world.p2;
  switch (world.phase) {
    case PHASE.TITLE:
      return 'Cinder Clash title screen. Choose 2 Players or VS CPU.';
    case PHASE.INTRO:
      return `Round ${world.round}. ${world.banner}`;
    case PHASE.FIGHT:
      return (
        `Round ${world.round}. ${p1.def.short} ${p1.hp} health, ${p2.def.short} ${p2.hp} health, ` +
        `${world.timeLeftSeconds} seconds left. ${p1.def.short} ${p1.wins} rounds, ${p2.def.short} ${p2.wins} rounds.`
      );
    case PHASE.ROUND_END:
      return world.subBanner || 'Round over.';
    case PHASE.MATCH_END:
      return `${world.winner ? world.winner.def.name : 'Nobody'} wins the match. Press R for a rematch.`;
    default:
      return 'Cinder Clash.';
  }
}

function announce(status, text) {
  if (status) status.textContent = text;
}

main();
