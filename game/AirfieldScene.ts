import { drawnWidth } from './mapPainter'
import { place, seen } from './seen'
import * as Phaser from 'phaser'
import type { Airfield, Roads, Season } from '../lib/types'
import { TYPES } from '../lib/fleet'
import { MOTION, type Plane, type Sim } from '../lib/sim'
import { paintPlane } from './planeArt'

type Path = { len: number; cum: number[]; p: [number, number][] }
type Car = { img: Phaser.GameObjects.Image; lamp: Phaser.GameObjects.Image; path: Path; d: number; dir: 1 | -1; lane: number; v: number; rank: number }
export type SceneState = { hour: number; season: Season; snowing: boolean; raining: boolean; dark: number; wind: number; from: number; speed: number; paused: boolean }

const ART = 6 // painted pixels per metre

/** Everything that moves. The ground is a separate canvas underneath. */
export class AirfieldScene extends Phaser.Scene {
  state: SceneState = { hour: 12, season: 'summer', snowing: false, raining: false, dark: 0, wind: 20, from: 240, speed: 1, paused: false }
  private cars: Car[] = []
  private craft = new Map<number, { p: Plane; img: Phaser.GameObjects.Image; shadow: Phaser.GameObjects.Image }>()
  private site!: Phaser.GameObjects.Graphics
  private nav!: Phaser.GameObjects.Graphics
  sim: Sim | null = null
  onFrame: (ms: number) => void = () => {}
  private sky: { x: number; y: number; k: number }[] = []
  private weather!: Phaser.GameObjects.Graphics
  constructor(private field: Airfield, private roads: Roads, private ready: () => void) { super('airfield') }

  create() {
    const tex = (key: string, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void) => { const c = this.textures.createCanvas(key, w, h)!; draw(c.getContext()); c.refresh() }
    ;['#e9ebea', '#25292c', '#8d9396', '#8c2424', '#2b4d74', '#c9ccc9', '#4a5054'].forEach((color, i) => tex(`car${i}`, 28, 14, (g) => { g.fillStyle = '#0005'; g.beginPath(); g.roundRect(1, 2, 27, 12, 4); g.fill(); g.fillStyle = color; g.beginPath(); g.roundRect(0, 0, 26, 12, 4); g.fill(); g.fillStyle = '#1b2227'; g.fillRect(16, 1.5, 4, 9); g.fillRect(5, 1.5, 3, 9) }))
    tex('truck', 84, 16, (g) => { g.fillStyle = '#0005'; g.fillRect(2, 2, 80, 14); g.fillStyle = '#eceeec'; g.fillRect(0, 0, 60, 14); g.fillStyle = '#a63a2b'; g.fillRect(63, 1, 16, 12); g.fillStyle = '#1b2227'; g.fillRect(73, 2, 3, 10) })
    tex('lamp', 64, 24, (g) => { const a = g.createLinearGradient(26, 0, 64, 0); a.addColorStop(0, '#fff3c8e0'); a.addColorStop(1, '#fff3c800'); g.fillStyle = a; g.beginPath(); g.moveTo(26, 9); g.lineTo(64, 0); g.lineTo(64, 24); g.lineTo(26, 15); g.fill(); g.fillStyle = '#ff4034'; g.fillRect(0, 7, 5, 10) })

    let n = 0
    const rnd = () => { const x = Math.sin(++n * 91.7) * 43758.5; return x - Math.floor(x) }
    for (const r of this.roads.named) {
      const cum = [0]; for (let i = 1; i < r.p.length; i++) cum.push(cum[i - 1] + Math.hypot(r.p[i][0] - r.p[i - 1][0], r.p[i][1] - r.p[i - 1][1]))
      const path = { p: r.p, cum, len: cum[cum.length - 1] }, count = Math.round(path.len / (r.shield ? 75 : 130))
      for (let i = 0; i < count; i++) {
        const truck = r.shield && rnd() < 0.14, dir = rnd() < 0.5 ? 1 : -1, lanes = r.lanes / 2
        const img = this.add.image(0, 0, truck ? 'truck' : `car${(rnd() * 7) | 0}`), lamp = this.add.image(0, 0, 'lamp').setBlendMode(Phaser.BlendModes.ADD)
        this.cars.push({ img, lamp, path, d: rnd() * path.len, dir, lane: (r.shield ? 5 : 2.2) + ((rnd() * lanes) | 0) * 3.8, v: (r.kmh / 3.6) * (0.86 + rnd() * 0.28) * (truck ? 0.88 : 1), rank: rnd() })
      }
    }
    this.nav = this.add.graphics().setDepth(40); this.site = this.add.graphics().setDepth(5)
    this.weather = this.add.graphics().setDepth(50).setScrollFactor(0)
    for (let i = 0; i < 420; i++) this.sky.push({ x: rnd(), y: rnd(), k: 0.5 + rnd() })
    this.ready()
  }

