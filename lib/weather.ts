import type { Season, Surface } from './types'

export type Sky = 'clear' | 'rain' | 'snow'
type Spell = { name: string; from: number; kmh: number; gust: number; sky: Sky; hours: number }

/** Spells of weather that follow southern Ontario patterns. An approximation until the hourly records are loaded. */
export class Weather {
  from = 250; kmh = 22; gust = 30; sky: Sky = 'clear'; name = 'Westerly'; auto = true
  private spell: Spell; private left: number; private next: Spell[] = []
  private rnd: () => number; season: Season
  constructor(rnd: () => number, season: Season, hour: number) { this.rnd = rnd; this.season = season; this.spell = this.pick(hour); this.left = this.spell.hours; this.set(this.spell); this.sky = this.spell.sky; this.name = this.spell.name }
  set(s: { from: number; kmh: number; gust?: number }) { this.from = s.from; this.kmh = s.kmh; this.gust = s.gust ?? s.kmh * 1.3 }
  get surface(): Surface { return this.sky === 'snow' ? 'snow' : this.sky === 'rain' ? 'wet' : 'dry' }
  private pick(h: number): Spell {
    const r = this.rnd, day = h > 10.5 && h < 18, warm = this.season === 'summer' || (this.season === 'spring' && h > 12), wet: Sky = this.season === 'winter' ? 'snow' : 'rain', x = r()
    const frontal = this.season === 'summer' ? 0.1 : 0.2
    if (x < frontal) {
      const kmh = 34 + r() * 16
      this.next = [{ name: 'Cold front passing', from: 315 + r() * 20, kmh: kmh + 8, gust: (kmh + 8) * 1.45, sky: r() < 0.6 ? wet : 'clear', hours: 2.5 + r() * 2 }, { name: 'Behind the front', from: 305 + r() * 25, kmh: 26 + r() * 10, gust: 46, sky: 'clear', hours: 3 }]
      return { name: 'Ahead of a cold front', from: 205 + r() * 30, kmh, gust: kmh * 1.5, sky: r() < 0.4 ? wet : 'clear', hours: 2 + r() * 2 }
    }
    if (day && warm && x < 0.68) return { name: 'Lake breeze', from: 125 + r() * 35, kmh: 13 + r() * 10, gust: 26, sky: 'clear', hours: 3 + r() * 2 }
    if (x > 0.84) return { name: 'Easterly, storm to the south', from: 55 + r() * 40, kmh: 24 + r() * 16, gust: 48, sky: wet, hours: 3 + r() * 3 }
    if (h > 20 || h < 7) return { name: 'Quiet night', from: 285 + r() * 50, kmh: 6 + r() * 10, gust: 18, sky: 'clear', hours: 3 + r() * 2 }
    const kmh = 15 + r() * 18
    return { name: 'Westerly', from: 235 + r() * 55, kmh, gust: kmh * 1.35, sky: 'clear', hours: 3 + r() * 4 }
  }
  update(hours: number, hour: number) {
    if (!this.auto) return
    if ((this.left -= hours) <= 0) { this.spell = this.next.shift() ?? this.pick(hour); this.left = this.spell.hours }
    const s = this.spell, turn = ((s.from - this.from + 540) % 360) - 180, k = Math.min(1, hours * 2.2)
    this.from = (this.from + turn * k + 360) % 360; this.kmh += (s.kmh - this.kmh) * k; this.gust += (Math.max(s.gust, s.kmh) - this.gust) * k; this.name = s.name; if (Math.abs(turn) < 50) this.sky = s.sky
  }
}
