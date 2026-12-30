import { offLine, touching } from './shape.ts'
import type { Airfield, Pt, Season, Stand } from './types'
import { AIR, CLOCK, MOTION } from './clock.ts'
import { chooseFlow, ends as windEnds } from './wind.ts'
import { BASED, drawAirline, LIVERY, standOptions, TYPES } from './fleet.ts'
import { type Air, entrySpeed, actualNeed, agility, type Outlook, outlook, overruns, PERF, refSpeed, liftSpeed, TOUCHDOWN } from './performance.ts'
import { bearing, citiesFor, type City, point, side } from './routes.ts'
import { volume } from './traffic.ts'
import { type Forecast, NOTICE, PERIOD, type Spell, Weather } from './weather.ts'
import { type End, Ground, type Route } from './taxi.ts'

export { AIR, MOTION }
/** Seconds of play a departure usually needs from the gate to its takeoff roll. */
const TAXI = 100
/** Metres before the runway where a speed order ends, so the aircraft is back at landing speed in time. */
const SETTLE = 3500
const G = 9.81
export const RADAR = 25000
const FINAL = 6500, WIDE = 3500, PATTERN = 900
/** How far ahead conflicts are looked for, in seconds of motion: 13 seconds on the player's clock. */
const LOOK = 65
export type Mode = 'gate' | 'taxi' | 'lined' | 'takeoff' | 'climb' | 'inbound' | 'final' | 'around' | 'rollout' | 'off'
export type Plane = {
  id: number; airline: string; type: string; no: string; tag: string; tonnes: number; kind: 'arr' | 'dep'; mode: Mode
  x: number; y: number; a: number; alt: number; v: number; vs: number; hdg: number // a = direction of travel, hdg = where the nose points
  rw: string; wps: Pt[]; sg: number; aim: Pt | null; route: Route | null; d: number; stand: number; city: City; from: string; entry: number; left: string; due: number; late: number; held: number
  luck: number; luck2: number; plan: Outlook | null; roll: number; exit: { i: number; s: number } | null; warnT: number; tow: number; want: string; wait: number; tries: number; veer: number; stop: boolean; go: boolean; hold: boolean; block: Plane | null; jam: number; skip: number; t: number; around: number; warn: string; fuel: number; gone: boolean; paid: boolean
  /** An emergency on board, and the time of play by which it should have landed. */
  urgent: '' | 'medical' | 'fuel'; by: number; missed: boolean
  /** Speed order in the air: -1 slower, 0 normal, 1 faster. */
  rate: number
  /** Parked with passengers aboard, waiting for the player to choose a runway. */
  ready: boolean
  /** Where it last landed from, once it has parked here. */
  came: string
}
export type Works = { id: number; kind: 'runway' | 'taxiway'; ks: number[]; nodes: number[]; name: string; job: string; from: number; until: number; on: boolean }
/** Raise this whenever a saved shift from before could no longer be played, for example when `Plane` or `Weather` gains a field it needs. */
const SAVE = 1
export type Closures = 'off' | 'later' | 'early'
export type Pop = { x: number; y: number; t: number; text: string; bad: boolean }
const wrap = (a: number) => { while (a > Math.PI) a -= 2 * Math.PI; while (a < -Math.PI) a += 2 * Math.PI; return a }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))
const near = (v: number, to: number, by: number) => (v < to ? Math.min(to, v + by) : Math.max(to, v - by))
/** Hours from `due` to `now`, whichever side of midnight each one falls. */
const hoursPast = (now: number, due: number) => ((((now - due + 12) % 24) + 24) % 24) - 12
export const compass = (a: number) => (Math.round((a * 180) / Math.PI + 90) + 720) % 360
const SKY = { clear: 'Clear', rain: 'Rain', snow: 'Snow' }
export const clockText = (h: number) => { const m = Math.round((((h % 24) + 24) % 24) * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}` }

/** Seconds of play as minutes and seconds. */
export const mmss = (s: number) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`

export class Sim {
  ground: Ground; weather: Weather; planes: Plane[] = []; pops: Pop[] = []; log: { text: string; bad: boolean; t: number }[] = []
  hour: number; time = 0; score = 0; landed = 0; departed = 0; strikes = 0; over = ''; season: Season; closed: Record<number, number> = {}
  /** Landings and takeoffs so far at each runway end. */
  tally: Record<string, { arr: number; dep: number }> = {}
  /** How the shift ended, empty while it runs. */
  end: '' | 'complete' | 'strikes' | 'early' = ''
  /** What the final report needs beyond the scores. Times are hours on the clock, waits and delays minutes on it, closures seconds of play. */
  stats = { began: 0, earned: 0, around: 0, aborts: 0, urgent: 0, missed: 0, onTime: 0, late: 0, wait: 0, waitMost: 0, shut: {} as Record<string, number>, strikes: [] as { at: number; text: string }[], works: [] as { at: number; name: string; job: string }[], weather: [] as { at: number; name: string; wind: string; sky: string }[], hours: [] as { arr: number; dep: number }[], airlines: {} as Record<string, { arr: number; dep: number }> }
  onSound: (s: 'warn' | 'crash' | 'good' | 'call') => void = () => {}
  private id = 1; works: Works[] = []; closures = 0; plan: Closures; private nextWorks: number; private nextArr = 0; private nextDep = 0.1; level: number; length: number; private rnd: () => number
  constructor(field: Airfield, season: Season, hour: number, rnd: () => number = Math.random, plan: Closures = 'later', level = 5, forecast: Forecast = 'any', length = Infinity) {
    this.length = length; this.stats.began = hour; this.level = level; this.plan = plan; this.nextWorks = plan === 'early' ? 25 : 210
    this.ground = new Ground(field); this.season = season; this.hour = hour; this.rnd = rnd; this.weather = new Weather(rnd, season, hour, forecast, length); this.noteWeather(); this.park()
  }
  /** The whole shift as text, to go on with later. New fields of this class are included by themselves; what is left out can be worked out again. */
  save() {
    const { ground, weather, planes, pops, onSound, rnd, fleets, courses, before, ...sim } = this as unknown as Record<string, unknown>
    // an aircraft waiting for another, or flying to its next waypoint, points at the same object, which text cannot hold
    return JSON.stringify({ v: SAVE, map: this.ground.nodes.length, sim, weather: this.weather.save(), shut: [...this.ground.shut], planes: this.planes.map((p) => ({ ...p, block: p.block?.id ?? null, aim: p.aim && p.aim === p.wps[0] ? 'next' : p.aim })) })
  }
  /** Brings a saved shift back, or nothing when the text is damaged, finished or from a version that worked differently. */
  static load(field: Airfield, text: string, rnd: () => number = Math.random): Sim | null {
    try {
      const d = JSON.parse(text); if (d.v !== SAVE || d.sim.over) return null
      const length = d.sim.length ?? Infinity, s = new Sim(field, d.sim.season, d.sim.hour, rnd, d.sim.plan, d.sim.level, d.weather.forecast, length); if (d.map !== s.ground.nodes.length) return null
      Object.assign(s, d.sim, { length }); Object.assign(s.weather, { day: -1 }, d.weather, { count: d.weather.count ?? Infinity }); for (const i of d.shut) s.ground.shut.add(i)
      s.planes = d.planes; const by = new Map(s.planes.map((p) => [p.id, p]))
      for (const p of s.planes) { if (!TYPES[p.type] || !Number.isFinite(p.x + p.y + p.v + p.alt)) return null; p.block = by.get(p.block as unknown as number) ?? null; if ((p.aim as unknown) === 'next') p.aim = p.wps[0] }
      return s
    } catch { return null }
  }
  /** Starts the shift with a forecast already shown on the menu. */
  keepWeather(w: Weather) { this.weather = w; this.stats.weather = []; this.noteWeather() }
  private noteWeather() { const w = this.weather, s = w.now; this.stats.weather.push({ at: this.hour, name: s.name, wind: s.variable ? 'Light and variable' : `${point(s.from)} ${Math.round(s.kmh)} km/h`, sky: s.sky[0].toUpperCase() + s.sky.slice(1) }) }
  /** Hours on the clock until the shift is over. */
  get remaining() { return this.length - this.time * CLOCK }
  /** Ends the shift. Nothing moves afterwards, and the report can be drawn up. */
  finish(how: 'complete' | 'strikes' | 'early', text: string) { if (this.over) return; this.end = how; this.over = text }
  get air() { const w = this.weather; return { from: w.from, kmh: w.kmh, gust: w.gust, surface: w.surface } }
  /** The wind an aircraft will meet: for an arrival, the forecast for when it lands. */
  airFor(p: Plane) { return p.kind === 'arr' && p.alt > 0 && p.rw ? this.weather.ahead(this.timeLeft(p)) : this.air }
  get flow() { return this.flowFor(this.air) }
  private flowFor(w: Air) { return chooseFlow(windEnds(this.ground.field.runways, w.from, w.kmh, w.surface, w.gust), this.hour, w.surface, Object.keys(this.ground.ends).filter((i) => this.shut(i) || this.soon(i))) }
  private pick<T>(l: T[]) { return l[Math.floor(this.rnd() * l.length)] }
  private say(text: string, bad = false) { this.log.push({ text, bad, t: this.time }); if (this.log.length > 30) this.log.shift(); this.onSound(bad ? 'warn' : 'call') }

  /* ---- traffic ---- */
  private make(airline: string, type: string, kind: 'arr' | 'dep'): Plane {
    const p = PERF[type], n = 100 + Math.floor(this.rnd() * 899), city = this.pick(citiesFor(airline, type)), far = bearing(city).km / 9000
    const tonnes = kind === 'arr' ? p.empty + (p.maxLand - p.empty) * (0.45 + this.rnd() * 0.55) : p.empty + (p.maxTake - p.empty) * clamp(0.45 + far * 0.4 + this.rnd() * 0.25, 0, 1)
    return { id: this.id++, airline, type, no: `${LIVERY[airline].name} ${n}`, tag: `${airline}${n}`, tonnes, kind, mode: 'gate', x: 0, y: 0, a: 0, alt: 0, v: 0, vs: 0, hdg: 0, rw: '', wps: [], sg: 1, aim: null, route: null, d: 0, stand: -1, city, from: side(bearing(city).deg), entry: bearing(city).deg, left: '', due: 0, late: 0, held: 0, luck: this.rnd(), luck2: this.rnd(), plan: null, roll: 0, exit: null, veer: 0, stop: false, go: false, hold: false, block: null, jam: 0, skip: 0, t: 0, around: 0, warnT: 0, tow: 0, want: '', wait: 0, tries: 0, warn: '', fuel: 1, gone: false, paid: false, urgent: '', by: 0, missed: false, ready: false, came: '', rate: 0 }
  }
  private clearOf(stand: Stand, type: string, self?: Plane) { const t = TYPES[type]; return this.planes.every((q) => q === self || q.stand < 0 || (() => { const s = this.ground.field.stands[q.stand], u = TYPES[q.type]; return Math.hypot(s.p[0] - stand.p[0], s.p[1] - stand.p[1]) > (t.span + u.span) / 2 - 1 })()) }
  /** At the start of a shift only aircraft based here are parked. Visitors come by landing. */
  private park() {
    this.ground.field.stands.forEach((s, i) => {
      const o = standOptions(s).filter(([a]) => BASED.has(a)); if (!o.length || this.rnd() < 0.42) return
      const [air, type] = this.pick(o); if (!this.clearOf(s, type)) return
      const p = this.make(air, type, 'dep'); this.settle(p, i); p.t = -this.rnd() * 400; this.planes.push(p)
    })
  }
  private settle(p: Plane, i: number) { const s = this.ground.field.stands[i]; p.stand = i; p.mode = 'gate'; p.x = s.p[0]; p.y = s.p[1]; p.hdg = p.a = ((s.h - 90) * Math.PI) / 180; p.v = p.alt = 0; p.route = null; p.t = 0 }
  private freeStand(p: Plane) {
    const f = this.ground.field.stands, ok = f.map((s, i) => i).filter((i) => this.ground.standNode[i] >= 0 && this.clearOf(f[i], p.type, p)), big = TYPES[p.type].span > 45
    const ramp = (i: number) => /Cargo|Military/.test(f[i].name), mine = (i: number) => standOptions(f[i]).some(([a, t]) => a === p.airline && t === p.type), exact = ok.filter(mine)
    if (exact.length) return this.pick(exact)
    const home = f.findIndex((_, i) => mine(i)), kind = home < 0 ? false : ramp(home), same = ok.filter((i) => ramp(i) === kind); ok.length = 0; ok.push(...same)
    const own = ok.filter((i) => standOptions(f[i]).some(([a]) => a === p.airline)), fit = own.filter((i) => standOptions(f[i]).some(([a, t]) => a === p.airline && (TYPES[t].span > 45) === big))
    const l = fit.length ? fit : own.length ? own : ok; return l.length ? this.pick(l) : -1
  }
  private fleets = new Map<string, string[]>()
  /** Types this airline brings, from the stands it uses. */
  private fleetOf(air: string) { let l = this.fleets.get(air); if (!l) { l = [...new Set(this.ground.field.stands.flatMap((s, i) => (this.ground.standNode[i] < 0 ? [] : standOptions(s).filter(([a]) => a === air).map(([, t]) => t))))]; this.fleets.set(air, l) } return l }
  private spawnArrival() {
    const air = drawAirline(this.rnd), type = this.pick(this.fleetOf(air)), p = this.make(air, type, 'arr'), b = bearing(p.city), deg = b.deg + (this.rnd() - 0.5) * 24, r = (deg * Math.PI) / 180, R = this.time < 12 ? 10000 + this.time * 1050 : 21500 + this.rnd() * 2000
    p.entry = (deg + 360) % 360; p.from = point(deg); p.x = Math.sin(r) * R; p.y = -Math.cos(r) * R
    if (this.planes.some((q) => q.alt > 0 && Math.hypot(q.x - p.x, q.y - p.y) < 5500)) return false
    p.a = p.hdg = Math.atan2(-p.y, -p.x); p.alt = this.time < 12 ? 1150 + this.time * 90 : 2100 + this.rnd() * 300; p.v = entrySpeed(p.type, p.tonnes); p.mode = 'inbound'
    // the runway should suit the wind when it lands, not the wind now, so a first guess at the way in gives the time
    p.rw = this.flow.arrivals[0]; this.route(p); const then = this.airFor(p); p.wps = []; if (this.grounded(p, then)) return false
    const f = this.flowFor(then), safe = (l: string[]) => l.filter((i) => this.outlookFor(p, i, then).risk === 0); p.rw = this.bestOf(p, safe(f.arrivals).length ? safe(f.arrivals) : safe(Object.keys(this.ground.ends).filter((i) => !this.shut(i) && !this.soon(i))).length ? safe(Object.keys(this.ground.ends).filter((i) => !this.shut(i) && !this.soon(i))) : f.arrivals); this.route(p)
    const x = this.rnd(), flight = b.km / 850 + 0.5; p.late = x < 0.18 ? -(4 + this.rnd() * 18) : x < 0.6 ? this.rnd() * 6 : 10 + this.rnd() * 65
    const eta = this.hour + this.timeLeft(p) * CLOCK; p.due = eta - p.late / 60; p.left = clockText(p.due - flight + (p.late > 10 ? p.late / 80 : 0) + p.city.tz)
    if (this.time > 100 && this.rnd() < 0.04 && !this.planes.some((q) => this.urgency(q))) this.emergency(p, this.rnd() < 0.6 ? 'medical' : 'fuel'); else this.say(`${p.no} inbound from ${p.city.name}, entering from the ${p.from}`)
    this.planes.push(p); return true
  }
  /** An emergency should land first. The time allowed covers its own way in and a little more, so waiting behind others or going around can cost it. */
  private emergency(p: Plane, what: 'medical' | 'fuel') { p.urgent = what; p.missed = false; p.by = this.time + this.timeLeft(p) + (what === 'fuel' ? 45 : 75); this.say(`${p.no}: ${what === 'fuel' ? 'low on fuel' : 'medical emergency'}, request priority landing`, true) }
  /** The emergency this aircraft still has in the air, with the seconds of play left to land it. */
  urgency(p: Plane) { return p.urgent && p.kind === 'arr' && p.alt > 0 ? { what: p.urgent === 'fuel' ? 'Low fuel' : 'Medical', left: p.missed ? 0 : Math.max(0, Math.ceil(p.by - this.time)) } : null }
  /** No runway would be reasonable for this aircraft in this wind, as for a small one in a storm: such flights are held back rather than sent to a likely accident. Wind the player sets is the player's choice. */
  private grounded(p: Plane, air: Air) { return this.weather.auto && Object.keys(this.ground.ends).every((i) => this.outlookFor(p, i, air).verdict === 'dangerous') }
  /** Shares arrivals between the open runways, favouring the shorter way in. */
  private bestOf(p: Plane, ids: string[]) { const open = ids.filter((i) => !this.shut(i) && !this.soon(i)); return (open.length ? open : ids).map((id) => { const q = { ...p, rw: id, wps: [] as Pt[] }; this.route(q as Plane); return { id, s: this.toGo(q as Plane) + this.planes.filter((o) => o.kind === 'arr' && o.alt > 0 && o.rw === id).length * 4200 + (PERF[p.type].maxLand > 150 && this.ground.ends[id].L < 2850 ? 3000 : 0) } }).sort((a, b) => a.s - b.s)[0].id }
  shut(id: string) { const k = this.ground.ends[id].k; return (this.closed[k] ?? 0) > this.time || this.works.some((w) => w.on && w.ks.includes(k)) }
  /** Closing before a newly assigned aircraft would get there. */
  soon(id: string) { const k = this.ground.ends[id].k; return this.works.some((w) => !w.on && w.ks.includes(k)) }

  /* ---- construction and snow clearing ---- */
  private runWorks() {
    const g = this.ground, winter = this.season === 'winter', ends = (ks: number[]) => ks.map((k) => `${g.field.runways[k].a.id}/${g.field.runways[k].b.id}`).join(' and ')
    if (this.plan !== 'off' && this.time > this.nextWorks) {
      const stage = this.time / 60 - (this.plan === 'early' ? 0 : 3), rwBusy = this.works.some((w) => w.kind === 'runway') || Object.values(this.closed).some((t) => t > this.time)
      if (!rwBusy) {
        const snow = this.weather.sky === 'snow', cross = !winter && stage > 7 && this.rnd() < 0.25, k = Math.floor(this.rnd() * 5), id = (n: string) => g.field.runways.findIndex((r) => r.a.id === n)
        const ks = cross ? [id('05'), id('15L')] : [k], long = winter ? (snow ? 55 : 90) + this.rnd() * 30 : 150 + this.rnd() * 110, wait = snow ? 40 : 60
        const job = snow ? 'snow clearing' : winter ? 'pavement repairs' : cross ? 'paving where the runways cross' : this.rnd() < 0.5 ? 'full rebuild' : 'paving'
        this.works.push({ id: this.id++, kind: 'runway', ks, nodes: [], name: `Runway${ks.length > 1 ? 's' : ''} ${ends(ks)}`, job, from: this.time + wait, until: this.time + wait + long, on: false })
        this.say(`Runway${ks.length > 1 ? 's' : ''} ${ends(ks)} will close in ${wait} seconds for ${job}`, true)
      }
      if (stage > 4 && !this.works.some((w) => w.kind === 'taxiway') && this.rnd() < 0.6) { const t = g.stretch(this.rnd); if (t) { this.works.push({ id: this.id++, kind: 'taxiway', ks: [], nodes: t.nodes, name: `Part of taxiway ${t.name}`, job: winter ? 'ice removal' : 'resurfacing', from: this.time + 30, until: this.time + 170 + this.rnd() * 90, on: false }); this.say(`Part of taxiway ${t.name} will close in 30 seconds`) } }
      this.nextWorks = this.time + Math.max(180, 260 - stage * 8)
    }
    for (const w of this.works) {
      if (!w.on && this.time >= w.from) {
        // crews wait for aircraft already committed, but not forever
        if (w.kind === 'runway' && this.time < w.from + 30 && w.ks.some((k) => this.busy(k))) continue
        if (w.kind === 'taxiway') {
          const no = new Set(w.nodes), pts = w.nodes.map((i) => g.nodes[i].p), near = this.planes.some((p) => p.mode === 'taxi' && pts.some((q) => Math.hypot(q[0] - p.x, q[1] - p.y) < 130)); if (near) continue
          w.nodes.forEach((i) => g.shut.add(i))
          const through = this.planes.filter((p) => p.mode === 'taxi' && p.route && p.route.ids.some((i) => no.has(i) && this.aheadOf(p, i)))
          if (!through.every((p) => p.d >= p.route!.push && this.reroute(p))) { w.nodes.forEach((i) => g.shut.delete(i)); w.from = this.time + 8; continue }
        }
        w.on = true; this.closures++; this.stats.works.push({ at: this.hour, name: w.name, job: w.job }); this.say(`${w.name} closed for ${w.job}`, w.kind === 'runway')
      }
      if (w.on && this.time >= w.until) { w.nodes.forEach((i) => g.shut.delete(i)); this.say(`${w.name} ${w.ks.length > 1 ? 'are' : 'is'} open again`); this.onSound('good') }
    }
    this.works = this.works.filter((w) => !w.on || this.time < w.until)
  }
  private aheadOf(p: Plane, node: number) { const n = this.ground.nodes[node].p, r = p.route!; for (let d = p.d; d < r.len; d += 20) { const q = this.ground.point(r, d).p; if (Math.hypot(q[0] - n[0], q[1] - n[1]) < 24) return true } return false }
  /** A new departure does not inherit penalties from the arrival before it. */
  private turnaround(p: Plane) { p.kind = 'dep'; p.paid = false; p.held = 0; p.around = 0; p.warn = ''; p.aim = null }
  /** A parked aircraft asks to leave. It stays at its gate until the player sends it to a runway. Visitors that landed go first come, first served, and more often the more of them wait; the rest are based here. */
  private startDeparture() {
    if (this.planes.filter((p) => p.ready).length > 3 + this.level * 0.5 || this.planes.filter((p) => p.kind === 'dep' && (p.mode === 'taxi' || p.mode === 'lined')).length > 5 + this.level * 0.6) return false
    const c = this.planes.filter((p) => p.mode === 'gate' && !p.ready && (p.t > 45 || p.t < 0) && this.ground.standNode[p.stand] >= 0 && !this.grounded(p, this.weather.ahead(TAXI))); if (!c.length) return false
    const guests = c.filter((p) => !BASED.has(p.airline)).sort((a, b) => b.t - a.t), home = this.planes.filter((p) => p.ready && BASED.has(p.airline)).length > (3 + this.level * 0.5) / 2 ? [] : c.filter((p) => BASED.has(p.airline))
    // aircraft based here fill at most about half the places, so visitors always get their turn
    if (!guests.length && !home.length) return false
    const p = guests.length && (!home.length || this.rnd() < 0.6 + guests.length * 0.06) ? guests[0] : this.pick(home)
    this.turnaround(p); p.ready = true; this.say(`${p.no} to ${p.city.name}, ready at the gate`); return true
  }
  /** The runway end a departure would most sensibly use now. Only a suggestion: any open end is allowed. */
  suggest(p: Plane) {
    // the wind it will take off in, after the taxi
    const then = this.weather.ahead(TAXI), f = this.flowFor(then), calm = (l: string[]) => l.filter((i) => this.outlookFor(p, i, then).risk === 0), dep = f.departures.filter((i) => !this.shut(i)), ids = calm(dep).length ? calm(dep) : calm(Object.keys(this.ground.ends).filter((i) => !this.shut(i) && !this.soon(i))).slice(0, 2), all = ids.length ? ids : f.departures
    // not head-on to traffic already using the other end
    const facing = (id: string) => this.planes.some((q) => q !== p && q.rw && q.rw !== id && q.mode !== 'gate' && q.mode !== 'climb' && !(q.kind === 'arr' && q.mode === 'taxi') && this.ground.ends[q.rw].k === this.ground.ends[id].k), free = all.filter((i) => !facing(i)), l = free.length ? free : all
    return l[p.id % l.length]
  }
  /** Taxiway stretches other aircraft are about to use, so new routes avoid meeting them head-on. */
  private traffic(me: Plane) { const o = new Set<string>(); for (const q of this.planes) if (q !== me && q.mode === 'taxi' && q.route) { const l = q.route.ids; for (let i = 1; i < l.length; i++) { const n = this.ground.nodes[l[i]].p; if ((n[0] - q.x) * Math.cos(q.a) + (n[1] - q.y) * Math.sin(q.a) > -40 || i > l.length / 2) o.add(`${l[i - 1]}>${l[i]}`) } } return o }
  private nodeAhead(p: Plane, shut?: Set<number>) { const g = this.ground, ux = Math.cos(p.a), uy = Math.sin(p.a); return g.nodeNear([p.x + ux * 60, p.y + uy * 60], (i) => { const n = g.nodes[i], dx = n.p[0] - p.x, dy = n.p[1] - p.y, d = Math.hypot(dx, dy); return g.main.has(i) && !n.gate && !shut?.has(i) && (d < 12 || dx * ux + dy * uy > 0.6 * d) }) }
  /** Finds another way round whatever is in the way. */
  reroute(p: Plane) {
    if (p.mode !== 'taxi' || !p.route || p.d < p.route.push) return false
    const g = this.ground, shut = new Set<number>()
    for (const q of this.planes) if (q !== p && q.mode === 'taxi' && Math.hypot(q.x - p.x, q.y - p.y) < 900) g.nodes.forEach((n, i) => { if (Math.hypot(n.p[0] - q.x, n.p[1] - q.y) < 85) shut.add(i) })
    const from = this.nodeAhead(p, shut); if (from < 0) return false
    const back = g.nodeNear([p.x - Math.cos(p.a) * 60, p.y - Math.sin(p.a) * 60], (i) => i !== from); shut.add(back); shut.delete(from)
    let r: Route | null = null
    if (p.kind === 'dep') r = g.toRunway([p.x, p.y], from, g.ends[p.rw], false, this.traffic(p), shut)
    else { const ids = g.find(from, g.standNode[p.stand], this.traffic(p), shut); if (ids) r = g.build([p.x, p.y], ids, [g.field.stands[p.stand].p]) }
    if (!r || r.len > (p.route.len - p.d) + 5200) return false
    p.route = r; p.d = 0; p.hold = false; p.jam = 0; return true
  }
  private dispatch(p: Plane, id: string, leaving: boolean) {
    const g = this.ground, e = g.ends[id]; let r: Route | null
    if (leaving) { const s = g.field.stands[p.stand]; r = g.toRunway(s.p, g.standNode[p.stand], e, true, this.traffic(p)) }
    else { const n = this.nodeAhead(p); r = n < 0 ? null : g.toRunway([p.x, p.y], n, e, false, this.traffic(p)) }
    if (!r) return false
    p.route = r; p.d = 0; p.rw = id; p.mode = 'taxi'; p.stop = p.go = p.hold = false; p.want = ''; p.wait = p.jam = 0; if (leaving) { p.stand = -1; p.ready = false } return true
  }

  /* ---- approach planning ---- */
  rel(x: number, y: number, e: End) { const dx = x - e.t[0], dy = y - e.t[1]; return { s: -(dx * e.u[0] + dy * e.u[1]), o: -dx * e.u[1] + dy * e.u[0] } }
  private at(e: End, s: number, o: number): Pt { return [e.t[0] - e.u[0] * s - e.u[1] * o, e.t[1] - e.u[1] * s + e.u[0] * o] }
  /** Straight in when already lined up; otherwise downwind, base and final on the side the aircraft is coming from. */
  route(p: Plane) {
    const c = agility(p.type).circuit, far = FINAL * c, wide = WIDE * c
    const e = this.ground.ends[p.rw], { s, o } = this.rel(p.x, p.y, e); p.wps = p.aim ? [p.aim] : []
    if (s > far + 1200 && Math.abs(o) < (s - far) * 1.3) { p.wps.push(this.at(e, far + 1500, 0)); return }
    const h = wrap(p.a - e.phi); p.sg = Math.abs(o) > 500 ? Math.sign(o) : h > 0 ? 1 : -1
    if (s < far - 500) p.wps.push(this.at(e, clamp(s + 1800, -e.L * 0.6, far - 1500), p.sg * wide))
    p.wps.push(this.at(e, far + 700, p.sg * wide), this.at(e, far + 1500, p.sg * 900 * c))
  }
  /** Track miles left to the touchdown point, which sets the target height. */
  toGo(p: Plane) { const e = this.ground.ends[p.rw]; let x = p.x, y = p.y, d = 0; for (const w of p.wps) { d += Math.hypot(w[0] - x, w[1] - y); x = w[0]; y = w[1] } return d + Math.hypot(x - e.t[0], y - e.t[1]) + TOUCHDOWN }
  outlookFor(p: Plane, id: string, air: Air = this.airFor(p)): Outlook { const e = this.ground.ends[id], land = p.kind === 'arr'; return outlook(land ? 'land' : 'take', p.type, p.tonnes, e.heading, land ? e.L - e.displaced : e.L - 60, air) }

  /* ---- orders ---- */
  /** Lined up with another aircraft lined up at the opposite end. Neither can go until one of them is sent elsewhere. */
  facing(p: Plane) { return p.mode === 'lined' ? this.planes.find((q) => q !== p && q.mode === 'lined' && q.rw !== p.rw && this.ground.ends[q.rw].k === this.ground.ends[p.rw].k) : undefined }
  /** A lined-up aircraft can still be sent to another runway until it is cleared for takeoff. */
  canLeave(p: Plane) { return p.mode === 'lined' && (!p.go || this.shut(p.rw)) }
  assign(p: Plane, id: string) {
    if (p.kind === 'arr') {
      if (!['inbound', 'final', 'around'].includes(p.mode)) return
      const e = this.ground.ends[id], r = this.rel(p.x, p.y, e), same = p.mode === 'final' && Math.abs(wrap(p.a - e.phi)) < 0.35 && Math.abs(r.o) < 900 && r.s > 2600
      p.rw = id; p.aim = null; if (!same) { p.mode = 'inbound'; this.route(p) }
      const o = this.outlookFor(p, id); this.say(`${p.no}, ${same ? 'change to' : 'cleared approach'} runway ${id}${o.head < -5 ? `, tailwind ${Math.round(-o.head)}` : o.cross > 25 ? `, crosswind ${Math.round(o.cross)}` : ''}`)
    } else if (p.mode === 'gate') { this.turnaround(p); this.say(this.dispatch(p, id, true) ? `${p.no}, push back, taxi to runway ${id}` : `${p.no}: no way to runway ${id} just now`) }
    else if (this.canLeave(p) && id !== p.rw) { if (this.dispatch(p, id, false)) this.say(`${p.no}, leave the runway, taxi to ${id}`) }
    else if (p.mode === 'taxi' && p.route && p.d < p.route.push) { p.want = id === p.rw ? '' : id; this.say(`${p.no}, after pushback taxi to runway ${id}`) }
    else if (p.mode === 'taxi' && !p.stop) { if (id === p.rw) return; if (this.dispatch(p, id, false)) this.say(`${p.no}, taxi to runway ${id}`) }
  }
  /** Sends an airborne aircraft to a point in the sky before it rejoins the circuit. */
  vector(p: Plane, to: Pt) { if (p.kind !== 'arr' || !['inbound', 'final', 'around'].includes(p.mode)) return; const was = p.mode; if (was === 'final') { p.around++; this.stats.around++; this.score -= 10 } p.mode = 'inbound'; p.aim = to; this.route(p); this.say(`${p.no}, ${was === 'final' ? 'break off, ' : ''}fly heading ${String(compass(Math.atan2(to[1] - p.y, to[0] - p.x))).padStart(3, '0')}`) }
  goAround(p: Plane, why = '') {
    if (!this.canBreakOff(p)) return
    this.stats.around++
    // before final there is nothing to climb away from, so it flies past the far end on its own side and joins again
    if (p.mode === 'inbound') { const e = this.ground.ends[p.rw], o = this.rel(p.x, p.y, e).o < 0 ? -2500 : 2500; let s = -e.L - 2500, a = this.at(e, s, o); if (Math.hypot(a[0] - p.x, a[1] - p.y) < 6000) a = this.at(e, (s -= 7000), o); p.mode = 'around'; p.aim = a; p.wps = []; this.say(`${p.no}, go around, join again for runway ${p.rw}`); return }
    p.mode = 'around'; p.around++; p.aim = null; p.wps = []; this.score -= 15; this.say(`${p.no} going around${why}`, !!why)
  }
  /** Any arrival still in the air can be told to go around, unless it is already doing so. */
  canBreakOff(p: Plane) { return p.kind === 'arr' && p.alt > 0 && (p.mode === 'final' || p.mode === 'inbound') }
  /** Anything in the air can be told to fly faster or slower, until the last stretch before landing, where every aircraft returns to its normal landing speed. */
  canPace(p: Plane) { return p.alt > 0 && (p.mode === 'inbound' || p.mode === 'around' || p.mode === 'climb' || (p.mode === 'final' && this.rel(p.x, p.y, this.ground.ends[p.rw]).s > SETTLE)) }
  private hurry(p: Plane) { return !this.canPace(p) || !p.rate ? 1 : p.rate > 0 ? 1.25 : 0.82 }
  /** Speed orders open to an aircraft in the air. */
  paces(p: Plane) { return !this.canPace(p) ? [] : [...(p.rate > -1 ? [{ id: 'slow', label: p.rate > 0 ? 'Normal speed' : 'Slower' }] : []), ...(p.rate < 1 ? [{ id: 'fast', label: p.rate < 0 ? 'Normal speed' : 'Faster' }] : [])] }
  /** Compass point a steered departure is flying toward. */
  heading(p: Plane) { return p.aim ? point(compass(Math.atan2(p.aim[1] - p.y, p.aim[0] - p.x))) : '' }
  /** A departure that is rolling or flying can be told which way to leave. It never comes back to land. */
  canSteer(p: Plane) { return p.kind === 'dep' && ((p.mode === 'takeoff' && !p.stop) || p.mode === 'climb') }
  /** Sends a departure off in the direction of this point, and on in a straight line. During the takeoff roll the turn waits until it is safely up. */
  steer(p: Plane, to: Pt) {
    const dx = to[0] - p.x, dy = to[1] - p.y, d = Math.hypot(dx, dy); if (!this.canSteer(p) || d < 1) return
    p.aim = [p.x + (dx / d) * 90000, p.y + (dy / d) * 90000]; this.say(`${p.no}, ${p.mode === 'takeoff' ? 'after takeoff ' : ''}fly heading ${String(compass(Math.atan2(dy, dx))).padStart(3, '0')}`)
  }
  toGate(p: Plane, stand: number) { if (p.kind !== 'arr' || p.mode !== 'taxi' || !this.clearOf(this.ground.field.stands[stand], p.type, p) || this.ground.standNode[stand] < 0) return false; const g = this.ground, n = this.nodeAhead(p), ids = n < 0 ? null : g.find(n, g.standNode[stand], this.traffic(p)); if (!ids) return false; p.stand = stand; p.route = g.build([p.x, p.y], ids, [g.field.stands[stand].p]); p.d = 0; this.say(`${p.no}, taxi to ${g.field.stands[stand].name}`); return true }
  nextHold(p: Plane) { return p.route?.holds.find((h) => !h.clear && h.d > p.d - 6) }
  /** Orders available right now, for the buttons on the flight card. */
  orders(p: Plane): { id: string; label: string; main?: boolean }[] {
    if (this.canBreakOff(p) || this.canPace(p)) return [...this.paces(p), ...(this.canBreakOff(p) ? [{ id: 'around', label: 'Go around' }] : [])]
    const shut = p.rw && this.shut(p.rw)
    if (p.mode === 'lined') return shut || p.go ? [] : [{ id: 'go', label: 'Take off', main: true }]
    if (p.mode === 'takeoff' && p.v < p.plan!.vRef * 0.75) return [{ id: 'abort', label: 'Abort takeoff' }]
    if (p.mode === 'taxi') { const h = this.nextHold(p), o = []; if (h && h.d - p.d < 160) o.push(...(h.line ? shut ? [] : p.go ? [] : [{ id: 'go', label: 'Take off', main: true }] : [{ id: 'cross', label: 'Cross now' }])); else if (p.kind === 'dep' && !p.route!.holds.some((q) => q.line && !q.clear) && !p.go && !shut) o.push({ id: 'go', label: 'Take off', main: true }); o.push({ id: 'hold', label: p.hold ? 'Continue' : 'Hold position' }); if (p.warn || p.hold || p.block) o.push({ id: 'way', label: 'Find another route' }); return o }
    return []
  }
  order(p: Plane, id: string) {
    const h = this.nextHold(p)
    if (id === 'around') this.goAround(p)
    if ((id === 'fast' || id === 'slow') && this.canPace(p)) { p.rate = clamp(p.rate + (id === 'fast' ? 1 : -1), -1, 1); this.say(`${p.no}, ${p.rate > 0 ? 'speed up' : p.rate < 0 ? 'slow down' : 'resume normal speed'}`) }
    if (id === 'send' && p.mode === 'gate') this.assign(p, this.suggest(p))
    if (id === 'hold') { p.hold = !p.hold; this.say(`${p.no}, ${p.hold ? 'hold position' : 'continue'}`) }
    if (id === 'way') this.say(this.reroute(p) ? `${p.no}, taxi by another route` : `${p.no}: no other way from here`)
    if (id === 'cross' && h && !h.line) { h.clear = true; this.say(`${p.no}, cross runway`) }
    if (id === 'go' && !this.shut(p.rw) && (p.mode === 'lined' || p.mode === 'taxi')) { p.go = true; this.say(`${p.no}, cleared for takeoff runway ${p.rw}`) }
    if (id === 'abort' && p.mode === 'takeoff') { p.stop = true; this.stats.aborts++; this.say(`${p.no}, abort, abort`, true) }
  }

  /** Small aircraft are slower than big ones, in the air and on the ground. */
  private pace(p: Plane) { return clamp(PERF[p.type].vref / 74, 0.58, 1.06) }

  /** How fast time runs for this aircraft: slower in the air, blending back to full on the runway so nothing jumps at touchdown or lift-off. */
  tempo(p: Plane, v = p.v) { if (['inbound', 'final', 'around', 'climb'].includes(p.mode)) return AIR; if ((p.mode !== 'takeoff' && p.mode !== 'rollout') || !p.plan) return 1; return 1 - (1 - AIR) * clamp((v - 14) / (p.plan.vRef * 0.75 - 14), 0, 1) }
  /** Real seconds until an arrival touches down if nothing delays it. */
  private timeLeft(p: Plane) { const D = this.toGo(p); return (Math.max(0, D - 9000) / entrySpeed(p.type, p.tonnes) + Math.min(D, 9000) / (refSpeed(p.type, p.tonnes) + 4)) / this.hurry(p) / MOTION / AIR }

  /* ---- movement ---- */
  private fly(p: Plane, want: number, dt: number, bank = agility(p.type).bank) {
    const w = this.weather, b = (w.from * Math.PI) / 180, ws = w.kmh / 3.6, wx = -Math.sin(b) * ws, wy = Math.cos(b) * ws, rate = (G * Math.tan((bank * Math.PI) / 180)) / Math.max(40, p.v)
    p.a = wrap(p.a + clamp(wrap(want - p.a), -rate * dt, rate * dt))
    const ux = Math.cos(p.a), uy = Math.sin(p.a), cross = -wx * uy + wy * ux, crab = Math.asin(clamp(-cross / p.v, -0.6, 0.6)), gs = p.v * Math.cos(crab) + wx * ux + wy * uy
    p.hdg = p.a + crab; p.x += ux * gs * dt; p.y += uy * gs * dt; p.roll = gs
  }
  private height(p: Plane, target: number, dt: number) { const up = PERF[p.type].climb * 0.85, want = clamp((target - p.alt) / 6, -11.5, up); p.vs = near(p.vs, want, 3 * dt); p.alt = Math.max(0, p.alt + p.vs * dt) }
  private strike(p: Plane, text: string) { this.strikes++; this.stats.strikes.push({ at: this.hour, text }); this.score -= 100; this.say(text, true); this.onSound('crash'); this.pops.push({ x: p.x, y: p.y, t: 0, text: 'Strike', bad: true }); if (this.strikes >= 3) this.finish('strikes', text) }
  private award(p: Plane, o: Outlook) {
    const land = p.kind === 'arr', late = Math.max(0, p.late), cost = Math.max(0, -o.head) * 1.6 + Math.max(0, o.cross - o.crossLimit * 0.4) * 1.3 + p.around * 15 + (land ? Math.min(25, late * 0.25) : 0) + Math.min(35, p.held * 0.35)
    const s = this.stats, base = Math.round(clamp(100 + clamp(o.head, 0, 40) * 0.4 - cost, 5, 120)), side = land ? 'arr' : 'dep', wait = p.held * CLOCK * 60; s.earned += base
    for (const c of [(s.hours[Math.floor(this.time * CLOCK)] ??= { arr: 0, dep: 0 }), (s.airlines[p.airline] ??= { arr: 0, dep: 0 })]) c[side]++
    if (land) { s.late += late; if (late < 15) s.onTime++; if (p.urgent && !p.missed) { s.urgent++; this.say(`${p.no} landed in time, emergency crews are with them`) } } else { s.wait += wait; s.waitMost = Math.max(s.waitMost, wait) }
    const pts = base + (land && p.urgent && !p.missed ? 100 : 0); this.score += pts; land ? this.landed++ : this.departed++; const t = (this.tally[p.rw] ??= { arr: 0, dep: 0 }); land ? t.arr++ : t.dep++; this.pops.push({ x: p.x, y: p.y, t: 0, text: `+${pts}`, bad: false }); this.onSound('good')
  }
  private touchdown(p: Plane) { p.rate = 0;
    const e = this.ground.ends[p.rw], o = (p.plan = this.outlookFor(p, p.rw)); p.mode = 'rollout'; p.alt = p.vs = 0; p.a = e.phi; p.v = Math.max(15, o.vRef - o.head / 3.6); p.t = 0
    if (this.shut(p.rw)) { this.strike(p, `${p.no} landed on closed runway ${p.rw}`); if (this.works.some((w) => w.on && w.ks.includes(e.k))) { p.mode = 'off'; p.t = 0; return } }
    p.veer = p.luck2 < o.veer ? (this.rel(p.x, p.y, e).o >= 0 ? 1 : -1) : 0; p.stop = overruns(o, p.luck)
    const s0 = this.ground.along(e, [p.x, p.y]), roll = actualNeed(o, p.luck) - TOUCHDOWN - (p.v * p.v - 144) / 1e9
    const list = this.ground.exits(e).filter((x) => x.s > s0 + roll * 0.97 && x.s > s0 + 250), free = list.find((x) => !this.planes.some((q) => q !== p && q.mode === 'taxi' && Math.hypot(q.x - this.ground.nodes[x.i].p[0], q.y - this.ground.nodes[x.i].p[1]) < 120))
    p.exit = p.stop || p.veer ? null : free ?? list[0] ?? this.ground.exits(e).slice(-1)[0]
  }
  private runwayMove(p: Plane, dt: number) { p.x += Math.cos(p.a) * p.v * dt; p.y += Math.sin(p.a) * p.v * dt }
  /** Slow aircraft on a runway stop for anyone just ahead. */
  private inFront(p: Plane) { const e = this.ground.ends[p.rw], s = this.ground.along(e, [p.x, p.y]); return this.planes.some((q) => { if (q === p || q.alt > 5 || q.mode === 'gate') return false; const d = this.ground.along(e, [q.x, q.y]) - s; return d > 0 && d < 55 + (TYPES[p.type].len + TYPES[q.type].len) / 2 && Math.abs(this.rel(q.x, q.y, e).o) < 38 }) }
  private offEnd(p: Plane, how: string) { p.mode = 'off'; p.t = 0; const k = this.ground.ends[p.rw].k; this.closed[k] = this.time + 40; this.strike(p, `${p.no} ${how} runway ${p.rw}`) }
  private move(p: Plane, dt: number) {
    const e = this.ground.ends[p.rw]
    switch (p.mode) {
      case 'gate': p.t += dt / MOTION; break
      case 'inbound': {
        const D = this.toGo(p), ref = refSpeed(p.type, p.tonnes); let w = p.wps[0]
        const { s, o } = this.rel(p.x, p.y, e)
        if (w) { const d = Math.hypot(w[0] - p.x, w[1] - p.y), nx = p.wps[1] ?? e.t, turn = Math.abs(wrap(Math.atan2(nx[1] - w[1], nx[0] - w[0]) - p.a)), R = (p.v * p.v) / (G * Math.tan((agility(p.type).bank * Math.PI) / 180)), lead = clamp(R * Math.tan(Math.min(turn, 2.2) / 2), 250, 2300); if (d < lead || (d < R * 2.1 && Math.abs(wrap(Math.atan2(w[1] - p.y, w[0] - p.x) - p.a)) > 1.6)) { if (w === p.aim) { p.aim = null; this.route(p) } else p.wps.shift(); w = p.wps[0] } }
        if (!p.aim && p.wps.length <= 1 && s > 2500 && s < FINAL + 5000 && Math.abs(o) < 1900 * agility(p.type).circuit && Math.abs(wrap(p.a - e.phi)) < 1.9) { p.mode = 'final'; p.wps = []; break }
        if (!w) { this.route(p); w = p.wps[0] }
        p.v = near(p.v, (D > 9000 ? entrySpeed(p.type, p.tonnes) : ref + 3) * this.hurry(p), 0.9 * dt); this.fly(p, Math.atan2(w[1] - p.y, w[0] - p.x), dt)
        // descend with track distance, level off at circuit height until base, climb again if sent further away
        this.height(p, D > 13500 ? clamp((D - 13500) * 0.075 + PATTERN, PATTERN, 2400) : clamp(D * 0.0555 + 40, 300, PATTERN), dt); break
      }
      case 'final': {
        const { s, o } = this.rel(p.x, p.y, e), ref = refSpeed(p.type, p.tonnes), look = clamp(s * 0.45, 700, 2200), q = this.at(e, s - look, 0)
        p.v = near(p.v, (ref + (s > 4500 ? 8 : 2)) * this.hurry(p), 1 * dt); this.fly(p, Math.atan2(q[1] - p.y, q[0] - p.x), dt, agility(p.type).bank + 3)
        const slope = Math.max(0, (s + e.displaced * 0 + TOUCHDOWN) * 0.0524); this.height(p, slope, dt); if (s < 700) p.alt = Math.min(p.alt, slope + 4)
        if (s < 1300 && s > 200 && (Math.abs(o) > 70 || p.alt > slope + 75)) { this.goAround(p, p.alt > slope + 75 ? ', too high' : ', not lined up'); break }
        if (s <= -TOUCHDOWN + e.displaced * 0 || (s < 0 && p.alt < 0.6)) this.touchdown(p); break
      }
      case 'around': { if (p.aim) { p.v = near(p.v, entrySpeed(p.type, p.tonnes) * this.hurry(p), 1.2 * dt); this.fly(p, Math.atan2(p.aim[1] - p.y, p.aim[0] - p.x), dt); this.height(p, PATTERN, dt); if (Math.hypot(p.aim[0] - p.x, p.aim[1] - p.y) < 3000) { p.aim = null; p.mode = 'inbound'; this.route(p) } break } p.v = near(p.v, entrySpeed(p.type, p.tonnes) * this.hurry(p), 1.2 * dt); this.fly(p, e.phi, dt); this.height(p, PATTERN, dt); if (p.alt > agility(p.type).turnAt && this.rel(p.x, p.y, e).s < -e.L * (agility(p.type).circuit < 0.8 ? 0.45 : 0.8)) { p.mode = 'inbound'; this.route(p) } break }
      case 'rollout': {
        const s = this.ground.along(e, [p.x, p.y]), o = p.plan!; p.t += dt
        if (p.veer) { p.v = Math.max(0, p.v - 2.2 * dt); p.a = wrap(p.a + p.veer * 0.018 * dt); this.runwayMove(p, dt); p.hdg = p.a + p.veer * 0.25; if (Math.abs(this.rel(p.x, p.y, e).o) > 48 || p.v < 8) this.offEnd(p, 'was blown off the side of'); break }
        if (p.stop) { p.v = Math.max(18, p.v - o.brake * 0.86 * dt); this.runwayMove(p, dt); if (s > e.L + 90) this.offEnd(p, 'ran off the end of'); break }
        if (!p.exit) { const l = this.ground.exits(e).filter((x) => x.s > s + 40); p.exit = l[0] ?? this.ground.exits(e).slice(-1)[0]; break }
        if (p.v < 22 && this.inFront(p)) { p.v = Math.max(0, p.v - o.brake * 1.2 * dt); this.runwayMove(p, dt); break }
        if (p.v < 40 && this.blocked(p, p.exit.i)) { const l = this.ground.exits(e).filter((x) => x.s > s + 90 && x.s > p.exit!.s + 5 && !this.blocked(p, x.i)); if (l[0]) p.exit = l[0]; else if (p.exit.s - s < 130) { p.v = Math.max(0, p.v - 2.4 * dt); this.runwayMove(p, dt); p.t = 1; break } }
        const left = p.exit.s - s, need = (p.v * p.v - 144) / (2 * Math.max(20, left - 12)); p.v = p.v > 13 ? Math.max(12, p.v - Math.max(need, p.v > 45 ? 0.6 : 0) * dt) : 12; this.runwayMove(p, dt); p.hdg = p.a
        if (left < 14) {
          this.award(p, o); p.stand = this.freeStand(p); const g = this.ground, dest = p.stand >= 0 ? g.standNode[p.stand] : -1, ids = dest >= 0 ? g.find(p.exit.i, dest, this.traffic(p)) : null
          if (!ids) { p.gone = true; p.stand = -1; this.say(`${p.no} parked on the remote apron`); break }
          p.route = g.build([p.x, p.y], ids, [g.field.stands[p.stand].p]); p.d = 0; p.mode = 'taxi'
        } break
      }
      case 'taxi': this.taxi(p, dt); break
      case 'lined': { p.v = 0; const t = wrap(e.phi - p.hdg); p.hdg = p.a = wrap(p.hdg + clamp(t, -0.25 * dt, 0.25 * dt)); p.held += dt / MOTION
        // cleared, but someone is still rolling just ahead: go once they are off the ground or far enough, and look again if they stopped
        if (p.go && this.rollingAhead(p)) { p.wait = 1; break }
        if (p.go && p.wait) { p.wait = 0; if (this.closeAhead(p)) { p.go = false; this.say(`${p.no}, holding on runway ${p.rw}, traffic ahead`); break } }
        if (p.go && Math.abs(t) < 0.02) { p.mode = 'takeoff'; p.a = p.hdg = e.phi; p.plan = this.outlookFor(p, p.rw); p.stop = false; p.wait = 0; p.veer = p.luck2 < p.plan.veer ? (this.rnd() < 0.5 ? 1 : -1) : 0; p.t = 0; if (this.shut(p.rw)) this.strike(p, `${p.no} started its takeoff on closed runway ${p.rw}`) } break }
      case 'takeoff': {
        const o = p.plan!, s = this.ground.along(e, [p.x, p.y]), lift = liftSpeed(p.type, p.tonnes) - o.head / 3.6, have = o.have
        // aborted, and even the last exit has no way off yet: stay put and keep asking
        if (p.stop && p.wait > 0) { p.v = 0; if ((p.wait -= dt) <= 0 && !this.dispatch(p, p.rw, false)) p.wait = 5; break }
        // stopped facing a taxiing aircraft that is waiting for this one: taxi clear, so the queue rules can sort them out
        if (p.stop && p.v === 0 && this.planes.some((q) => q.mode === 'taxi' && this.waitsFor(q) === p) && this.inFront(p) && this.dispatch(p, p.rw, false)) break
        if (p.stop && p.v < 26 && this.inFront(p)) { p.v = Math.max(0, p.v - o.brake * 1.3 * dt); this.runwayMove(p, dt); break }
        if (p.stop) { p.v = p.v < 12 ? Math.min(12, p.v + dt) : Math.max(12, p.v - o.brake * dt); this.runwayMove(p, dt); if (s > e.L + 90) { this.offEnd(p, 'ran off the end of'); break } if (p.v <= 12.1 && p.v > 1) { const l = this.ground.exits(e).filter((q) => q.s > s + 30), x = l.find((q) => !this.blocked(p, q.i)); if (!x && l[0]?.s - s < 140) p.v = 0; if (x) { p.exit = x; if (x.s - s < 60 && !this.dispatch(p, p.rw, false) && !l.some((q) => q.s > x.s + 5 && !this.blocked(p, q.i))) { p.v = 0; p.wait = 5 } } } break }
        p.v += (o.accel / (0.93 + 0.14 * p.luck)) * dt; if (p.veer && p.v > lift * 0.6) p.a = wrap(p.a + p.veer * 0.02 * dt); this.runwayMove(p, dt); p.hdg = p.a
        if (p.veer && Math.abs(this.rel(p.x, p.y, e).o) > 45) { this.offEnd(p, 'was blown off the side of'); break }
        if (p.v >= lift && !p.veer) { p.mode = 'climb'; p.v = liftSpeed(p.type, p.tonnes) } else if (s > e.L + 90 || (s > have + 120 && p.v < lift)) this.offEnd(p, 'could not get airborne and ran off'); break
      }
      case 'climb': { p.v = near(p.v, (p.alt > 900 ? 132 : 98) * this.pace(p) * this.hurry(p), 1.1 * dt); p.vs = near(p.vs, PERF[p.type].climb, 3 * dt); p.alt += p.vs * dt; const b = bearing(p.city).deg, out = ((b - 90) * Math.PI) / 180; this.fly(p, p.aim ? (p.alt > Math.min(150, agility(p.type).turnAt) ? Math.atan2(p.aim[1] - p.y, p.aim[0] - p.x) : e.phi) : p.alt > agility(p.type).turnAt ? out : e.phi, dt); if (!p.paid && p.alt > 350) { p.paid = true; this.award(p, p.plan!) } if (Math.hypot(p.x, p.y) > RADAR - 1500) p.gone = true; break }
      case 'off': p.t += dt / MOTION; p.v = Math.max(0, p.v - 5 * dt); this.runwayMove(p, dt); if (p.t > 14) p.gone = true; break
    }
  }
  private blocked(me: Plane, node: number) { const n = this.ground.nodes[node].p; return this.planes.some((q) => q !== me && q.mode === 'taxi' && q.v < 6 && Math.hypot(q.x - n[0], q.y - n[1]) < 95 + TYPES[me.type].len * 0.3) }
  /** Room to get fully clear on the far side before entering a runway. */
private room(p: Plane, h: { d: number }): Plane | null { const r = p.route!; for (let d = h.d + 150; d < Math.min(r.len, h.d + 270); d += 20) { const n = this.ground.point(r, d).p, q = this.planes.find((z) => z !== p && z.mode === 'taxi' && z.v < 4 && Math.hypot(z.x - n[0], z.y - n[1]) < 34); if (q) return q } return null }
  /** Who a stopped aircraft is waiting for: the one in its way, or one stopped on or only just across the runway it is holding short of. */
  private waitsFor(p: Plane): Plane | null {
    if (p.mode === 'lined') { const k = this.ground.ends[p.rw].k; return p.go ? null : this.blocker(p.rw, p) ?? this.planes.find((q) => q !== p && this.midCrossing(q, k)) ?? null }
    if (p.block || p.mode !== 'taxi' || p.hold || p.v > 0.5) return p.block
    const h = this.nextHold(p); if (!h || h.clear || h.d - p.d > TYPES[p.type].len * 0.3 + 20) return null
    return this.planes.find((q) => q !== p && (q.mode === 'taxi' || q.mode === 'lined' || (q.mode === 'takeoff' && q.stop)) && q.v < 0.5 && (this.fouls(q, h.k, p) || this.midCrossing(q, h.k))) ?? null
  }
  /** True when a queue has closed on itself and nobody in it can move. */
  private knot(p: Plane) { let q = this.waitsFor(p); for (let n = 0; q && n < 30; n++) { if (q === p) return true; if (q.hold || q.v > 1) return false; q = this.waitsFor(q) } return false }
  /** A taxiing aircraft has been let across and is not clear yet. */
  crossing(id: string, me?: Plane) { const k = this.ground.ends[id].k; return this.planes.some((q) => q !== me && this.midCrossing(q, k)) }
  private midCrossing(q: Plane, k: number) { return q.mode === 'taxi' && q.route!.holds.some((h) => h.k === k && h.clear && !h.line && q.d < h.d + 175 && (q.d > h.d + 12 || (q.v > 1 && q.d > h.d - 95))) }
  /** Sitting on or crawling along a runway, including after an aborted takeoff. */
  private inTheWay(q: Plane) { return ['taxi', 'lined', 'rollout', 'off'].includes(q.mode) || (q.mode === 'takeoff' && q.stop) }
  /** Near enough to a runway's centreline for `p` to hit it when passing: farther out for a pair of big aircraft than for small ones. */
  private fouls(q: Plane, k: number, p?: Plane, least = 34, extra = 5) { if (k in this.ground.near([q.x, q.y], least, extra)) return true; if (!p || !(k in this.ground.near([q.x, q.y], 95, extra))) return false; const r = this.ground.field.runways[k], L = Math.hypot(r.b.p[0] - r.a.p[0], r.b.p[1] - r.a.p[1]); return offLine(q, r.a.p[0], r.a.p[1], (r.b.p[0] - r.a.p[0]) / L, (r.b.p[1] - r.a.p[1]) / L) < TYPES[p.type].span / 2 + 4 }
  /** Someone is on this runway who is not moving out of the way at speed. */
  /** Someone is in the way on the ground. Once `me` is lined up, only traffic farther along matters. */
  occupied(id: string, me?: Plane) { return !!this.blocker(id, me) }
  /** Someone lined up, or cleared and rolling on, whom this aircraft would touch on its way across: it waits until they have left. */
  private liningUp(p: Plane, h: { d: number; k: number }) {
    const r = p.route!
    return this.planes.some((q) => {
      if (q === p || !q.rw || q.kind !== 'dep' || this.ground.ends[q.rw].k !== h.k || !(q.mode === 'lined' || (q.mode === 'taxi' && q.route!.holds.some((o) => o.line && o.clear && q.d > o.d - 40)))) return false
      const n = q.route ? this.ground.point(q.route, q.route.len).p : [q.x, q.y], there = { type: q.type, x: n[0], y: n[1], hdg: this.ground.ends[q.rw].phi }
      for (let d = h.d; d < Math.min(r.len, h.d + 190); d += 8) { const m = this.ground.point(r, d); if (touching({ type: p.type, x: m.p[0], y: m.p[1], hdg: m.a }, there, 6)) return true }
      return false
    })
  }
  /** Someone on the runway, or crossing it, too near for a warning and an aborted takeoff to help. Farther ones, such as at the other end, only warn: two that both waited would never leave. */
  private closeAhead(p: Plane) { const e = this.ground.ends[p.rw], s = this.ground.along(e, [p.x, p.y]); return this.planes.some((q) => { if (q === p || q.alt > 5 || !this.inTheWay(q)) return false; const d = this.ground.along(e, [q.x, q.y]) - s; return d > -this.abeam(p, q) && d < 1200 && (this.fouls(q, e.k, p) || this.midCrossing(q, e.k)) }) }
  /** Someone taking off the same way who could still be caught up. */
  private rollingAhead(p: Plane) { const e = this.ground.ends[p.rw], s = this.ground.along(e, [p.x, p.y]); return this.planes.some((q) => { if (q === p || q.mode !== 'takeoff' || q.stop || q.rw !== p.rw) return false; const d = this.ground.along(e, [q.x, q.y]) - s; return d > 0 && d < 1500 }) }
  private blocker(id: string, me?: Plane) { const e = this.ground.ends[id], from = me?.mode === 'lined' ? this.ground.along(e, [me.x, me.y]) : -1e9; return this.planes.find((q) => q !== me && q.alt < 5 && this.inTheWay(q) && this.ground.along(e, [q.x, q.y]) > from - (me ? this.abeam(me, q) : 0) && this.fouls(q, e.k, me)) }
  /** Behind by less than this, `q` is still beside `p` rather than out of its way. */
  private abeam(p: Plane, q: Plane) { return (TYPES[p.type].len + TYPES[q.type].len) / 2 + 4 }
  /** A runway is busy when something is landing, rolling or lined up on it. */
  /** Ground crew can bring `p` past everyone near without a wing touching. */
  private squeezes(p: Plane) {
    const r = p.route!, near = this.planes.filter((q) => q !== p && q.alt < 5 && Math.hypot(q.x - p.x, q.y - p.y) < 260)
    for (let s = 6; s < 170 && p.d + s < r.len; s += 6) { const n = this.ground.point(r, p.d + s); if (near.some((q) => touching({ type: p.type, x: n.p[0], y: n.p[1], hdg: n.a }, q, 1))) return false }
    return true
  }
  /** Nobody is using the runway, and the spot where `p` lines up is clear of everyone on the ground. */
  private canLineUp(p: Plane, k: number) { const n = this.ground.point(p.route!, p.route!.len).p; return !this.busy(k, p, 1600) && !this.planes.some((q) => q !== p && q.alt < 5 && q.mode !== 'gate' && Math.hypot(q.x - n[0], q.y - n[1]) < (TYPES[p.type].len + TYPES[p.type].span + TYPES[q.type].len + TYPES[q.type].span) * 0.17 + 4) }
  busy(k: number, me?: Plane, far = 2400) { return this.planes.some((q) => q !== me && q.rw && this.ground.ends[q.rw].k === k && (q.mode === 'takeoff' || (q.mode === 'lined' && q.go) || q.mode === 'rollout' || (q.mode === 'final' && this.rel(q.x, q.y, this.ground.ends[q.rw]).s < far) || (q.mode === 'climb' && q.alt < 60))) }
  /** Departures hold short of the runway. Even with a takeoff clearance they enter only when nobody is on it, entering it or still rolling, so that nobody waits lined up. */
  private mayEnter(p: Plane) { const k = this.ground.ends[p.rw].k; return p.go && !p.hold && !this.shut(p.rw) && !this.occupied(p.rw, p) && !this.crossing(p.rw, p) && !this.planes.some((q) => q !== p && q.rw && q.kind === 'dep' && this.ground.ends[q.rw].k === k && ((q.mode === 'takeoff' && q.alt < 5) || q.mode === 'lined' || (q.mode === 'taxi' && q.route!.holds.some((o) => o.line && o.clear)))) }
  private taxi(p: Plane, dt: number) {
    const r = p.route!, h = this.nextHold(p), len = TYPES[p.type].len, queued = !!p.block; let lim = 1e9; p.block = null
    // only the first in the queue may enter
    if (h?.line && !queued && h.d - p.d < len * 0.3 + 25 && this.mayEnter(p)) h.clear = true
    if (h) { if (!h.line && !h.clear && h.d - p.d < 90 && !this.busy(h.k, p, p.wait > 60 ? 1600 : 2400)) { const q = this.room(p, h); if (q) p.block = q; else if (!this.liningUp(p, h)) h.clear = true } if (!h.clear) lim = h.d - p.d - len * 0.3 }
    // permission to cross or enter lapses for anyone still stuck short of the runway
    if (p.v < 0.3 && p.wait > 8) for (const q of r.holds) if ((!q.line || p.go) && q.clear && p.d < q.d - 2 && q.d - p.d < 120) q.clear = false
    if (p.hold) lim = 0
    const back = p.d < r.push, towed = p.tow > 0
    p.tow -= dt
    // ground crew stay until the wingtips are clear of the aircraft being passed
    if (towed && p.tow <= 0 && this.planes.some((q) => q !== p && q.mode === 'taxi' && (Math.hypot(q.x - p.x, q.y - p.y) < this.touch(p, q) * 1.3 || touching(p, q, 3)))) p.tow = 0.01
    // a turn also sweeps the nose and wings sideways: pilots do not make a move that would hit a neighbour
    const goal = this.ground.point(r, Math.min(r.len, p.d + (p.v + 0.9 * dt) * dt)), to = goal.p, swing = clamp(wrap(goal.a - p.hdg), -0.22 * dt, 0.22 * dt), next = { type: p.type, x: to[0], y: to[1], hdg: p.hdg + swing }; let stuck = false
    if (p.tow <= 0 && !back) for (const q of this.planes) {
      // one that has not begun to push back is still parked, and waits for whoever is passing
      if (q === p || (q.mode === 'taxi' && q.d < 1 && !!q.route?.push) || (q.mode !== 'taxi' && q.mode !== 'lined' && !(q.mode === 'takeoff' && q.stop)) || Math.hypot(q.x - p.x, q.y - p.y) > 230) continue
      if ((Math.abs(swing) > 0.002 || Math.hypot(to[0] - q.x, to[1] - q.y) < Math.hypot(p.x - q.x, p.y - q.y)) && touching(next, q, 1)) { stuck = true; lim = 0; p.block = q; break }
      // lining up needs the wider runway clearance used in touch()
      const wide = 7 + (TYPES[p.type].span + TYPES[q.type].span) * 0.25, onto = Math.max(wide, (len + TYPES[p.type].span + TYPES[q.type].len + TYPES[q.type].span) * 0.17 + 4), now = Math.hypot(q.x - p.x, q.y - p.y); let first = -1, best = 1e9, close = 0; const tight = touching(p, q, 4)
      for (let s = 12; s < 160 && p.d + s < r.len + 12; s += 12) { const m = this.ground.point(r, Math.min(r.len, p.d + s)), n = m.p, d = Math.hypot(n[0] - q.x, n[1] - q.y); if (first < 0 && (d < (p.kind === 'dep' && p.d + s > r.len - 40 ? onto : wide) || ((d < now || !tight) && touching({ type: p.type, x: n[0], y: n[1], hdg: m.a }, q, 4)))) first = s; if (d < best) { best = d; close = s } else if (first >= 0) break }
      if (first < 0) continue
      const same = Math.cos(q.a - p.a) > 0.6, stop = Math.max(0, same ? close - (len + TYPES[q.type].len) / 2 - 14 : first - len / 2 - 10)
      if (stop < lim) { lim = stop; p.block = q }
    }
    p.wait = p.v < 0.5 && !back ? p.wait + dt : 0; if (p.v > 6) p.tries = 0
    // after a reroute, stop here: `r` is still the old route and would put the aircraft back at its start
    if (p.block && p.v < 0.5 && this.knot(p)) { p.jam += dt; if (p.jam > 30) { p.jam = -20; const q = p.block; if (p.tries++ < 1 && this.reroute(p)) { this.say(`${p.no} taking another route`); return } else if (!this.squeezes(p)) { p.gone = true; p.stand = -1; this.say(`${p.no} towed away, no room to pass ${q.no}`); return } else { p.tries = 0; p.tow = 45; p.wait = 0; const h0 = this.nextHold(p); if (h0 && !h0.line && !this.busy(h0.k, p, 1600)) h0.clear = true; this.say(`Ground crew guiding ${p.no} past ${q.no}`) } } }
    // two aircraft at the runway edge, each held short because of the other: guide in the one with space to line up
    else if (!p.block && !back && p.v < 0.5 && h?.line && !h.clear && this.knot(p)) { p.jam += dt; if (p.jam > 30) { p.jam = -20; if (this.canLineUp(p, h.k)) { const q = this.waitsFor(p)!; h.clear = true; p.go = false; p.tow = 45; p.wait = 0; this.say(`Ground crew guiding ${p.no} past ${q.no}`) } else if (this.waitsFor(p)?.mode === 'lined') { p.gone = true; this.say(`${p.no} towed away to clear runway ${p.rw}`); return } } }
    else if (p.jam > 0 && !back) p.jam = 0
    const left = r.len - p.d, ahead = this.ground.point(r, Math.min(r.len, p.d + 45)).a, bend = Math.abs(wrap(ahead - p.a)), top = (back ? 2.4 : bend > 0.5 ? 7 : 14) * this.pace(p)
    const cap = Math.min(top, Math.sqrt(2 * 1.1 * Math.max(0, lim)), p.kind === 'arr' ? Math.max(1.2, Math.sqrt(1.1 * left)) : 14)
    if (!back && p.want) { const id = p.want; p.want = ''; if (this.dispatch(p, id, false)) return }
    if (back && this.planes.some((q) => q !== p && q.mode === 'taxi' && (p.jam < 90 ? this.pushClash(p, q) : this.backsInto(p, q)))) { p.v = 0; p.jam += dt; p.held += dt / MOTION; if (p.jam > 240 && p.d > 1) { p.gone = true; this.say(`${p.no} towed away, no room to push back`) } return }
    if (stuck) { p.v = 0; p.held += dt / MOTION; return }
    p.v = near(p.v, cap, (p.v > cap ? 1.8 : 0.9) * dt); p.d = Math.min(r.len, p.d + Math.min(p.v * dt, Math.max(0, lim)))
    const q = this.ground.point(r, p.d); p.x = q.p[0]; p.y = q.p[1]; p.a = q.a
    const face = back ? q.a + Math.PI : q.a; p.hdg = wrap(p.hdg + clamp(wrap(face - p.hdg), -0.22 * dt, 0.22 * dt)); if (p.v < 0.3) p.held += dt / MOTION
    if (p.d >= r.len - 0.5) { if (p.kind === 'arr') { const s = p.stand; this.settle(p, s); Object.assign(p, { kind: 'dep', urgent: '', came: p.city.name, city: this.pick(citiesFor(p.airline, p.type)), luck: this.rnd(), luck2: this.rnd(), warn: '', tonnes: PERF[p.type].empty + (PERF[p.type].maxTake - PERF[p.type].empty) * (0.55 + this.rnd() * 0.4) }) } else {
      p.mode = 'lined'; p.route = null; p.wait = 0
      // cleared for takeoff on the way here: look again, as someone may be crossing close ahead by now
      if (p.go && this.closeAhead(p)) { p.go = false; this.say(`${p.no}, holding on runway ${p.rw}, traffic ahead`) }
    } }
  }
  /** After a long wait, pushing back only has to miss the others by a wing's width. */
  private backsInto(p: Plane, q: Plane) { const r = p.route!; for (let d = p.d + 6; d < r.push + 6; d += 6) { const n = this.ground.point(r, Math.min(r.push, d)); if (touching({ type: p.type, x: n.p[0], y: n.p[1], hdg: n.a + Math.PI }, q, 3)) return true } return false }
  /** Pushing back waits for anything passing behind. */
  private pushClash(p: Plane, q: Plane) { const r = p.route!, e = this.ground.point(r, r.push).p; if (q.route && q.d < q.route.push) return q.id < p.id && q.d > 1 && Math.hypot(q.x - e[0], q.y - e[1]) < 130; const f = q.route ? this.ground.point(q.route, Math.min(q.route.len, q.d + 90)).p : [q.x, q.y]; return p.d < r.push * 0.5 && (Math.hypot(q.x - e[0], q.y - e[1]) < 110 || Math.hypot(f[0] - e[0], f[1] - e[1]) < 90) }
  /** Beside a gate, wingtips are guided by ground crew, so those moments never count as contact. */
  private guided(p: Plane) { return p.mode === 'taxi' && !!p.route && (p.tow > 0 || p.d < p.route.push + 25 || (p.kind === 'arr' && p.route.len - p.d < 130)) }
  private touch(p: Plane, q: Plane) { return (TYPES[p.type].len + TYPES[p.type].span + TYPES[q.type].len + TYPES[q.type].span) * (p.mode === 'taxi' && q.mode === 'taxi' ? 0.145 : 0.17) }
  /** Where an aircraft on its takeoff or landing roll will be. */
  private ahead(p: Plane, t: number): [number, number, number] {
    // the aircraft's own clock, which speeds up or slows down as its speed changes
    if (p.mode === 'takeoff' || p.mode === 'rollout') { const a = p.mode === 'takeoff' && !p.stop ? p.plan!.accel : -2; let own = 0, v = p.v; for (let i = 0; i < t; i++) { const k = this.tempo(p, v); own += k; v = Math.max(0, v + a * k) } t = own }
    let x = p.x, y = p.y, left = (p.roll || p.v) * t, alt = p.alt
    if (p.mode === 'takeoff') { const a = p.plan!.accel, lift = liftSpeed(p.type, p.tonnes) - p.plan!.head / 3.6, tl = Math.max(0, (lift - p.v) / a); left = p.stop ? p.v * t * 0.6 : p.v * t + 0.5 * a * Math.min(t, tl) ** 2 + a * tl * Math.max(0, t - tl); alt = p.stop ? 0 : Math.max(0, t - tl - 3) * PERF[p.type].climb }
    if (p.mode === 'rollout') { const e = this.ground.ends[p.rw], end = p.exit ? p.exit.s : e.L; left = Math.min(p.v * t - 0.5 * 1.8 * Math.min(t, p.v / 2.2) ** 2, Math.max(0, end - this.ground.along(e, [p.x, p.y]))); alt = 0 }
    return [x + Math.cos(p.a) * left, y + Math.sin(p.a) * left, alt]
  }
  private courses = new Map<number, { x: number; y: number; alt: number; plan: string; aim: Pt | null; at: [number, number, number][] }>()
  /** Where an aircraft will be over the next LOOK seconds of motion, one point a second, by flying a copy of it. Shorter when it leaves the runway sooner. */
  private course(p: Plane) {
    const plan = `${p.mode} ${p.rw} ${p.stop} ${p.rate}`, was = this.courses.get(p.id)
    if (was && was.plan === plan && was.aim === p.aim && Math.hypot(was.x - p.x, was.y - p.y) < 60 && Math.abs(was.alt - p.alt) < 15) return was.at
    const at: [number, number, number][] = [[p.x, p.y, p.alt]], flying = ['inbound', 'final', 'around', 'climb'].includes(p.mode)
    // paid, so that a copy climbing away never scores
    const q: Plane = { ...p, wps: [...p.wps], paid: true }, e = this.ground.ends[p.rw]
    let landing = false
    for (let t = 1; t <= LOOK; t++) {
      if (!flying) { at.push(this.ahead(p, t)); continue }
      const { s, o } = this.rel(q.x, q.y, e)
      // the last stretch is worked out here, because touching down or going around for real has side effects
      if (q.mode === 'final' && s < 1420) landing = true
      if (landing) {
        const down = s < -TOUCHDOWN, k = down ? 1 - (1 - AIR) * clamp((q.v - 14) / 40, 0, 1) : AIR, next = s - q.v * k
        if (down) q.v -= 2 * k
        if (q.v < 25) break
        [q.x, q.y] = this.at(e, next, o * 0.9); q.alt = down ? 0 : Math.max(0, Math.min(q.alt, (next + TOUCHDOWN) * 0.0524))
      } else this.move(q, AIR)
      at.push([q.x, q.y, q.alt])
    }
    this.courses.set(p.id, { x: p.x, y: p.y, alt: p.alt, plan, aim: p.aim, at }); return at
  }
  /** Two courses that come close enough to need the controller. */
  private meets(p: Plane, q: Plane) { const a = this.course(p), b = this.course(q); for (let t = 1; t < a.length && t < b.length; t++) if (Math.abs(a[t][2] - b[t][2]) < 140 && Math.hypot(a[t][0] - b[t][0], a[t][1] - b[t][1]) < 270) return true; return false }
  /** Where a taxiing aircraft will be in `t` seconds if nobody intervenes. */
  private later(p: Plane, t: number) { const h = this.nextHold(p), r = p.route!; const go = Math.max(p.v, Math.min(12, p.v + t * 0.45)); let d = p.hold || (p.block && p.v < 1) ? p.d : p.d + go * t; if (h && (h.line || this.busy(h.k, p))) d = Math.min(d, Math.max(p.d, h.d - 12)); const n = this.ground.point(r, Math.min(r.len, d)); return { type: p.type, x: n.p[0], y: n.p[1], hdg: n.a } }
  /** Where everyone was at the last check. Fast aircraft cover up to 20 m between two checks, enough for wings to clip and part again unnoticed, so the way in between is checked too. */
  private before = new Map<Plane, { x: number; y: number; hdg: number }>()
  private met(p: Plane, q: Plane) {
    if (touching(p, q)) return true
    const a = this.before.get(p), b = this.before.get(q); if (!a || !b) return false
    const ax = p.x - a.x, ay = p.y - a.y, bx = q.x - b.x, by = q.y - b.y, gone = Math.hypot(ax - bx, ay - by); if (gone < 2 || Math.hypot(ax, ay) > 60 || Math.hypot(bx, by) > 60 || Math.hypot(p.x - q.x, p.y - q.y) > gone + (TYPES[p.type].len + TYPES[p.type].span + TYPES[q.type].len + TYPES[q.type].span) / 2) return false
    const n = Math.ceil(gone / 1.5), ta = wrap(p.hdg - a.hdg), tb = wrap(q.hdg - b.hdg); for (let i = 1; i < n; i++) { const k = i / n; if (touching({ type: p.type, x: a.x + ax * k, y: a.y + ay * k, hdg: a.hdg + ta * k }, { type: q.type, x: b.x + bx * k, y: b.y + by * k, hdg: b.hdg + tb * k })) return true }
    return false
  }
  /** Any two aircraft that actually touch, in the air, on a runway or on a taxiway. */
  private contact() {
    const L = this.planes, live = (p: Plane) => p.mode !== 'gate' && !p.gone
    const old = new Map(L.map((p) => [p, p.warn])); for (const p of L) p.warn = ''
    for (let i = 0; i < L.length; i++) { const p = L[i]; if (!live(p)) continue; for (let j = i + 1; j < L.length; j++) {
      const q = L[j]; if (!live(q)) continue
      if (p.mode === 'taxi' && q.mode === 'taxi') {
        const far = Math.hypot(p.x - q.x, p.y - q.y); if (far > 700 || this.guided(p) || this.guided(q)) continue
        const t0 = this.touch(p, q)
        if (touching(p, q)) { p.gone = q.gone = true; p.stand = q.stand = -1; this.strike(p, `${p.no} and ${q.no} hit each other while taxiing`); continue }
        if (far < t0 * 1.7 && !(p.block === q || q.block === p) && (p.v > 2 || q.v > 2)) { const a = this.later(p, 6), b = this.later(q, 6); if (Math.hypot(a.x - b.x, a.y - b.y) < far - 4 && touching(a, b, 3)) p.warn = q.warn = 'Taxi conflict' }
        // pilots stop for anything already in their way, so only two aircraft both moving into the same spot are a danger
        if (p.block !== q && q.block !== p && !(p.block && p.v < 1) && !(q.block && q.v < 1)) { let a0 = { x: p.x, y: p.y }, b0 = { x: q.x, y: q.y }; for (let t = 4; t <= 52; t += 4) { const a = this.later(p, t), b = this.later(q, t); if (touching(a, b, 4)) { const same = Math.cos(Math.atan2(a.y - a0.y, a.x - a0.x) - Math.atan2(b.y - b0.y, b.x - b0.x)) > 0.75; if (!same && Math.hypot(a.x - a0.x, a.y - a0.y) > 6 && Math.hypot(b.x - b0.x, b.y - b0.y) > 6) p.warn = q.warn = 'Taxi conflict'; break } a0 = a; b0 = b } }
        continue
      }
      const dx = p.x - q.x, dy = p.y - q.y, d = Math.hypot(dx, dy); if (d > 14000) continue
      const h = Math.abs(p.alt - q.alt)
      // seen from above, two aircraft in the air that touch at nearly the same height have hit; over the ground only a real touch counts
      if (h < (p.alt > 20 && q.alt > 20 ? 90 : 14) && this.met(p, q)) { p.gone = q.gone = true; p.stand = q.stand = -1; if (p.alt < 30) { const k = Object.keys(this.ground.near([p.x, p.y], 90))[0]; if (k) this.closed[+k] = this.time + 45 } this.strike(p, `${p.no} and ${q.no} collided`); continue }
      const moving = (z: Plane) => z.mode !== 'taxi' && z.mode !== 'lined' && z.mode !== 'off'
      if (moving(p) && moving(q) && (p.alt > 40 || q.alt > 40 || p.rw !== q.rw) && this.meets(p, q)) p.warn = q.warn = 'Traffic conflict'
    } }
    for (const p of L) if (p.mode === 'final') { const e = this.ground.ends[p.rw], s = this.rel(p.x, p.y, e).s; if (s < 3600) { if (this.shut(p.rw)) p.warn = 'Runway closed'; else if (s < 2600 && this.outlookFor(p, p.rw).risk > 0.3 && !p.warn) p.warn = 'Wind over limits'
      else if (s < 1800 && L.some((q) => q !== p && ['lined', 'rollout', 'takeoff', 'taxi', 'off'].includes(q.mode) && (q.v < 45 || s < 750) && this.fouls(q, e.k, p, 40, 30))) p.warn = 'Runway occupied' } }
    for (const p of L) if (p.mode === 'takeoff' && !p.stop && !p.warn) { const e = this.ground.ends[p.rw], s = this.ground.along(e, [p.x, p.y]); if (L.some((q) => q !== p && q.alt < 5 && this.inTheWay(q) && this.ground.along(e, [q.x, q.y]) > s - this.abeam(p, q) && this.fouls(q, e.k, p, 40, 30))) p.warn = 'Runway occupied' }
    this.before.clear(); for (const p of L) if (live(p)) this.before.set(p, { x: p.x, y: p.y, hdg: p.hdg })
    for (const id of this.courses.keys()) if (!L.some((p) => p.id === id)) this.courses.delete(id)
    for (const p of L) { if (p.warn) p.warnT = this.time; else if (old.get(p) && this.time - p.warnT < 1.2 && p.mode !== 'gate') p.warn = old.get(p)! }
  }
  private warned = false
  /** The forecast for the next change in the weather, all of it, or nothing while none is out. */
  shiftText() { const c = this.weather.forecastShift; return c ? `Forecast for ${clockText(this.hour + c.hours)}: ${SKY[c.sky]}, ${c.variable ? 'light and variable wind' : `${point(c.from)} ${Math.round(c.kmh)}km/h, Gusts: ${Math.round(c.gust)}km/h`}` : '' }
  /** The forecast list, one line for each period. Those whose forecast is not out yet only say when it will be. */
  outlooks() {
    const w = this.weather, at = (i: number) => this.stats.began + i * PERIOD, runways = (s: Spell) => { const f = this.flowFor({ from: s.from, kmh: s.kmh, gust: s.gust, surface: s.sky === 'snow' ? 'snow' : s.sky === 'rain' ? 'wet' : 'dry' }); return `Landing ${f.arrivals.join(', ')}. Departing ${f.departures.join(', ')}` }
    return w.periods.map((s, i) => { const when = `${clockText(at(i))} to ${clockText(at(i + 1))}`, now = i === w.period; return i < w.issued ? { now, when, sky: SKY[s.sky], lines: [s.name, s.variable ? `Light and variable, ${Math.round(s.kmh)}km/h` : `${point(s.from)} ${Math.round(s.kmh)}km/h, Gusts: ${Math.round(s.gust)}km/h`, ...(i === w.period + 1 ? [runways(s)] : [])] } : { now, when, sky: '', lines: [`Forecast at ${clockText(at(i) - NOTICE)}`] } })
  }
  step(real: number) {
    if (this.over) return
    this.time += real; this.hour = (this.hour + real * CLOCK) % 24; const { shifts, notices } = this.weather; this.weather.update(real * CLOCK); this.runWorks()
    if (this.weather.notices > notices) this.onSound('call')
    if (this.weather.shifts > shifts) { const w = this.weather; this.noteWeather(); this.say(w.variable ? 'Wind now turning light and variable' : `Wind now shifting to ${point(w.now.from)}, ${Math.round(w.now.kmh)} km/h`) }
    // both counters run in aircraft, not seconds, so a new hour or traffic level takes effect at once
    const rate = volume(this.level, this.hour)
    if ((this.nextArr -= real * rate) <= 0) this.nextArr = this.planes.filter((p) => p.alt > 0 && p.kind === 'arr').length < 8 + this.level && this.spawnArrival() ? (this.time < 6 && rate > 0.03 ? 3.5 * rate : 0.7 + this.rnd() * 0.6) : 2 * rate
    if ((this.nextDep -= real * rate) <= 0) this.nextDep = this.startDeparture() ? 0.7 + this.rnd() * 0.6 : 3 * rate
    const n = Math.max(1, Math.ceil((real * MOTION) / 0.25)), dt = (real * MOTION) / n
    for (let i = 0; i < n && !this.over; i++) { for (const p of this.planes) if (!p.gone) this.move(p, dt * this.tempo(p)); this.contact(); this.planes = this.planes.filter((p) => !p.gone) }
    for (const p of this.planes) if (p.kind === 'arr' && p.alt > 0) p.late = Math.max(p.late, hoursPast(this.hour + this.timeLeft(p) * CLOCK, p.due) * 60)
    for (const p of this.planes) if (p.urgent && !p.missed && p.kind === 'arr' && p.alt > 0 && this.time > p.by) { p.missed = true; this.stats.missed++; this.score -= 100; this.say(`${p.no}: ${p.urgent === 'fuel' ? 'fuel is critical' : 'the patient is getting worse'}, we needed to be down by now`, true) }
    const w = this.planes.some((p) => p.warn); if (w && !this.warned) this.onSound('warn'); this.warned = w
    for (const o of this.pops) o.t += real; this.pops = this.pops.filter((o) => o.t < 2.4)
    for (const id in this.ground.ends) if (this.shut(id)) this.stats.shut[id] = (this.stats.shut[id] ?? 0) + real
    const left = this.remaining; if (left <= 1 / 6 && left + real * CLOCK > 1 / 6) this.say('Your shift ends in 10 minutes')
    if (left <= 0) this.finish('complete', 'Shift complete')
  }
  status(p: Plane) {
    // first, because a parked aircraft may have no runway yet and everything below looks one up
    if (p.mode === 'gate') return p.ready ? 'At gate' : 'Parked'
    if (p.warn) return p.warn
    if (p.rw && this.shut(p.rw) && (p.mode === 'inbound' || p.mode === 'lined' || (p.mode === 'taxi' && p.kind === 'dep'))) return `${p.rw} closed, needs a runway`
    const h = p.mode === 'taxi' ? this.nextHold(p) : null
    if (p.mode === 'taxi') { if (p.hold) return 'Holding'; if (p.tow > 0) return 'Ground crew guiding'; if (h && h.d - p.d < TYPES[p.type].len * 0.3 + 8) return h.line ? p.go ? 'Cleared, waiting for the runway' : (this.crossing(p.rw, p) || this.occupied(p.rw, p) ? 'Wait, runway in use' : this.shut(p.rw) ? 'Runway closed' : 'Ready to go') : 'Waiting to cross'; return p.kind === 'arr' ? 'Taxi to gate' : p.route && p.d < p.route.push ? 'Pushing back' : `Taxi to ${p.rw}` }
    if (p.mode === 'inbound') { const e = this.ground.ends[p.rw]; const { s } = this.rel(p.x, p.y, e); return p.aim ? 'Vectored' : Math.hypot(p.x, p.y) > 13000 ? `From the ${p.from}` : p.wps.length > 1 ? (s < FINAL * agility(p.type).circuit ? 'Downwind' : 'Joining') : 'Base leg' }
    if (p.mode === 'climb' && p.aim) return `Heading ${this.heading(p)}`
    return { lined: p.go ? 'Rolling soon' : this.facing(p) ? 'Facing another aircraft' : this.crossing(p.rw, p) || this.occupied(p.rw, p) ? 'Wait, runway in use' : 'Lined up', takeoff: 'Takeoff roll', climb: 'Departed', final: 'On final', around: 'Going around', rollout: 'Landing roll', off: 'Off the runway' }[p.mode as Exclude<Mode, 'gate' | 'taxi' | 'inbound'>]
  }
  /** The one order a waiting aircraft is asking for, offered on its strip and beside it on the map. */
  quick(p: Plane): { id: string; label: string } | null { if (p.ready) return { id: 'send', label: `Taxi to ${this.suggest(p)}` }; if (p.mode !== 'taxi' && p.mode !== 'lined') return null; const s = this.status(p); return s === 'Ready to go' || s === 'Lined up' ? { id: 'go', label: 'Take off' } : s === 'Waiting to cross' ? { id: 'cross', label: 'Cross' } : null }
  needs(p: Plane) { if (p.ready || p.warn || (p.mode === 'taxi' && p.wait > 150 && !p.block)) return true; if (p.rw && this.shut(p.rw) && (p.mode === 'inbound' || p.mode === 'lined' || (p.mode === 'taxi' && p.kind === 'dep' && p.d > (p.route?.push ?? 0)))) return true; if (p.mode === 'lined') return !p.go; if (p.mode !== 'taxi') return false; const h = this.nextHold(p); return p.hold || (!!h && h.line && !p.go && h.d - p.d < TYPES[p.type].len * 0.3 + 8) }
}
