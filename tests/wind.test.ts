import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { point } from '../lib/routes.ts'
import { CLOCK } from '../lib/clock.ts'
import { PAST, past, PERIOD, Weather } from '../lib/weather.ts'
import { Sim } from '../lib/sim.ts'
import { chooseFlow, components, ends } from '../lib/wind.ts'

const field = JSON.parse(readFileSync(new URL('../public/data/airfield.json', import.meta.url), 'utf8'))
const flow = (from: number, speed: number, surface: 'dry' | 'wet' | 'snow' = 'dry', hour = 12) =>
  chooseFlow(ends(field.runways, from, speed, surface), hour, surface).name

test('published runway lengths, within 1%', () => {
  const real: Record<string, number> = { '23': 3389, '24R': 2956, '24L': 2743, '33R': 3368, '33L': 2770 }
  for (const e of ends(field.runways, 0, 0, 'dry')) if (real[e.id]) assert.ok(Math.abs(e.length / real[e.id] - 1) < 0.01, `${e.id} ${e.length}`)
})
test('parallel runways share a true heading', () => {
  const h = Object.fromEntries(ends(field.runways, 0, 0, 'dry').map((e) => [e.id, e.heading]))
  assert.ok(Math.abs(h['05'] - h['06L']) < 2 && Math.abs(h['15L'] - h['15R']) < 2)
})
test('head and cross components', () => {
  assert.ok(Math.abs(components(240, 37, 240).head - 37) < 0.01)
  assert.ok(Math.abs(components(330, 37, 240).cross - 37) < 0.01)
})
test('flow follows the wind', () => {
  assert.equal(flow(250, 25), 'Westerly')
  assert.equal(flow(60, 25), 'Easterly')
  assert.equal(flow(320, 65), 'Northerly')
  assert.equal(flow(140, 65), 'Southerly')
})
test('a surface change alone can force the north-south runways', () => {
  assert.equal(flow(310, 30, 'dry'), 'Westerly')
  assert.equal(flow(310, 30, 'snow'), 'Northerly')
})
test('night preference applies only overnight', () => {
  assert.equal(flow(0, 5, 'dry', 2), 'Night, first choice')
  assert.equal(flow(230, 30, 'dry', 2) === 'Night, first choice', false)
})

