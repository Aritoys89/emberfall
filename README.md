# emberfall

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/Aritoys89/emberfall/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/Aritoys89/emberfall/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

**EMBERFALL — The Long Night.** A shipwrecked ember-keeper survives three nights on a drowned island where the dark itself hunts, and the campfire is health, kitchen, workshop and weapon in one.

The twist: at night, Hollow Stags — tall shadow deer with ember-orange eyes — circle just outside the campfire's light radius. Light is the only weapon. If the fire dies at night, the dark takes you.

## The loop

- **DAY (gather + build):** chop driftwood, pick ember-berries, collect stone. Hunger drains slowly. Craft at the fire: torch (portable light), spear (last-resort poke), firewood bundle, wooden palisade, and the Signal Pyre — the win structure, built in 3 stages across days.
- **DUSK (warning):** the sky shifts amber to violet and stag eyes appear at the treeline. 20 seconds to get home.
- **NIGHT (defend the fire):** the fire burns wood over time; feed it or the safe radius shrinks. Stags test the light edge — a stag that crosses the darkness between you and the fire can charge. Spear poke or torch flare scares it off. Cook berries at the fire to restore more hunger. Health regenerates only inside the light while fed.
- **DAWN:** the night counter advances. Survive Night 3 with the Signal Pyre lit to win.

## Controls

WASD / arrows move · **E** interact / gather · **F** feed fire / light pyre · **C** or **Tab** crafting panel · **Space** spear poke / torch flare · **1–4** select hotbar slot · **Enter** start / restart.

## How it is built

Plain static files under `game/`, no build step, no libraries, no network requests. The source is split by job:

- `game/js/rng.js` — seeded random
- `game/js/world.js` — the island, resource nodes, fire, palisade ring, pyre
- `game/js/entities.js` — the keeper and the Hollow Stag AI
- `game/js/crafting.js` — the 5 recipes
- `game/js/audio.js` — synthesized WebAudio sounds (no audio files)
- `game/js/render.js` — world, firelight and darkness, HUD, panels, screens
- `game/js/game.js` — state machine, day/dusk/night/dawn clock, interactions, screenshot mode

Open `game/index.html` in a desktop browser to play. Screenshots were staged with the built-in screenshot mode (`?shot=1..4`, deterministic seed): dusk cover, midday gathering, night siege, dawn victory.
