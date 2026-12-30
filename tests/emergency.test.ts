import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { type Plane, Sim } from '../lib/sim.ts'
import { report } from '../lib/report.ts'
import { point } from '../lib/routes.ts'
import { Weather } from '../lib/weather.ts'

const field = JSON.parse(readFileSync(new URL('../public/data/airfield.json', import.meta.url), 'utf8'))
const dice = (seed: number) => { let z = seed * 7919; return () => (z = (z * 16807) % 2147483647) / 2147483647 }
type Inner = { spawnArrival(): boolean; emergency(p: Plane, what: 'medical' | 'fuel'): void }
const inner = (s: Sim) => s as unknown as Inner

/** One arrival with an emergency, alone in the sky. */
function emergency(what: 'medical' | 'fuel', seed: number) { const s = new Sim(field, 'summer', 12, dice(seed), 'off', 1, 'clear', 8); s.weather.auto = false; s.planes = []; while (!inner(s).spawnArrival()); const p = s.planes[0]; inner(s).emergency(p, what); (s as unknown as { nextArr: number; nextDep: number }).nextArr = (s as unknown as { nextDep: number }).nextDep = 1e9; return { s, p } }
test('an emergency brought straight in lands in time and earns its bonus', () => {
  for (const what of ['medical', 'fuel'] as const) for (const seed of [2, 5, 9, 14, 23, 31]) {
    const { s, p } = emergency(what, seed); assert.ok(s.urgency(p)!.left > 60); let least = 999; for (let i = 0; i < 6000 && !s.landed; i++) { s.step(0.1); least = Math.min(least, s.urgency(p)?.left ?? 999) }
    assert.equal(s.landed, 1); assert.ok(!p.missed && least > 15, `${what} ${seed} ${p.type} ${least}`); assert.equal(s.stats.urgent, 1); assert.ok(s.score > 105); assert.ok(report(s).figures.some(([k, v]) => k === 'Emergencies landed in time' && v === '1 of 1'))
  }
})
test('an emergency kept waiting costs points once, is no strike and still lands', () => {
  const { s, p } = emergency('fuel', 5); let sent = 0
  for (let i = 0; i < 12000 && !s.landed; i++) { s.step(0.1); if (p.mode === 'final' && sent < 2) { s.order(p, 'around'); sent++ } }
  assert.equal(s.landed, 1); assert.ok(p.missed); assert.equal(s.stats.missed, 1); assert.equal(s.stats.urgent, 0); assert.equal(s.strikes, 0); assert.ok(s.score < 0, `${s.score}`); assert.ok(report(s).figures.some(([, v]) => v === '0 of 1'))
})
test('emergencies are rare, never two at once and never right at the start', () => {
  const s = new Sim(field, 'summer', 12, dice(4), 'off', 8, 'clear', 8), many = (time: number) => { let n = 0; s.time = time; for (let i = 0; i < 4000; i++) { s.planes = []; if (inner(s).spawnArrival() && s.urgency(s.planes[0])) n++ } return n / 4000 }
  assert.equal(many(50), 0); const share = many(500); assert.ok(share > 0.025 && share < 0.055, `${share}`)
  for (let i = 0; i < 4000; i++) { inner(s).spawnArrival(); assert.ok(s.planes.filter((p) => s.urgency(p)).length < 2); if (s.planes.length > 6) s.planes.splice(s.urgency(s.planes[0]) && i % 3 ? 1 : 0, 1) }
})
test('storms blow from every direction at every strength, in snow as in rain, and turn during a shift', () => {
  for (const season of ['winter', 'summer'] as const) {
    const from = new Set<string>(), gusts: number[] = []; let turned = 0
    for (let seed = 1; seed <= 200; seed++) { const w = new Weather(dice(seed), season, 12, 'storm', 12); if (w.periods.some((p) => Math.abs(((p.from - w.now.from + 540) % 360) - 180) > 45)) turned++; for (const p of w.periods) { assert.equal(p.sky, season === 'winter' ? 'snow' : 'rain'); from.add(point(p.from)); gusts.push(p.gust) } }
    assert.equal(from.size, 16); assert.ok(Math.min(...gusts) < 51 && Math.min(...gusts) > 48 && Math.max(...gusts) > 61.9 && Math.max(...gusts) <= 62); assert.ok(turned > 60, `${turned}`)
  }
})
test('changing weather brings wind from all sixteen directions in every season', () => {
  for (const season of ['winter', 'spring', 'summer', 'fall'] as const) { const from = new Set<string>(); for (let seed = 1; seed <= 300; seed++) for (const p of new Weather(dice(seed), season, 7, 'any', 12).periods) if (!p.variable) from.add(point(p.from)); assert.equal(from.size, 16, season) }
})
test('in the worst crosswind storm airliners still fly, and aircraft no runway can take are held back', () => {
  for (const from of [1.5, 91.5, 181.5, 271.5]) {
    const s = new Sim(field, 'winter', 12, dice(3), 'off', 5, 'storm', 4), w = s.weather; for (const p of w.periods) Object.assign(p, { from, kmh: 44, gust: 62 }); w.set({ from, kmh: 44, gust: 62 }); (w as unknown as { goal: number }).goal = from
    const types = new Set<string>(); for (let i = 0; i < 600; i++) { s.planes = []; if (inner(s).spawnArrival()) { const p = s.planes[0]; types.add(p.type); assert.ok(Object.keys(s.ground.ends).some((id) => s.outlookFor(p, id).risk <= 0.35), p.type) } }
    assert.ok(types.has('A320') && types.has('B777') && types.has('B737') && !types.has('C208'), [...types].join())
  }
})
