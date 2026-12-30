import { CLOCK, MINUTE } from './clock.ts'
import { side } from './routes.ts'
import { RECORDS } from './records.ts'
import type { Season, Surface } from './types'

export type Sky = 'clear' | 'rain' | 'snow'
/** What the player asked for on the start menu. `any` follows the season. */
export type Forecast = 'any' | 'clear' | 'rain' | 'snow' | 'storm'
export type Spell = { name: string; from: number; kmh: number; gust: number; sky: Sky; variable?: boolean }

/** Every forecast covers this many hours on the clock, and the wind holds its pattern until the next one. */
export const PERIOD = 2
/** How long before a new period its forecast is issued: an hour on the clock, 10 minutes of play. */
export const NOTICE = 1
/** How quickly the wind eases to a new pattern: most of the way in 2 minutes of play. */
const EASE = 1.15 / MINUTE
const turnTo = (a: number, b: number) => ((b - a + 540) % 360) - 180

/** One stretch of 2 hours in the records. */
type Past = { from: number; kmh: number; sky: Sky }
const DAY = 24 / PERIOD, FIRST = Date.UTC(2014, 0, 1), DAYS = RECORDS.length / 2 / DAY
const code = (i: number) => { const c = RECORDS[i]; return (c === '}' ? 39 : c === '~' ? 92 : c.charCodeAt(0)) - 35 }
/** What was recorded at Pearson in this stretch, counted from midnight on January 1, 2014. */
export function past(i: number): Past { const at = i % (DAYS * DAY), n = code(at * 2) * 90 + code(at * 2 + 1), rest = Math.floor(n / 3); return { from: (rest % 37) * 10, kmh: Math.floor(rest / 37) * 2, sky: (['clear', 'rain', 'snow'] as const)[n % 3] } }
const seasonOf = (day: number): Season => { const m = new Date(FIRST + day * 864e5).getUTCMonth(); return m === 11 || m < 2 ? 'winter' : m < 5 ? 'spring' : m < 8 ? 'summer' : 'fall' }
/** The recorded days of each season. The last day is left out, because a shift may run past midnight. */
export const PAST = { winter: [], spring: [], summer: [], fall: [] } as Record<Season, number[]>
for (let d = 0; d < DAYS - 1; d++) PAST[seasonOf(d)].push(d)
const WAYS = ['Northerly', 'Northeasterly', 'Easterly', 'Southeasterly', 'Southerly', 'Southwesterly', 'Westerly', 'Northwesterly']
/** Light wind has no steady direction. */
const LIGHT = 7

/**
 * Weather in forecast periods of 2 hours. Each shift replays the wind and sky of a real day at Pearson from the same season and time of day,
 * so directions, strengths and changes come up as often as they really do.
 */
