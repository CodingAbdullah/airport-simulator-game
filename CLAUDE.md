# Airport Simulator: handoff

Private air traffic control game for Abdullah, called Pearson Tower until December 2026 (the folder and the `pearson-tower-` names in browser storage still are: changing those would lose his scores and saved shifts), in the spirit of Airport Madness 3, set at Toronto Pearson (CYYZ). Personal use only. See README.md for the file map and data sources.

## What he asked for
- Top-down, photo-realistic, whole airport in view, computer first. As close to the Airport Madness 3 look as possible.
- km/h for speeds. Original airline names (Sunwing, DHL, UPS and so on).
- Drag and drop control. Arrivals enter from their real direction and fly circuits that depend on the wind.
- All five runways usable both ways. Any choice is allowed; tailwind and crosswind cost points.
- Departures wait parked at the gate until he sends them, to either end of any runway, as in Airport Madness 3. The game must never push one back or pick its runway by itself.
- Passenger aircraft depart only after they have landed; random ones must not appear at a gate and leave. The exceptions are cargo and Air Canada, which are based here.
- Aircraft enter slowly, big ones a little faster than small ones. He twice found them too fast: on the map they should look like roughly 800 km/h, never thousands.
- A traffic scale from 1 to 10 that follows the time of day: level 1 at night is the quietest, level 10 by day the busiest.
- A visible Go around order on every arrival in the air.
- Faster and Slower orders beside Go around on every aircraft in the air, as in Airport Madness 3. On the map these three appear only after he clicks an aircraft or its name tag, to keep the screen clear.
- A small Runway traffic table in the right panel: runway end, arrivals, departures (`tally` in `lib/sim.ts`).
- Shifts last 4, 8 or 12 hours on the game clock and take 40, 80 or 120 minutes to play: he set 2 hours as the most a shift may take, in proportion. A minute on the clock is 10 seconds of play. A finished shift shows a thorough report: arrivals, departures, strikes, runway table and more, and it can be downloaded.
- Departures hold short of the runway, never lined up on it, at every runway end until he presses Take off (keep that label). There is no Line up order.
- Departures can be steered once rolling or flying: he chooses the direction they leave in. They are never offered a landing.
- A strike is an actual touch (air, taxiway, runway, hit from behind) or leaving the runway. Near misses are free. Three strikes end the shift.
- Size, weight and wind drive the physics. Small aircraft use less runway and turn tighter. Each aircraft type has its own engine sound.
- Runway colours: green good, yellow costs points, orange some risk, red high risk. Keep these.
- Top bar wind format exactly: `NNW 48km/h, Gusts: 70km/h`. Radar shows wind, gusts, weather and all 16 compass points.
- The radar is part of the game view: a round scope on the map's bottom right corner at every window size, never in a side panel, with the wind and runways dial side by side with it at the same size. The Radar button beside the zoom buttons hides both.
- The clock, the aircraft and the wind must stay in step: an approach takes minutes on the clock, not hours, and the wind must not change under an arrival without notice.
- The weather changes every 2 hours of the shift. Each forecast comes out an hour before its change (starting at 12:00: at 13:00 for 14:00) and covers everything: sky, wind, gusts, likely runways. Later ones stay hidden until then. That makes 2, 4 or 6 forecasts in all, and the wind holds its pattern until the next. A change can be large, small or none, following the recorded weather at Pearson. (This replaced wind shifts every 5 to 7 minutes.)
- Seasons, day and night, typical Pearson weather, construction closures later in a shift. The start menu offers a weather choice (Changing, Clear, Rainy, Snowy, Stormy) beside the closures choice.

