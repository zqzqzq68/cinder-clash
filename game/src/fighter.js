// One fighter in Cinder Clash: position and physics, the attack state
// machine, blocking, damage and meter. A fighter never knows about the
// match around it — the world hands it a foe and a command each frame and
// reads back what happened (a hit landed, a special was thrown).

import {
  ARENA_LEFT,
  ARENA_RIGHT,
  FIGHTER_HALF_WIDTH,
  FIGHTER_HEIGHT,
  FLOOR_Y,
  GRAVITY,
  JUMP_SPEED,
  MAX_HP,
  MAX_METER,
  MOVES,
  SPECIAL_COST,
  WALK_SPEED,
} from './config.js';

// States a fighter can be in. 'attack' covers jab, kick and special;
// 'hitstun' is the recovery after taking a clean hit; 'ko' is lying down.
export const STATE = {
  IDLE: 'idle',
  WALK: 'walk',
  JUMP: 'jump',
  ATTACK: 'attack',
  BLOCK: 'block',
  HITSTUN: 'hitstun',
  KO: 'ko',
};

export class Fighter {
  constructor(def, player) {
    this.def = def;
    this.player = player; // 'p1' | 'p2'
    this.x = def.startX;
    this.y = FLOOR_Y; // feet
    this.vx = 0;
    this.vy = 0;
    this.facing = player === 'p1' ? 1 : -1;
    this.hp = MAX_HP;
    this.meter = 0;
    this.wins = 0;
    this.state = STATE.IDLE;
    this.stateFrame = 0; // frames spent in the current state
    this.move = null; // the MOVES entry being performed, while attacking
    this.hasHit = false; // the current attack already connected once
    this.blocking = false;
    this.airborne = false;
    this.walkPhase = 0; // drives the leg swing in the renderer
  }

  get alive() {
    return this.hp > 0;
  }

  get height() {
    return this.state === STATE.KO ? 34 : FIGHTER_HEIGHT;
  }

  resetForRound(startX) {
    this.x = startX;
    this.y = FLOOR_Y;
    this.vx = 0;
    this.vy = 0;
    this.hp = MAX_HP;
    this.meter = 0;
    this.state = STATE.IDLE;
    this.stateFrame = 0;
    this.move = null;
    this.hasHit = false;
    this.blocking = false;
    this.airborne = false;
  }

  /** Face the foe; called every frame so fighters always look at each other. */
  face(foeX) {
    if (this.state !== STATE.KO) this.facing = foeX >= this.x ? 1 : -1;
  }

  /** Start an attack if the fighter is free to act. Returns true if it began. */
  tryAttack(moveName) {
    if (this.state !== STATE.IDLE && this.state !== STATE.WALK) return false;
    if (moveName === 'special' && this.meter < SPECIAL_COST) return false;
    const move = MOVES[moveName];
    if (!move) return false;
    this.state = STATE.ATTACK;
    this.stateFrame = 0;
    this.move = move;
    this.hasHit = false;
    if (moveName === 'special') this.meter -= SPECIAL_COST;
    return true;
  }

  tryJump() {
    if (this.airborne) return false;
    if (this.state !== STATE.IDLE && this.state !== STATE.WALK) return false;
    this.vy = -JUMP_SPEED;
    this.airborne = true;
    this.state = STATE.JUMP;
    this.stateFrame = 0;
    return true;
  }

  /** One frame of the fighter's own update. Returns an event for the world. */
  step(command, foe) {
    this.stateFrame++;
    const event = { kind: 'none' };

    if (this.state === STATE.KO) {
      this.vx = 0;
      this.applyPhysics();
      return event;
    }

    if (this.state === STATE.HITSTUN) {
      this.applyPhysics();
      if (this.stateFrame >= this.stunLeft) this.toIdle();
      return event;
    }

    if (this.state === STATE.ATTACK) {
      const total = this.move.startup + this.move.active + this.move.recover;
      // The special leaves the hands at the end of startup.
      if (this.move.name === 'special' && this.stateFrame === this.move.startup && !this.hasHit) {
        this.hasHit = true;
        event.kind = 'special';
      }
      // A strike connects once, on its first active frame.
      if (!this.hasHit && this.move.active > 0 && this.stateFrame === this.move.startup + 1) {
        if (this.move.name !== 'special' && this.inReach(foe)) {
          this.hasHit = true;
          event.kind = 'strike';
          event.move = this.move;
        }
      }
      if (this.stateFrame >= total) this.toIdle();
      this.applyPhysics();
      return event;
    }

    // Free states: idle, walk, jump, block.
    this.blocking = command.block && !this.airborne;
    if (this.blocking) {
      this.state = STATE.BLOCK;
      this.vx = 0;
    } else if (this.airborne) {
      this.state = STATE.JUMP;
    } else if (command.move !== 0) {
      this.state = STATE.WALK;
      this.vx = command.move * WALK_SPEED;
      this.walkPhase += 0.22;
    } else {
      this.state = STATE.IDLE;
      this.vx = 0;
    }
    if (command.jump) {
      if (this.tryJump()) event.kind = 'jump';
    }
    if (command.attack) {
      if (this.tryAttack(command.attack)) event.kind = 'attack';
    }
    this.applyPhysics();
    return event;
  }

