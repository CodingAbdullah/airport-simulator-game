'use client'
import type { PointerEvent } from 'react'
import type { Runway } from '../lib/types'

/** Drag around the dial to set where the wind blows from. */
export default function WindDial({ from, kmh, active, runways, onChange }: { from: number; kmh: number; active: string[]; runways: Runway[]; onChange: (d: number) => void }) {
  const set = (e: PointerEvent<SVGSVGElement>) => { const b = e.currentTarget.getBoundingClientRect(); onChange(Math.round((Math.atan2(e.clientX - b.left - b.width / 2, -(e.clientY - b.top - b.height / 2)) * 180) / Math.PI + 360) % 360) }
  const len = 30 + Math.min(kmh, 80) * 0.55
  return (
    <svg className="dial" viewBox="-110 -110 220 220" role="slider" tabIndex={0} aria-label="Wind direction" aria-valuemin={0} aria-valuemax={359} aria-valuenow={Math.round(from)}
      onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); set(e) }} onPointerMove={(e) => e.buttons && set(e)}
      onKeyDown={(e) => { const d = { ArrowRight: 5, ArrowUp: 5, ArrowLeft: -5, ArrowDown: -5 }[e.key]; if (d) { e.preventDefault(); onChange((from + d + 360) % 360) } }}>
      <circle r="100" className="face" />
      {Array.from({ length: 36 }, (_, i) => <line key={i} y1={-98} y2={i % 9 ? -92 : -86} transform={`rotate(${i * 10})`} className="tick" />)}
      <g transform="scale(.021)">{runways.map((r) => <line key={r.a.id} x1={r.a.p[0]} y1={r.a.p[1]} x2={r.b.p[0]} y2={r.b.p[1]} className={active.includes(r.a.id) || active.includes(r.b.id) ? 'rw on' : 'rw'} />)}</g>
      {["NE", "SE", "SW", "NW"].map((t, i) => <text key={t} className="half" x={Math.sin((i * 2 + 1) * Math.PI / 4) * 79} y={-Math.cos((i * 2 + 1) * Math.PI / 4) * 79 + 1}>{t}</text>)}<text y="-73">N</text><text x="78" y="4">E</text><text y="82">S</text><text x="-78" y="4">W</text>
      <g transform={`rotate(${from})`}><line y1={-94} y2={-94 + len} className="arrow" /><path d={`M0 ${-94 + len + 12}l-9 -16h18z`} className="head" /><circle cy="-94" r="9" className="knob" /></g>
    </svg>
  )
}
