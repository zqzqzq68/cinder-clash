// The match itself: title screen, round intros, the fight, K.O.s and the
// match result. The world owns the two fighters, the projectiles, the
// sparks, the round timer and the hitstop freeze, and steps everything one
// frame at a time. It never touches the DOM or the canvas — the renderer
// reads its public fields, and main.js feeds it commands.

import {
  FIGHT_CALL_FRAMES,
  FIGHTER_HALF_WIDTH,
  FIGHTERS,
  HITSTOP_FRAMES,
  INTRO_FRAMES,
  MATCH_END_HOLD_FRAMES,
  MAX_HP,
  MOVES,
  PROJECTILE_RADIUS,
  PROJECTILE_SPEED,
  PROJECTILE_Y,
  ROUND_END_FRAMES,
  ROUND_SECONDS,
  ROUNDS_TO_WIN,
} from './config.js';
import { Fighter, STATE } from './fighter.js';
import { chance, makeRandom, range } from './random.js';

export const PHASE = {
  TITLE: 'title',
  INTRO: 'intro',
  FIGHT: 'fight',
  ROUND_END: 'roundEnd',
  MATCH_END: 'matchEnd',
};

export class World {
  constructor(seed = 1) {
    this.rng = makeRandom(seed);
    this.seed = seed;
    this.mode = '2p'; // '2p' | 'cpu' — P2 is human or autopilot
    this.phase = PHASE.TITLE;
    this.phaseFrame = 0;
    this.round = 1;
    this.frame = 0;
    this.timerFrames = ROUND_SECONDS * 60;
    this.fighters = [
      new Fighter(FIGHTERS[0], 'p1'),
      new Fighter(FIGHTERS[1], 'p2'),
    ];
    this.projectiles = [];
    this.sparks = []; // {x, y, vx, vy, life, maxLife, color, size}
    this.hitstop = 0;
    this.banner = ''; // the big centre text, if any
    this.subBanner = '';
    this.winner = null; // the match winner's Fighter, once decided
    this.roundWinner = null;
    this.lastEvent = 'none';
    this.shake = 0; // screen shake in pixels, decays each frame
    this.cpu = { nextThink: 0, plan: 'approach', planUntil: 0 };
  }

  get p1() {
    return this.fighters[0];
  }

  get p2() {
    return this.fighters[1];
  }

  get timeLeftSeconds() {
    return Math.max(0, Math.ceil(this.timerFrames / 60));
  }

  /** Begin a match in the given mode, from the title screen. */
  startMatch(mode) {
    this.mode = mode;
    this.round = 1;
    this.winner = null;
    for (const fighter of this.fighters) fighter.wins = 0;
    this.beginRound();
  }

  /** Set up a fresh round: fighters back on their marks, timer full. */
  beginRound() {
    this.p1.resetForRound(FIGHTERS[0].startX);
    this.p2.resetForRound(FIGHTERS[1].startX);
    this.projectiles = [];
    this.sparks = [];
    this.hitstop = 0;
    this.timerFrames = ROUND_SECONDS * 60;
    this.roundWinner = null;
    this.phase = PHASE.INTRO;
    this.phaseFrame = 0;
    this.banner = `ROUND ${this.round}`;
    this.subBanner = 'First to 2 round wins';
    this.lastEvent = 'round';
  }

  /** Back to the title screen after a match. */
  toTitle() {
    this.phase = PHASE.TITLE;
    this.phaseFrame = 0;
    this.banner = '';
    this.subBanner = '';
    this.winner = null;
    this.projectiles = [];
    this.sparks = [];
  }

  /**
   * Step one frame. `commands` is { p1: {move, block, jump, attack},
   * p2: {...} } — the autopilot fills p2's slot in CPU mode.
   * Returns the loudest event of the frame ('strike', 'blocked',
   * 'special', 'ko', 'round', 'jump', 'attack', 'none') for sound.
   */
  step(commands) {
    this.frame++;
    this.phaseFrame++;
    this.lastEvent = 'none';
    if (this.shake > 0) this.shake = Math.max(0, this.shake - 1);

    // Sparks always animate, even during hitstop, so a frozen hit still glows.
    for (const spark of this.sparks) {
      spark.x += spark.vx / 60;
      spark.y += spark.vy / 60;
      spark.vy += 900 / 60;
      spark.life--;
    }
    this.sparks = this.sparks.filter((s) => s.life > 0);

    if (this.phase === PHASE.TITLE) return this.lastEvent;

    if (this.phase === PHASE.INTRO) {
      if (this.phaseFrame === INTRO_FRAMES - FIGHT_CALL_FRAMES) {
        this.banner = 'FIGHT!';
        this.subBanner = '';
        this.lastEvent = 'round';
      }
      if (this.phaseFrame >= INTRO_FRAMES) {
        this.phase = PHASE.FIGHT;
        this.phaseFrame = 0;
        this.banner = '';
      }
      return this.lastEvent;
    }

    if (this.phase === PHASE.ROUND_END || this.phase === PHASE.MATCH_END) {
      // Let the fallen fighter lie and the sparks fade, then move on.
      if (this.phase === PHASE.ROUND_END && this.phaseFrame >= ROUND_END_FRAMES) {
        if (this.winner) {
          this.phase = PHASE.MATCH_END;
          this.phaseFrame = 0;
          this.banner = `${this.winner.def.short.toUpperCase()} WINS`;
          this.subBanner = 'Press R or click Rematch for another match';
          this.lastEvent = 'round';
        } else {
          this.round++;
          this.beginRound();
        }
      }
      return this.lastEvent;
    }

    // --- the fight ---
    if (this.hitstop > 0) {
      this.hitstop--;
      return this.lastEvent;
    }

    this.timerFrames--;
    if (this.timerFrames <= 0) {
      this.endRoundByTime();
      return this.lastEvent;
    }

    const p1Command = commands.p1;
    const p2Command = this.mode === 'cpu' ? this.cpuCommand() : commands.p2;
    this.p1.face(this.p2.x);
    this.p2.face(this.p1.x);

    const e1 = this.p1.step(p1Command, this.p2);
    const e2 = this.p2.step(p2Command, this.p1);
    this.separateBodies();
    this.resolveEvents(e1, this.p1, this.p2);
    this.resolveEvents(e2, this.p2, this.p1);
    this.stepProjectiles();

    if (this.p1.hp <= 0 || this.p2.hp <= 0) this.endRoundByKo();
    return this.lastEvent;
  }

