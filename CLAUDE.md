# Pearson Tower: handoff

Private air traffic control game for Abdullah, in the spirit of Airport Madness 3, set at Toronto Pearson (CYYZ). Personal use only. See README.md for the file map and data sources.

## What he asked for
- Top-down, photo-realistic, whole airport in view, computer first. As close to the Airport Madness 3 look as possible.
- km/h for speeds. Original airline names (Sunwing, DHL, UPS and so on).
- Drag and drop control. Arrivals enter from their real direction and fly circuits that depend on the wind.
- All five runways usable both ways. Any choice is allowed; tailwind and crosswind cost points.
- A strike is an actual touch (air, taxiway, runway, hit from behind) or leaving the runway. Near misses are free. Three strikes end the shift.
- Size, weight and wind drive the physics. Small aircraft use less runway and turn tighter. Each aircraft type has its own engine sound.
- Runway colours: green good, yellow costs points, orange some risk, red high risk. Keep these.
- Top bar wind format exactly: `NNW 48km/h, Gusts: 70km/h`. Radar shows wind, gusts, weather and all 16 compass points.
- Seasons, day and night, typical Pearson weather, construction closures later in a shift.

## Conventions
- Coordinates are metres from the field centre (43.6767, -79.63), x east, y south. Headings in code are true, not magnetic.
- `lib/` is plain TypeScript that also runs in Node, so imports use `.ts` and there are no constructor parameter properties.
- Motion runs at 5x real time; a game day lasts 20 minutes.
- Aircraft are drawn larger than life when zoomed out (`scaleOf` in `game/AirfieldScene.ts`). Contact always uses real size.
- Crosswind always uses the gusts and headwind the steady wind, in both `ends` (`lib/wind.ts`) and `outlook` (`lib/performance.ts`), so every panel shows the same figures.
- An aborted takeoff stays in mode `takeoff` with `stop` set until it taxis off. Code that asks what is blocking a runway must include it (`inTheWay` in `lib/sim.ts`).
- Lines in `lib/sim.ts` are long and hold many statements: put comments on their own line, never at the end of a statement. Do not reformat unless asked.
- Runway ends were corrected from the aerial photos; the offsets are in `FIX` in `scripts/build_data.py`.
- `public/map` was built by `scripts/ground/`. The raw photo tiles are not included, so those scripts cannot be rerun without collecting them again.

## Commands
Needs Node.js 22.18 or later.
- `npm install`, then `npm run dev` for http://localhost:3000.
- `npm run build` writes a static site to `out/`. It type-checks every `.ts` file, including `scripts/` and `tests/`, so a bad import in any of them breaks the build.
- `npm test` (34 tests) and `npx tsc --noEmit`.
- `node scripts/checks/soak.ts 900 1,2,3` simulates 15-minute shifts in all four seasons for each seed and lists strikes and stuck aircraft. Run it after changing `lib/sim.ts` or `lib/taxi.ts`; fixes there can cause new jams that the tests miss.
- The Python files in `scripts/checks/` drive Chrome with Playwright and `ship.sh` builds the online copy. Their paths still point at the earlier Linux workspace and need editing.

## Known problems
- Aircraft still get stuck taxiing in long simulated shifts, sometimes as a jam of ten or more (summer, seed 5, near the 06L end).
- Collisions in the air can still come with under 4 seconds of warning, mostly between aircraft turning or going around: 4 in 24 simulated shifts (seeds 1 to 6). The same shifts had no collisions on the ground.
- The Brampton side of the map is blurrier (satellite imagery; the city photo server was down).
- Engine sounds are synthesized and nobody has reviewed them by ear.
- Taxiways follow a 2013 survey.

## Later improvements
- Gusty landings with some randomness (asked to leave for later)
- Real hourly Pearson weather records from Environment Canada
- Closer aircraft shapes and livery detail; parked aircraft at night
- A closer match to Airport Madness 3 once he sends a screenshot

## Online copy
Hosted privately as a Claude artifact named Pearson Tower: https://claude.ai/artifact/7HmVtzCidMd1PuutCgwJHY
Changes made here do not reach it until it is updated separately.
