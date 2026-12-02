# Mini-games

Eleven friendly 2D games live in `apps/web/src/minigames/`. Each is a pure logic class (deterministic
with an injected rng, fixed 1/60 s step, unit-tested) plus a thin canvas view. `playMiniGame(id)`
mounts the shared overlay (instructions card, game, result card; Esc quits).

| id | Game | Controls |
| --- | --- | --- |
| `football` | Maidan penalty shoot-out | Space/tap: lock aim, then power |
| `cricket` | Gully cricket | Space/tap: swing |
| `carrom` | Carrom (solo, 6 of 11 points in 90 s) | drag the striker or arrows + A/D + W/S, Space |
| `cha-phuchka` | Cha pouring and phuchka serving rush | hold Space to pour; F then 1/2/3 |
| `haggle` | Daam-dor haggling | Up/Down price, Enter offer, A accept, W walk away |
| `bus-conductor` | "Aro egiye jan, dada!" | Space shout, 1/2/5/0 change, Enter |
| `hilsa` | Catch and weigh the hilsa | Space grab, arrows adjust, Enter |
| `dhunuchi` | Dhunuchi aarti rhythm (tempo ramps up) | D F J K or tap a lane |
| `kite` | Vishwakarma Puja kite flying | arrows/drag steer, Space tighten |
| `ludo` | Ludo vs AI | Space roll, click or 1-4 |
| `chess` | Chess vs a 1-ply AI (150 s limit) | click piece then square |

How the game uses them: a mission step with event `minigame:<id>:win` shows "E · Play". Winning
fires the event, pays the reward and shows a Bengali/English message. The world pauses while a
mini-game is open. `DhunuchiGame.onBeat(cb)` exposes the beat for the audio system.

Adding one: implement `MiniGame` (see `types.ts`), register it in `registry.ts`, add logic tests.
