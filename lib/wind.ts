import type { Runway, Surface } from './types'

/** Pearson runway-selection crosswind limits, gusts included (30, 20 and 10 knots). */
export const CROSS_LIMIT: Record<Surface, number> = { dry: 56, wet: 37, snow: 19 }
/** Proposed game limit; not a published figure. */
export const TAIL_LIMIT = 19

export type EndWind = { id: string; heading: number; length: number; head: number; cross: number; ok: boolean }
export type Flow = { name: string; arrivals: string[]; departures: string[]; why: string }

const rad = Math.PI / 180

/** Direction a wind blows FROM and speed in km/h, against a true heading. Negative head = tailwind. */
export function components(from: number, speed: number, heading: number) {
  const d = (from - heading) * rad
  return { head: speed * Math.cos(d), cross: Math.abs(speed * Math.sin(d)) }
}

/** Headwind uses the steady wind and crosswind uses the gusts, the same as `outlook` in performance.ts. */
export function ends(runways: Runway[], from: number, speed: number, surface: Surface, gust = speed): EndWind[] {
  return runways.flatMap((r) => {
    const dx = r.b.p[0] - r.a.p[0], dy = r.b.p[1] - r.a.p[1]
    const h = (Math.atan2(dx, -dy) / rad + 360) % 360
    return [[r.a.id, h] as const, [r.b.id, (h + 180) % 360] as const].map(([id, heading]) => {
      const c = { head: components(from, speed, heading).head, cross: components(from, Math.max(speed, gust), heading).cross }
      return { id, heading, length: Math.hypot(dx, dy), ...c, ok: c.cross <= CROSS_LIMIT[surface] && c.head >= -TAIL_LIMIT }
    })
  })
}

const FLOWS: Record<string, Omit<Flow, 'why'>> = {
  west: { name: 'Westerly', arrivals: ['23', '24L'], departures: ['23', '24R'] },
  east: { name: 'Easterly', arrivals: ['05', '06R'], departures: ['05', '06L'] },
  // the north-south pair is too close together to run as two separate runways, so one takes the landings and the longer one the takeoffs
  north: { name: 'Northerly', arrivals: ['33L'], departures: ['33R'] },
  south: { name: 'Southerly', arrivals: ['15R'], departures: ['15L'] },
  night1: { name: 'Night, first choice', arrivals: ['05'], departures: ['33R'] },
  night2: { name: 'Night, second choice', arrivals: ['15L'], departures: ['23'] },
}

/** Shares the traffic between whatever is still open in the best direction for the wind. */
function aroundClosures(list: EndWind[], hour: number, surface: Surface, closed: string[]): Flow {
  const usual = chooseFlow(list, hour, surface), open = (l: string[]) => l.filter((id) => !closed.includes(id)), by = Object.fromEntries(list.map((e) => [e.id, e]))
  const trim = (f: Omit<Flow, 'why'>) => { const a = open(f.arrivals), d = open(f.departures); return { name: f.name, arrivals: a.length ? a : d, departures: d.length ? d : a } }
  if (!closed.some((id) => usual.arrivals.includes(id) || usual.departures.includes(id))) return usual
  const kept = trim(usual), why = `${closed.filter((id) => usual.arrivals.includes(id) || usual.departures.includes(id)).join(' and ')} closed or about to close, so its traffic moves over.`
  if (kept.arrivals.length) return { ...kept, why }
  const next = Object.values(FLOWS).slice(0, 4).map(trim).filter((f) => f.arrivals.length).sort((a, b) => Number(by[b.arrivals[0]].ok) - Number(by[a.arrivals[0]].ok) || by[b.arrivals[0]].head - by[a.arrivals[0]].head)[0]
  return { ...next, why }
}

/** East-west runways are used whenever the crosswind allows, because they carry the most traffic. */
export function chooseFlow(list: EndWind[], hour: number, surface: Surface, closed: string[] = []): Flow {
  if (closed.length) return aroundClosures(list, hour, surface, closed)
  const by = Object.fromEntries(list.map((e) => [e.id, e]))
  const usable = (f: Omit<Flow, 'why'>, tail = TAIL_LIMIT) => [...f.arrivals, ...f.departures].every((id) => by[id].ok && by[id].head >= -tail)
  if (hour < 6.5) {
    if (usable(FLOWS.night1, 9)) return { ...FLOWS.night1, why: 'Overnight noise rules prefer this pair, and the wind allows it.' }
    if (usable(FLOWS.night2, 9)) return { ...FLOWS.night2, why: 'Overnight noise rules, second pair. The first is out of wind limits.' }
  }
  const ew = by['23'].head >= -0.5 ? FLOWS.west : FLOWS.east
  if (usable(ew)) return { ...ew, why: `Crosswind on ${ew.arrivals[0]} is ${Math.round(by[ew.arrivals[0]].cross)} km/h, inside the ${CROSS_LIMIT[surface]} km/h limit.` }
  const ns = by['33L'].head >= 0 ? FLOWS.north : FLOWS.south, least = (f: Omit<Flow, 'why'>) => by[f.arrivals[0]].cross
  if (!usable(ns) && least(ew) <= least(ns)) return { ...ew, why: `Crosswind is over the ${CROSS_LIMIT[surface]} km/h limit on every runway. ${ew.arrivals[0]} has the least, ${Math.round(least(ew))} km/h.` }
  return { ...ns, why: `Crosswind on ${ew.arrivals[0]} is ${Math.round(by[ew.arrivals[0]].cross)} km/h, over the ${CROSS_LIMIT[surface]} km/h limit.` }
}
