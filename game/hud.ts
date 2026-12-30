import { TYPES } from '../lib/fleet'
import { point } from '../lib/routes'
import type { Outlook } from '../lib/performance'
import { mmss, type Plane, type Sim } from '../lib/sim'
import type { Pt } from '../lib/types'
import { drawnWidth } from './mapPainter'
import { seen } from './seen'

export type Cam = { x: number; y: number; z: number; w: number; h: number; pad: { l: number; r: number; t: number; b: number }; scopes?: { x: number; y: number; r: number }[]; bar?: { w: number; h: number } }
export type Drag = { p: Plane; at: Pt; end: string | null; roll: 'go' | null; gate: number }
/** Emergencies have a colour nothing else on the map uses. */
export const SOS = '#d1206a'
const TONE = { good: '#7dffa8', costly: '#f7cf3c', risky: '#ff9d3f', dangerous: '#ff5340' }
const FONT = (n: number) => `700 ${n}px Overpass, Arial, sans-serif`

/** Order buttons drawn beside waiting aircraft, for taps. */
export const chips: { p: Plane; id: string; x: number; y: number; w: number; h: number }[] = []
export const chipAt = (at: Pt) => chips.find((c) => at[0] > c.x - 5 && at[0] < c.x + c.w + 5 && at[1] > c.y - 5 && at[1] < c.y + c.h + 5) ?? null
/** Name tags drawn on the map, so a tap on one picks its aircraft. */
const tags: { p: Plane; x: number; y: number; w: number; h: number }[] = []
export const tagAt = (at: Pt) => tags.findLast((c) => at[0] > c.x - 3 && at[0] < c.x + c.w + 3 && at[1] > c.y - 4 && at[1] < c.y + c.h + 4)?.p ?? null
export const toScreen = (c: Cam, x: number, y: number): Pt => [(x - c.x) * c.z + c.w / 2, (y - c.y) * c.z + c.h / 2]
/** Screen position of an aircraft, or of its marker at the edge when it is out of view. */
export function spot(c: Cam, p: Plane): { x: number; y: number; off: boolean } {
  const at0 = seen(p), [x, y] = toScreen(c, at0.x, at0.y), M = 20, { l, r, t, b } = c.pad, cx = (l + c.w - r) / 2, cy = (t + c.h - b) / 2, W = c.w - l - r, H = c.h - t - b
  if (x > l - 5 && y > t - 5 && x < c.w - r + 5 && y < c.h - b + 5) return { x, y, off: false }
  const dx = x - cx, dy = y - cy, k = Math.min((W / 2 - M) / Math.abs(dx || 1), (H / 2 - M) / Math.abs(dy || 1)), X = cx + dx * k, Y = cy + dy * k, bar = c.bar ?? { w: 340, h: 80 }, at = { x: X, y: X < bar.w && Y > c.h - bar.h ? c.h - bar.h : Y, off: true }
  // the radar and wind dial cover a corner of the map, so markers slide toward the middle until they clear it
  const under = () => c.scopes?.some((o) => Math.hypot(at.x - o.x, at.y - o.y) < o.r + 16); if (under()) { const ux = cx - at.x, uy = cy - at.y, D = Math.hypot(ux, uy) || 1; for (let i = 0; i < 80 && under(); i++) { at.x += (ux / D) * 6; at.y += (uy / D) * 6 } }
  return at
}