  setView(x: number, y: number, z: number) {
    const cam = this.cameras.main; cam.setZoom(z); cam.centerOn(x, y)
    const car = Math.max(1, 2.4 / (4.8 * z)) / 5.4
    for (const c of this.cars) { c.img.setScale(car); c.lamp.setScale(car) }
  }

  /** Drawn size: true to scale up close, and only as much larger from far out as it takes to stay readable. */
  scaleOf(p: Plane) { const t = TYPES[p.type], z = this.cameras.main.zoom, air = p.alt > 0 || p.mode === 'takeoff' || p.mode === 'rollout', px = idle(p) ? 6 + t.len * 0.16 : air ? 12 + t.len * 0.26 : 12 + t.len * 0.24, far = t.len * z, room = this.elbow.get(p.id) ?? 7, want = Math.max(1, Math.min(px / far, idle(p) ? 2.4 : 7, idle(p) || air ? room : Math.max(room, 10 / far))), was = this.grown.get(p.id) ?? want, k = was + (want - was) * 0.06; this.grown.set(p.id, Math.abs(z - this.lastZoom) > 1e-6 ? want : k); return Math.abs(z - this.lastZoom) > 1e-6 ? want : k }
  /** How much each aircraft can be enlarged before it looks as if it touches its nearest neighbour. Idle parked aircraft do not hold back the ones in play, which are drawn on top of them. */
  private elbow = new Map<number, number>()
  private space(planes: Plane[]) {
    this.elbow.clear(); const size = planes.map((p) => Math.max(TYPES[p.type].len, TYPES[p.type].span))
    for (let i = 0; i < planes.length; i++) for (let j = i + 1; j < planes.length; j++) {
      const p = planes[i], q = planes[j], a0 = seen(p), b0 = seen(q), dx = a0.x - b0.x, dy = a0.y - b0.y; if (Math.abs(dx) > 900 || Math.abs(dy) > 900 || Math.abs(p.alt - q.alt) > 90) continue
      const k = (Math.hypot(dx, dy) * 1.8) / (size[i] + size[j]); for (const [a, b] of [[p, q], [q, p]]) if ((idle(a) || !idle(b)) && k < (this.elbow.get(a.id) ?? 7)) this.elbow.set(a.id, k)
    }
  }
  private grown = new Map<number, number>(); private lastZoom = 0