  /**
   * Keep the fighters from passing through each other: push them apart to
   * a body's width. A fallen fighter does not move — the standing one
   * takes the whole push.
   */
  separateBodies() {
    const minSep = FIGHTER_HALF_WIDTH * 2;
    const dx = this.p2.x - this.p1.x;
    if (Math.abs(dx) >= minSep) return;
    const overlap = minSep - Math.abs(dx);
    const dir = dx >= 0 ? 1 : -1;
    const p1Down = this.p1.state === STATE.KO;
    const p2Down = this.p2.state === STATE.KO;
    if (!p1Down && !p2Down) {
      this.p1.x -= dir * overlap * 0.5;
      this.p2.x += dir * overlap * 0.5;
    } else if (p1Down) {
      this.p2.x += dir * overlap;
    } else if (p2Down) {
      this.p1.x -= dir * overlap;
    }
    this.p1.clampArena();
    this.p2.clampArena();
  }

  /** Turn a fighter's step event into damage, projectiles and sound cues. */
  resolveEvents(event, attacker, defender) {
    if (event.kind === 'jump') this.lastEvent = 'jump';
    if (event.kind === 'attack') this.lastEvent = 'attack';
    if (event.kind === 'special') {
      this.spawnProjectile(attacker);
      this.lastEvent = 'special';
    }
    if (event.kind === 'strike') {
      const outcome = defender.takeStrike(event.move, attacker);
      if (outcome === 'hit' || outcome === 'ko') {
        attacker.gainMeter(event.move.meter);
        this.hitstop = HITSTOP_FRAMES;
        this.shake = 5;
        this.burst(defender.x - attacker.facing * 30, defender.y - 88, '#ffe08a', 10);
        this.lastEvent = outcome === 'ko' ? 'ko' : 'strike';
      } else if (outcome === 'blocked') {
        this.burst(defender.x - attacker.facing * 30, defender.y - 88, '#9fd8ff', 5);
        this.lastEvent = 'blocked';
      }
    }
  }

  spawnProjectile(owner) {
    this.projectiles.push({
      x: owner.x + owner.facing * 40,
      y: PROJECTILE_Y,
      vx: owner.facing * PROJECTILE_SPEED,
      owner,
      color: owner.def.projectile,
      core: owner.def.projectileCore,
      name: owner.def.specialName,
    });
  }

  stepProjectiles() {
    for (const shot of this.projectiles) shot.x += shot.vx / 60;
    // Two bolts meeting head-on cancel in a spark burst.
    for (let i = 0; i < this.projectiles.length; i++) {
      for (let j = i + 1; j < this.projectiles.length; j++) {
        const a = this.projectiles[i];
        const b = this.projectiles[j];
        if (a.owner === b.owner) continue;
        if (Math.abs(a.x - b.x) < PROJECTILE_RADIUS * 2 && Math.abs(a.y - b.y) < 30) {
          this.burst((a.x + b.x) / 2, a.y, '#ffffff', 16);
          this.burst((a.x + b.x) / 2, a.y, '#ffd94a', 10);
          a.dead = true;
          b.dead = true;
          this.lastEvent = 'clash';
        }
      }
    }
    for (const shot of this.projectiles) {
      if (shot.dead) continue;
      const target = shot.owner === this.p1 ? this.p2 : this.p1;
      if (Math.abs(shot.x - target.x) < 34 && Math.abs(shot.y - (target.y - 70)) < 80) {
        const outcome = target.takeProjectile(MOVES.special.damage, shot.x);
        if (outcome === 'hit' || outcome === 'ko') {
          this.hitstop = HITSTOP_FRAMES;
          this.shake = 5;
          this.burst(shot.x, shot.y, shot.core, 12);
          this.lastEvent = outcome === 'ko' ? 'ko' : 'strike';
        } else if (outcome === 'blocked') {
          this.burst(shot.x, shot.y, '#9fd8ff', 5);
          this.lastEvent = 'blocked';
        }
        shot.dead = true;
      }
      if (shot.x < 0 || shot.x > 960) shot.dead = true;
    }
    this.projectiles = this.projectiles.filter((s) => !s.dead);
  }

