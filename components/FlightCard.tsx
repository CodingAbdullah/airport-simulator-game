'use client'
import { LIVERY, TYPES } from '../lib/fleet'
import { point } from '../lib/routes'
import { clockText, mmss, type Plane, type Sim } from '../lib/sim'
import { actualNeed } from '../lib/performance'

const NAMES: Record<string, string> = { A220: 'Airbus A220-300', A320: 'Airbus A320', A321: 'Airbus A321', B737: 'Boeing 737 MAX 8', B757: 'Boeing 757 freighter', B767: 'Boeing 767 freighter', A330: 'Airbus A330', A350: 'Airbus A350', B787: 'Boeing 787-9', B777: 'Boeing 777', B747: 'Boeing 747-8 freighter', A380: 'Airbus A380', E175: 'Embraer E175', E195: 'Embraer E195-E2', CRJ9: 'CRJ900', Q400: 'Dash 8 Q400', C208: 'Cessna 208', C130J: 'CC-130J Hercules', C17: 'CC-177 Globemaster' }
const ENDS = ['23', '24R', '24L', '33R', '33L', '05', '06L', '06R', '15L', '15R']
const WAYS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
const m = (n: number) => Math.round(n).toLocaleString('en-CA')

export default function FlightCard({ sim, plane: p }: { sim: Sim; plane: Plane }) {
  const arr = p.kind === 'arr', air = p.alt > 0, t = TYPES[p.type], late = Math.round(p.late), sos = sim.urgency(p)
  const status = Math.abs(late) < 5 ? 'On time' : late < 0 ? `Early, ${-late} min` : `Late, ${late} min`
  const canPick = arr ? ['inbound', 'final', 'around'].includes(p.mode) : p.mode === 'gate' || (p.mode === 'taxi' && !p.stop) || sim.canLeave(p), o = p.rw && !(arr && p.mode === 'taxi') ? sim.outlookFor(p, p.rw) : null
  // the figures for an arrival use the wind forecast for its landing
  const then = sim.airFor(p), turn = Math.abs(((then.from - sim.air.from + 540) % 360) - 180) > 15 || Math.abs(then.kmh - sim.air.kmh) > 8
  return (
    <div className="card">
      <h2>{p.no}</h2>
      <p className={p.warn ? 'state warn' : 'state'}>{sim.status(p)}</p>
      {sos && <p className="sos">{sos.what === 'Medical' ? 'Medical emergency' : sos.what}, {sos.left ? `land within ${mmss(sos.left)}` : 'overdue'}</p>}
      <dl>
        <div><dt>Aircraft</dt><dd>{p.airline === 'CFC' && p.type === 'A330' ? 'CC-330 Husky' : NAMES[p.type]}</dd></div>
        <div><dt>Weight</dt><dd>{p.tonnes < 10 ? p.tonnes.toFixed(1) : Math.round(p.tonnes)} t, {Math.round(t.span)} m span</dd></div>
        {arr && p.left ? <><div><dt>From</dt><dd>{p.city.name} ({p.city.code})</dd></div><div><dt>Arriving from</dt><dd>{p.from}, {String(Math.round(p.entry) % 360).padStart(3, '0')}&deg;</dd></div><div><dt>Departed</dt><dd>{p.left} local</dd></div><div><dt>Due</dt><dd>{clockText(p.due)}</dd></div><div><dt>Expected</dt><dd>{clockText(p.due + p.late / 60)}</dd></div><div><dt>Status</dt><dd className={late >= 15 ? 'bad' : ''}>{status}</dd></div></> : <div><dt>To</dt><dd>{p.city.name} ({p.city.code})</dd></div>}
        {p.mode !== 'gate' && <div><dt>{air ? 'Height, speed' : 'Speed'}</dt><dd>{air ? `${m(Math.round(p.alt * 3.281 / 50) * 50)} ft ${p.vs > 1 ? '↑' : p.vs < -1 ? '↓' : ''} ` : ''}{Math.round((air ? p.roll || p.v : p.v) * 3.6)} km/h</dd></div>}
        {!arr && p.came && <div><dt>Landed from</dt><dd>{p.came}</dd></div>}
      </dl>
      <div className="row orders">{sim.orders(p).map((x) => <button key={x.id} className={x.main ? 'main' : ''} onClick={() => sim.order(p, x.id)}>{x.label}</button>)}</div>
      {canPick && <><h3>{arr ? 'Land on' : p.ready ? 'Taxi to, for takeoff' : 'Depart from'}</h3>
        <div className="ends">{ENDS.map((id) => { const q = sim.outlookFor(p, id), shut = sim.shut(id); return <button key={id} aria-pressed={p.rw === id && p.mode !== 'gate'} className={shut ? 'shut' : q.verdict} disabled={shut && !arr} onClick={() => sim.assign(p, id)} title={`Needs ${m(q.need)} of ${m(q.have)} m`}><b>{id}</b><span>{shut ? 'closed' : sim.soon(id) ? 'closing' : `${q.head < -0.5 ? 'tail' : 'head'} ${Math.abs(Math.round(q.head))}`}</span><span>cross {Math.round(q.cross)}</span></button> })}</div></>}
      {sim.canSteer(p) && <><h3>Fly toward</h3><div className="ways">{WAYS.map((n, i) => { const r = (i * Math.PI) / 4; return <button key={n} aria-pressed={!!p.aim && sim.heading(p) === n} onClick={() => sim.steer(p, [p.x + Math.sin(r) * 1000, p.y - Math.cos(r) * 1000])}>{n}</button> })}</div></>}
      {turn && canPick && <p className="note">Wind when it lands: <b>{point(then.from)} {Math.round(then.kmh)}km/h</b>. The figures here already use it.</p>}
      {o && (arr || !air) && <p className="note">Runway {p.rw} needs about {m(actualNeed(o, 0.5))} of {m(o.have)} m. Crosswind {Math.round(o.cross)}, this aircraft handles {Math.round(o.crossLimit)} km/h. {o.risk > 0 ? <b className="bad">{Math.round(o.risk * 100)}% chance of leaving the runway.</b> : 'Within limits.'}</p>}
      {p.mode === 'gate' && !canPick && <p className="note">{LIVERY[p.airline].name}</p>}
    </div>
  )
}
