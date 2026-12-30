'use client'
import { type ReactNode, useEffect, useRef } from 'react'
import { type Plane, type Sim } from '../lib/sim'
import { point } from '../lib/routes'

const SKY = { snow: 'Snow', rain: 'Rain', clear: 'Clear' }
const RANGE = 18000, out = (p: Plane) => Math.min(1, (RANGE * 0.92) / Math.max(1, Math.hypot(p.x, p.y)))
/** 18 km radar with north up, drawn on the map itself. Contacts farther out sit on the rim. Tap a contact to select it. */
export default function Radar({ sim, selected, onPick, tick, children }: { sim: Sim; selected: Plane | null; onPick: (p: Plane) => void; tick: number; children?: ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null)
  useEffect(() => {
    const c = ref.current!, d = Math.min(2, devicePixelRatio || 1), n = c.clientWidth || 240; if (c.width !== n * d) c.width = c.height = n * d
    // a small scope keeps its marks but only names the contacts that matter
    const small = n < 160, g = c.getContext('2d')!, k = n / 2 / RANGE, at = (x: number, y: number) => [n / 2 + x * k, n / 2 + y * k] as const
    g.setTransform(d, 0, 0, d, 0, 0); g.clearRect(0, 0, n, n); g.save(); g.beginPath(); g.arc(n / 2, n / 2, n / 2 - 1, 0, 7); g.clip(); g.fillStyle = '#0a1a18d9'; g.fillRect(0, 0, n, n)
    const sweep = (sim.time * 0.9) % (Math.PI * 2), fan = g.createConicGradient(sweep, n / 2, n / 2); fan.addColorStop(0, '#2f8f6a00'); fan.addColorStop(0.86, '#2f8f6a00'); fan.addColorStop(1, '#2f8f6a88'); g.fillStyle = fan; g.fillRect(0, 0, n, n)
    // rain or snow returns drift across the scope with the wind
    const w = sim.weather, blow = ((w.from + 90) * Math.PI) / 180
    if (w.sky !== 'clear') { g.fillStyle = w.sky === 'snow' ? '#e4eef02b' : '#4fd08a1c'; const run = sim.time * (0.6 + w.kmh / 14); for (let i = 0; i < 90; i++) { const x = (((i * 97.3 + Math.cos(blow) * run) % n) + n) % n, y = (((i * 57.7 + i * i * 3.1 + Math.sin(blow) * run) % n) + n) % n; g.beginPath(); g.arc(x, y, w.sky === 'snow' ? 1.2 : 2 + (i % 3), 0, 7); g.fill() } }
    g.strokeStyle = '#2c5a4a'; g.lineWidth = 1; for (const r of [5000, 10000, 15000]) { g.beginPath(); g.arc(n / 2, n / 2, r * k, 0, 7); g.stroke() }
    g.strokeStyle = '#7fb39c'; g.lineWidth = 1.6; for (const r of sim.ground.field.runways) { g.beginPath(); g.moveTo(...at(...r.a.p)); g.lineTo(...at(...r.b.p)); g.stroke() }
    g.strokeStyle = '#5c9a80'; g.lineWidth = 1.2; for (let i = 0; i < 16; i++) { if (i % 2 === 0) continue; const q = (i * Math.PI) / 8, R = n / 2 - 2; g.beginPath(); g.moveTo(n / 2 + Math.sin(q) * R, n / 2 - Math.cos(q) * R); g.lineTo(n / 2 + Math.sin(q) * (R - 7), n / 2 - Math.cos(q) * (R - 7)); g.stroke() }
    g.font = '700 10px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6fa68e'; if (!small) for (const [t, q] of [['NE', 45], ['SE', 135], ['SW', 225], ['NW', 315]] as const) { const z = (q * Math.PI) / 180, R = n / 2 - 13; g.fillText(t, n / 2 + Math.sin(z) * R, n / 2 - Math.cos(z) * R) }
    g.font = '700 13px Overpass, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#8fc4ad'; for (const [t, x, y] of [['N', n / 2, 11], ['S', n / 2, n - 10], ['W', 11, n / 2], ['E', n - 11, n / 2]] as const) g.fillText(t, x, y)
    const seen: number[][] = [], tail = (t: number) => (sweep - t + Math.PI * 4) % (Math.PI * 2)
    for (const p of sim.planes) if (p.alt > 30) {
      let [x, y] = at(p.x, p.y); const on = p === selected, far = Math.hypot(x - n / 2, y - n / 2), edge = n / 2 - 9; if (far > edge) { x = n / 2 + ((x - n / 2) * edge) / far; y = n / 2 + ((y - n / 2) * edge) / far }
      const color = sim.urgency(p) ? '#ff5c9e' : p.warn ? '#ff6a3d' : on ? '#ffffff' : p.kind === 'arr' ? '#ffd83d' : '#7fd0ff'; g.fillStyle = g.strokeStyle = color
      if (on) { g.lineWidth = 1.2; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x, y); for (const w of p.wps) g.lineTo(...at(...w)); if (p.kind === 'arr') g.lineTo(...at(...sim.ground.ends[p.rw].t)); g.stroke(); g.setLineDash([]) }
      // a fresh sweep lights the contact up, then it fades back
      const lit = Math.max(0, 1 - tail(Math.atan2(y - n / 2, x - n / 2)) / 2.2); g.globalAlpha = 0.16 + 0.3 * lit; g.beginPath(); g.arc(x, y, 9 + 4 * lit, 0, 7); g.fill(); g.globalAlpha = 1
      g.save(); g.translate(x, y); g.rotate(p.a); g.beginPath(); if (p.kind === 'arr') { g.moveTo(7.5, 0); g.lineTo(-5, -5); g.lineTo(-2.4, 0); g.lineTo(-5, 5) } else { g.moveTo(5.5, 0); g.lineTo(-3.6, -3.6); g.lineTo(-3.6, 3.6) } g.closePath(); g.lineWidth = 2.4; g.strokeStyle = '#06120f'; g.stroke(); g.fill(); g.restore()
      if ((p.kind !== 'arr' || (small && !p.warn && !sim.urgency(p))) && !on) continue
      const text = `${p.tag} ${Math.round((p.alt * 3.281) / 100)}${p.vs > 1 ? '↑' : p.vs < -1 ? '↓' : ''}`; g.font = '700 10.5px Overpass, Arial, sans-serif'; const w = g.measureText(text).width, X = Math.max(4, Math.min(n - w - 4, x > n / 2 ? Math.min(n - w - 4, x - w / 2) : Math.max(4, x - w / 2))); let Y = y + (y < n / 2 ? -15 : 16); for (const q of seen) if (Math.abs(q[0] - X) < 62 && Math.abs(q[1] - Y) < 12) Y = q[1] + (y < n / 2 ? -12 : 12)
      seen.push([X, Y]); g.textAlign = 'left'; g.lineWidth = 3; g.strokeStyle = '#06120fd9'; g.strokeText(text, X, Y); g.fillStyle = color; g.fillText(text, X, Y)
    }
    // wind arrow sits on the rim where the wind comes from and points the way it blows
    const a = ((w.from - 90) * Math.PI) / 180, r1 = n / 2 - 5, r0 = r1 - 17 - Math.min(20, w.kmh * 0.32), X = (r: number, o = 0) => n / 2 + Math.cos(a) * r - Math.sin(a) * o, Y = (r: number, o = 0) => n / 2 + Math.sin(a) * r + Math.cos(a) * o
    g.strokeStyle = g.fillStyle = '#7fd0ff'; g.lineWidth = 3.5; g.lineCap = 'round'; g.beginPath(); g.moveTo(X(r1), Y(r1)); g.lineTo(X(r0 + 8), Y(r0 + 8)); g.stroke(); g.beginPath(); g.moveTo(X(r0), Y(r0)); g.lineTo(X(r0 + 11, 6), Y(r0 + 11, 6)); g.lineTo(X(r0 + 11, -6), Y(r0 + 11, -6)); g.fill()
    g.restore()
  }, [sim, selected, tick])
  const w = sim.weather
  return <><canvas ref={ref} className="radar" aria-label="Radar" onClick={(e) => { const b = e.currentTarget.getBoundingClientRect(), k = (RANGE * 2) / b.width, x = (e.clientX - b.left - b.width / 2) * k, y = (e.clientY - b.top - b.height / 2) * k; const l = sim.planes.filter((p) => p.alt > 30).map((p) => ({ p, d: Math.hypot(p.x * out(p) - x, p.y * out(p) - y) })).sort((a, q) => a.d - q.d)[0]; if (l && l.d < Math.max(3600, 16 * k)) onPick(l.p) }} />
    {children}
    <p className="air"><b>{point(w.from)} {Math.round(w.kmh)}km/h</b><span>Gusts {Math.round(Math.max(w.gust, w.kmh))}km/h</span><span>{SKY[w.sky]}</span></p></>
}