## Conventions
- Coordinates are metres from the field centre (43.6767, -79.63), x east, y south. Headings in code are true, not magnetic.
- `lib/` is plain TypeScript that also runs in Node, so imports use `.ts` and there are no constructor parameter properties.
- `lib/clock.ts` holds the time scales. The clock runs at 6x real time, set by the length of a shift, while aircraft fly at 2.5x and taxi at 5x. So an aircraft covers less ground per clock minute than its shown speed says, and an approach takes about 10 to 22 minutes on the clock. Do not speed aircraft up to match: he found them too fast. A game day is 4 hours of play.
- Motion runs at 5x real time on the ground and half of that in the air (`AIR` in `lib/clock.ts`, `tempo` in `lib/sim.ts`), blended by speed on the runway so nothing jumps at touchdown or lift-off. Anything that predicts movement (`course`, `ahead`, `timeLeft`) must use the same tempo. Distances to traffic on final (`busy`, `Runway occupied`) are set for that speed.
- Aircraft are true to scale up close and enlarged from far out (`scaleOf` in `game/AirfieldScene.ts`). Much bigger ones looked pasted on, but he later found parked and taxiing aircraft too hard to see. So idle parked aircraft grow as far as `space()` allows without seeming to touch, and those in play (ready, pushing back, taxiing) are larger, at least 10 px long, and drawn on top. In a tight queue seen from far out they can overlap on screen. Contact always uses real size.
- Contact compares aircraft outlines (`touching` in `lib/shape.ts`: fuselage, wings, tailplane, same proportions as `game/planeArt.ts`). In the air they must also be within 90 m of height. Aircraft pushing back or parking at the gates are exempt, because real stands are that tight.
- `ready` marks a parked aircraft waiting for a runway. `suggest` offers a sensible end, and `quick` is the one-tap order shown on the strips (Taxi to, Cross, Take off) and, except Taxi to, on the map (`chips` in `game/hud.ts`). A parked aircraft may have no runway yet (`rw` is empty), so check the mode before looking one up.
- `BASED` in `lib/fleet.ts` lists the airlines based here (Air Canada, Rouge, Express and the cargo carriers). `park` fills the gates with only those at the start of a shift, so any other airline at a gate has landed. Based aircraft fill at most about half the ready places. `startDeparture` picks between the visitor that has waited longest and a random based aircraft. `came` is the city an aircraft landed from.
- `entrySpeed` in `lib/performance.ts` sets the arrival speed from the aircraft's size. Spawning, go-arounds and arrival times all use it.
- `lib/traffic.ts` turns the level and the hour into arrivals per second (`volume`), with as many departures. Traffic no longer grows with the length of the shift. The counters in `step` run in aircraft, not seconds, so changes take effect at once.
- `canBreakOff` says who can go around. From final it climbs along the runway and costs points; before final it flies past the far end (`aim` in mode `around`) and joins again for free. The button is on every such strip, and on the map for the selected aircraft only.
- `rate` is the speed order (-1, 0, 1), and `hurry` turns it into 0.82 or 1.25 times the normal speed. It ends 3500 m before the runway (`SETTLE`), so landing speed and landing distance never change. The buttons are on the flight card, and on the map for the selected aircraft only. `tagAt` in `game/hud.ts` makes name tags clickable.
- `finish` in `lib/sim.ts` ends a shift (`complete`, `strikes` or `early`) and `stats` collects what the report needs. `lib/report.ts` turns that into figures and tables once, for both `components/ShiftReport.tsx` and the downloaded page (`reportPage`). The online copy cannot start a download by itself: it uses the `downloads` capability of Claude artifacts, which must stay declared there. 
- `canLeave` lets a lined-up aircraft be sent to another runway until it is cleared. Without it two aircraft at opposite ends (`facing`) blocked each other, which happens when the wind shifts.
- `mayEnter` in `lib/sim.ts` lets a cleared departure onto the runway only when nobody is on it, entering it or still rolling, and only the first in the queue; until then its status is `Cleared, waiting for the runway`. Arrivals on final do not hold it back: that is his judgement. It can still stand lined up briefly if someone gets in the way at the last moment, or when ground crew solve a standoff.
- `game/seen.ts` draws a waiting departure, and the queue behind it, farther back along its taxi route, because the widened runways would otherwise cover the holding line from far out. Only drawing, taps and tags use `seen`; the rules use the real position.
- `met` in `lib/sim.ts` checks contact along the whole way since the last check, not only at its end: before that about 8% of brief wing clips in the air were missed.
- `steer` sends a departure off in a straight line (`aim` far away, in mode `takeoff` or `climb`), by dragging it or with the Fly toward buttons on its card. Without an order it turns toward its destination. The turn waits for 150 m of height or less.
- Runways and aircraft must stand out from the photo. `mute` in `game/mapPainter.ts` softens the photo, `runways` paints clean asphalt and markings over it, and `outlined` in `game/AirfieldScene.ts` gives each aircraft a thin dark rim, with a bright rim inside it on the small artwork used from far out. `taxiways` also darkens the aprons so parked aircraft stand out. Runways are drawn at 2 to 3.6 times their real width (`drawnWidth`), because he twice asked for much thicker ones. Zoomed in that stops short of the holding lines; from far out it covers them (see `game/seen.ts`). The rules still use the real runway. `taxiways` paints thin grey bands with a yellow centreline along `net.arcs`, the network aircraft follow; keep them plainly narrower than the runways. Runway lengths are the surveyed ones. Otherwise make things clearer with contrast, not size.
- `components/Radar.tsx` draws the scope inside the map. Under 160 px wide it names only selected or warned contacts, and the wind caption shows only on wide windows. Presses on `.scope` must not reach the map's drag handler, and `spot` in `game/hud.ts` moves edge markers clear of the pair (`scopes` in `Cam`). In narrow windows `foot` in `components/Airfield.tsx` frames the airport above them. The arrivals list and weather figures are in the right panel; there is no left panel.
- The next forecast has its own card in the map's top left corner (`.next`), from an hour before the change until it happens; in between it says when the next one comes out. He asked for this there, so keep it visible at every window size.
- Radio messages (`.log`) show below it in the same corner, up to four for 12 seconds. In wide windows the top bar floats over the map and wraps, so they and the side panel sit below its measured height (`--head`, set in `measure`).
- Music (`game/music.ts`) is composed in code and played live. The Music and Sound buttons are in the top bar, and their settings are kept in the browser.
- Traffic warnings fly a copy of each aircraft up to 65 motion seconds ahead (`course` in `lib/sim.ts`) and compare positions second by second (`meets`). `course` must never change the real aircraft or use up random numbers.
- `waitsFor` in `lib/sim.ts` says who a stopped aircraft is waiting for, including someone on the runway it is holding short of. `knot` follows it to find standoffs, which ground crew then break: they guide one past if the outlines fit (`squeezes`), otherwise they tow it away.
- Every taxi step checks the outline at the next position and angle, because a turn sweeps the nose and tail sideways. After `reroute` inside `taxi`, return at once: the local `r` is the old route and would throw the aircraft back to its start for one tick.
- A takeoff clearance given while taxiing is checked again at line-up, but only for traffic close ahead (`closeAhead`). Checking the whole runway made two aircraft at opposite ends wait for each other for ever. A cleared aircraft also waits, lined up, while another is still rolling ahead of it (`rollingAhead`), then goes by itself.
- `lib/weather.ts` runs the wind in periods of 2 hours (`PERIOD`), all drawn at once but hidden until `issued`, so the menu shows the weather the shift starts with (`keepWeather` carries it over), listed in `periods` and shown under Forecast in the right panel (`outlooks` in `lib/sim.ts`). He wants wind to follow the historical records, so each shift replays a real day at Pearson from the same season and hour (`pick`, `draw`). `lib/records.ts` holds the wind and sky every 2 hours from 2014 to 2023, made by `scripts/wind_records.py` from Environment Canada's hourly data for station 6158731. Hourly gusts are not in that data: they are set at 1.3 to 1.5 times the wind, in line with the daily strongest gusts. The report names the day (`when`). Forecasts are issued an hour ahead on the clock (`NOTICE`, `shiftText`), then changes ease in over a few minutes of play. `ahead` gives the wind some seconds from now. `airFor` uses that for arrivals, so their runway and all their figures are for the wind at landing, and `suggest` does the same for departures after the taxi. `shifts` and `notices` count changes, and `step` in `lib/sim.ts` announces them. `asked` fits each spell to the menu choice (`Forecast`): Rainy and Snowy look for a day that was mostly wet, and Stormy keeps the directions of its day but blows at 36 to 48; a storm is snow in winter and rain otherwise.
- `save` and `load` in `lib/sim.ts` turn a running shift into text and back. New fields of `Sim` and `Weather` are included by themselves; raise `SAVE` when an older save could no longer be played, for example after adding a field to `Plane`. The page stores it under `pearson-tower-shift` every 5 seconds of play, on Save and leave and when the page closes, and removes it when the shift ends. The start menu offers Continue shift. Saves live in one browser at one address, so the preview and the online copy each have their own.
- The GitHub logo (`.repo`) links to the public repository. It is pinned to the top right corner of the top bar at every window size, and `--mark` sets its size. He asked for it to be clearly visible.
- Best scores (`lib/scores.ts`): the top five for each traffic level and shift length, on the start menu and in the report.
- Emergencies: about 4% of arrivals, one at a time, call in low on fuel or with a medical emergency (`emergency`, `urgency` in `lib/sim.ts`). They have their own time in plus 45 or 75 seconds of play to touch down. In time earns 100 points, late costs 100 once; it is never a strike, because a strike is only a touch or leaving a runway. Pink (`SOS` in `game/hud.ts`) is used for nothing else.
- Storms, snow included, blow from any direction with gusts of 49 to 62 km/h. He asked for this: crosswinds are part of real life, so never line the wind up with the runways to make it easier. Aircraft for which every runway would be `dangerous` (a Cessna in a storm) are held back (`grounded` in `lib/sim.ts`).
- Runway use should match Pearson's own (`FLOWS` in `lib/wind.ts`). The airport reports 93 to 97% of flights on the three east-west runways; ten years of recorded wind give 97% here by day and 91% with the overnight noise rules (05 to land and 33R to depart, then 15L and 23). Pearson says the north-south pair cannot run as two separate runways, so one takes landings and the other takeoffs. When every runway is over the crosswind limit, the one with the least is used.
- Crosswind always uses the gusts and headwind the steady wind, in both `ends` (`lib/wind.ts`) and `outlook` (`lib/performance.ts`), so every panel shows the same figures.
- An aborted takeoff stays in mode `takeoff` with `stop` set until it taxis off. Code that asks what is blocking a runway must include it (`inTheWay` in `lib/sim.ts`).
- Lines in `lib/sim.ts` are long and hold many statements: put comments on their own line, never at the end of a statement. Do not reformat unless asked.
- Runway ends were corrected from the aerial photos; the offsets are in `FIX` in `scripts/build_data.py`.
- `public/map` was built by `scripts/ground/`. The raw photo tiles are not included, so those scripts cannot be rerun without collecting them again.

