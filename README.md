# Astral Chart — Survey the Vireo Reach

[![Best Space Exploration Game](https://make.fun/badge/best-space-exploration-game-20261204-1200.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=makefun)
[![Rank](https://make.fun/badge/best-space-exploration-game-20261204-1200/oliversmith74928-oss/space-exploration-game-20261204/rank.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=makefun)
[![Reward](https://make.fun/badge/best-space-exploration-game-20261204-1200/oliversmith74928-oss/space-exploration-game-20261204/reward.svg)](https://make.fun/bounty/best-space-exploration-game-20261204-1200?utm_source=github&utm_medium=readme&utm_campaign=makefun)

A 2D canvas space exploration game, made for the make.fun best space
exploration game bounty. Pilot the survey ship **Kestrel** across the twelve
star systems of the Vireo Reach.

## How to play

- **WASD / arrow keys** — thrust and steer (thrust burns fuel)
- **Click** — set an autopilot waypoint
- **E** — scan for hidden sites (artifacts, derelicts, anomalies)
- **R** — refuel when docked at a station (costs credits)
- **M** — star map view, **mouse wheel** — zoom, **Space** — brake

Fly close to a system's star to chart it. Scan near planets to reveal hidden
sites, then fly in close to collect them for score, ore and credits. Gas
giants let you scoop free fuel; stations sell refuels and buy your ore. Outer
systems hold richer discoveries.

**Win:** chart all 12 systems, or reach 1,200 points, before the 8-minute
mission clock runs out. **Lose:** run out of fuel adrift, or let the clock
expire.

## Run it

Serve `game/` with any static server (for example `python3 -m http.server`
inside `game/`) and open `index.html` in a desktop browser. No build step,
no network requests — every asset is a file under `game/` and every sound is
synthesized with WebAudio.

## Layout

- `game/index.html` — the page
- `game/src/config.js` — tunables
- `game/src/random.js` — seeded generation and invented names
- `game/src/world.js` — the star map, the ship, the survey rules
- `game/src/input.js` — keyboard and mouse
- `game/src/audio.js` — synthesized sounds
- `game/src/render.js` — all canvas drawing
- `game/src/main.js` — boot and the game loop

## License

MIT — see [LICENSE](LICENSE).
