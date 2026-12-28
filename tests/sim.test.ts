import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { type Plane, Sim } from '../lib/sim.ts'
import { GROUPS, LIVERY, standOptions, TYPES } from '../lib/fleet.ts'
import { CITIES } from '../lib/routes.ts'
import type { Stand } from '../lib/types.ts'
import { outlook, PERF, refSpeed } from '../lib/performance.ts'
import { ends } from '../lib/wind.ts'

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

/** A departure rolling on runway 23, `at` metres from its start. */
function rolling(at: number, v: number, stop = false) {
  const t = one('23', { from: 226, kmh: 10 }), e = t.s.ground.ends['23']
  const place = (p: Plane, d: number, speed: number, aborted: boolean) => Object.assign(p, { kind: 'dep', mode: 'takeoff', alt: 0, wps: [], x: e.t[0] + e.u[0] * d, y: e.t[1] + e.u[1] * d, a: e.phi, hdg: e.phi, v: speed, stop: aborted, plan: t.s.outlookFor({ ...p, kind: 'dep' }, '23') })
  place(t.p, at, v, stop)
  return { ...t, e, place }
}
test('an aborted takeoff ahead warns the aircraft rolling behind it', () => {
  const { s, p, inner, place } = rolling(100, 20), front = clone(s, p, {})
  place(front, 1500, 60, false); inner.contact(); assert.equal(p.warn, '')
  place(front, 1500, 12, true); inner.contact(); assert.equal(p.warn, 'Runway occupied'); assert.ok(s.orders(p).some((o) => o.id === 'abort')); assert.ok(s.occupied('23', p))
})
test('an aborted takeoff behind does not warn the aircraft ahead', () => {
  const { s, p, inner, place } = rolling(1500, 40), behind = clone(s, p, {})
  place(behind, 100, 12, true); inner.contact(); assert.equal(p.warn, '')
})
test('an aborted takeoff never resumes by itself and leaves once there is a way off', () => {
  const { s, p, inner } = rolling(300, 30, true), open = s as unknown as { dispatch(p: Plane, id: string, leaving: boolean): boolean }, real = open.dispatch
  open.dispatch = () => false
  for (let i = 0; i < 2400; i++) { inner.move(p, 0.25); assert.ok(p.mode === 'takeoff' && p.stop, `${p.mode} after ${i / 4} s`) }
  assert.equal(p.v, 0); assert.equal(s.strikes, 0); open.dispatch = real
  for (let i = 0; i < 2400 && p.mode === 'takeoff'; i++) inner.move(p, 0.25)
  assert.equal(p.mode, 'taxi'); assert.equal(s.strikes, 0)
})
test('an aborted takeoff rolls on to the next exit when the nearest one is cut off', () => {
  const { s, p, inner } = rolling(300, 30, true), open = s as unknown as { dispatch(p: Plane, id: string, leaving: boolean): boolean }, real = open.dispatch.bind(s), e = s.ground.ends['23']
  open.dispatch = (q, id, leaving) => s.ground.along(e, [q.x, q.y]) > 1200 && real(q, id, leaving)
  for (let i = 0; i < 1200 && p.mode === 'takeoff'; i++) inner.move(p, 0.25)
  assert.equal(p.mode, 'taxi'); assert.equal(s.strikes, 0)
})
test('a taxiing aircraft stops for one that aborted on the runway it is entering', () => {
  const s = new Sim(field, 'summer', 12, seeded(77), 'off'), inner = s as unknown as Open, p = s.planes.find((q) => s.ground.standNode[q.stand] >= 0)!
  s.planes = [p]; s.assign(p, '23'); const r = p.route!, end = s.ground.point(r, r.len); p.d = r.len - 150; r.holds.forEach((h) => (h.clear = true))
  const front = clone(s, p, { mode: 'takeoff', stop: true, route: null, x: end.p[0], y: end.p[1], v: 0, wait: 0 }); front.plan = s.outlookFor(front, '23')
  for (let i = 0; i < 400; i++) { inner.move(p, 0.25); inner.contact() }
  assert.equal(s.strikes, 0); assert.equal(p.block, front); assert.ok(p.v < 0.5)
})
test('an aborted aircraft and one taxiing on ahead of it do not wait for each other for ever', () => {
  const { s, p, inner } = rolling(150, 0, true), e = s.ground.ends['23'], ids = [s.ground.exits(e)[0].i]
  const q = clone(s, p, { mode: 'taxi', stop: false, plan: null, wait: 0, x: p.x + e.u[0] * 70, y: p.y + e.u[1] * 70, v: 0, d: 0 }); q.route = s.ground.build([q.x, q.y], ids, [[p.x, p.y]])
  q.block = p; inner.move(p, 0.25); assert.equal(p.mode, 'taxi')
})
/** An arrival stopped just off runway 23, nose to nose with a departure waiting for that runway. */
function standoff() {
  const t = one('23', { from: 226, kmh: 10 }); assert.ok(t.run(() => t.p.mode === 'taxi' && t.p.d > 5)); const { s, p } = t, k = s.ground.ends['23'].k
  const route = (holds: { d: number; k: number; line: boolean; clear: boolean }[]) => ({ ...p.route!, push: 0, holds })
  const q = clone(s, p, { kind: 'dep', mode: 'taxi', v: 0, block: null, d: 100 }); q.route = route([{ d: 110, k, line: true, clear: false }])
  Object.assign(p, { v: 0, block: q }); return { ...t, q, k, route, inner: s as unknown as Open & { waitsFor(p: Plane): Plane | null; knot(p: Plane): boolean } }
}
test('an arrival stuck on the runway behind a departure waiting for it counts as a deadlock', () => {
  const { s, p, q, inner } = standoff(); assert.ok(s.ground.ends['23'].k in s.ground.near([p.x, p.y], 34, 5))
  assert.equal(inner.waitsFor(q), p); assert.ok(inner.knot(p))
  p.x += 2000; p.y += 2000; assert.equal(inner.waitsFor(q), null); assert.ok(!inner.knot(p))
})
test('so does one stopped just after crossing', () => {
  const { p, q, k, route, inner } = standoff(); p.x += 2000; p.y += 2000; p.d = 100; p.route = route([{ d: 0, k, line: false, clear: true }])
  assert.equal(inner.waitsFor(q), p); assert.ok(inner.knot(p))
})
test('a departure the player is holding is not a deadlock', () => { const { p, q, inner } = standoff(); q.hold = true; assert.ok(!inner.knot(p)) })
test('ground crew break the deadlock and both aircraft get moving', () => {
  const { s, p, inner } = standoff(), from = p.d; Object.assign(p, { tries: 1, jam: 29.9 }); const real = p.route!
  // face the waiting aircraft on the arrival's own route
  const q = s.planes[1], at = s.ground.point(real, p.d + 60); Object.assign(q, { x: at.p[0], y: at.p[1], a: at.a + Math.PI })
  for (let i = 0; i < 8; i++) inner.move(p, 0.25)
  assert.ok(p.tow > 0); assert.match(s.log.at(-1)!.text, /Ground crew guiding/)
  for (let i = 0; i < 100; i++) { inner.move(p, 0.25); inner.contact() }
  assert.ok(p.d > from + 60, `${p.d}`); assert.equal(s.strikes, 0)
})