  /** Barriers, crews and machines on closed runways and taxiways, or plows when it is snowing. */
  private works() {
    const g = this.site, sim = this.sim, z = this.cameras.main.zoom; g.clear(); if (!sim) return
    const t = sim.time, night = this.state.dark, shade = (c: number) => { const k = 1 - 0.45 * night; return Phaser.Display.Color.GetColor(((c >> 16) & 255) * k, ((c >> 8) & 255) * k, (c & 255) * k) }
    const box = (x: number, y: number, a: number, w: number, h: number, c: number, alpha = 1) => { const ux = Math.cos(a), uy = Math.sin(a), p = [[1, 1], [-1, 1], [-1, -1], [1, -1]].map(([i, j]) => new Phaser.Math.Vector2(x + (ux * i * w - uy * j * h) / 2, y + (uy * i * w + ux * j * h) / 2)); g.fillStyle(c, alpha).fillPoints(p, true) }
    const k = Phaser.Math.Clamp(1.6 / (3 * z), 1, 3), lamp = (x: number, y: number, n: number) => { const on = (t * 1.6 + n * 0.37) % 1 < 0.5; if (!on) return; const r = Math.max(1.5, 2 / z); g.fillStyle(0xffb12e, 0.25 + 0.2 * night).fillCircle(x, y, r * 3); g.fillStyle(0xffd27a, 1).fillCircle(x, y, r) }
    const barrier = (x: number, y: number, a: number, wide: number, n: number) => { for (let i = -3; i <= 3; i++) { const q = (i * wide) / 7; box(x - Math.sin(a) * q, y + Math.cos(a) * q, a, 2.6 * k, wide / 7, shade(i % 2 ? 0xffffff : 0xff6a1f)) } lamp(x - Math.sin(a) * wide * 0.5, y + Math.cos(a) * wide * 0.5, n); lamp(x + Math.sin(a) * wide * 0.5, y - Math.cos(a) * wide * 0.5, n + 1) }
    const truck = (x: number, y: number, a: number, body: number, len: number, n: number) => { const s = k * 1.15; box(x + 1.5 * s, y + 2 * s, a, len * s, 3.6 * s, 0x000000, 0.3); box(x, y, a, len * s, 3.4 * s, shade(body)); box(x + Math.cos(a) * len * 0.36 * s, y + Math.sin(a) * len * 0.36 * s, a, len * 0.24 * s, 3.1 * s, shade(0x2c3438)); lamp(x, y, n) }
    const W = drawnWidth(z), q = W / 61
    for (const w of sim.works) {
      if (!w.on) continue
      for (const i of w.ks) {
        const r = sim.ground.field.runways[i], L = Math.hypot(r.b.p[0] - r.a.p[0], r.b.p[1] - r.a.p[1]), ux = (r.b.p[0] - r.a.p[0]) / L, uy = (r.b.p[1] - r.a.p[1]) / L, a = Math.atan2(uy, ux), at = (s: number, o = 0): [number, number] => [r.a.p[0] + ux * s - uy * o, r.a.p[1] + uy * s + ux * o], done = Phaser.Math.Clamp((t - w.from) / (w.until - w.from), 0, 1)
        for (const s of [170, L - 170]) { const [x, y] = at(s), big = 46 * Math.max(1, k * 0.95); for (const d of [0.7, -0.7]) { box(x, y, a + d, big * 1.5, big * 0.2, 0x1a1f22, 0.8); box(x, y, a + d, big * 1.4, big * 0.13, (t * 0.8) % 1 < 0.75 ? 0xffe45c : 0xb89a2c) } }
        barrier(...at(40), a, W * 0.95, i); barrier(...at(L - 40), a, W * 0.95, i + 3)
        if (/snow|ice/.test(w.job)) { const run = ((t * 70) % (2 * L)), s = run < L ? run : 2 * L - run, f = run < L ? 1 : -1; for (let n = 0; n < 5; n++) { const u = Phaser.Math.Clamp(s - f * n * 42, 60, L - 60), [x, y] = at(u, (-22 + n * 11) * q); truck(x, y, f > 0 ? a : a + Math.PI, 0xf2a516, 11, n); const [bx, by] = at(u + f * 9 * k, (-22 + n * 11) * q); box(bx, by, a + 0.35, 1.8 * k, 8 * k, shade(0xc9d2d6)) } }
        else {
          const mid = w.ks.length > 1 ? this.meet(sim, w.ks) : null, c = mid ? sim.ground.along(sim.ground.ends[r.a.id], mid) : L * (0.3 + 0.12 * (i % 4)), half = mid ? 130 : 300
          box(...at(c), a, half * 2, 52 * q, shade(0x8a6f50)); box(...at(c), a, half * 2 - 16, 44 * q, shade(0x6f5a43)); const paved = (half * 2 - 16) * done, [px, py] = at(c - half + 8 + paved / 2); box(px, py, a, paved, 44 * q, shade(0x24282a))
          const edge = c - half + 8 + paved; truck(...at(edge, 0), a, 0xf7b418, 13, 1); truck(...at(edge - 40 - 14 * Math.sin(t * 0.7), 10), a, 0xe8892b, 8, 2); truck(...at(edge - 62 + 14 * Math.sin(t * 0.7), -12), a, 0xe8892b, 8, 3)
          for (let n = 0; n < 3; n++) { const trip = (t * 9 + n * 95) % 285, [x, y] = at(edge + 30 + Math.abs(trip - 142), 19 - n * 19); truck(x, y, trip < 142 ? a : a + Math.PI, [0xc8402c, 0xdfe3e4, 0x3f6f9e][n], 11, n + 4) }
          for (let s = c - half - 24; s <= c + half + 24; s += 36) for (const o of [-34, 34]) { const [x, y] = at(s, o); g.fillStyle(shade(0xff6a1f), 1).fillCircle(x, y, 1.5 * k) }
        }
      }
      if (w.kind === 'taxiway') {
        const p = w.nodes.map((i) => sim.ground.nodes[i].p); for (let i = 1; i < p.length; i++) { const d = Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]); if (d < 900) box((p[i][0] + p[i - 1][0]) / 2, (p[i][1] + p[i - 1][1]) / 2, Math.atan2(p[i][1] - p[i - 1][1], p[i][0] - p[i - 1][0]), d, 21, shade(0x6f5a43)) }
        const e = p.length - 1; barrier(...p[0], Math.atan2(p[1][1] - p[0][1], p[1][0] - p[0][0]), 30, 1); barrier(...p[e], Math.atan2(p[e][1] - p[e - 1][1], p[e][0] - p[e - 1][0]), 30, 2); const m = p[Math.floor(p.length / 2)]; truck(m[0], m[1], 0.7 + Math.sin(t * 0.3) * 0.2, 0xf7b418, 10, 5)
      }
    }
  }
  private meet(sim: Sim, ks: number[]): [number, number] { const [r, q] = ks.map((i) => sim.ground.field.runways[i]), [x1, y1] = r.a.p, [x2, y2] = r.b.p, [x3, y3] = q.a.p, [x4, y4] = q.b.p, d = (x1 - x2) * (y3 - y4) - (y1 - y2) * (x3 - x4), t = ((x1 - x3) * (y3 - y4) - (y1 - y3) * (x3 - x4)) / d; return [x1 + t * (x2 - x1), y1 + t * (y2 - y1)] }

  private aircraft(tint: number, ms: number) {
    const sim = this.sim, known = new Set<number>(), g = this.nav, z = this.cameras.main.zoom; g.clear(); if (!sim) return
    place(sim, z, ms, (p) => this.grown.get(p.id) ?? 1); this.space(sim.planes)
    for (const p of sim.planes) {
      known.add(p.id); let c = this.craft.get(p.id); if (c && c.p !== p) { c.img.destroy(); c.shadow.destroy(); this.grown.delete(p.id); c = undefined }
      if (!c) { const key = `${p.airline}-${p.type}`; if (!this.textures.exists(key)) { let art = paintPlane(p.airline, p.type, ART); this.textures.addCanvas(key, outlined(art)); this.textures.addCanvas(key + '-s', silhouette(art)); for (let n = 1; n < 6; n++) { art = halve(art); this.textures.addCanvas(`${key}-${n}`, outlined(art, n)); this.textures.addCanvas(`${key}-s-${n}`, silhouette(art)) } } c = { p, shadow: this.add.image(0, 0, key + '-s'), img: this.add.image(0, 0, key) }; this.craft.set(p.id, c) }
      const at = seen(p), k = this.scaleOf(p), off = 3.5 * k + p.alt * 0.32, d = p.alt > 0 ? 20 + p.alt / 1000 : idle(p) ? 10 : 12
      // smaller copies of the artwork keep edges smooth when an aircraft is drawn far below full size
      const lod = Phaser.Math.Clamp(Math.floor(Math.log2(ART / Math.max(0.01, k * z)) + 0.1), 0, 5), art = ART / 2 ** lod, name = `${p.airline}-${p.type}`, tag = lod ? `-${lod}` : ''; if (c.img.texture.key !== name + tag) { c.img.setTexture(name + tag); c.shadow.setTexture(`${name}-s${tag}`) }
      c.img.setPosition(at.x, at.y).setRotation(at.hdg).setScale(k / art).setTint(tint).setDepth(d)
      c.shadow.setPosition(at.x + off, at.y + off * 1.15).setRotation(at.hdg).setScale(k / art).setAlpha(0.55 * Math.max(0.35, 1 - p.alt / 1600)).setDepth(p.alt > 0 ? 15 : idle(p) ? 9 : 11)
      if (this.state.dark > 0.2 && p.mode !== 'gate') {
        const t = TYPES[p.type], h = (t.span / 2) * k, r = Math.max(1.3 / z, 0.7 * k), ux = Math.cos(at.hdg), uy = Math.sin(at.hdg), back = t.len * 0.12 * k, dot = (x: number, y: number, color: number, q = 1) => { g.fillStyle(color, 0.25); g.fillCircle(x, y, r * 2.6 * q); g.fillStyle(color, 1); g.fillCircle(x, y, r * q) }
        dot(at.x + uy * h - ux * back, at.y - ux * h - uy * back, 0xff4b3e); dot(at.x - uy * h - ux * back, at.y + ux * h - uy * back, 0x4dff8f); dot(at.x - (ux * t.len * k) / 2, at.y - (uy * t.len * k) / 2, 0xffffff, 0.8)
        if (p.alt > 0 || p.mode === 'takeoff' || p.mode === 'rollout') { if ((sim.time * 1.3 + p.id * 0.37) % 1 < 0.12) dot(at.x, at.y, 0xffffff, 1.7); if (p.alt < 700 && p.mode !== 'climb') { const nx = at.x + (ux * t.len * k) / 2, ny = at.y + (uy * t.len * k) / 2, w = 34 * k; g.fillStyle(0xfff3c8, 0.22); g.fillTriangle(nx, ny, nx + ux * w * 2.4 - uy * w * 0.5, ny + uy * w * 2.4 + ux * w * 0.5, nx + ux * w * 2.4 + uy * w * 0.5, ny + uy * w * 2.4 - ux * w * 0.5) } }
      }
    }
    this.lastZoom = z
    for (const [id, c] of this.craft) if (!known.has(id)) { this.grown.delete(id); this.craft.delete(id); const both = [c.img, c.shadow]; this.tweens.add({ targets: both, alpha: 0, duration: 700, onComplete: () => both.forEach((o) => o.destroy()) }) }
  }

  update(_: number, ms: number) {
    this.onFrame(ms)
    const s = this.state, dt = s.paused ? 0 : Math.min(ms, 60) / 1000 * s.speed * (MOTION / 2), h = s.hour
    const rush = Math.exp(-((h - 8) ** 2) / 3) + Math.exp(-((h - 17) ** 2) / 5), share = Math.min(1, 0.16 + 0.36 * Number(h > 6 && h < 22) + 0.5 * rush)
    const pace = (1 - 0.45 * rush) * (s.snowing ? 0.55 : s.raining ? 0.85 : 1), view = this.cameras.main.worldView, dim = Math.round(255 - 95 * s.dark), tint = Phaser.Display.Color.GetColor(dim, dim, Math.min(255, dim + 14))
    for (const c of this.cars) {
      const { p, cum, len } = c.path
      c.d += c.dir * c.v * pace * dt; if (c.d > len) c.d -= len; if (c.d < 0) c.d += len
      let lo = 1, hi = cum.length - 1; while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < c.d) lo = m + 1; else hi = m }
      const a = p[lo - 1], b = p[lo], L = cum[lo] - cum[lo - 1] || 1, t = (c.d - cum[lo - 1]) / L, ux = (b[0] - a[0]) / L, uy = (b[1] - a[1]) / L
      const x = a[0] + (b[0] - a[0]) * t - uy * c.lane * c.dir, y = a[1] + (b[1] - a[1]) * t + ux * c.lane * c.dir, on = c.rank < share && view.contains(x, y)
      c.img.setVisible(on); c.lamp.setVisible(on && s.dark > 0.25)
      if (on) { const r = Math.atan2(uy * c.dir, ux * c.dir); c.img.setPosition(x, y).setRotation(r).setTint(tint); if (c.lamp.visible) c.lamp.setPosition(x + ux * c.dir * 3.2, y + uy * c.dir * 3.2).setRotation(r).setAlpha(s.dark) }
    }
    const lit = Math.round(255 - 45 * s.dark); this.works(); this.aircraft(Phaser.Display.Color.GetColor(lit, lit, Math.min(255, lit + 8)), ms)
    this.precipitation(dt)
  }

  private precipitation(dt: number) {
    const s = this.state, g = this.weather; g.clear(); if (!s.snowing && !s.raining) return
    const cam = this.cameras.main, z = cam.zoom, w = cam.width, h = cam.height, a = Phaser.Math.DegToRad(s.from + 90), push = 0.02 + s.wind / 260
    g.setPosition(w / 2, h / 2).setScale(1 / z)
    const real = s.paused ? 0 : dt / s.speed, vx = Math.cos(a) * push, vy = Math.sin(a) * push
    if (s.snowing) g.fillStyle(0xffffff, 0.85); else g.lineStyle(1, 0xc9d8e2, 0.4)
    for (const f of this.sky) {
      f.x = (f.x + (vx * f.k + (s.snowing ? 0 : vx)) * real + 1) % 1; f.y = (f.y + (vy * f.k + (s.snowing ? 0 : vy)) * real + 1) % 1
      const x = (f.x - 0.5) * w, y = (f.y - 0.5) * h
      if (s.snowing) g.fillCircle(x, y, 0.8 + f.k); else g.lineBetween(x, y, x + Math.cos(a) * 12 * f.k, y + Math.sin(a) * 12 * f.k)
    }
  }
}

