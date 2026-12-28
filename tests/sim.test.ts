import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { type Plane, Sim } from '../lib/sim.ts'
import { GROUPS, LIVERY, standOptions, TYPES } from '../lib/fleet.ts'
import { CITIES } from '../lib/routes.ts'
import type { Stand } from '../lib/types.ts'
import { outlook, PERF, refSpeed } from '../lib/performance.ts'

const field = JSON.parse(readFileSync(new URL('../public/data/airfield.json', import.meta.url), 'utf8'))
const seeded = (z: number) => () => (z = (z * 16807) % 2147483647) / 2147483647
type Open = { spawnArrival(): boolean; move(p: Plane, dt: number): void; contact(): void }
function one(end: string, wind: { from: number; kmh: number }, type = 'A320', deg = 0, sky: 'clear' | 'rain' | 'snow' = 'clear') {
  const s = new Sim(field, 'summer', 12, seeded(77)), inner = s as unknown as Open
  s.planes = []; s.weather.auto = false; s.weather.set({ ...wind, gust: wind.kmh }); s.weather.sky = sky; while (!inner.spawnArrival());
  const p = s.planes[0], r = (deg * Math.PI) / 180
  Object.assign(p, { type, tonnes: PERF[type].maxLand * 0.95, rw: end, x: Math.sin(r) * 21000, y: -Math.cos(r) * 21000, a: r + Math.PI / 2, alt: 2000, wps: [], luck: 0.5, luck2: 0.5 }); p.a = Math.atan2(-p.y, -p.x); s.route(p)
  const run = (until: () => boolean, max = 9000) => { let n = 0; while (!until() && n++ < max) inner.move(p, 0.25); return n < max }
  return { s, p, run, inner }
}
const clone = (s: Sim, p: Plane, over: Partial<Plane>) => { const q = { ...p, id: 9000 + s.planes.length, ...over } as Plane; s.planes.push(q); return q }

test('every runway direction can be landed on from every side, touching down on the centreline', () => {
  for (const end of ['05', '23', '06L', '24R', '06R', '24L', '15L', '33R', '15R', '33L']) for (const deg of [0, 90, 180, 270]) {
    const { s, p, run } = one(end, { from: 0, kmh: 0 }, 'A320', deg)
    assert.ok(run(() => p.mode === 'rollout'), `${end} from ${deg}: ${p.mode}`)
    const r = s.rel(p.x, p.y, s.ground.ends[end]); assert.ok(Math.abs(r.o) < 12 && r.s < -250 && r.s > -420, `${end} from ${deg}: ${r.s} ${r.o}`); assert.equal(p.around, 0)
  }
})
test('aircraft descend on the way in and climb again when sent to a farther runway', () => {
  const { s, p, run } = one('23', { from: 226, kmh: 15 }, 'A320', 45); run(() => p.mode === 'final' && p.alt < 330); const low = p.alt
  s.assign(p, '33L'); assert.equal(p.mode, 'inbound'); run(() => p.alt > 700, 3000); assert.ok(p.alt > low + 300)
})
test('landing distance grows with weight, tailwind and snow', () => {
  const d = (tonnes: number, from: number, surface: 'dry' | 'snow') => outlook('land', 'B777', tonnes, 0, 2743, { from, kmh: 20, gust: 20, surface }).need
  assert.ok(d(250, 0, 'dry') > d(180, 0, 'dry')); assert.ok(d(250, 180, 'dry') > d(250, 0, 'dry')); assert.ok(d(250, 0, 'snow') > d(250, 0, 'dry') * 1.4)
})
test('a heavy jet with a tailwind on snow runs off the shortest runway: strike', () => {
  const { s, p, run } = one('06R', { from: 226, kmh: 35 }, 'B777', 200, 'snow'); assert.ok(run(() => p.mode === 'off')); assert.equal(s.strikes, 1)
})
test('the same jet into wind on a dry long runway is fine', () => {
  const { s, p, run } = one('23', { from: 226, kmh: 35 }, 'B777', 200); assert.ok(run(() => p.mode === 'taxi')); assert.equal(s.strikes, 0); assert.equal(s.landed, 1)
})
test('a small aircraft is blown off in a crosswind a big one can take', () => {
  const small = one('23', { from: 316, kmh: 66 }, 'C208', 45), big = one('23', { from: 316, kmh: 66 }, 'A330', 45); small.p.luck2 = big.p.luck2 = 0.3
  assert.ok(small.run(() => small.p.mode === 'off')); assert.equal(small.s.strikes, 1); assert.ok(big.run(() => big.p.mode === 'taxi')); assert.equal(big.s.strikes, 0)
})
test('landing into the back of an aircraft still on the runway is a strike', () => {
  const { s, p, run, inner } = one('23', { from: 226, kmh: 10 }); run(() => p.mode === 'rollout'); const e = s.ground.ends['23']
  clone(s, p, { type: 'B777', x: p.x + e.u[0] * 34, y: p.y + e.u[1] * 34, v: 12 }); inner.contact(); assert.equal(s.strikes, 1); assert.match(s.log.at(-1)!.text, /collided/)
})
test('two taxiing aircraft touching is a strike; passing on parallel taxiways is not', () => {
  const { s, p, run, inner } = one('23', { from: 226, kmh: 10 }); run(() => p.mode === 'taxi' && p.d > 200)
  const q = clone(s, p, { x: p.x + 110, a: p.a + Math.PI / 2 }); inner.contact(); assert.equal(s.strikes, 0)
  q.x = p.x + 12; inner.contact(); assert.equal(s.strikes, 1); assert.match(s.log.at(-1)!.text, /taxiing/)
})
test('a near miss is not a strike', () => { const { s, p, inner } = one('23', { from: 226, kmh: 10 }); clone(s, p, { x: p.x + 120 }); inner.contact(); assert.equal(s.strikes, 0) })
test('smaller aircraft fly and taxi slower', () => { const slow = one('23', { from: 0, kmh: 0 }, 'C208'), fast = one('23', { from: 0, kmh: 0 }, 'B777'); for (const t of [slow, fast]) for (let i = 0; i < 300; i++) t.inner.move(t.p, 0.25); assert.ok(slow.p.v < fast.p.v * 0.7) })
test('three strikes end the shift', () => { const s = new Sim(field, 'summer', 12, seeded(5)); for (let i = 0; i < 3; i++) (s as unknown as { strike(p: Plane, t: string): void }).strike(s.planes[0], 'x'); assert.ok(s.over); const t = s.time; s.step(1); assert.equal(s.time, t) })

