# Ember Clash — Arena of the Four Winds

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/vnz347/two-player-fighting-game/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/vnz347/two-player-fighting-game/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

A complete two-player fighting game for the make.fun bounty
**best-two-player-fighting-game-20261129-1200**. Two fighters share one
screen and one keyboard in a sunset arena; first to win 2 rounds takes the
match. Everything — art, sound, music, names — is original and drawn or
synthesised in code. No network requests, no build step: open `game/index.html`
from any static server and play.

## The fighters

| Fighter | Style | Special |
| --- | --- | --- |
| **Ember** — Fox Spirit of Flame | Fast, quick claws | **Fireball** — a ranged projectile |
| **Boulder** — Stone Golem of the Ridge | Slow, heavy, long reach | **Rockquake** — a shockwave that rolls along the ground |
| **Zephyr** — Storm Hawk of the Gale | Highest jumper, fast | **Cyclone Dive** — a crashing dive from above |
| **Volt** — Spark Eel of the Deep | Longest reach | **Chain Bolt** — the fastest projectile in the game |

## How to play

- **Title screen** — press Space or click. A demo bout plays behind it.
- **Character select** — pick a fighter each, then lock in (or click a card).
  - Player 1: `A` / `D` to pick, `F` to lock in.
  - Player 2: `←` / `→` to pick, `,` to lock in.
- **Fight** — best of 3 rounds, 60-second timer, sudden end on timeout.
  - Player 1: `A` / `D` move, `W` jump, `S` block, `F` punch, `G` kick,
    `H` special (costs 50 meter). Double-tap `A` or `D` to dash.
  - Player 2: arrow keys move / jump / block, `,` punch, `.` kick,
    `/` special (costs 50 meter). Double-tap an arrow to dash.
  - `P` pause, `M` mute, `R` restart the match.
- **Match end** — Space rematches with the same fighters, `R` returns to
  character select. The running P1–P2 record is kept in the browser.

## Depth

- Jab (fast, short), kick (slower, longer reach, more damage) and a special
  per fighter with its own range and behaviour; each fighter also differs in
  speed, power, reach and jump.
- Block absorbs blows for 2 chip damage; blocking the wrong way does nothing.
- Meter builds when you deal or take damage; a full meter (50+) unlocks the
  special. Hit-stop freezes the action on every landed blow, hits spark and
  shake the screen, and a KO plays in slow motion.
- A demo autopilot plays the title screen and stages the screenshots, so
  every frame in `screenshots/` is a real render of the game's own code.

## Layout

- `game/index.html` — the page; `game/src/` holds the game, one file per job:
  `config.js` (tuning, palette, fighter definitions), `random.js` (seeded RNG),
  `audio.js` (WebAudio synth effects + battle theme), `input.js` (two-player
  keyboard + mouse), `fighter.js` (fighter state machine and moves),
  `combat.js` (match, rounds, projectiles, hit resolution, autopilot),
  `render.js` (arena, fighters, HUD, screens), `shots.js` (screenshot scenes),
  `main.js` (boot, loop, screen flow).
- `main.ts` — copies `game/` and `screenshots/` to `/output` and writes
  `/output/dossier.json` with `buildDossier` from `vendor/makefun-game.ts`.
- `serve.ts` — serves `game/` locally for play-testing (`node serve.ts`).
- `screenshots/` — 4 real renders: a mid-fight cover, character select, a
  fireball special, and a K.O.

## Play-test

`shot-tool/shots.mjs` (outside this repo) serves the game in headless Chrome,
takes the 4 screenshots and runs the interactive playtest: title → select →
fight, punches and kicks landing, meter and special, block, pause, round end
with a winner, next round, match end and rematch — 24/24 checks pass, zero
console errors, zero external requests.

## License

MIT — see `LICENSE`.