  burst(x, y, color, count) {
    for (let i = 0; i < count; i++) {
      const angle = this.rng() * Math.PI * 2;
      const speed = range(this.rng, 90, 320);
      this.sparks.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed - 60,
        life: range(this.rng, 12, 26),
        maxLife: 26,
        color,
        size: range(this.rng, 2, 5),
      });
    }
  }

  endRoundByKo() {
    const winner = this.p1.hp > 0 ? this.p1 : this.p2;
    const loser = winner === this.p1 ? this.p2 : this.p1;
    loser.fallDown();
    this.projectiles = [];
    this.finishRound(winner, 'K.O.!');
  }

  endRoundByTime() {
    this.projectiles = [];
    if (this.p1.hp === this.p2.hp) {
      // A drawn round is replayed: nobody scores, same round again.
      this.banner = 'TIME UP — DRAW';
      this.subBanner = 'Round replayed';
      this.phase = PHASE.ROUND_END;
      this.phaseFrame = 0;
      this.roundWinner = null;
      this.lastEvent = 'round';
      return;
    }
    const winner = this.p1.hp > this.p2.hp ? this.p1 : this.p2;
    this.finishRound(winner, 'TIME UP');
  }

  finishRound(winner, call) {
    winner.wins++;
    this.roundWinner = winner;
    this.banner = call;
    this.subBanner = `Round ${this.round} to ${winner.def.short}`;
    this.phase = PHASE.ROUND_END;
    this.phaseFrame = 0;
    this.lastEvent = 'ko';
    if (winner.wins >= ROUNDS_TO_WIN) this.winner = winner;
  }

  // --- the autopilot: a simple, readable CPU opponent ---
  //
  // Every ~20 frames it picks a plan from the distance: close in, strike,
  // hold block, jump in, or throw a special when the meter is full. It
  // reacts instead of reading the player's inputs, so it feels fair.

  cpuCommand() {
    const cpu = this.p2;
    const foe = this.p1;
    const command = { move: 0, block: false, jump: false, attack: null };
    if (this.phase !== PHASE.FIGHT || cpu.state === STATE.KO) return command;
    if (this.frame >= this.cpu.planUntil) {
      const gap = cpu.gapTo(foe);
      const roll = this.rng();
      if (gap > 300 && cpu.meter >= 50 && chance(this.rng, 0.5)) this.cpu.plan = 'special';
      else if (gap <= 90 && roll < 0.55) this.cpu.plan = chance(this.rng, 0.6) ? 'kick' : 'jab';
      else if (gap <= 90 && roll < 0.7) this.cpu.plan = 'block';
      else if (gap > 200 && roll < 0.2) this.cpu.plan = 'jumpIn';
      else if (gap > 90) this.cpu.plan = 'approach';
      else this.cpu.plan = 'retreat';
      this.cpu.planUntil = this.frame + Math.floor(range(this.rng, 14, 26));
    }
    const gap = cpu.gapTo(foe);
    const toward = foe.x > cpu.x ? 1 : -1;
    switch (this.cpu.plan) {
      case 'approach':
        command.move = toward;
        break;
      case 'retreat':
        command.move = -toward;
        break;
      case 'jumpIn':
        command.move = toward;
        command.jump = true;
        break;
      case 'block':
        command.block = true;
        break;
      case 'jab':
      case 'kick': {
        // Only throw the move inside its reach; otherwise walk in.
        const reach = this.cpu.plan === 'jab' ? 55 : 80;
        if (gap <= reach) command.attack = this.cpu.plan;
        else command.move = toward;
        break;
      }
      case 'special':
        command.attack = 'special';
        break;
      default:
        break;
    }
    return command;
  }

  /** The autopilot's plan for either fighter, used by the shot stager. */
  autoCommand(fighter, foe) {
    const command = { move: 0, block: false, jump: false, attack: null };
    if (this.phase !== PHASE.FIGHT || fighter.state === STATE.KO) return command;
    const gap = fighter.gapTo(foe);
    const toward = foe.x > fighter.x ? 1 : -1;
    const roll = this.rng();
    if (gap > 150 && fighter.meter >= 50 && roll < 0.3) command.attack = 'special';
    // Pick the move by range, and walk in when out of its reach: a jab
    // thrown from beyond its 62 px reach only ever whiffs.
    else if (gap <= 55 && roll < 0.55) command.attack = 'jab';
    else if (gap <= 80 && roll < 0.55) command.attack = 'kick';
    else if (gap <= 80 && roll < 0.67) command.block = true;
    else if (gap > 55) command.move = toward;
    if (gap > 240 && roll < 0.06) command.jump = true;
    return command;
  }
}