export class Weather {
  from = 250; kmh = 22; gust = 30; sky: Sky = 'clear'; name = 'Westerly'; auto = true
  /** Count the changes and the notices of them, so the game can announce both. */
  shifts = 0; notices = 0
  /** The forecast, one spell for each period from the start of the shift. */
  periods: Spell[] = []
  /** The recorded day this shift replays, and the stretch of the records it starts with. */
  day = -1; private first = 0
  private at = 0; private left = PERIOD; private goal: number; private wander = 0; private count: number; private began: number
  private rnd: () => number; season: Season; forecast: Forecast
  constructor(rnd: () => number, season: Season, hour: number, forecast: Forecast = 'any', length = Infinity) {
    this.rnd = rnd; this.season = season; this.forecast = forecast; this.began = hour; this.count = Math.max(1, Math.ceil(length / PERIOD))
    this.first = this.pick(); this.plan(this.reach); const s = this.now; this.set(s); this.goal = s.from; this.sky = s.sky; this.name = s.name
  }
  set(s: { from: number; kmh: number; gust?: number }) { this.from = s.from; this.kmh = s.kmh; this.gust = s.gust ?? s.kmh * 1.3 }
  get surface(): Surface { return this.sky === 'snow' ? 'snow' : this.sky === 'rain' ? 'wet' : 'dry' }
  get now() { return this.periods[this.at] }
  get variable() { return this.auto && !!this.now.variable }
  /** Which period of the forecast is under way. */
  get period() { return this.at }
  /** Periods whose forecast is out: the current one, and the next from an hour before it starts. */
  get issued() { return this.at + (this.coming && this.left <= NOTICE ? 2 : 1) }
  private get coming(): Spell | null { return this.at + 1 < this.count ? this.periods[this.at + 1] : null }
  /** The change that is close enough to announce, and the hours until it starts. */
  get forecastShift() { const c = this.coming; return this.auto && c && this.left <= NOTICE ? { from: c.from, kmh: c.kmh, gust: c.gust, variable: !!c.variable, sky: c.sky, hours: Math.max(0, this.left) } : null }
  /** The wind this many seconds of play from now, as the forecast has it. */
  ahead(seconds: number) {
    const at = { from: this.from, kmh: this.kmh, gust: this.gust, surface: this.surface }; let sky = this.sky; if (!this.auto) return at
    const ease = (s: Spell, goal: number, hours: number) => { if (hours <= 0) return; const k = 1 - Math.exp(-EASE * hours), turn = turnTo(at.from, goal); at.from = (at.from + turn * k + 360) % 360; at.kmh += (s.kmh - at.kmh) * k; at.gust += (Math.max(s.gust, s.kmh) - at.gust) * k; if (Math.abs(turn) * (1 - k) < 40 || s.variable) sky = s.sky }
    const hours = seconds * CLOCK, c = this.coming, first = c ? Math.min(hours, this.left) : hours
    ease(this.now, this.now.variable ? this.from : this.goal, first); if (c) ease(c, c.variable ? at.from : c.from, hours - first)
    return { ...at, surface: (sky === 'snow' ? 'snow' : sky === 'rain' ? 'wet' : 'dry') as Surface }
  }
  /** A shift with an end is forecast whole; an endless one a few periods ahead. */
  private get reach() { return Number.isFinite(this.count) ? this.count : this.at + 3 }
  private plan(upTo: number) { while (this.periods.length < upTo) this.periods.push(this.asked(this.draw(this.periods.length))) }
  /** Picks the day to replay. For a rainy or snowy shift it looks for one that was mostly wet, because the wind differs then. */
  private pick() {
    const days = PAST[this.season], n = Number.isFinite(this.count) ? this.count : 6, any = () => { this.day = days[Math.floor(this.rnd() * days.length)]; return this.day * DAY + Math.floor(this.began / PERIOD) }
    let at = any(); if (this.forecast !== 'rain' && this.forecast !== 'snow') return at
    for (let i = 0; i < 60; i++) { if (Array.from({ length: n }, (_, k) => past(at + k)).filter((p) => p.sky !== 'clear').length * 2 > n) break; at = any() }
    return at
  }
  private draw(i: number): Spell {
    const r = this.rnd, p = past(this.first + i), h = (this.began + i * PERIOD) % 24, before = this.periods[i - 1]
    // calm air has no direction of its own, so it keeps the last one
    const from = p.from ? (p.from + (r() - 0.5) * 10 + 360) % 360 : before?.from ?? 270
    if (p.kmh <= LIGHT && this.forecast !== 'storm') return { name: h >= 21 || h < 6 ? 'Quiet night' : 'Calm spell', from, kmh: Math.max(2, p.kmh), gust: 13, sky: p.sky, variable: true }
    const kmh = p.kmh + (r() - 0.5) * 2, way = WAYS[Math.round(from / 45) % 8], lake = from > 110 && from < 170 && h >= 10 && h < 19 && p.kmh < 28 && p.sky === 'clear' && (this.season === 'summer' || this.season === 'spring')
    return { name: lake ? 'Lake breeze' : p.kmh >= 40 ? `Very strong ${way.toLowerCase()}` : p.kmh >= 30 ? `Strong ${way.toLowerCase()}` : way, from, kmh, gust: kmh * (1.3 + r() * 0.2), sky: p.sky }
  }
  /** Everything needed to go on later. The random numbers are not part of it. */
  save() { const { rnd, ...rest } = this as unknown as Record<string, unknown>; return rest }
  /** The day being replayed, when the weather is left as it was then. */
  get when() { return this.forecast === 'any' && this.day >= 0 ? new Date(FIRST + this.day * 864e5).toLocaleDateString('en-CA', { dateStyle: 'long', timeZone: 'UTC' }) : '' }
  /** Fits a spell to the weather the player asked for. On rain and snow the strongest gusts stop at 62 km/h and otherwise at 80, from any direction. */
  private asked(s: Spell): Spell { const q = this.wanted(s), [kmh, gust] = q.sky === 'clear' ? [58, 80] : [48, 62]; return { ...q, kmh: Math.min(q.kmh, kmh), gust: Math.min(q.gust, gust) } }
  private wanted(s: Spell): Spell {
    const f = this.forecast; if (f === 'any') return s
    // a storm turns as the wind of that day did, only harder
    if (f === 'storm') { const kmh = 36 + this.rnd() * 12, winter = this.season === 'winter'; return { name: `${winter ? 'Snowstorm' : 'Storm'} from the ${side(s.from)}`, from: s.from, kmh, gust: kmh * (1.35 + this.rnd() * 0.15), sky: winter ? 'snow' : 'rain' } }
    return { ...s, name: s.name === 'Lake breeze' && f !== 'clear' ? 'Southeasterly' : s.name, sky: f }
  }
  update(hours: number) {
    if (!this.auto) return
    const was = this.left; this.left -= hours; this.plan(this.reach)
    if (was > NOTICE && this.left <= NOTICE && this.coming) this.notices++
    if (this.left <= 0) { this.left += PERIOD; if (this.coming) { this.at++; this.shifts++; this.goal = this.now.variable ? this.from : this.now.from; this.wander = 0 } }
    const s = this.now
    // light and variable wind drifts slowly around, every few minutes of play
    if (s.variable && (this.wander -= hours) <= 0) { this.wander = (3 + this.rnd() * 3) * MINUTE; this.goal = (this.goal + (this.rnd() - 0.5) * 120 + 360) % 360 }
    const turn = turnTo(this.from, this.goal), k = 1 - Math.exp(-EASE * hours)
    this.from = (this.from + turn * k + 360) % 360; this.kmh += (s.kmh - this.kmh) * k; this.gust += (Math.max(s.gust, s.kmh) - this.gust) * k; this.name = s.name; if (Math.abs(turn) < 40 || s.variable) this.sky = s.sky
  }
}
