import type { Airfield, Pt, Road, Roads, Season } from '../lib/types'

export type View = { x: number; y: number; z: number; w: number; h: number; dpr: number }
/** Ground photos: metres per pixel and the top left corner. */
const PHOTO = { outer: { px: 5, x: -11400, y: -9800 }, core: { px: 1.25, x: -3050, y: -2500 } } as const
/** Width runways are drawn at, in metres. Far thicker than the real 61 m, as the player asked, most of all from far out. Zoomed in they stay short of the holding lines, which start 74 m from the centre. */
export const drawnWidth = (z: number) => Math.max(Math.min(220, Math.max(130, 30 / z)), 4 / z)
type Shot = { px: number; x: number; y: number; levels: (ImageBitmap | HTMLCanvasElement)[] }

const poly = (path: Path2D, p: Pt[]) => { p.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y))); path.closePath() }
const line = (path: Path2D, p: Pt[]) => p.forEach(([x, y], i) => (i ? path.lineTo(x, y) : path.moveTo(x, y)))

/** Draws the aerial photo of the field and the city around it, then labels and lights as vectors. */
export class MapPainter {
  private local = new Path2D(); private concrete = new Path2D(); private taxi = new Path2D(); private lane = new Path2D(); private taxiEdge: Pt[] = []; private taxiGreen: Pt[] = []
  private roadPaths: { r: Road; p: Path2D }[]
  private shots: Shot[] = []; private season = ''

  constructor(private field: Airfield, roads: Roads) {
    roads.local.forEach((l) => line(this.local, l))
    this.roadPaths = roads.named.map((r) => { const p = new Path2D(); line(p, r.p); return { r, p } })
    // the same network the aircraft follow: named taxiways, and the unnamed lanes across the aprons
    for (const [a, b, name, push] of field.net.arcs) { const m = field.net.nodes[a], n = field.net.nodes[b]; if (!push && !m.gate && !n.gate) line(name ? this.taxi : this.lane, [m.p, n.p]) }
    for (const f of field.pavement) if (f.s === 2) for (const r of f.r) poly(this.concrete, r)
    for (const [code, list] of Object.entries(field.lines)) {
      const c = Number(code)
      if (c >= 101) for (const l of list) for (let i = 1, carry = 0; i < l.length; i++) {
        const d = Math.hypot(l[i][0] - l[i - 1][0], l[i][1] - l[i - 1][1]), gap = c === 102 ? 38 : 30
        for (let s = gap - carry; s < d; s += gap) (c === 102 ? this.taxiEdge : this.taxiGreen).push([l[i - 1][0] + ((l[i][0] - l[i - 1][0]) * s) / d, l[i - 1][1] + ((l[i][1] - l[i - 1][1]) * s) / d])
        carry = (carry + d) % gap
      }
    }
  }

  /** Loads the photos for a season. Half and quarter size copies keep the view crisp when zoomed out. */
  async load(season: Season) {
    if (this.season === season) return
    this.season = season
    const shots = await Promise.all((['outer', 'core'] as const).map(async (n): Promise<Shot> => {
      const r = await fetch(`./map/${n}-${season}.webp`); if (!r.ok) throw new Error(`map photo did not load (${r.status})`)
      const levels: Shot['levels'] = [await createImageBitmap(await r.blob())]
      for (let k = 0; k < 2; k++) { const a = levels[k], c = document.createElement('canvas'); c.width = a.width >> 1; c.height = a.height >> 1; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(a, 0, 0, c.width, c.height); levels.push(c) }
      return { ...PHOTO[n], levels }
    }))
    if (this.season === season) this.shots = shots
  }

