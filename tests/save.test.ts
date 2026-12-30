import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { type Plane, Sim } from '../lib/sim.ts'
import { enter, readScores, type Score } from '../lib/scores.ts'

const field = JSON.parse(readFileSync(new URL('../public/data/airfield.json', import.meta.url), 'utf8'))
/** Random numbers that can be set back, so two shifts can be given the same luck. */
const dice = (seed: number) => { const d = { z: seed * 7919, next: () => (d.z = (d.z * 16807) % 2147483647) / 2147483647 }; return d }
type Inner = { courses: Map<number, unknown>; before: Map<Plane, unknown> }
const inner = (s: Sim) => s as unknown as Inner
const play = (s: Sim, seconds: number) => { for (let t = 0; t < seconds && !s.over; t += 0.1) { s.step(0.1); s.strikes = 0; for (const p of s.planes) { const q = s.quick(p); if (q) s.order(p, q.id) } } }
/** Where everyone is, for comparing two shifts. */
const state = (s: Sim) => ({ time: s.time, hour: s.hour, score: s.score, landed: s.landed, departed: s.departed, tally: s.tally, stats: s.stats, wind: [s.weather.from, s.weather.kmh, s.weather.sky], works: s.works, planes: s.planes.map((p) => [p.tag, p.mode, p.x, p.y, p.alt, p.v, p.rw, p.stand, p.block?.tag, p.warn]) })

test('a saved shift goes on exactly as if it had never been left', () => {
  for (const [seed, season, seconds] of [[3, 'summer', 230], [8, 'winter', 260]] as const) {
    const d = dice(seed), s = new Sim(field, season, 12, d.next, 'early', 5, 'any', 8); play(s, seconds)
    // one steered to a point in the sky, whose way there is shared inside the aircraft
    const a = s.planes.find((p) => p.mode === 'inbound'); if (a) s.vector(a, [5000, 9000])
    const text = s.save(), e = dice(1), q = Sim.load(field, text, e.next)!; assert.ok(q); e.z = d.z
    assert.deepEqual(JSON.parse(q.save()), JSON.parse(text)); if (a) { const b = q.planes.find((p) => p.id === a.id)!; assert.equal(b.aim, b.wps[0]) }
    // the paths flown ahead for warnings and the last positions are worked out again after loading
    inner(s).courses.clear(); inner(s).before.clear(); play(s, 70); play(q, 70); assert.ok(s.landed > 3 && s.departed > 1 && s.works.length > 0, `${s.landed} ${s.departed}`); assert.deepEqual(JSON.parse(JSON.stringify(state(q))), JSON.parse(JSON.stringify(state(s))))
  }
})
test('a finished, damaged or outdated save is not offered', () => {
  const s = new Sim(field, 'summer', 12, dice(5).next, 'off', 5, 'any', 4); play(s, 60); const text = s.save(); assert.ok(Sim.load(field, text)); assert.ok(text.length < 1e6, `${text.length}`)
  assert.equal(Sim.load(field, ''), null); assert.equal(Sim.load(field, 'null'), null); assert.equal(Sim.load(field, text.slice(0, -40)), null); assert.equal(Sim.load(field, text.replace(/"v":\d+/, '"v":0')), null)
  s.finish('early', 'Shift ended early'); assert.equal(Sim.load(field, s.save()), null)
})
test('best scores: highest first, five kept, the older one first when equal, and the old single best carried over', () => {
  const s = (points: number, day = ''): Score => ({ points, grade: 'A', landed: 1, departed: 1, strikes: 0, season: 'fall', day }); let l: Score[] = []
  for (const p of [300, 500, 100, 400, 200]) l = enter(l, s(p)).list; assert.deepEqual(l.map((x) => x.points), [500, 400, 300, 200, 100])
  assert.equal(enter(l, s(600)).rank, 1); assert.equal(enter(l, s(50)).rank, 0); assert.equal(enter(l, s(50)).list.length, 5); assert.equal(enter([], s(-20)).rank, 0)
  const tie = enter(l, s(400, 'new')); assert.equal(tie.rank, 3); assert.equal(tie.list[2].day, 'new')
  assert.deepEqual(readScores(JSON.stringify(l)), l); assert.deepEqual(readScores(null), []); assert.deepEqual(readScores('{broken'), []); assert.equal(readScores(null, 900)[0].points, 900)
})
