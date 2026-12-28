# Pearson Tower

Air traffic control game on a surveyed map of Toronto Pearson (CYYZ). Next.js 16.5 with Phaser 4.

## Run it

Needs Node.js 22.18 or later.

    npm install
    npm run dev

Then open http://localhost:3000. `npm test` checks the flight, wind and strike rules.

## Where things are

- `game/mapPainter.ts` draws the aerial photos, labels and lights
- `game/AirfieldScene.ts` runs everything that moves (cars, aircraft, weather)
- `game/planeArt.ts` and `lib/fleet.ts` hold aircraft shapes, sizes, colours and gate assignments
- `lib/sim.ts` runs the traffic: circuits, climbs and descents, taxiing, orders, contact, strikes and closures
- `lib/shape.ts` holds the aircraft outlines used to tell whether two aircraft touch
- `lib/performance.ts` works out landing and takeoff distances from weight, wind and surface
- `lib/weather.ts` and `lib/routes.ts` hold weather patterns and city pairs
- `game/engines.ts` makes engine and tyre sounds by aircraft size
- `game/music.ts` composes and plays the background music
- `game/hud.ts` draws tags, routes and the drag line
- `lib/wind.ts` picks runways from the wind
- `scripts/build_data.py` rebuilds `public/data` from the survey files (`npm run data`)

## Data

- Pavement, taxiways and stands: X-Plane apt.dat, 2013 cycle, as shipped with FlightGear (GPL)
- Taxi network: FlightGear groundnet for CYYZ (mherweg/Airports)
- Runway 06L/24R ends: OurAirports
- Roads: Ontario road network, through asage101/Ontario-Road-Connectivity
- Buildings, streets and ground come from the aerial photos described below.

Private fan project. Not for navigation.

## Ground photos
`public/map/*.webp` is stitched by `scripts/ground/` from public aerial imagery: Region of Peel and City of Mississauga (2020 to 2022), City of Toronto, and Sentinel-2 cloudless 2020 by EOX (contains modified Copernicus Sentinel data 2020). Parked aircraft were painted out and the four seasons are recoloured from the same photos. The raw tiles are not included.
