// Keyboard and mouse input for Cinder Clash. The keyboard keeps a set of
// held codes plus, per player, a small queue of pressed attack buttons with
// the frame they arrived on, so a press made a few frames early still comes
// out (input buffering). The mouse only clicks the title and rematch
// buttons; the fight itself is keyboard-only.

import { INPUT_BUFFER_FRAMES, KEYS, REMATCH_BUTTON, TITLE_BUTTONS } from './config.js';

export class Input {
  constructor(canvas) {
    this.held = new Set();
    // queues: { p1: [{ move, frame }], p2: [...] } — presses waiting to fire.
    this.queues = { p1: [], p2: [] };
    this.frame = 0;
    this.onStart = null; // (mode) => void, mode '2p' | 'cpu'
    this.onRematch = null; // () => void
    this.onMute = null; // () => void
    this.onAnyKey = null; // () => void, unlocks audio on first gesture
    this.canvas = canvas;
    this._keydown = (event) => this.handleKeyDown(event);
    this._keyup = (event) => this.held.delete(event.code);
    this._blur = () => this.held.clear();
    this._click = (event) => this.handleClick(event);
    window.addEventListener('keydown', this._keydown);
    window.addEventListener('keyup', this._keyup);
    window.addEventListener('blur', this._blur);
    canvas.addEventListener('click', this._click);
  }

  destroy() {
    window.removeEventListener('keydown', this._keydown);
    window.removeEventListener('keyup', this._keyup);
    window.removeEventListener('blur', this._blur);
    this.canvas.removeEventListener('click', this._click);
  }

  handleKeyDown(event) {
    if (event.repeat) return;
    if (this.onAnyKey) this.onAnyKey();
    // Arrow keys and space would scroll the page; the game owns them.
    if (event.code.startsWith('Arrow') || event.code === 'Space') event.preventDefault();
    this.held.add(event.code);
    if (event.code === KEYS.mute && this.onMute) this.onMute();
    if (event.code === KEYS.start && this.onStart) this.onStart('2p');
    if (event.code === KEYS.rematch && this.onRematch) this.onRematch();
    for (const [player, map] of Object.entries({ p1: KEYS.p1, p2: KEYS.p2 })) {
      if (event.code === map.jab) this.queues[player].push({ move: 'jab', frame: this.frame });
      if (event.code === map.kick) this.queues[player].push({ move: 'kick', frame: this.frame });
      if (event.code === map.special) this.queues[player].push({ move: 'special', frame: this.frame });
      if (event.code === map.jump) this.queues[player].push({ move: 'jump', frame: this.frame });
    }
  }

  handleClick(event) {
    if (this.onAnyKey) this.onAnyKey();
    const rect = this.canvas.getBoundingClientRect();
    const x = ((event.clientX - rect.left) / rect.width) * this.canvas.width;
    const y = ((event.clientY - rect.top) / rect.height) * this.canvas.height;
    if (this.onStart) {
      if (inside(x, y, TITLE_BUTTONS.twoPlayers)) this.onStart('2p');
      else if (inside(x, y, TITLE_BUTTONS.vsCpu)) this.onStart('cpu');
    }
    if (this.onRematch && inside(x, y, REMATCH_BUTTON)) this.onRematch();
  }

  /** Advance the frame clock and drop presses older than the buffer. */
  tick(frame) {
    this.frame = frame;
    for (const queue of Object.values(this.queues)) {
      while (queue.length > 0 && frame - queue[0].frame > INPUT_BUFFER_FRAMES) queue.shift();
    }
  }

  /** Take the oldest queued press for a player, or null. */
  takePress(player) {
    return this.queues[player].shift() ?? null;
  }

  /**
   * Put a press back at the front of a player's queue, for when the fighter
   * could not act on it this frame. It keeps its original frame, so the
   * buffer window still expires it.
   */
  returnPress(player, press) {
    this.queues[player].unshift(press);
  }

  /** Is a movement key held right now? Returns -1, 0 or 1. */
  moveDirection(player) {
    const map = player === 'p1' ? KEYS.p1 : KEYS.p2;
    const left = this.held.has(map.left) ? 1 : 0;
    const right = this.held.has(map.right) ? 1 : 0;
    return right - left;
  }

  isBlocking(player) {
    const map = player === 'p1' ? KEYS.p1 : KEYS.p2;
    return this.held.has(map.block);
  }

  isJumpHeld(player) {
    const map = player === 'p1' ? KEYS.p1 : KEYS.p2;
    return this.held.has(map.jump);
  }
}

function inside(x, y, box) {
  return x >= box.x && x <= box.x + box.w && y >= box.y && y <= box.y + box.h;
}
