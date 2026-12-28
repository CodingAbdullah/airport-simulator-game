import { TYPES } from './fleet.ts'

type Seg = [number, number, number, number, number]
type Body = { type: string; x: number; y: number; hdg: number }
const cache = new Map<string, Seg[]>()
/** Fuselage, both wings and the tailplane as thick lines, in metres from the middle, nose along +x. Same proportions as `game/planeArt.ts`. */
function parts(type: string): Seg[] {
  let s = cache.get(type); if (s) return s
  const t = TYPES[type], L = t.len, H = t.span / 2, wing = L * (t.engines[0] === -1 ? 0.5 : 0.6) - L / 2, root = L * (t.prop ? 0.1 : 0.2), tip = root * (t.prop ? 0.6 : 0.24), back = H * t.sweep, r = t.body / 2, tail = -L * 0.4, h = H * 0.36
  s = [[L / 2 - r, 0, r - L / 2, 0, r]]
  for (const k of [-1, 1]) s.push([wing - root / 2, 0, wing - back - tip / 2, k * H, L * 0.03], [tail, 0, tail - h * t.sweep, k * h, L * 0.02])
  cache.set(type, s); return s
}
const placed = (b: Body): Seg[] => { const c = Math.cos(b.hdg), n = Math.sin(b.hdg); return parts(b.type).map(([x1, y1, x2, y2, r]) => [b.x + x1 * c - y1 * n, b.y + x1 * n + y1 * c, b.x + x2 * c - y2 * n, b.y + x2 * n + y2 * c, r]) }
const toSeg = (x: number, y: number, [x1, y1, x2, y2]: Seg) => { const dx = x2 - x1, dy = y2 - y1, t = Math.max(0, Math.min(1, ((x - x1) * dx + (y - y1) * dy) / (dx * dx + dy * dy || 1))); return Math.hypot(x - x1 - dx * t, y - y1 - dy * t) }
const side = (x1: number, y1: number, x2: number, y2: number, x: number, y: number) => (x2 - x1) * (y - y1) - (y2 - y1) * (x - x1)
function between(a: Seg, b: Seg) {
  if (side(a[0], a[1], a[2], a[3], b[0], b[1]) * side(a[0], a[1], a[2], a[3], b[2], b[3]) < 0 && side(b[0], b[1], b[2], b[3], a[0], a[1]) * side(b[0], b[1], b[2], b[3], a[2], a[3]) < 0) return 0
  return Math.min(toSeg(a[0], a[1], b), toSeg(a[2], a[3], b), toSeg(b[0], b[1], a), toSeg(b[2], b[3], a))
}
const reach = (type: string) => Math.hypot(TYPES[type].len, TYPES[type].span) / 2
/** True when the outlines of two aircraft come within `gap` metres, seen from above at real size. */
export function touching(a: Body, b: Body, gap = 0) {
  if (Math.hypot(a.x - b.x, a.y - b.y) > reach(a.type) + reach(b.type) + gap) return false
  const A = placed(a), B = placed(b); return A.some((p) => B.some((q) => between(p, q) < p[4] + q[4] + gap))
}
/** Gap between an aircraft's outline and the line through (x, y) along (ux, uy). Negative or zero when it lies across the line. */
export function offLine(b: Body, x: number, y: number, ux: number, uy: number) {
  let least = 1e9
  for (const [x1, y1, x2, y2, r] of placed(b)) { const a = (x1 - x) * uy - (y1 - y) * ux, c = (x2 - x) * uy - (y2 - y) * ux; least = Math.min(least, (a * c < 0 ? 0 : Math.min(Math.abs(a), Math.abs(c))) - r) }
  return least
}