export function drawHud(g: CanvasRenderingContext2D, c: Cam, sim: Sim, sel: Plane | null, drag: Drag | null, size: (p: Plane) => number, dpr: number, still: boolean) {
  g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, c.w, c.h); g.lineJoin = g.lineCap = 'round'; g.textBaseline = 'middle'
  const S = (x: number, y: number) => toScreen(c, x, y), pulse = still ? 0 : Math.sin(performance.now() / 130)
  const tag = (t: string, x: number, y: number, bg: string, ink: string, n = 11, p?: Plane) => { g.font = FONT(n); const w = g.measureText(t).width + 10, X = Math.max(3, Math.min(c.w - w - 3, x)), Y = Math.max(n, Math.min(c.h - n, y)); g.fillStyle = bg; g.beginPath(); g.roundRect(X, Y - n * 0.82, w, n * 1.64, 3); g.fill(); g.fillStyle = ink; g.textAlign = 'left'; g.fillText(t, X + 5, Y + 0.8); if (p) tags.push({ p, x: X, y: Y - n * 0.82, w, h: n * 1.64 }) }
  // closed runways
  sim.ground.field.runways.forEach((r, k) => { const left = (sim.closed[k] ?? 0) - sim.time; if (left <= 0) return; const a = S(...r.a.p), b = S(...r.b.p); g.strokeStyle = '#ff534099'; g.lineWidth = drawnWidth(c.z) * c.z; g.setLineDash([14, 12]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]); tag(`Closed ${Math.ceil(left)} s`, (a[0] + b[0]) / 2 - 30, (a[1] + b[1]) / 2, '#a32617', '#fff', 12) })
  for (const o of sim.works) {
    const left = Math.max(0, Math.ceil((o.on ? o.until : o.from) - sim.time)), time = `${Math.floor(left / 60)}:${String(left % 60).padStart(2, '0')}`
    if (o.kind === 'taxiway') { if (o.on) { const n = sim.ground.nodes[o.nodes[Math.floor(o.nodes.length / 2)]].p, [x, y] = S(...n); if (c.z > 0.2) tag(`${o.name.replace('Part of taxiway', 'Taxiway')} closed ${time}`, x + 10, y - 14, '#ff7a1f', '#1c0d05') } continue }
    for (const k of o.ks) { const r = sim.ground.field.runways[k], a = S(...r.a.p), b = S(...r.b.p); if (!o.on) { g.strokeStyle = '#ff9a3d'; g.globalAlpha = 0.45 + 0.35 * pulse; g.lineWidth = Math.max(4, 22 * c.z); g.setLineDash([10, 10]); g.beginPath(); g.moveTo(...a); g.lineTo(...b); g.stroke(); g.setLineDash([]); g.globalAlpha = 1 } tag(o.on ? `Closed, ${o.job.split(' where')[0]}, ${time}` : `Closes in ${time}`, a[0] + (b[0] - a[0]) * 0.62 + 12, a[1] + (b[1] - a[1]) * 0.62, o.on ? '#ff7a1f' : '#ffd08a', '#1c0d05', 12) }
  }
  // where the selected aircraft is going
  if (sel && sel.mode !== 'gate') {
    g.strokeStyle = '#ffffffcc'; g.lineWidth = 2; g.setLineDash([7, 6]); g.beginPath(); g.moveTo(...S(seen(sel).x, seen(sel).y))
    if (sel.route && sel.mode === 'taxi') { const r = sel.route; r.p.forEach((q, i) => { if (r.cum[i] > sel.d) g.lineTo(...S(...q)) }) } else if (sel.kind === 'arr' && sel.alt > 0 && sel.mode === 'around') { if (sel.aim) g.lineTo(...S(...sel.aim)) } else if (sel.kind === 'dep' && sel.aim && sim.canSteer(sel)) g.lineTo(...S(...sel.aim)); else if (sel.kind === 'arr' && sel.alt > 0) { sel.wps.forEach((w) => g.lineTo(...S(...w))); g.lineTo(...S(...sim.ground.ends[sel.rw].t)) }
    g.stroke(); g.setLineDash([])
  }
  chips.length = tags.length = 0
  const chip = (p: Plane, ask: { id: string; label: string }, calm: boolean, at: number, top: (h: number) => number) => { g.font = FONT(13); const w = g.measureText(ask.label).width + 18, h = 26, x = Math.max(3, Math.min(c.w - w - 3, at - w / 2)), y = top(h); g.fillStyle = calm ? '#14212bf2' : '#ff7a3d'; g.strokeStyle = calm ? '#f7cf3c' : '#14212b'; g.lineWidth = 2; g.beginPath(); g.roundRect(x, y, w, h, 5); g.fill(); g.stroke(); g.fillStyle = calm ? '#fff' : '#1c0d05'; g.textAlign = 'center'; g.fillText(ask.label, x + w / 2, y + h / 2 + 1); chips.push({ p, id: ask.id, x, y, w, h }) }
  /** The orders for an aircraft in the air, side by side: slower, go around, faster. */
  const orders = (p: Plane, at: number, top: (h: number) => number) => {
    const by = Object.fromEntries(sim.orders(p).map((o) => [o.id, o])), list = [by.slow, by.around, by.fast].filter(Boolean); g.font = FONT(13)
    const ws = list.map((o) => g.measureText(o.label).width + 18), all = ws.reduce((a, b) => a + b + 6, -6); let x = Math.max(3, Math.min(c.w - all - 3, at - all / 2))
    list.forEach((o, i) => { chip(p, o, true, x + ws[i] / 2, top); x += ws[i] + 6 })
  }
  let last = () => {}
  for (const p of sim.planes) {
    if (p.mode === 'gate' && p !== sel && !p.ready) continue
    const q = spot(c, p), need = sim.needs(p), sos = sim.urgency(p), color = sos ? SOS : p.kind === 'arr' ? '#f7cf3c' : '#8fd6ff', ink = sos ? '#fff' : '#14212b', left = sos ? ` ${sos.left ? mmss(sos.left) : 'overdue'}` : ''
    if (q.off) {
      if ((p.mode === 'climb' && p !== sel && !p.warn) || !p.alt) continue
      g.save(); g.translate(q.x, q.y); g.fillStyle = p.warn ? '#ff7a3d' : p === sel ? '#fff' : color; g.strokeStyle = '#14212b'; g.lineWidth = 2; g.beginPath(); g.arc(0, 0, p === sel ? 13 : 11, 0, 7); g.fill(); g.stroke(); g.rotate(p.a); g.fillStyle = '#14212b'; g.beginPath(); g.moveTo(7, 0); g.lineTo(-4, -5); g.lineTo(-4, 5); g.fill(); g.restore()
      tag(`${p.tag}${left}`, q.x < c.w * 0.6 ? q.x + 15 : q.x - (sos ? 106 : 72), q.y + (q.y < 40 ? 18 : 0), color, ink, 11, p)
      if (p === sel && p.alt > 0) last = () => orders(p, q.x, (h) => (q.y < c.h / 2 ? q.y + 32 : q.y - h - 18))
      continue
    }
    const L = size(p) * c.z
    if (p.warn || p === sel) { g.strokeStyle = p.warn ? '#ff5340' : '#fff'; g.lineWidth = p.warn ? 3 : 2; g.beginPath(); g.arc(q.x, q.y, Math.max(12, L * 0.68) + (p.warn ? pulse * 2.5 : 0), 0, 7); g.stroke() }
    if (need && !p.warn) { g.fillStyle = '#ff7a3d'; g.strokeStyle = '#14212b'; g.lineWidth = 1.5; g.beginPath(); g.arc(q.x + Math.max(11, L * 0.5), q.y - Math.max(11, L * 0.5), 5 + pulse, 0, 7); g.fill(); g.stroke() }
    if (p === sel || p.alt > 0 || (need && !p.ready) || (p.ready && c.z > 0.22) || c.z > 0.5) { const h = p.alt > 0 ? ` ${Math.round((p.alt * 3.281) / 100) * 100}${p.vs > 1 ? '↑' : p.vs < -1 ? '↓' : ''}` : ''; tag(`${p.tag}${p.mode === 'gate' ? '' : h}${left}`, q.x + Math.max(9, L * 0.5), q.y + Math.max(9, L * 0.46), p.warn && !sos ? '#ff7a3d' : color, ink, 11, p) }
    // to keep the map clear, orders in the air show only on the aircraft the player has picked; the rest ask only when they are waiting
    const ask = sim.quick(p), above = (h: number) => Math.max(3, q.y - Math.max(12, L * 0.6) - h - 4)
    if (p === sel && p.alt > 0) last = () => orders(p, q.x, above); else if (ask && !p.ready) chip(p, ask, false, q.x, above)
  }
  // drawn last, so no other aircraft's tag covers them
  last()
  for (const o of sim.pops) { const [x, y] = S(o.x, o.y); g.globalAlpha = Math.max(0, 1 - o.t / 2.4); g.font = FONT(o.bad ? 26 : 18); g.textAlign = 'center'; g.lineWidth = 4; g.strokeStyle = '#14212b'; g.strokeText(o.text, x, y - 22 - o.t * 14); g.fillStyle = o.bad ? '#ff6a52' : '#fff'; g.fillText(o.text, x, y - 22 - o.t * 14); g.globalAlpha = 1 }
  if (drag) {
    const a = spot(c, drag.p), e = drag.end ? sim.ground.ends[drag.end] : null, o: Outlook | null = e ? sim.outlookFor(drag.p, e.id) : null, shut = !!e && sim.shut(e.id), color = shut ? TONE.dangerous : o ? TONE[o.verdict] : '#fff', to = e ? S(...e.t) : drag.at
    g.strokeStyle = '#14212baa'; g.lineWidth = 7; g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(...to); g.stroke(); g.strokeStyle = color; g.lineWidth = 3.5; g.stroke()
    if (e) { const f = S(e.t[0] + e.u[0] * Math.min(e.L, o!.need), e.t[1] + e.u[1] * Math.min(e.L, o!.need)); g.lineWidth = drawnWidth(c.z) * c.z * 0.65; g.globalAlpha = 0.65; g.beginPath(); g.moveTo(...to); g.lineTo(...f); g.stroke(); g.globalAlpha = 1; g.fillStyle = color; g.beginPath(); g.arc(...to, 8, 0, 7); g.fill() }
    const n = (v: number) => Math.round(v).toLocaleString('en-CA'), y = drag.at[1] < 90 ? drag.at[1] + 50 : drag.at[1] - 52, x = Math.min(drag.at[0] + 14, c.w - 250)
    if (e && o) { tag(shut ? `${e.id} is closed` : `${e.id}: ${o.head < -0.5 ? 'tailwind' : 'headwind'} ${Math.abs(Math.round(o.head))}, crosswind ${Math.round(o.cross)} km/h`, x, y, '#14212bf2', '#fff', 13); if (!shut) tag(`Needs ${n(o.need)} of ${n(o.have)} m${o.risk > 0 ? `, ${Math.round(o.risk * 100)}% chance of going off` : ''}`, x, y + 23, color, '#14212b', 13) }
    else tag(drag.roll === 'go' ? 'Release to take off' : drag.gate >= 0 ? sim.ground.field.stands[drag.gate].name : sim.canSteer(drag.p) ? `Fly ${point(((Math.atan2(drag.at[0] - a.x, a.y - drag.at[1]) * 180) / Math.PI + 360) % 360)}` : drag.p.kind === 'arr' && drag.p.alt > 0 ? 'Fly here, then rejoin' : 'Drag to a runway end', x, y + 23, '#fff', '#14212b', 13)
  }
}
export const lengthOf = (p: Plane) => TYPES[p.type].len
