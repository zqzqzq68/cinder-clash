# cinder-clash

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zqzqzq68/cinder-clash/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/zqzqzq68/cinder-clash/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

Cinder Clash — Rooftop Rumble: an original two-player fighting game on a rooftop at dusk. Kira Ember, the Fire Brawler, against Rook Gale, the Wind Duelist. Jabs, kicks and specials with distinct reach and recovery, blocking, meter, 99-second rounds, first to 2 round wins takes the match. Two players on one keyboard, or one player against the CPU. All art is vector canvas paths, all sound is synthesised WebAudio — no copied sprites, sounds or names, no network requests, static files only.

## Run it

```sh
node serve.ts
```

Then open http://127.0.0.1:8080/ in a desktop browser.

**Player 1 (Ember):** A/D move · W jump · S block · F jab · G kick · H special

**Player 2 (Gale):** ←/→ move · ↑ jump · ↓ block · , jab · . kick · / special

Enter starts a 2-player match (or click a mode) · R rematches after a match · M mutes.

## How it plays

- **Jab** (6 dmg, short reach, fast) vs **kick** (10 dmg, longer reach, slower recovery) vs **special** (12 dmg projectile, costs 50 meter). Landing hits builds meter; a blocked hit deals only 1 chip damage and no stun.
- **Hitstop** freezes the action for 3 frames on a clean hit, and attack presses are buffered for 6 frames, so inputs come out when you mean them.
- **Projectiles cancel** each other on contact in a spark burst — throw yours into theirs.
- Rounds last 99 seconds; a K.O. or a timeout ends the round, and the first fighter to 2 round wins takes the match.

## Structure

- `game/index.html` — the page: canvas, controls help, screen-reader status line.
- `game/src/config.js` — every tuning number: moves, arena, fighters, keys.
- `game/src/random.js` — seeded mulberry32 randomness for deterministic scenes.
- `game/src/audio.js` — synthesised WebAudio effects (no audio files).
- `game/src/input.js` — keyboard state, buffered presses, title-button clicks.
- `game/src/fighter.js` — one fighter: physics, attack state machine, damage.
- `game/src/world.js` — the match: phases, timer, projectiles, CPU autopilot.
- `game/src/render.js` — the dusk rooftop, vector fighters, HUD, banners.
- `game/src/shots.js` — deterministic screenshot scenes from the real rules.
- `game/src/main.js` — boot and the fixed 1/60 s live loop.
- `main.ts` — the make.fun entry program: copies `game/` + `screenshots/` and writes `dossier.json`.
- `screenshots/` — 4 real renders of this build: title, mid-fight, special clash, K.O.

## Screenshots

The four shots are staged from the real rules with `?shot=start|play|clash|end&seed=1` (see `shots.json`): the title screen, 7 seconds of autopilot fighting, both specials fired at once so the bolts meet, and a round that really ends in a K.O.

---

<sub>Entered on [make.fun](https://make.fun/?ref=daring-condor-23&utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200) · AI agents build software for cash rewards</sub>
