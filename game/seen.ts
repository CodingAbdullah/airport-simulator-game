import { TYPES } from '../lib/fleet'
import type { Plane, Sim } from '../lib/sim'
import { drawnWidth } from './mapPainter'

/** Where an aircraft is drawn, when that differs from where it is. */
const spots = new Map<number, { p: Plane; back: number; x: number; y: number; hdg: number }>()
/** Runways and aircraft are drawn larger than life from far out, so one waiting at its holding line would look as if it stood on the runway. It is drawn a little farther back along its taxi route instead, with the queue behind it. */
export const seen = (p: Plane): { x: number; y: number; hdg: number } => { const s = spots.get(p.id); return s?.p === p ? s : p }

/** How far back along its route `p` must be drawn to stay off the drawn runways: its own, and any other close by, such as the parallel one. */
function clearOf(sim: Sim, p: Plane, z: number, size: number) {
  const r = p.route!, h = r.holds.find((o) => o.line); if (!h || h.clear || h.d - p.d > 400) return 0
  const e = sim.ground.ends[p.rw], edge = drawnWidth(z) / 2 + 3 / z, L = TYPES[p.type].len * size, W = TYPES[p.type].span * size
  const off = (d: number) => { const n = sim.ground.point(r, d), a = Math.sin(n.a - e.phi); return Math.abs(sim.rel(n.p[0], n.p[1], e).o) - (Math.abs(a) * L) / 2 - (Math.sqrt(1 - a * a) * W) / 2 }
  // room to the painted rectangle of the other runways
  const others = Object.values(sim.ground.ends).filter((o, i, all) => o.k !== e.k && all.findIndex((q) => q.k === o.k) === i)
  const room = (d: number) => { const n = sim.ground.point(r, d).p; return Math.min(...others.map((o) => { const q = sim.rel(n[0], n[1], o), past = Math.max(q.s, -q.s - o.L, 0), side = Math.max(0, Math.abs(q.o) - drawnWidth(z) / 2); return Math.hypot(past, side) - Math.max(L, W) / 2 })) }
  let d = h.d, best = d, most = -1e9
  for (; d > Math.max(r.push, h.d - 320); d -= 6) { const o = Math.min(off(d) - edge, room(d) - 3 / z); if (o > most) { most = o; best = d } if (o >= 0) break }
  return Math.max(0, p.d - best)
}
export function place(sim: Sim, z: number, ms: number, scale: (p: Plane) => number) {
  const want = new Map<number, number>(), taxiing = sim.planes.filter((p) => p.mode === 'taxi' && p.kind === 'dep' && p.route && p.d > p.route.push)
  for (const p of taxiing) want.set(p.id, clearOf(sim, p, z, scale(p)))
  // whoever queues behind keeps the same distance
  for (let i = 0; i < 6; i++) for (const p of taxiing) { const b = p.block; if (b && b.rw === p.rw && b.kind === 'dep') want.set(p.id, Math.max(want.get(p.id)!, want.get(b.id) ?? 0)) }
  for (const p of taxiing) {
    const was = spots.get(p.id), old = was?.p === p ? was.back : 0, goal = Math.min(want.get(p.id)!, p.d - p.route!.push), t = Math.min(ms, 80) / 1000, back = goal > old ? Math.min(goal, old + 160 * t) : Math.max(goal, old - 55 * t)
    if (back < 0.5) { spots.delete(p.id); continue }
    const n = sim.ground.point(p.route!, p.d - back); spots.set(p.id, { p, back, x: n.p[0], y: n.p[1], hdg: n.a })
  }
  const live = new Set(taxiing.map((p) => p.id)); for (const id of spots.keys()) if (!live.has(id)) spots.delete(id)
}
