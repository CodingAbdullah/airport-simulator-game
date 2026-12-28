# Pearson Tower: handoff

Private air traffic control game for Abdullah, in the spirit of Airport Madness 3, set at Toronto Pearson (CYYZ). Personal use only. See README.md for the file map and data sources.

## What he asked for
- Top-down, photo-realistic, whole airport in view, computer first. As close to the Airport Madness 3 look as possible.
- km/h for speeds. Original airline names (Sunwing, DHL, UPS and so on).
- Drag and drop control. Arrivals enter from their real direction and fly circuits that depend on the wind.
- All five runways usable both ways. Any choice is allowed; tailwind and crosswind cost points.
- Departures wait parked at the gate until he sends them, to either end of any runway, as in Airport Madness 3. The game must never push one back or pick its runway by itself.
- Aircraft enter slowly, big ones a little faster than small ones.
- A strike is an actual touch (air, taxiway, runway, hit from behind) or leaving the runway. Near misses are free. Three strikes end the shift.
- Size, weight and wind drive the physics. Small aircraft use less runway and turn tighter. Each aircraft type has its own engine sound.
- Runway colours: green good, yellow costs points, orange some risk, red high risk. Keep these.
- Top bar wind format exactly: `NNW 48km/h, Gusts: 70km/h`. Radar shows wind, gusts, weather and all 16 compass points.
- Seasons, day and night, typical Pearson weather, construction closures later in a shift.

## Conventions
- Coordinates are metres from the field centre (43.6767, -79.63), x east, y south. Headings in code are true, not magnetic.
- `lib/` is plain TypeScript that also runs in Node, so imports use `.ts` and there are no constructor parameter properties.
- Motion runs at 5x real time; a game day lasts 20 minutes.
- Aircraft are true to scale up close and only slightly enlarged from far out (`scaleOf` in `game/AirfieldScene.ts`). He asked for this: bigger ones looked pasted on. Contact always uses real size, and `space()` limits the enlargement so neighbours do not look as if they touch when they do not.
- Contact compares aircraft outlines (`touching` in `lib/shape.ts`: fuselage, wings, tailplane, same proportions as `game/planeArt.ts`). In the air they must also be within 90 m of height. Aircraft pushing back or parking at the gates are exempt, because real stands are that tight.
- `ready` marks a parked aircraft waiting for a runway. `suggest` offers a sensible end, and `quick` is the one-tap order shown on the strips (Taxi to, Cross, Take off) and, except Taxi to, on the map (`chips` in `game/hud.ts`). A parked aircraft may have no runway yet (`rw` is empty), so check the mode before looking one up.
- `entrySpeed` in `lib/performance.ts` sets the arrival speed from the aircraft's size. Spawning, go-arounds and arrival times all use it.
- Runways and aircraft must stand out from the photo. `mute` in `game/mapPainter.ts` softens the photo, `runways` paints clean asphalt and markings over it, and `outlined` in `game/AirfieldScene.ts` gives each aircraft a thin dark rim. Make things clearer with contrast, not size.
- Music (`game/music.ts`) is composed in code and played live. The Music and Sound buttons are in the top bar, and their settings are kept in the browser.
- Traffic warnings fly a copy of each aircraft up to 65 motion seconds ahead (`course` in `lib/sim.ts`) and compare positions second by second (`meets`). `course` must never change the real aircraft or use up random numbers.
- `waitsFor` in `lib/sim.ts` says who a stopped aircraft is waiting for, including someone on the runway it is holding short of. `knot` follows it to find standoffs, which ground crew then break: they guide one past if the outlines fit (`squeezes`), otherwise they tow it away.
- Every taxi step checks the outline at the next position and angle, because a turn sweeps the nose and tail sideways. After `reroute` inside `taxi`, return at once: the local `r` is the old route and would throw the aircraft back to its start for one tick.
- A takeoff clearance given while taxiing is checked again at line-up, but only for traffic close ahead (`closeAhead`). Checking the whole runway made two aircraft at opposite ends wait for each other for ever.
- Crosswind always uses the gusts and headwind the steady wind, in both `ends` (`lib/wind.ts`) and `outlook` (`lib/performance.ts`), so every panel shows the same figures.
- An aborted takeoff stays in mode `takeoff` with `stop` set until it taxis off. Code that asks what is blocking a runway must include it (`inTheWay` in `lib/sim.ts`).
- Lines in `lib/sim.ts` are long and hold many statements: put comments on their own line, never at the end of a statement. Do not reformat unless asked.
- Runway ends were corrected from the aerial photos; the offsets are in `FIX` in `scripts/build_data.py`.
- `public/map` was built by `scripts/ground/`. The raw photo tiles are not included, so those scripts cannot be rerun without collecting them again.

## Commands
Needs Node.js 22.18 or later.
- `npm install`, then `npm run dev` for http://localhost:3000.
- `npm run build` writes a static site to `out/`. It type-checks every `.ts` file, including `scripts/` and `tests/`, so a bad import in any of them breaks the build.
- `npm test` (57 tests) and `npx tsc --noEmit`.
- `node scripts/checks/soak.ts 900 1,2,3` simulates 15-minute shifts in all four seasons for each seed and lists strikes, short warnings, jams and stuck aircraft. The simulated player turns arrivals away when warned. Run it after changing `lib/sim.ts` or `lib/taxi.ts`; fixes there can cause new jams that the tests miss.
- The Python files in `scripts/checks/` drive Chrome with Playwright and `ship.sh` builds the online copy. Their paths still point at the earlier Linux workspace and need editing.

## Known problems
- In 36 simulated shifts (seeds 1 to 9) there were no collisions. 1539 aircraft landed, 1104 departed and 22 waited long. Two queues were flagged as jams: one cleared itself, the other was a 777 waiting three minutes to cross a busy runway, which the Cross button solves (the simulated player never presses it). The simulated player is simple, so a real player can still find new ones.
- When ground crew cannot get an aircraft past another, it is towed away and disappears from the map.
- Nobody has reviewed the music by ear.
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