## Commands
Needs Node.js 22.18 or later.
- `npm install`, then `npm run dev` for http://localhost:3000.
- `npm run build` writes a static site to `out/`. It type-checks every `.ts` file, including `scripts/` and `tests/`, so a bad import in any of them breaks the build.
- `npm test` (98 tests) and `npx tsc --noEmit`.
- `node scripts/checks/soak.ts 900 1,2,3` simulates 15 minutes of play in all four seasons for each seed and lists strikes, short warnings, jams and stuck aircraft. The simulated player turns arrivals away when warned. Optional extra arguments: closures (`off`, `later`, `early`), traffic level, start hour, weather. Run it after changing `lib/sim.ts` or `lib/taxi.ts`; fixes there can cause new jams that the tests miss.
- The Python files in `scripts/checks/` drive Chrome with Playwright and `ship.sh` builds the online copy. Their paths still point at the earlier Linux workspace and need editing.

## Known problems
- Traffic level 10 by day is hard for the simulated player: no collisions in four 10-minute shifts, but about 27 go-arounds per shift and long queues for takeoff. Level 5 had about 10.
- Before the traffic scale and the slower flying, in 36 simulated shifts (seeds 1 to 9) there were no collisions. 1539 aircraft landed, 1104 departed and 22 waited long. Two queues were flagged as jams: one cleared itself, the other was a 777 waiting three minutes to cross a busy runway, which the Cross button solves (the simulated player never presses it). The simulated player is simple, so a real player can still find new ones.
- When ground crew cannot get an aircraft past another, it is towed away and disappears from the map.
- Nobody has reviewed the music by ear.
- The Brampton side of the map is blurrier (satellite imagery; the city photo server was down).
- Engine sounds are synthesized and nobody has reviewed them by ear.
- Taxiways follow a 2013 survey.

## Later improvements
- Gusty landings with some randomness (asked to leave for later)
- Closer aircraft shapes and livery detail; parked aircraft at night
- A closer match to Airport Madness 3 once he sends a screenshot

## Repository
The code lives on GitHub, in a public repository: https://github.com/CodingAbdullah/airport-simulator-game (remote `origin`, branch `main`).

## Online copy
Hosted privately as a Claude artifact named Airport Simulator: https://claude.ai/artifact/7HmVtzCidMd1PuutCgwJHY
Changes made here do not reach it until it is updated separately.
