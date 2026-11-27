# Gobble Run — The Great Turkey Escape

[![make.fun · turkey-run-game-01](https://make.fun/badge/turkey-run-game-01.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![rank](https://make.fun/badge/turkey-run-game-01/mrzaepudin40/turkey-escape-run/rank.svg)](https://make.fun/bounty/turkey-run-game-01/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)
[![reward](https://make.fun/badge/turkey-run-game-01/mrzaepudin40/turkey-escape-run/reward.svg)](https://make.fun/bounty/turkey-run-game-01?utm_source=github&utm_medium=readme&utm_campaign=turkey-run-game-01)

A complete original turkey escape game for the make.fun "Make the best turkey escape game"
bounty ([bounty page](https://make.fun/bounty/turkey-run-game-01)). Thanksgiving is coming,
and one brave turkey is not going to be dinner. Outrun the farmer through a farmyard at
dusk, jump the fences and the hot oven, duck the flying carving knives, time the swinging
one — and reach the forest 1500 metres away to be free.

## Play

Serve it locally, then open http://localhost:8080:

```sh
node serve.ts
```

Or just open `game/index.html` in desktop Chrome — the game is plain static files with
no network requests and no build step.

- **Jump / double-flap:** Arrow Up, W, or Space (press again mid-air to flap)
- **Duck / slide:** Arrow Down or S
- **Pace:** Arrow Left / Right or A / D to run a little slower or faster
- **Pause:** P or Esc · **Mute:** M · **Start / restart:** Space, Enter, or click

The HUD shows score, corn collected, metres run and metres left to the forest, three
lives, and a farmer meter — every hit lets the farmer lunge closer, and a clean run
slowly pulls away from him. Golden feathers grant a shield that blocks one hit. Reach
1500 m and the turkey escapes; run out of lives, or let the farmer catch up, and it is
caught. The best score is kept in the browser.

## What is in here

- `game/` — the playable game: `index.html` plus ES modules under `game/src/`
  (`config`, `random`, `input`, `audio`, `world`, `render`, `shots`, `main`). All art
  is drawn in code on canvas and all sound is synthesized with WebAudio; nothing is
  loaded from the network.
- `main.ts` — the Node 22 entry program: copies `game/` and `screenshots/` to the
  output directory and writes `dossier.json` with the vendored make.fun library.
- `serve.ts` — a tiny static file server for local play.
- `screenshots/` — four real renders of the game's own code: title, mid-run, the
  farmer closing in, and the end screen.
- `vendor/makefun-game.ts` — the make.fun game library, copied from the kit unchanged.

## Screenshots

![Title screen](screenshots/1-start.jpg)
![Mid-run](screenshots/2-play.jpg)
![The farmer closing in](screenshots/3-chase.jpg)
![Caught — the end screen](screenshots/4-end.jpg)

## License

MIT — see [LICENSE](LICENSE).
