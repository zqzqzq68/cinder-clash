// Screenshot staging for Cinder Clash: the same world, driven off the URL
// query (?shot=start|play|clash|end&seed=N), so every screenshot is a real
// render of the game's own rules with a seeded autopilot on both sides.
// Staging draws exactly once and then stops; the live game never uses it.

import { INTRO_FRAMES, ROUND_END_FRAMES } from './config.js';
import { PHASE, World } from './world.js';

export const SHOT_NAMES = ['start', 'play', 'clash', 'end'];

/** Read the requested shot from the page URL, if any. */
export function readShotRequest() {
  const params = new URLSearchParams(window.location.search);
  const shot = params.get('shot');
  if (!SHOT_NAMES.includes(shot)) return null;
  const seed = Number.parseInt(params.get('seed') ?? '1', 10);
  return { shot, seed: Number.isFinite(seed) ? seed : 1 };
}

/**
 * Run a staged scene to its picture frame and return the world, already
 * advanced. The caller draws it once with the normal renderer.
 */
export function stageShot(shot, seed) {
  const world = new World(seed);
  if (shot === 'start') {
    // Title screen: the world sits at the title phase, fighters on their marks.
    return world;
  }

  world.startMatch('2p');

  if (shot === 'play') {
    // Seven seconds of fighting, both sides on autopilot.
    runFight(world, 7 * 60, (w) => autoBoth(w));
    return world;
  }

  if (shot === 'clash') {
    // Both fighters open with a full meter and throw their specials at
    // once, so the two bolts meet mid-screen. First let any attack in
    // progress finish, then set them apart on their marks so the bolts
    // have room to travel: after 29 frames both bolts are mid-screen,
    // about to meet, with their glow still showing.
    runFight(world, 3 * 60, (w) => autoBoth(w));
    for (let i = 0; i < 120; i++) {
      if (world.p1.state === 'idle' || world.p1.state === 'walk') {
        if (world.p2.state === 'idle' || world.p2.state === 'walk') break;
      }
      world.step(idleBoth());
    }
    world.p1.x = 300;
    world.p2.x = 660;
    for (const fighter of [world.p1, world.p2]) {
      fighter.y = 470;
      fighter.vx = 0;
      fighter.vy = 0;
      fighter.airborne = false;
    }
    world.p1.meter = 100;
    world.p2.meter = 100;
    world.p1.tryAttack('special');
    world.p2.tryAttack('special');
    // Bolts leave the hands at the end of startup (12 frames); after 24
    // frames each has flown ~95 px, so both glow mid-screen, still 90 px
    // apart and clearly converging on each other.
    runFight(world, 24, (w) => idleBoth(w));
    return world;
  }

  // 'end': one fighter stands passive while the other wears it down, so a
  // round really ends in a K.O.; then the banner holds for 45 frames.
  runFight(world, 60 * 60, (w) => {
    const p1 = autoOne(w.p1, w.p2, w);
    const p2 = { move: 0, block: false, jump: false, attack: null };
    return { p1, p2 };
  });
  runFight(world, 45, (w) => idleBoth(w));
  return world;
}

/** Step the world while it is still in intro or fight, up to maxFrames. */
function runFight(world, maxFrames, commandsFor) {
  for (let i = 0; i < maxFrames; i++) {
    if (world.phase === PHASE.ROUND_END || world.phase === PHASE.MATCH_END) break;
    world.step(commandsFor(world));
  }
}

function autoBoth(world) {
  return {
    p1: world.autoCommand(world.p1, world.p2),
    p2: world.autoCommand(world.p2, world.p1),
  };
}

function idleBoth() {
  const idle = { move: 0, block: false, jump: false, attack: null };
  return { p1: { ...idle }, p2: { ...idle } };
}

function autoOne(fighter, foe, world) {
  return world.autoCommand(fighter, foe);
}

/** How many frames of intro precede the fight (for the stager's own use). */
export function introFrames() {
  return INTRO_FRAMES;
}

/** Frames the round-end banner holds (for the stager's own use). */
export function roundEndFrames() {
  return ROUND_END_FRAMES;
}
