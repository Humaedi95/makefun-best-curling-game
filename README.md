# Button & Broom — Ember Curling Club

[![make.fun](https://make.fun/badge/best-curling-game-20261228-2125.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![rank](https://make.fun/badge/best-curling-game-20261228-2125/Humaedi95/makefun-best-curling-game/rank.svg)](https://make.fun/c/best-curling-game-20261228-2125)
[![reward](https://make.fun/badge/best-curling-game-20261228-2125/Humaedi95/makefun-best-curling-game/reward.svg)](https://make.fun/c/best-curling-game-20261228-2125)

A complete curling game in the browser, built for the make.fun bounty
[Make the best curling game](https://make.fun/c/best-curling-game-20261228-2125).
You skip **Ember** against the **Frost** AI over 4 ends, 6 stones each, on a
sheet seen from above: hack, hog line, house, button and all.

## How to play

- **Aim** with the mouse — the dotted line is the true physics preview.
- **Curl** with `Q` / `E`; the bend grows as the stone slows.
- **Weight** — hold `SPACE` or the mouse to charge, release to deliver.
  Guard ≈ 34, draw to the button ≈ 56, take-out ≈ 72+.
- **Sweep** — hold `SPACE` / mouse / `S` while your stone slides. The brooms
  warm the ice (the golden brush trail), so the stone runs farther and
  straighter.
- **Calls** — `1` draw, `2` guard, `3` take-out set a suggested weight.
- `P` pause · `H` help · `M` mute · `R` restart.

The hammer throws the last stone of the end; score and you hand it over,
blank an end and it stays. Only the team holding shot stone scores, one point
per stone in the house closer than the opponent's best. Stones that stop
short of the hog line untouched are removed.

## Run it

Static files, no build step, no network: serve `game/` with any static HTTP
server and open `index.html` in desktop Chrome. All art is drawn on canvas
and all sound is synthesised with WebAudio.

Hand-in check: `mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts` copies
`game/` and `screenshots/` to `out/` and writes `out/dossier.json`.

## Layout

- `game/src/state.js` — match state, sheet geometry, scoring
- `game/src/physics.js` — friction, curl, sweeping, stone collisions
- `game/src/ai.js` — the Frost skip: draws, guards, take-outs
- `game/src/render.js` — the rink, stones, brooms, brush trail, scoreboard
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesised clack, rumble, broom swish, chimes
- `game/src/main.js` — match flow: ends, hammer rule, banners

MIT © 2026 A HUMAEDI.