const off = (a: number, b: number) => Math.abs(((b - a + 540) % 360) - 180)
const dice = (seed: number) => { let z = seed * 7919; return () => (z = (z * 16807) % 2147483647) / 2147483647 }
test('each forecast holds for 2 hours on the clock, and the wind keeps to it; only variable wind wanders', () => {
  let held = 0, variable = 0
  for (const season of ['winter', 'spring', 'summer', 'fall'] as const) for (const seed of [3, 11, 29, 41]) {
    const w = new Weather(dice(seed), season, 18, 'any', 12); assert.equal(w.periods.length, 6); let was = 0, last = 0
    // a full 12 hour shift, a second at a time
    for (let t = 1; t <= 7200; t++) {
      w.update(CLOCK); if (w.shifts > was) { assert.ok(Math.abs((t - last) * CLOCK - PERIOD) < 0.01, `${(t - last) * CLOCK}`); last = t; was = w.shifts }
      if (t - last < 480) continue
      if (w.variable) { variable++; assert.ok(w.kmh < 12) } else { held++; assert.ok(off(w.from, w.now.from) < 4 && Math.abs(w.kmh - w.now.kmh) < 1 && w.sky === w.now.sky) }
    }
    assert.equal(w.shifts, 5)
  }
  assert.ok(held > 10000 && variable > 1000, `${held} ${variable}`)
})
test('a shift has one forecast for every 2 hours, all known from the start: 2, 4 or 6', () => {
  for (const hours of [4, 8, 12]) { const w = new Weather(dice(5), 'fall', 7, 'any', hours); assert.equal(w.periods.length, hours / 2); for (let t = 0; t < hours / CLOCK; t++) w.update(CLOCK); assert.equal(w.periods.length, hours / 2); assert.equal(w.shifts, hours / 2 - 1); assert.equal(w.notices, hours / 2 - 1) }
})
test('each forecast comes out an hour before the change, with everything in it; later ones stay hidden', () => {
  const s = new Sim(field, 'summer', 12, dice(4), 'off', 3, 'any', 8), w = s.weather, go = (hours: number) => { for (let i = 0; i < Math.round(hours * 100); i++) { w.update(0.01); s.hour += 0.01 } }, list = () => s.outlooks().map((o) => (o.sky ? 'out' : o.lines[0]))
  assert.deepEqual(list(), ['out', 'Forecast at 13:00', 'Forecast at 15:00', 'Forecast at 17:00']); go(0.95); assert.equal(s.shiftText(), ''); go(0.1)
  assert.deepEqual(list(), ['out', 'out', 'Forecast at 15:00', 'Forecast at 17:00']); const c = w.periods[1], text = s.shiftText(), next = s.outlooks()[1]
  assert.ok(text.startsWith('Forecast for 14:00: ')); if (!c.variable) for (const part of [point(c.from), `${Math.round(c.kmh)}km/h`, `Gusts: ${Math.round(c.gust)}km/h`]) assert.ok(text.includes(part) && next.lines.join().includes(part), part)
  assert.ok(next.lines.some((l) => /^Landing \S+.*Departing \S+/.test(l))); go(1); assert.equal(s.shiftText(), ''); assert.ok(s.outlooks()[1].now); go(1); assert.deepEqual(list(), ['out', 'out', 'out', 'Forecast at 17:00'])
})
test('the forecast shown on the menu is the one that is played', () => {
  const menu = new Sim(field, 'fall', 7, dice(4), 'off', 3, 'any', 8), s = new Sim(field, 'fall', 7, dice(9), 'off', 3, 'any', 8), shown = JSON.stringify(menu.outlooks()); assert.notEqual(JSON.stringify(s.outlooks()), shown)
  s.keepWeather(menu.weather); assert.equal(JSON.stringify(s.outlooks()), shown); assert.equal(s.stats.weather.length, 1); for (let i = 0; i < 100; i++) s.step(0.1); assert.equal(JSON.stringify(s.outlooks()), shown)
})
const KNOWN = [
  // 2016-11-20 12:00, Snow
  { i: 12654, is: { from: 320, kmh: 42, sky: 'snow' } },
  // 2019-04-26 16:00, Rain
  { i: 23300, is: { from: 310, kmh: 46, sky: 'rain' } },
  // 2022-04-01 22:00, Mostly Cloudy
  { i: 36155, is: { from: 290, kmh: 34, sky: 'clear' } },
]
test('the records are read correctly: known hours at Pearson', () => {
  // from api.weather.gc.ca, station 6158731, looked up separately
  assert.deepEqual(past(KNOWN[0].i), KNOWN[0].is); assert.deepEqual(past(KNOWN[1].i), KNOWN[1].is); assert.deepEqual(past(KNOWN[2].i), KNOWN[2].is)
  assert.equal(PAST.winter.length + PAST.spring.length + PAST.summer.length + PAST.fall.length, 3651)
})
// the records give directions in tens of degrees, so they are compared in tens
test('wind comes up as strong, as often and from the same directions as in the records', () => {
  // average speed and share of hours at 30 km/h or more, worked out from the hourly records for 2014 to 2023
  const real = { winter: [18, 12.6], spring: [17.2, 11.7], summer: [14.7, 4.8], fall: [15.5, 7.9] } as const
  for (const season of ['winter', 'spring', 'summer', 'fall'] as const) {
    const count: Record<string, number> = {}, truth: Record<string, number> = {}, rnd = dice(17), eighth = (a: number) => point(Math.round((Math.round(a / 10) * 10) / 45) * 45); let calm = 0, sum = 0, n = 0, strong = 0
    for (let i = 0; i < 3000; i++) for (const s of new Weather(rnd, season, (i % 6) * 4, 'any', 12).periods) { count[eighth(s.from)] = (count[eighth(s.from)] ?? 0) + 1; sum += s.kmh; n++; if (s.kmh >= 29) strong++ }
    for (const d of PAST[season]) for (let k = 0; k < 12; k++) { const p = past(d * 12 + k); if (p.from) truth[eighth(p.from)] = (truth[eighth(p.from)] ?? 0) + 1; else calm++ }
    for (const d in truth) assert.ok(Math.abs(count[d] / n - truth[d] / (PAST[season].length * 12 - calm)) < 0.025, `${season} ${d} ${count[d] / n}`)
    assert.ok(Math.abs(sum / n / real[season][0] - 1) < 0.06, `${season} ${sum / n}`); assert.ok(Math.abs((strong / n) * 100 - real[season][1]) < 3, `${season} ${(strong / n) * 100}`)
  }
})
test('over ten years of real wind the runways are shared as at Pearson: mostly east-west, all ten ends in use', () => {
  // the airport reports 93 to 97% of flights on the three east-west runways, over the whole day
  const used: Record<string, number> = {}; let all = 0
  for (const days of Object.values(PAST)) for (const d of days) for (let k = 4; k < 12; k++) { const p = past(d * 12 + k), wet = p.sky === 'snow' ? 'snow' : p.sky === 'rain' ? 'wet' : 'dry', f = chooseFlow(ends(field.runways, p.from, p.kmh, wet, p.kmh * 1.4), k * 2 + 0.5, wet); for (const l of [f.arrivals, f.departures]) for (const id of l) { used[id] = (used[id] ?? 0) + 1 / l.length; all += 1 / l.length } }
  const across = ['15L', '15R', '33L', '33R'].reduce((n, id) => n + used[id], 0) / all; assert.equal(Object.keys(used).length, 10); assert.ok(across > 0.02 && across < 0.08, `${across}`); assert.ok(used['23'] > used['05'])
})
test('a new forecast is issued an hour ahead on the clock, and the forecast for landing time comes true', () => {
  let checked = 0
  for (const seed of [3, 11, 29]) {
    let told = 0; const w = new Weather(dice(seed), 'summer', 12, 'any', 12), due: { t: number; from: number; kmh: number; sky: string }[] = []
    for (let t = 1; t <= 7200; t++) {
      const { shifts, notices } = w; w.update(CLOCK); if (w.notices > notices) told = t; if (w.shifts > shifts) assert.ok(Math.abs((t - told) * CLOCK - 1) < 0.01, `${t - told}`)
      // an arrival that enters now lands about 170 seconds later; variable wind cannot be foreseen
      if (t % 20 === 0 && !w.variable && !w.forecastShift?.variable) { const a = w.ahead(170); due.push({ t: t + 170, from: a.from, kmh: a.kmh, sky: a.surface }) }
      while (due[0]?.t === t) { const a = due.shift()!; checked++; assert.ok(off(a.from, w.from) < 4 && Math.abs(a.kmh - w.kmh) < 3 && a.sky === w.surface, `${JSON.stringify(a)} ${w.from} ${w.kmh} ${w.surface}`) }
    }
  }
  assert.ok(checked > 500, `${checked}`)
})
test('the weather chosen on the menu lasts the whole shift, and the wind still changes with each forecast', () => {
  for (const season of ['winter', 'summer'] as const) for (const forecast of ['clear', 'rain', 'snow', 'storm'] as const) {
    const w = new Weather(dice(1), season, 12, forecast, 12), sky = forecast === 'storm' ? (season === 'winter' ? 'snow' : 'rain') : forecast
    for (let t = 0; t < 7200; t++) { assert.equal(w.sky, sky); if (forecast === 'storm') assert.ok(w.kmh >= (sky === 'snow' ? 31.9 : 35.9) && !w.variable); w.update(CLOCK) }
    assert.equal(w.shifts, 5)
  }
})
test('all sixteen compass points', () => {
  assert.deepEqual(Array.from({ length: 16 }, (_, i) => point(i * 22.5)), ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'])
  assert.equal(point(359), 'N'); assert.equal(point(205), 'SSW'); assert.equal(point(-22), 'NNW')
})