function halve(src: HTMLCanvasElement) { const c = document.createElement('canvas'); c.width = Math.ceil(src.width / 2); c.height = Math.ceil(src.height / 2); const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(src, 0, 0, src.width / 2, src.height / 2); return c }
/** Parked with nothing to ask of the player. */
function idle(p: Plane) { return p.mode === 'gate' && !p.ready }
function silhouette(src: HTMLCanvasElement, color = '#0a1218') { const c = document.createElement('canvas'); c.width = src.width; c.height = src.height; const g = c.getContext('2d')!; g.drawImage(src, 0, 0); g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, c.width, c.height); return c }
/** A rim that lifts the aircraft off the ground. Close up it is thin and dark. On the smaller copies of the artwork (`n` halvings), seen from far out, a bright rim inside a dark edge keeps the shape clear. */
function outlined(src: HTMLCanvasElement, n = 0) {
  const m = 4, c = document.createElement('canvas'); c.width = src.width + m * 2; c.height = src.height + m * 2
  const g = c.getContext('2d')!, ring = (img: HTMLCanvasElement, r: number, alpha: number) => { g.globalAlpha = alpha; for (let i = 0; i < 12; i++) g.drawImage(img, m + Math.cos((i * Math.PI) / 6) * r, m + Math.sin((i * Math.PI) / 6) * r); g.globalAlpha = 1 }
  const bright = [0, 0, 0.9, 0.8, 0.7, 0.6][n]
  ring(silhouette(src), bright ? bright + 1 : 1.5, bright ? 0.5 : 1); if (bright) ring(silhouette(src, '#ffffff'), bright, 0.6)
  g.drawImage(src, m, m); if (n > 2) g.drawImage(src, m, m); return c
}