test('a wide-body landing is warned about another standing just beside the runway, a small aircraft is not', () => {
  for (const [type, warn] of [['B777', 'Runway occupied'], ['C208', '']]) {
    const { s, p, run, inner } = one('23', { from: 226, kmh: 10 }, type), e = s.ground.ends['23']; assert.ok(run(() => p.mode === 'final' && s.rel(p.x, p.y, e).s < 1200))
    clone(s, p, { type: type, mode: 'taxi', alt: 0, v: 0, x: e.t[0] + e.u[0] * 1500 - e.u[1] * 48, y: e.t[1] + e.u[1] * 1500 + e.u[0] * 48, route: s.ground.build([0, 0], [], [[500, 0]]) })
    inner.contact(); assert.equal(p.warn, warn, type)
  }
})
test('an aircraft does not line up beside one it would touch there', () => {
  const s = new Sim(field, 'summer', 12, seeded(77), 'off'), inner = s as unknown as Open, p = s.planes.find((q) => s.ground.standNode[q.stand] >= 0)!
  s.planes = [p]; p.type = 'B737'; s.assign(p, '23'); const r = p.route!, end = s.ground.point(r, r.len), e = s.ground.ends['23']; p.d = r.len - 100; r.holds.forEach((h) => (h.clear = true))
  // 33 m farther along: clear by taxiing rules, touching by runway rules
  clone(s, p, { type: 'A330', mode: 'taxi', hold: true, v: 0, d: 0, x: end.p[0] + e.u[0] * 33, y: end.p[1] + e.u[1] * 33, route: { ...r, holds: [] } })
  for (let i = 0; i < 400; i++) { inner.move(p, 0.25); inner.contact() }
  assert.equal(s.strikes, 0); assert.equal(p.mode, 'taxi')
})
test('two departures held short by each other: ground crew line one up without touching the other', () => {
  const s = new Sim(field, 'summer', 12, seeded(77), 'off'), inner = s as unknown as Open, p = s.planes.find((q) => s.ground.standNode[q.stand] >= 0)!, e = s.ground.ends['23']
  s.planes = [p]; p.type = 'A330'; s.assign(p, '23'); const r = p.route!, end = s.ground.point(r, r.len).p, along = (m: number) => [end[0] + e.u[0] * m, end[1] + e.u[1] * m] as [number, number]
  // where a real standoff was found: one just past the line-up spot, one just before it, both told to hold short
  const put = (z: Plane, m: number) => { const at = along(m); Object.assign(z, { mode: 'taxi', x: at[0], y: at[1], v: 0, d: 0, go: false }); z.route = { ...s.ground.build(at, [], [along(0)]), push: 0, holds: [{ d: 0, k: e.k, line: true, clear: false }] } }
  const q = clone(s, p, { type: 'B737' }); put(p, 35); put(q, -58); q.jam = 5
  for (let i = 0; i < 800; i++) { inner.move(p, 0.25); inner.move(q, 0.25); inner.contact() }
  assert.equal(s.strikes, 0); assert.deepEqual([p.mode, q.mode, s.status(p)], ['lined', 'taxi', 'Lined up'])
})
test('an aborted takeoff facing an aircraft that waits for the same runway taxis clear', () => {
  const { s, p, inner } = rolling(150, 0, true), e = s.ground.ends['23'], q = clone(s, p, { mode: 'taxi', stop: false, plan: null, x: p.x + e.u[0] * 70, y: p.y + e.u[1] * 70, d: 0 })
  q.route = { ...s.ground.build([q.x, q.y], [], [[q.x + 200, q.y]]), holds: [{ d: 5, k: e.k, line: true, clear: false }] }; q.block = null
  inner.move(p, 0.25); assert.equal(p.mode, 'taxi')
})
test('two arrivals on crossing courses are warned well before they meet', () => {
  const { s, p, inner } = one('23', { from: 0, kmh: 0 }), e = s.ground.ends['23'], q = clone(s, p, { rw: '23' })
  // head-on at circuit height: closing at about 200 m/s, which five-second samples could step over
  Object.assign(p, { x: -9000, y: 9000, alt: 900, vs: 0, a: 0, wps: [[9000, 9000]], v: 100 }); Object.assign(q, { x: 0, y: 9000, alt: 900, vs: 0, a: Math.PI, wps: [[-9000, 9000]], v: 100 }); assert.ok(e)
  inner.contact(); assert.equal(p.warn, 'Traffic conflict'); assert.equal(q.warn, 'Traffic conflict'); assert.equal(s.strikes, 0)
})
test('looking ahead changes nothing: no score, no log, no movement', () => {
  for (const mode of ['inbound', 'final', 'around', 'climb'] as const) {
    const { s, p, run, inner } = one('23', { from: 226, kmh: 10 }); assert.ok(run(() => p.mode === 'final' && p.alt < 300)); p.mode = mode; p.plan = s.outlookFor(p, '23'); if (mode === 'inbound') s.route(p); if (mode === 'climb') p.kind = 'dep'
    const far = clone(s, p, { x: p.x + 5000, wps: [...p.wps] }), shot = () => JSON.stringify([s.score, s.landed, s.departed, s.strikes, s.log, s.pops, s.planes.map((q) => ({ ...q, warn: '', warnT: 0 }))]), before = shot()
    inner.contact(); assert.equal(shot(), before, mode); assert.ok(far)
  }
})
test('landings a safe distance apart on one runway raise no warning', () => {
  const { s, p, run, inner } = one('23', { from: 226, kmh: 10 }); assert.ok(run(() => p.mode === 'final' && s.rel(p.x, p.y, s.ground.ends['23']).s < 2000)); const e = s.ground.ends['23']
  const back = clone(s, p, { x: p.x - e.u[0] * 5000, y: p.y - e.u[1] * 5000, alt: 367 }); inner.contact(); assert.equal(p.warn, ''); assert.equal(back.warn, '')
})
test('ground crew stay with an aircraft until it is clear of the one it is passing', () => {
  const { s, p, run, inner } = one('23', { from: 226, kmh: 10 }); run(() => p.mode === 'taxi' && p.d > 200)
  const q = clone(s, p, { x: p.x + 12, v: 0 }); p.tow = 0.1
  for (let i = 0; i < 4; i++) { inner.move(p, 0.25); q.x = p.x + 12; q.y = p.y; inner.contact() }
  assert.equal(s.strikes, 0); assert.ok(p.tow > 0)
  q.x = p.x + 1000; inner.move(p, 0.25); assert.ok(p.tow <= 0)
})
test('a pushback ordered by the player does not inherit the arrival\'s penalties', () => {
  const s = new Sim(field, 'summer', 12, seeded(77)), p = s.planes.find((q) => s.ground.standNode[q.stand] >= 0)!
  Object.assign(p, { around: 2, held: 60, paid: true }); s.assign(p, '23')
  assert.equal(p.mode, 'taxi'); assert.deepEqual([p.kind, p.around, p.held, p.paid], ['dep', 0, 0, false])
})
test('the runway table, wind note and flight card agree on head and crosswind', () => {
  const s = new Sim(field, 'summer', 12, seeded(77)), w = s.weather; w.auto = false; w.set({ from: 300, kmh: 30, gust: 45 }); w.sky = 'clear'
  const table = ends(field.runways, w.from, w.kmh, w.surface, w.gust)
  for (const e of table) { const o = s.outlookFor(s.planes[0], e.id); assert.ok(Math.abs(e.cross - o.cross) < 0.01 && Math.abs(e.head - o.head) < 0.01, e.id) }
  assert.match(s.flow.why, new RegExp(`Crosswind on 23 is ${Math.round(table.find((e) => e.id === '23')!.cross)} km/h`))
})
test('delays keep growing after midnight, as they do at noon', () => {
  const late = (start: number) => {
    const { s, p } = one('23', { from: 226, kmh: 10 }); s.hour = start; p.due = start + 0.15; p.late = 0
    const inner = s as unknown as { nextArr: number; nextDep: number; move(p: Plane, dt: number): void }; inner.nextArr = inner.nextDep = 1e9
    inner.move = () => {} // the aircraft stays put, so only the clock makes it later
    for (let i = 0; i < 600; i++) s.step(0.05)
    return p.late
  }
  assert.ok(late(12) > 20); assert.ok(Math.abs(late(23.9) - late(12)) < 0.01, `${late(23.9)} ${late(12)}`)
})
