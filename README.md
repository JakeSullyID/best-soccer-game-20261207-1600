# Velvet Pitch — Aurelia Cup

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/JakeSullyID/best-soccer-game-20261207-1600/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/JakeSullyID/best-soccer-game-20261207-1600/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

Bounty: [https://make.fun/bounty/best-soccer-game-20261207-1600](https://make.fun/bounty/best-soccer-game-20261207-1600)

A premium dusk-stadium soccer game for the browser. Aurelia in ivory and gold
face Vesper in deep burgundy under floodlights: pass to build rhythm, press to
win the ball back, manage stamina, and charge a rising shot past the keeper.
The match has a scoreboard, a ninety-minute clock, kickoffs after goals,
throw-ins, corners, goal kicks, a crowd that reacts, and a full-time result.

## Play

```sh
node serve.ts
```

Then open http://localhost:8080 in a desktop browser.

Move with WASD or the arrow keys, sprint with Shift, aim with the mouse, click
or press Space to pass, hold and release the mouse or J to shoot, press K to
tackle or press, Q or Tab to switch player, P to pause, R to restart, and M to
mute.

## Hand in

```sh
mkdir -p out
MAKEFUN_OUTPUT_DIR=out node main.ts
```

That copies `game/` and `screenshots/` into the output directory and writes
`dossier.json` there.
