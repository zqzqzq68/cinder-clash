// Cinder Clash — Rooftop Rumble: every tuning number for the fight lives here,
// so the rest of the game reads plain words (MOVE_JAB, ARENA_LEFT) instead
// of magic numbers. One frame is 1/60 of a second everywhere.

export const VIEW_WIDTH = 960;
export const VIEW_HEIGHT = 540;

// The rooftop the fighters stand on.
export const FLOOR_Y = 470;
export const ARENA_LEFT = 40;
export const ARENA_RIGHT = 920;

// A fighter's body, measured from the feet up.
export const FIGHTER_HALF_WIDTH = 26;
export const FIGHTER_HEIGHT = 132;

// Health, meter and the match clock.
export const MAX_HP = 150;
export const MAX_METER = 100;
export const SPECIAL_COST = 50;
export const ROUND_SECONDS = 99;
export const ROUNDS_TO_WIN = 2;

// Movement: walk speed in px/s, jump in px/s against gravity in px/s^2.
export const WALK_SPEED = 230;
export const JUMP_SPEED = 760;
export const GRAVITY = 2100;

// Feel: frames the world freezes on a clean hit, and frames an attack
// press stays queued while the fighter is busy.
export const HITSTOP_FRAMES = 3;
export const INPUT_BUFFER_FRAMES = 6;

// One entry per move. startup/active/recover are frames at 60 fps;
// reach is the horizontal distance, in pixels, at which the move connects;
// stun is the frames the victim cannot act; push is the knockback in px/s.
export const MOVES = {
  jab: {
    name: 'jab',
    damage: 6,
    reach: 62,
    startup: 5,
    active: 3,
    recover: 9,
    stun: 14,
    push: 130,
    meter: 8,
  },
  kick: {
    name: 'kick',
    damage: 10,
    reach: 88,
    startup: 9,
    active: 4,
    recover: 14,
    stun: 20,
    push: 230,
    meter: 12,
  },
  special: {
    name: 'special',
    damage: 12,
    reach: 0,
    startup: 12,
    active: 1,
    recover: 18,
    stun: 16,
    push: 180,
    meter: 0,
  },
};

// The projectile a special throws: speed in px/s, height off the floor.
export const PROJECTILE_SPEED = 470;
export const PROJECTILE_Y = FLOOR_Y - 78;
export const PROJECTILE_RADIUS = 12;

// Round flow, in frames: how long the intro banner, the "FIGHT!" call,
// the K.O. banner and the match-end screen each hold.
export const INTRO_FRAMES = 90;
export const FIGHT_CALL_FRAMES = 30;
export const ROUND_END_FRAMES = 120;
export const MATCH_END_HOLD_FRAMES = 45;

// The two fighters. Colours are the whole silhouette: warm fire against
// cool wind, so each reads at a glance even when the sprites shrink.
export const FIGHTERS = [
  {
    id: 'ember',
    name: 'Kira Ember',
    short: 'Ember',
    title: 'the Fire Brawler',
    specialName: 'Ember Bolt',
    body: '#e8442e',
    dark: '#8f1d12',
    trim: '#ffb02e',
    hair: '#ffd94a',
    projectile: '#ff7a1a',
    projectileCore: '#ffe08a',
    startX: 300,
  },
  {
    id: 'gale',
    name: 'Rook Gale',
    short: 'Gale',
    title: 'the Wind Duelist',
    specialName: 'Gale Slice',
    body: '#1f9d8f',
    dark: '#0d4f48',
    trim: '#8ef2e4',
    hair: '#123f3a',
    projectile: '#2ee6c8',
    projectileCore: '#d8fff7',
    startX: 660,
  },
];

// Keyboard map, per player. P1 is the left half of the keyboard, P2 the
// right; M mutes, Enter starts, R rematches after a match.
export const KEYS = {
  p1: {
    left: 'KeyA',
    right: 'KeyD',
    jump: 'KeyW',
    block: 'KeyS',
    jab: 'KeyF',
    kick: 'KeyG',
    special: 'KeyH',
  },
  p2: {
    left: 'ArrowLeft',
    right: 'ArrowRight',
    jump: 'ArrowUp',
    block: 'ArrowDown',
    jab: 'Comma',
    kick: 'Period',
    special: 'Slash',
  },
  start: 'Enter',
  rematch: 'KeyR',
  mute: 'KeyM',
};

// Title-screen buttons, in canvas pixels, for mouse clicks.
export const TITLE_BUTTONS = {
  twoPlayers: { x: 250, y: 398, w: 200, h: 56, label: '2 PLAYERS' },
  vsCpu: { x: 510, y: 398, w: 200, h: 56, label: 'VS CPU' },
};
export const REMATCH_BUTTON = { x: 380, y: 420, w: 200, h: 52, label: 'REMATCH (R)' };