  private begin(g: CanvasRenderingContext2D, v: View) { g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); g.clearRect(0, 0, v.w, v.h) }
  private world(g: CanvasRenderingContext2D, v: View) { const k = v.z * v.dpr; g.setTransform(k, 0, 0, k, (v.w / 2) * v.dpr - v.x * k, (v.h / 2) * v.dpr - v.y * k) }

  paint(g: CanvasRenderingContext2D, v: View) {
    this.begin(g, v); g.fillStyle = '#5d6b4c'; g.fillRect(0, 0, v.w, v.h); g.imageSmoothingEnabled = true; g.imageSmoothingQuality = 'high'
    const k = v.z * v.dpr, X = v.x - v.w / 2 / v.z, Y = v.y - v.h / 2 / v.z
    g.setTransform(k, 0, 0, k, -X * k, -Y * k)
    for (const s of this.shots) {
      const n = Math.max(0, Math.min(2, Math.floor(Math.log2(1 / (k * s.px)) + 0.35))), img = s.levels[n], px = (s.px * s.levels[0].width) / img.width
      const x0 = Math.max(0, Math.floor((X - s.x) / px)), y0 = Math.max(0, Math.floor((Y - s.y) / px)), x1 = Math.min(img.width, Math.ceil((X + v.w / v.z - s.x) / px)), y1 = Math.min(img.height, Math.ceil((Y + v.h / v.z - s.y) / px))
      if (x1 > x0 && y1 > y0) g.drawImage(img, x0, y0, x1 - x0, y1 - y0, s.x + x0 * px, s.y + y0 * px, (x1 - x0) * px, (y1 - y0) * px)
    }
    this.mute(g, v); this.taxiways(g, v); this.runways(g, v)
  }

  /** Softens the photo so the runways and aircraft are what the eye finds first. */
  private mute(g: CanvasRenderingContext2D, v: View) {
    g.save(); g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0)
    g.globalCompositeOperation = 'saturation'; g.globalAlpha = 0.2; g.fillStyle = '#808080'; g.fillRect(0, 0, v.w, v.h)
    g.globalCompositeOperation = 'source-over'; g.globalAlpha = this.season === 'winter' ? 0.34 : 0.26; g.fillStyle = '#1d2b33'; g.fillRect(0, 0, v.w, v.h); g.restore()
  }

  /** Dark aprons, then thin grey bands with a yellow centreline, plainly narrower and lighter than the runways that are painted over them. */
  private taxiways(g: CanvasRenderingContext2D, v: View) {
    const px = 1 / v.z, wide = Math.max(24, px * 5.5), draw = (p: Path2D, w: number, color: string, alpha: number) => { g.globalAlpha = alpha; g.strokeStyle = color; g.lineWidth = w; g.stroke(p) }
    g.save(); g.lineCap = g.lineJoin = 'round'
    // dark aprons, so parked aircraft stand out from them, but not over the terminals and hangars
    g.save(); for (const b of this.field.buildings) { const hole = new Path2D(); hole.rect(-2e4, -2e4, 4e4, 4e4); poly(hole, b.p); g.clip(hole, 'evenodd') }
    g.globalAlpha = 0.62; g.fillStyle = '#2c363c'; g.fill(this.concrete); g.restore()
    draw(this.lane, wide * 0.5, '#3f4a50', 0.55); draw(this.taxi, wide + Math.max(3, px * 1.6), '#dfe6e8', 0.55); draw(this.taxi, wide, '#465157', 1)
    draw(this.taxi, Math.max(1, px * 1.4), '#ffd23c', 1); draw(this.lane, Math.max(0.8, px * 0.6), '#f2c83a', 0.4); g.restore()
  }

  /** Clean asphalt and paint over the photo's runways. Asphalt goes down for all of them first, so markings survive where two cross. */
  private runways(g: CanvasRenderingContext2D, v: View) {
    const px = 1 / v.z, all = this.field.runways.map((r) => { const L = Math.hypot(r.b.p[0] - r.a.p[0], r.b.p[1] - r.a.p[1]); return { r, L, a: Math.atan2(r.b.p[1] - r.a.p[1], r.b.p[0] - r.a.p[0]), wide: drawnWidth(v.z) } })
    const each = (draw: (o: (typeof all)[number]) => void) => { for (const o of all) { g.save(); g.translate(o.r.a.p[0], o.r.a.p[1]); g.rotate(o.a); draw(o); g.restore() } }
    g.save()
    each(({ L, wide }) => { const m = Math.max(5, px * 2); g.fillStyle = '#e8eef0'; g.globalAlpha = 0.5; g.fillRect(-m, -wide / 2 - m, L + m * 2, wide + m * 2) })
    g.globalAlpha = 1; each(({ L, wide }) => { g.fillStyle = '#2b3135'; g.fillRect(0, -wide / 2, L, wide) })
    g.fillStyle = '#f7f9f8'
    each(({ r, L, wide }) => {
      const q = Math.min(1.7, wide / 61), edge = Math.max(1.2 * q, px * 1.1), mid = Math.max(1.6 * q, px * 1.5), dash = Math.max(36, px * 7)
      for (const k of [-1, 1]) g.fillRect(0, k * (wide / 2 - edge * 1.4) - edge / 2, L, edge)
      const from = r.a.displaced + 130 * q, to = L - r.b.displaced - 130 * q; for (let s = from; s < to; s += dash * 1.7) g.fillRect(s, -mid / 2, Math.min(dash, to - s), mid)
      if (v.z < 0.12) return
      for (const [e, end] of [[r.a, 0], [r.b, 1]] as const) {
        g.save(); if (end) { g.translate(L, 0); g.rotate(Math.PI) }
        g.translate(e.displaced, 0); g.scale(q, q)
        // threshold bars, number, then touchdown blocks, all read by an aircraft landing at this end
        for (let i = 0; i < 6; i++) for (const k of [-1, 1]) g.fillRect(6, k * (4 + i * 3.6) - 0.9, 34, 1.8)
        for (const k of [-1, 1]) g.fillRect(300 / q, k * 11 - 3, 45, 6)
        g.translate(78, 0); g.rotate(Math.PI / 2); g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 30px "Overpass", Arial, sans-serif'
        const letter = e.id.replace(/[0-9]/g, ''); g.fillText(e.id.replace(/[A-Z]/g, ''), 0, letter ? -13 : 0); if (letter) g.fillText(letter, 0, 17); g.restore()
      }
    })
    g.restore()
  }

  paintLabels(g: CanvasRenderingContext2D, v: View, opt: { taxi: boolean; gates: boolean }) { this.begin(g, v); this.labels(g, v, opt) }

  private labels(g: CanvasRenderingContext2D, v: View, opt: { taxi: boolean; gates: boolean }) {
    g.setTransform(v.dpr, 0, 0, v.dpr, 0, 0); g.textAlign = 'center'; g.textBaseline = 'middle'
    const at = (p: Pt): Pt => [(p[0] - v.x) * v.z + v.w / 2, (p[1] - v.y) * v.z + v.h / 2]
    const seen: Pt[] = [], put = (x: number, y: number, r: number) => { if (x < 0 || y < 0 || x > v.w || y > v.h || seen.some((q) => Math.abs(q[0] - x) < r && Math.abs(q[1] - y) < 18)) return false; seen.push([x, y]); return true }
    const chip = (t: string, x: number, y: number, bg: string, ink: string, size = 11, round = 3) => { g.font = `700 ${size}px "Overpass", Arial, sans-serif`; const w = g.measureText(t).width + 9; g.fillStyle = bg; g.beginPath(); g.roundRect(x - w / 2, y - size * 0.8, w, size * 1.6, round); g.fill(); g.fillStyle = ink; g.fillText(t, x, y + 0.8) }
    for (const r of this.field.runways) for (const [e, o] of [[r.a, r.b], [r.b, r.a]] as const) { const L = Math.hypot(e.p[0] - o.p[0], e.p[1] - o.p[1]), k = 70 + 17 / v.z, [x, y] = at([e.p[0] + ((e.p[0] - o.p[0]) / L) * k, e.p[1] + ((e.p[1] - o.p[1]) / L) * k]); if (put(x, y, 10)) chip(e.id, x, y, '#8f1d1d', '#fff', 12) }
    if (v.z > 0.3) for (const [t, p] of [['Terminal 1', [1500, -640]], ['Terminal 3', [860, -1010]]] as [string, Pt][]) { const [x, y] = at(p); if (put(x, y, 40)) chip(t, x, y, '#ffffffe6', '#1c2a33', 12) }
    for (const { r } of this.roadPaths) { let d = 700; for (let i = 1; i < r.p.length; i++) { const a = r.p[i - 1], b = r.p[i], s = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let q = d; q < s; q += (r.shield ? 620 : 900) / v.z) { const [x, y] = at([a[0] + ((b[0] - a[0]) * q) / s, a[1] + ((b[1] - a[1]) * q) / s]); if ((r.shield || v.z > 0.24) && put(x, y, r.shield ? 34 : 60)) { if (r.shield) { g.strokeStyle = '#fff'; chip(r.n, x, y, '#fff', '#14181b', 11, 6); g.strokeStyle = '#14181b'; g.lineWidth = 1.3; g.stroke() } else chip(r.n, x, y, '#1f5f43e6', '#fff', 11) } d = q + (r.shield ? 620 : 900) / v.z } d -= s; if (d < 0) d = 0 } }
    if (opt.taxi && v.z > 0.24) for (const s of this.field.signs) { const [x, y] = at(s.p); if ((s.n.length === 1 || v.z > 0.42) && put(x, y, 18)) chip(s.n, x, y, '#14181b', '#f7cf3c', 11, 2) }
    if (opt.gates && v.z > 0.75) for (const s of this.field.stands) { const t = (s.h * Math.PI) / 180, [x, y] = at([s.p[0] + Math.sin(t) * 44, s.p[1] - Math.cos(t) * 44]); if (put(x, y, 16)) chip(s.name.replace(/^(Gate|Cargo Ramp|GA Ramp|Military Ramp) /, '').replace(' ', ''), x, y, '#f7cf3c', '#14181b', 10, 2) }
  }

  /** Runway, approach, taxiway, street and building lights. Shown through CSS opacity as it gets dark. */
  paintLights(g: CanvasRenderingContext2D, v: View, active: string[]) {
    this.begin(g, v); this.world(g, v)
    const px = 1 / v.z, dots = (pts: Iterable<Pt>, color: string, r: number) => { g.fillStyle = color; g.beginPath(); for (const [x, y] of pts) { g.moveTo(x + r, y); g.arc(x, y, r, 0, 7) } g.fill() }
    const glow = (pts: Pt[], color: string, r: number) => { if (v.z > 0.1) { g.globalAlpha = 0.2; dots(pts, color, r * 3) } g.globalAlpha = 1; dots(pts, color, r) }
    g.strokeStyle = '#ffb65a'; g.globalAlpha = 0.16; g.lineWidth = Math.max(16, px * 1.6); g.stroke(this.local); g.globalAlpha = 1
    for (const { r, p } of this.roadPaths) { g.globalAlpha = 0.3; g.strokeStyle = '#ffb04d'; g.lineWidth = Math.max(r.shield ? 62 : 34, px * 4); g.stroke(p); g.globalAlpha = 0.85; g.setLineDash([0.1, Math.max(52, px * 9)]); g.lineCap = 'round'; g.lineWidth = Math.max(7, px * 1.4); g.strokeStyle = '#ffd9a0'; g.stroke(p); g.setLineDash([]) }
    g.save(); g.globalAlpha = 0.13; g.fillStyle = '#ffdfae'; g.fill(this.concrete); g.restore()
    const half = drawnWidth(v.z) / 2, side = half + 2
    const small = Math.max(1.3, px * 0.5)
    if (v.z > 0.12) { glow(this.taxiEdge, '#4d8dff', small); glow(this.taxiGreen, '#3fe08a', small * 0.8) }
    for (const r of this.field.runways) for (const [e, o] of [[r.a, r.b], [r.b, r.a]] as const) {
      const L = Math.hypot(o.p[0] - e.p[0], o.p[1] - e.p[1]), ux = (o.p[0] - e.p[0]) / L, uy = (o.p[1] - e.p[1]) / L, P = (s: number, k: number): Pt => [e.p[0] + ux * s - uy * k, e.p[1] + uy * s + ux * k]
      const edge: Pt[] = [], amber: Pt[] = [], app: Pt[] = [], bar: Pt[] = [], R = Math.max(2, px * 0.85), step = Math.max(60, px * 9)
      for (let s = 0; s < L / 2; s += step) edge.push(P(s, side), P(s, -side))
      for (let s = 0; s < 600; s += step) amber.push(P(s, side), P(s, -side))
      glow(edge, '#fff6dc', R); glow(amber, '#ffcf6b', R)
      if (active.includes(e.id)) { for (let s = 60; s <= 900; s += Math.max(30, px * 8)) for (const k of s % 300 < 30 ? [-24, -12, 0, 12, 24] : [-3, 3]) app.push(P(-s, k)); glow(app, '#ffffff', R); for (let k = 4 - half; k <= half - 4; k += Math.max(7, px * 3)) bar.push(P(e.displaced - 4, k)); glow(bar, '#38f58b', R * 1.1) }
      else { for (let k = 4 - half; k <= half - 4; k += Math.max(7, px * 3)) bar.push(P(-4, k)); glow(bar, '#ff4f43', R) }
    }
    glow([this.field.tower], '#ffffff', Math.max(5, px * 2))
  }
}
