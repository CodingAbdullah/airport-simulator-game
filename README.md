# Airport Simulator

An air traffic control game set at Toronto Pearson International Airport (CYYZ), Canada. You run the tower: bring arrivals in, send departures out, and keep aircraft from touching.

The airport is the real one, seen from above on aerial photos, with its five runways, taxiways, terminals and nearby highways. The wind and sky can replay real days recorded at Pearson.

Built with Next.js 16.5, Phaser 4 and TypeScript.

**Contents:** [Run it](#run-it) · [How to play](#how-to-play) · [Controls](#controls) · [Scoring](#scoring) · [Shifts](#shifts) · [Airfield and runways](#airfield-and-runways) · [Weather, wind and forecasts](#weather-wind-and-forecasts) · [Seasons and time of day](#seasons-and-time-of-day) · [Closures](#closures) · [Radar and approaches](#radar-and-approaches) · [Airlines](#airlines) · [Aircraft](#aircraft) · [Music and sound](#music-and-sound) · [Where things are](#where-things-are) · [Data](#data) · [Licence](#licence)

## Run it

Needs Node.js 22.18 or later.

    npm install
    npm run dev

Then open http://localhost:3000. `npm test` checks the flight, wind and strike rules.

## How to play

1. **Set up the shift.** Choose the season, weather, closures, start time, shift length and traffic level, then press **Start shift**. **Look around** shows the airport without traffic to handle.
2. **Bring arrivals in.** Aircraft enter from the direction of the city they come from and fly a circuit to a runway that suits the wind. Send them to another runway, change their speed or turn them away when it gets tight.
3. **Send departures out.** Aircraft wait parked at the gate until you choose a runway end. They taxi there, hold short of the runway, and go when you press **Take off**.
4. **Sort out the ground.** Pilots queue behind each other, but crossing and head-on conflicts are yours to solve.
5. **Keep everyone apart.** A strike is an actual touch, an aircraft leaving a runway, or using a closed runway. Near misses are free. Three strikes end the shift.

Any runway may be used in any wind. The colours on the flight card show what to expect:

| Colour | Meaning |
|---|---|
| Green | Suits this aircraft |
| Yellow | Works, but costs points |
| Orange | Some risk of leaving the runway |
| Red | High risk of leaving the runway |

**Emergencies.** Now and then an arrival calls in low on fuel or with a medical emergency. It is marked in pink with the time left to land.

## Controls

| Action | How |
|---|---|
| Move the map | Drag empty ground |
| Zoom | Mouse wheel, pinch, or the **+** and **−** buttons |
| See the whole airport, or the approaches | **Airfield**, **Approaches** |
| Select an aircraft | Click it, its name tag, its radar contact or its flight strip |
| Choose a runway | Drag the aircraft to a runway end, or pick one on its flight card |
| Steer an arrival away | Drag it to open sky |
| Break off a landing | **Go around** |
| Change speed in the air | Select the aircraft, then **Faster** or **Slower** |
| Take off | **Take off**, once it is taxiing or holding at the runway |
| Stop a takeoff | **Abort takeoff**, early in the roll |
| Choose which way a departure leaves | Drag it toward that part of the sky, or use **Fly toward** on its card |
| Control taxiing | **Cross now**, **Hold position**, **Continue**, **Find another route** |
| Change an arrival's gate | Drag it to a gate while it taxis |
| Pause | Space bar or **Pause**. Orders can still be given |
| Play faster | **2× speed** |

The right-hand panel holds the flight card, closures, runway traffic (arrivals and departures for each runway end), forecasts, flight strips and the arrivals list.

## Scoring

- A smooth flight earns about 100 points, a little more with a headwind. Tailwind, crosswind, delays, long waits and go-arounds bring it down.
- Going around from final approach costs 15 points. Steering an aircraft off final approach costs 10.
- An emergency landed in time earns 100 extra points. Too late costs 100.
- Each strike costs 100 points.
- The grade, from A to F, comes from the average points per flight, less 8 for each strike.
- The five best scores are kept for each traffic level and shift length.

## Shifts

| Shift on the game clock | Time to play | At 2× speed | Weather periods |
|---|---|---|---|
| 4 hours | 40 minutes | 20 minutes | 2 |
| 8 hours | 1 hour 20 minutes | 40 minutes | 4 |
| 12 hours | 2 hours | 1 hour | 6 |

- One minute on the clock takes 10 seconds to play.
- Shifts start at 07:00, 12:00, 18:00 or 23:00.
- Traffic runs from level 1 to 10 and follows the time of day: level 1 at night is the quietest, level 10 around midday the busiest.
- A running shift is saved every few seconds in your browser. **Continue shift** on the start menu picks it up again.
- A finished shift ends with a report you can download: flights, strikes, runways, hours, airlines, closures and weather.

## Airfield and runways

All five of Pearson's runways are here, usable from both ends:

| Runway | Length | Direction |
|---|---|---|
| 05/23 | 3,389 m | East-west |
| 06L/24R | 2,956 m | East-west |
| 06R/24L | 2,743 m | East-west |
| 15L/33R | 3,368 m | North-south |
| 15R/33L | 2,770 m | North-south |

- The airfield has its named taxiways and 195 surveyed stands, including Terminals 1 and 3, the infield, cargo ramps and military stands.
- Runways are drawn wider than they really are so they stand out, more so when zoomed out. The game's rules use the real 61 m width. Aircraft are also enlarged when zoomed out.
- The suggested runways follow Pearson's own habits. The three east-west runways carry most traffic, and the north-south pair is used when the crosswind is too strong. From midnight to 06:30, 05 for landing and 33R for takeoff come first, when the wind allows.
- Landing and takeoff distances depend on the aircraft's weight, the wind and the runway surface.

## Weather, wind and forecasts

| Choice | What you get |
|---|---|
| Changing | The wind and sky of a real day at Pearson between 2014 and 2023, from the chosen season and time of day |
| Clear | Dry runways |
| Rainy | Wet runways, less grip |
| Snowy | Snow-covered runways, the least grip |
| Stormy | Strong wind with gusts of about 49 to 62 km/h, with snow in winter and rain in other seasons |

- **Wind** can blow from any direction, shown on 16 compass points, for example `NNW 48km/h, Gusts: 70km/h`. Crosswinds are part of the job, also on snow.
- **Each aircraft type has its own crosswind limit**, lower on wet and snowy runways. In automatic weather, aircraft that no runway would suit are held back.
- **The weather can change every 2 hours** on the clock. Each forecast comes out an hour before, with the sky, wind, gusts and likely runways. New arrivals already plan for the wind they will land in.
- **Set my own weather** lets you choose the wind and sky yourself.

Gusts are estimated from the wind speed, because the hourly records do not include them.

## Seasons and time of day

Winter, spring, summer and fall each have their own map colours, daylight hours and typical wind. Morning, evening and night bring changing light, runway and street lights, and different traffic.

## Closures

| Choice | What happens |
|---|---|
| No closures | Everything stays open |
| Closures later | Crews start after a few minutes of play |
| Closures now | Crews start almost at once |

Runways close for paving, a full rebuild, winter repairs or snow clearing, with a warning 40 to 60 seconds ahead. Outside winter, both runways at a crossing may close together. Later in the shift, parts of taxiways close too, with 30 seconds' warning, and aircraft are sent another way. Landing or taking off on a closed runway is a strike.

## Radar and approaches

- **Radar:** a round scope on the map, north up, reaching 18 km with rings every 5 km. It shows arrivals in yellow, departures in blue, warnings in orange and emergencies in pink, with rain or snow drifting across. Aircraft farther out sit on the rim.
- **Wind dial:** beside the radar, with the wind direction and the runways in use.
- **Approaches view:** zooms out to show aircraft on their way in.
- **Arrivals list:** the nearest six, with distance, origin and delay.
- **Traffic warnings** look ahead along each aircraft's path and flag likely conflicts in the air.

## Airlines

The game has 57 passenger airlines, 6 cargo carriers and Canadian military flights.

- **Canada:** Air Canada, Air Canada Express, Air Canada Rouge, Air North, Air Transat, Flair, Porter, Sunwing, WestJet
- **United States:** Alaska Airlines, American, Delta, Sun Country, United
- **Rest of the world:** Aer Lingus, Aeroméxico, Air China, Air France, Air India, Air Serbia, Arajet, Avianca, Azores Airlines, BermudAir, Biman Bangladesh, British Airways, Caribbean Airlines, Cathay Pacific, China Eastern, China Southern, Condor, Copa, EgyptAir, Emirates, Ethiopian, Etihad, EVA Air, Finnair, Hainan Airlines, Iberia, Icelandair, ITA Airways, KLM, Korean Air, LOT Polish, Lufthansa, Pakistan International, Philippine Airlines, Qatar Airways, Royal Air Maroc, Royal Jordanian, SAS, Saudia, Swiss, TAP Air Portugal, Turkish Airlines, Virgin Atlantic
- **Cargo:** Air Canada Cargo, Cargojet, China Airlines Cargo, DHL, FedEx, UPS
- **Military:** Canadian Forces

Some passenger airlines also bring freighters to the cargo ramps: Cathay Pacific, Emirates, EVA Air, Korean Air, Lufthansa and Qatar Airways.

Air Canada, its Rouge and Express brands, and the cargo carriers are based at the airport in the game. Every other airline has to land before it can depart.

**Checked against 2026.** In December 2026 the passenger airlines were compared with [Pearson's own list](https://www.torontopearson.com/en/airlines) and [Wikipedia's](https://en.wikipedia.org/wiki/Toronto_Pearson_International_Airport). All of them were on at least one, except Sunwing, which is kept in the game by choice. DHL and Cargojet were not on Wikipedia's cargo list. Airlines, aircraft types and gates are simplified and do not follow a real timetable.

## Aircraft

19 types, from lightest to heaviest. Size, weight and wind decide speed, turns and runway length, and each type has its own engine sound.

| Aircraft | Length | Wingspan | Max takeoff weight | Flown in the game by |
|---|---|---|---|---|
| Cessna 208 | 12 m | 16 m | 4 t | FedEx |
| Dash 8 Q400 | 33 m | 28 m | 30 t | Air Canada Express |
| CRJ900 | 36 m | 25 m | 38 t | Air Canada Express |
| Embraer E175 | 32 m | 29 m | 40 t | Air Canada Express, American, BermudAir |
| Embraer E195-E2 | 42 m | 35 m | 62 t | Porter |
| Airbus A220-300 | 39 m | 35 m | 70 t | Air Canada, Delta |
| CC-130J Hercules | 34 m | 40 m | 74 t | Canadian Forces |
| Airbus A320 | 38 m | 36 m | 78 t | Air Canada, Avianca |
| Boeing 737 MAX 8 | 40 m | 36 m | 82 t | Aeroméxico, Air Canada Rouge, Air North, Alaska Airlines, Arajet, Caribbean Airlines, Copa, Flair, Icelandair, Sun Country, Sunwing, United, WestJet |
| Airbus A321 | 44 m | 36 m | 94 t | Aer Lingus, Air Canada, Air Transat, American, Azores Airlines, TAP Air Portugal |
| Boeing 757 freighter | 47 m | 38 m | 116 t | Cargojet, DHL, FedEx, UPS |
| Boeing 767 freighter | 55 m | 48 m | 187 t | Air Canada Cargo, Cargojet, DHL, FedEx, UPS |
| Airbus A330 | 64 m | 60 m | 242 t | Air Canada, Air Serbia, Air Transat, Canadian Forces, Condor, Finnair, ITA Airways, Iberia, Lufthansa, SAS, Swiss, Turkish Airlines, Virgin Atlantic |
| Boeing 787-9 | 63 m | 60 m | 254 t | Air Canada, Air China, Biman Bangladesh, China Southern, EgyptAir, Etihad, Hainan Airlines, KLM, Korean Air, LOT Polish, Royal Air Maroc, Royal Jordanian, Saudia |
| CC-177 Globemaster | 53 m | 52 m | 265 t | Canadian Forces |
| Airbus A350 | 67 m | 65 m | 280 t | Ethiopian, Qatar Airways |
| Boeing 777 | 74 m | 65 m | 351 t | Air Canada, Air France, Air India, British Airways, Cathay Pacific, China Airlines Cargo, China Eastern, EVA Air, Emirates, Lufthansa, Pakistan International, Philippine Airlines, Qatar Airways |
| Boeing 747-8 freighter | 76 m | 68 m | 448 t | Cathay Pacific, Korean Air |
| Airbus A380 | 73 m | 80 m | 575 t | Emirates |

## Music and sound

- **Music:** an easy-going background tune, composed in code and played live, so there are no audio files.
- **Sound:** engine and tyre sounds by aircraft type, plus signals for landings, warnings and strikes.
- Both have a button in the top bar and their own volume under **Weather, sound and labels**.

## Where things are

- `game/mapPainter.ts` draws the aerial photos, labels and lights
- `game/AirfieldScene.ts` runs everything that moves (cars, aircraft, weather)
- `game/planeArt.ts` and `lib/fleet.ts` hold aircraft shapes, sizes, colours and gate assignments
- `lib/sim.ts` runs the traffic: circuits, climbs and descents, taxiing, orders, contact, strikes and closures
- `lib/clock.ts` holds the time scales, and `lib/traffic.ts` how busy each hour is
- `lib/scores.ts` keeps the best scores, and `lib/report.ts` draws up the final report
- `lib/shape.ts` holds the aircraft outlines used to tell whether two aircraft touch
- `lib/performance.ts` works out landing and takeoff distances from weight, wind and surface
- `lib/weather.ts` and `lib/routes.ts` hold weather patterns and city pairs
- `lib/records.ts` holds the recorded wind and sky, made by `scripts/wind_records.py`
- `game/engines.ts` makes engine and tyre sounds by aircraft size
- `game/music.ts` composes and plays the background music
- `game/hud.ts` draws tags, routes and the drag line
- `lib/wind.ts` picks runways from the wind
- `scripts/build_data.py` rebuilds `public/data` from the survey files (`npm run data`)

## Data

- Wind and sky, 2014 to 2023: hourly records of Environment and Climate Change Canada for Pearson (`scripts/wind_records.py`)
- Pavement, taxiways and stands: X-Plane apt.dat, 2013 cycle, as shipped with FlightGear (GPL)
- Taxi network: FlightGear groundnet for CYYZ (mherweg/Airports)
- Runway 06L/24R ends: OurAirports
- Roads: Ontario road network, through asage101/Ontario-Road-Connectivity
- Buildings, streets and ground come from the aerial photos described below.

Private fan project, not affiliated with Toronto Pearson or any airline. Not for navigation.

## Ground photos
`public/map/*.webp` is stitched by `scripts/ground/` from public aerial imagery: Region of Peel and City of Mississauga (2020 to 2022), City of Toronto, and Sentinel-2 cloudless 2020 by EOX (contains modified Copernicus Sentinel data 2020). Parked aircraft were painted out and the four seasons are recoloured from the same photos. The raw tiles are not included.

## Licence

The [MIT licence](LICENSE) covers only this project's own code. It does not cover the aerial photos in `public/map/`, the airport, road and weather data, or airline names and colours. Those belong to their owners and keep their own terms, including the GPL for the X-Plane and FlightGear data. The sources are listed under [Data](#data) and [Ground photos](#ground-photos).