test('every airline and type has paint, performance, a route and a reachable stand that fits', () => {
  const s = new Sim(field, 'summer', 12, seeded(3)), all = new Set<string>(); s.planes = []
  field.stands.forEach((q: Stand, i: number) => { if (s.ground.standNode[i] >= 0) for (const [a, t] of standOptions(q)) all.add(`${a} ${t}`) })
  assert.deepEqual(Object.keys(LIVERY).filter((a) => ![...all].some((k) => k.startsWith(a))), [])
  for (const k of all) { const [a, t] = k.split(' '); assert.ok(PERF[t] && TYPES[t], k); assert.ok(CITIES.some((c) => c.air.includes(a)), k) }
  assert.ok(all.has('CPA B747') && all.has('CFC A330'))
  assert.deepEqual(GROUPS.flatMap((g) => Object.keys(g.air)).sort(), Object.keys(LIVERY).sort())
})

test('closures: a runway shuts, traffic moves elsewhere, and it reopens', () => {
  const s = new Sim(field, 'summer', 12, seeded(11), 'early'); let shut = '', back = false, moved = true
  for (let i = 0; i < 9000 && !back; i++) { s.step(0.05); const w = s.works.find((q) => q.on && q.kind === 'runway'); if (w && !shut) shut = field.runways[w.ks[0]].a.id; if (w) { const f = s.flow; moved &&= [...f.arrivals, ...f.departures].every((id) => !s.shut(id)) && f.arrivals.length > 0 } if (shut && !s.shut(shut)) back = true; if (s.strikes > 1) s.strikes = 0 }
  assert.ok(shut); assert.ok(back); assert.ok(moved)
})
test('landing among construction crews is a strike', () => {
  const { s, p, run } = one('23', { from: 226, kmh: 10 }); s.works.push({ id: 1, kind: 'runway', ks: [s.ground.ends['23'].k], nodes: [], name: '', job: '', from: 0, until: 1e9, on: true })
  assert.ok(run(() => p.mode === 'off')); assert.equal(s.strikes, 1)
})
test('a closed taxiway stretch leaves every gate connected to every runway', () => {
  const s = new Sim(field, 'summer', 12, seeded(2), 'off'), g = s.ground, rnd = seeded(8)
  for (let n = 0; n < 4; n++) { const t = g.stretch(rnd); assert.ok(t); g.shut = new Set(t.nodes); field.stands.forEach((q: Stand, i: number) => { if (i % 9 === 0 && g.standNode[i] >= 0) for (const e of Object.values(g.ends)) { const r = g.toRunway(q.p, g.standNode[i], e, true); assert.ok(r, `${q.name} to ${e.id}`); assert.ok(!r.ids.some((x) => g.shut.has(x))) } }) }
})

test('small regional aircraft turn tighter, fly shorter circuits and use less runway than a 777', () => {
  const get = (type: string) => { const { s, p, run, inner } = one('23', { from: 226, kmh: 10 }, type, 45); p.v = refSpeed(type, p.tonnes) + 9; const a0 = p.a; let turn = 0; const o = s.outlookFor(p, '23'), m = inner as unknown as { fly(p: Plane, w: number, dt: number): void }
    while (Math.abs(Math.cos(p.a - a0) + 1) > 0.01 && turn < 200) { m.fly(p, a0 + Math.PI - 0.01, 0.25); turn += 0.25 }
    const g = one('23', { from: 226, kmh: 10 }, type, 225); let t = 0; while (g.p.mode !== 'taxi' && t < 2000) { g.inner.move(g.p, 0.25); t += 0.25 }
    return { turn, land: o.need, take: outlook('take', type, PERF[type].maxTake * 0.9, 0, 3000, { from: 0, kmh: 0, gust: 0, surface: 'dry' }).need, down: t, ok: run(() => true) && g.p.mode === 'taxi' && g.p.around === 0 } }
  const big = get('B777'); for (const t of ['Q400', 'CRJ9', 'E175']) { const q = get(t); console.log(t, JSON.stringify(q)); assert.ok(q.ok); assert.ok(q.turn < big.turn * 0.65); assert.ok(q.take < big.take * 0.75); assert.ok(q.land < big.land) } console.log('B777', JSON.stringify(big))
})
test('every type lands from every side without going around', () => {
  for (const type of Object.keys(PERF)) for (const end of ['23', '33L', '06R']) for (const deg of [20, 110, 200, 290]) { const { p, run } = one(end, { from: 0, kmh: 0 }, type, deg); assert.ok(run(() => p.mode === 'rollout' || p.around > 0), `${type} ${end} ${deg} ${p.mode}`); assert.equal(p.around, 0, `${type} ${end} ${deg}`) }
})