  applyPhysics() {
    if (this.airborne) {
      this.vy += GRAVITY / 60;
      this.y += this.vy / 60;
      if (this.y >= FLOOR_Y) {
        this.y = FLOOR_Y;
        this.vy = 0;
        this.airborne = false;
        if (this.state === STATE.JUMP) this.toIdle();
      }
    }
    this.x += this.vx / 60;
    if (this.x < ARENA_LEFT + FIGHTER_HALF_WIDTH) this.x = ARENA_LEFT + FIGHTER_HALF_WIDTH;
    if (this.x > ARENA_RIGHT - FIGHTER_HALF_WIDTH) this.x = ARENA_RIGHT - FIGHTER_HALF_WIDTH;
  }

  /** Horizontal gap to the foe, edge to edge. */
  gapTo(foe) {
    return Math.abs(this.x - foe.x) - FIGHTER_HALF_WIDTH * 2;
  }

  /** Is the foe close enough, and at a height this strike can reach? */
  inReach(foe) {
    if (!this.move) return false;
    const verticalOverlap = Math.abs(this.y - foe.y) < 110;
    return verticalOverlap && this.gapTo(foe) <= this.move.reach && this.facingToward(foe);
  }

  facingToward(foe) {
    return (foe.x - this.x) * this.facing > 0;
  }

  /** Take a strike. Returns 'blocked' or 'hit'. */
  takeStrike(move, attacker) {
    if (this.state === STATE.KO) return 'none';
    const blocked = this.blocking && this.facingToward(attacker);
    if (blocked) {
      this.hp = Math.max(0, this.hp - 1);
      this.x += attacker.facing * 26;
      this.clampArena();
      return 'blocked';
    }
    this.hp = Math.max(0, this.hp - move.damage);
    this.meter = Math.min(MAX_METER, this.meter + 6);
    this.vx = attacker.facing * move.push;
    this.x += this.vx / 60;
    this.clampArena();
    if (this.hp <= 0) {
      this.fallDown();
      return 'ko';
    }
    this.state = STATE.HITSTUN;
    this.stateFrame = 0;
    this.stunLeft = move.stun;
    this.move = null;
    this.blocking = false;
    return 'hit';
  }

  /** Take a projectile. Same rules as a strike, different numbers. */
  takeProjectile(damage, fromX) {
    if (this.state === STATE.KO) return 'none';
    const blocked = this.blocking && (fromX - this.x) * this.facing < 0;
    if (blocked) {
      this.hp = Math.max(0, this.hp - 1);
      return 'blocked';
    }
    this.hp = Math.max(0, this.hp - damage);
    if (this.hp <= 0) {
      this.fallDown();
      return 'ko';
    }
    this.state = STATE.HITSTUN;
    this.stateFrame = 0;
    this.stunLeft = 16;
    this.move = null;
    this.blocking = false;
    return 'hit';
  }

  /** A clean hit also feeds the attacker's meter. */
  gainMeter(amount) {
    this.meter = Math.min(MAX_METER, this.meter + amount);
  }

  fallDown() {
    this.state = STATE.KO;
    this.stateFrame = 0;
    this.move = null;
    this.y = FLOOR_Y;
    this.vy = 0;
    this.vx = 0;
    this.airborne = false;
    this.blocking = false;
  }

  clampArena() {
    if (this.x < ARENA_LEFT + FIGHTER_HALF_WIDTH) this.x = ARENA_LEFT + FIGHTER_HALF_WIDTH;
    if (this.x > ARENA_RIGHT - FIGHTER_HALF_WIDTH) this.x = ARENA_RIGHT - FIGHTER_HALF_WIDTH;
  }

  toIdle() {
    this.state = STATE.IDLE;
    this.stateFrame = 0;
    this.move = null;
    this.vx = 0;
  }
}
