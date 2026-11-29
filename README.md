# Ember Clash — a two-player fighting game

[![make.fun · best-two-player-fighting-game-20261129-1200](https://make.fun/badge/best-two-player-fighting-game-20261129-1200.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![rank](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/jxjxjsj857-alt/best-two-player-fighting-game-20261129-1200/rank.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)
[![reward](https://make.fun/badge/best-two-player-fighting-game-20261129-1200/jxjxjsj857-alt/best-two-player-fighting-game-20261129-1200/reward.svg)](https://make.fun/bounty/best-two-player-fighting-game-20261129-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-two-player-fighting-game-20261129-1200)

**Ember Clash** is an original two-player fighting game that runs in a desktop browser
from its own files — no build step, no network requests. Kestrel, the swift gale, faces
Boulder, the living rock, in a dusk arena: jabs, kicks, uppercuts that launch, a block
that reads, and an ember bolt each fighter throws once their meter is full. First to two
rounds takes the match; hits freeze the action for a frame, sparks fly, and the loser
goes down.

## How to play

Open `game/index.html` in desktop Chrome, or serve it with `node serve.ts` and open
http://localhost:8080. Two players share one keyboard:

| | Move | Jump | Block | Jab | Kick | Uppercut | Ember bolt |
|---|---|---|---|---|---|---|---|
| **Player 1 — Kestrel** | A / D | W | S | F | G | H | J |
| **Player 2 — Boulder** | ← / → | ↑ | ↓ | K | L | ; | ' |

- **Meter** builds as you deal and take hits. At 25 or more, the ember bolt is ready.
  Bolts travel the stage and can be blocked; two bolts meeting cancel each other out.
- **Block** by holding away from your opponent, or holding your block key.
- **Rounds** last 60 seconds; the higher health wins when the timer runs out.
  Press Enter or click to start, P or Escape to pause.

## How it is built

Plain HTML, CSS-free canvas and vanilla JavaScript ES modules under `game/src/`, one
file per job: `config.js` (tuning, fighters, moves), `random.js` (seeded RNG),
`input.js` (two-player keyboard), `audio.js` (synthesised Web Audio effects),
`fighters.js` (fighter state and attack frames), `world.js` (physics, hits, rounds),
`render.js` (arena, fighters, HUD) and `shots.js` (the staged screenshot scenes).
`main.ts` hands the game in with the make.fun dossier library in `vendor/`.

Screenshots in `screenshots/` are real renders of the game's own code, staged with
`?shot=start|play|clash|end&seed=1` and taken in headless Chromium.

## License

MIT — see [LICENSE](LICENSE).
