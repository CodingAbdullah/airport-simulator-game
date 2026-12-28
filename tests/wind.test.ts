import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { point } from '../lib/routes.ts'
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

test('all sixteen compass points', () => {
  assert.deepEqual(Array.from({ length: 16 }, (_, i) => point(i * 22.5)), ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'])
  assert.equal(point(359), 'N'); assert.equal(point(205), 'SSW'); assert.equal(point(-22), 'NNW')
})