/** Everyone on the way in, nearest first, and the weather in figures. */
export function Inbound({ sim, selected, onPick }: { sim: Sim; selected: Plane | null; onPick: (p: Plane) => void }) {
  const w = sim.weather, from = Math.round(w.from) % 360
  const inbound = sim.planes.filter((p) => p.kind === 'arr' && p.alt > 0).map((p) => ({ p, km: sim.toGo(p) / 1000 })).sort((a, b) => a.km - b.km)
  return <><div className="inbound"><h3>Coming in <span>{inbound.length}</span></h3>{inbound.length ? <ul>{inbound.slice(0, 6).map(({ p, km }) => { const late = Math.round(p.late); return <li key={p.id}><button className={p.warn ? 'warn' : ''} aria-pressed={p === selected} onClick={() => onPick(p)}><b>{p.tag}</b><b>{km < 10 ? km.toFixed(1) : Math.round(km)} km</b><span>{p.city.name}</span><span className={late >= 15 ? 'late' : ''}>{Math.abs(late) < 5 ? 'on time' : late < 0 ? `${-late} min early` : `${late} min late`}</span></button></li> })}</ul> : <p className="note">No arrivals yet.</p>}</div>
    <dl className="met">
      <div><dt>Wind from</dt><dd>{point(w.from)}, {String(from).padStart(3, '0')}&deg;</dd></div>
      <div><dt>Speed</dt><dd>{Math.round(w.kmh)} km/h</dd></div>
      <div><dt>Gusts</dt><dd>{Math.round(Math.max(w.gust, w.kmh))} km/h</dd></div>
      <div><dt>Weather</dt><dd>{SKY[w.sky]}</dd></div>
      <div><dt>Runways</dt><dd>{w.sky === 'snow' ? 'Snow-covered' : w.sky === 'rain' ? 'Wet' : 'Dry'}</dd></div>
      <div><dt>Pattern</dt><dd>{w.auto ? w.name : 'Set by you'}</dd></div>
    </dl></>
}
