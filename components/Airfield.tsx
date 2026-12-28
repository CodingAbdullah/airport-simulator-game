'use client'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import type { Airfield, Pt, Roads, Season } from '../lib/types'
import { CROSS_LIMIT, ends } from '../lib/wind'
import { clockText, type Closures, type Plane, Sim } from '../lib/sim'
import type { Sky } from '../lib/weather'
import { point } from '../lib/routes'
import type { AirfieldScene } from '../game/AirfieldScene'
import type { MapPainter } from '../game/mapPainter'
import { type Cam, type Drag, chipAt, drawHud, lengthOf, spot } from '../game/hud'
import WindDial from './WindDial'
import Radar from './Radar'
import FlightCard from './FlightCard'
import { sound } from '../game/sound'
import { engines } from '../game/engines'
import { music } from '../game/music'

type Phase = 'menu' | 'look' | 'play' | 'pause' | 'over'
const SEASONS: Season[] = ['winter', 'spring', 'summer', 'fall']
const STARTS = [{ n: 'Morning', h: 7 }, { n: 'Midday', h: 12 }, { n: 'Evening', h: 18 }, { n: 'Night', h: 23 }]
const SUN: Record<Season, [number, number]> = { winter: [7.8, 16.8], spring: [6.6, 19.8], summer: [5.7, 21], fall: [7.3, 18.4] }
const darkness = (h: number, s: Season) => { const [up, down] = SUN[s], d = h < 12 ? up - h : h - down; return Math.max(0, Math.min(1, d / 1.1 + 0.45)) }
const recall = (k: string, d: number) => { try { return Number(localStorage.getItem(`pearson-tower-${k}`) ?? d) } catch { return d } }
const keep = (k: string, v: number) => { try { localStorage.setItem(`pearson-tower-${k}`, String(v)) } catch {} }
const readBest = () => { try { return Number(localStorage.getItem('pearson-tower-best')) || 0 } catch { return 0 } }

export default function AirfieldView() {
  const box = useRef<HTMLDivElement>(null), map = useRef<HTMLCanvasElement>(null), lamps = useRef<HTMLCanvasElement>(null), names = useRef<HTMLCanvasElement>(null), hud = useRef<HTMLCanvasElement>(null), stage = useRef<HTMLDivElement>(null)
  const scene = useRef<AirfieldScene | null>(null), simRef = useRef<Sim | null>(null), refresh = useRef<() => void>(() => {}), view = useRef({ home: () => {}, zoom: (_: number) => {}, wide: () => {}, look: (_: Plane) => {} })
  const [field, setField] = useState<Airfield | null>(null), [error, setError] = useState(''), [ready, setReady] = useState(false), [tick, setTick] = useState(0)
  const [phase, setPhase] = useState<Phase>('menu'), [season, setSeason] = useState<Season>('summer'), [startAt, setStartAt] = useState(12), [fast, setFast] = useState(1), [mute, setMute] = useState(false), [loud, setLoud] = useState(70), [tune, setTune] = useState(true), [tuneLoud, setTuneLoud] = useState(50), [recalled, setRecalled] = useState(false), [plan, setPlan] = useState<Closures>('later')
  const [sel, setSel] = useState<Plane | null>(null), [taxi, setTaxi] = useState(true), [gates, setGates] = useState(true), [best, setBest] = useState(0)
  const sim = simRef.current, live = useRef({ season, taxi, gates, active: [] as string[], phase, fast, sel }), picked = sel && sim?.planes.includes(sel) ? sel : null

  const flow = sim?.flow ?? null, active = flow ? [...new Set([...flow.arrivals, ...flow.departures])] : [], w = sim?.weather
  Object.assign(live.current, { season, taxi, gates, active, phase, fast, sel: picked })
  const hour = sim?.hour ?? startAt, dark = darkness(hour, season), [up, down] = SUN[season], golden = Math.max(0, 1 - Math.min(Math.abs(hour - up), Math.abs(hour - down)) / 1.3)
  const list = useMemo(() => (field && w ? ends(field.runways, w.from, w.kmh, w.surface, w.gust) : []), [field, w, tick])

  const planRef = useRef(plan); planRef.current = plan
  const fresh = useCallback((f: Airfield, s: Season, h: number) => { const q = new Sim(f, s, h, Math.random, planRef.current); q.onSound = sound.play; simRef.current = q; if (scene.current) scene.current.sim = q; setSel(null); setTick((t) => t + 1); return q }, [])

  useEffect(() => {
    let dead = false, stop = () => {}
    setBest(readBest())
    ;(async () => {
      const get = async (f: string) => { const r = await fetch(`./data/${f}.json`); if (!r.ok) throw new Error(`${f} data did not load (${r.status})`); return r.json() }
      const [a, r, Phaser, { AirfieldScene }, { MapPainter }] = await Promise.all([get('airfield') as Promise<Airfield>, get('roads') as Promise<Roads>, import('phaser'), import('../game/AirfieldScene'), import('../game/mapPainter'), document.fonts?.load('700 12px Overpass').catch(() => {})])
      if (dead) return
      const painter = new MapPainter(a, r); await painter.load(live.current.season); if (dead) return
      const p: MapPainter = painter, host = box.current!, M = 1.3, still = matchMedia('(prefers-reduced-motion: reduce)').matches
      const s = (scene.current = new AirfieldScene(a, r, () => { if (!dead) { apply(); setReady(true) } })); fresh(a, live.current.season, 12)
      const game = new Phaser.Game({ type: Phaser.WEBGL, parent: stage.current!, transparent: true, antialias: true, scale: { mode: Phaser.Scale.RESIZE }, scene: s, audio: { noAudio: true }, input: { mouse: false, touch: false, keyboard: false }, banner: false })
      const v = { x: 0, y: 0, z: 0.1 }, drawn = { ...v }; let timer = 0, w = 1, h = 1, drag: Drag | null = null
      let pad = { l: 0, r: 0, t: 0, b: 0 }
      const cam = (): Cam => ({ ...v, w, h, pad })
      // panels float over the map on a computer, so the field is framed in the space between them
      const measure = () => { const q = (s: string) => host.parentElement!.querySelector(s)!.getBoundingClientRect(), m = host.getBoundingClientRect(); pad = innerWidth > 1080 ? { l: q('.left').right - m.left, r: m.right - q('.right').left, t: q('header').bottom - m.top, b: 0 } : { l: 0, r: 0, t: 0, b: 0 } }
      const fitZoom = () => Math.min((w - pad.l - pad.r) / 6050, (h - pad.t - pad.b) / 4500)
      const least = () => Math.max(w / 22700, h / 19500)
      const centre = (x: number, y: number, z: number) => Object.assign(v, { z, x: x - (pad.l - pad.r) / 2 / z, y: y - (pad.t - pad.b) / 2 / z })
      const limit = () => { v.z = Math.max(least(), Math.min(2.4, v.z)); const X = Math.max(0, 11380 - w / 2 / v.z), Y = Math.max(0, 9780 - h / 2 / v.z); v.x = Math.max(-X, Math.min(X, v.x)); v.y = Math.max(-Y, Math.min(Y, v.y)) }
      const paint = () => {
        const d = Math.min(2, devicePixelRatio || 1), cw = Math.round(w * M), ch = Math.round(h * M)
        for (const c of [map.current!, lamps.current!, names.current!]) { if (c.width !== Math.round(cw * d) || c.height !== Math.round(ch * d)) { c.width = Math.round(cw * d); c.height = Math.round(ch * d) } Object.assign(c.style, { width: `${cw}px`, height: `${ch}px`, left: `${(w - cw) / 2}px`, top: `${(h - ch) / 2}px` }) }
        const q = { ...v, w: cw, h: ch, dpr: d }, o = live.current
        p.paint(map.current!.getContext('2d')!, q); p.paintLabels(names.current!.getContext('2d')!, q, o); p.paintLights(lamps.current!.getContext('2d')!, q, o.active); Object.assign(drawn, v); place()
      }
      const place = () => { const k = v.z / drawn.z, t = `translate(${(drawn.x - v.x) * v.z}px, ${(drawn.y - v.y) * v.z}px) scale(${k})`; for (const c of [map, lamps, names]) c.current!.style.transform = t; if (s.cameras?.main) s.setView(v.x, v.y, v.z) }
      const apply = () => { limit(); place(); clearTimeout(timer); timer = window.setTimeout(paint, 110) }
      const resize = () => { const first = w === 1; w = host.clientWidth || 1; h = host.clientHeight || 1; const d = Math.min(2, devicePixelRatio || 1); hud.current!.width = w * d; hud.current!.height = h * d; measure(); if (first) centre(-40, 0, fitZoom()); limit(); paint() }
      const ro = new ResizeObserver(resize); ro.observe(host); refresh.current = () => { p.load(live.current.season).then(() => { if (!dead) paint() }, (e) => { if (!dead) setError(String(e.message ?? e)) }); paint() }
      const zoom = (k: number, px = w / 2, py = h / 2) => { const wx = v.x + (px - w / 2) / v.z, wy = v.y + (py - h / 2) / v.z; v.z *= k; limit(); v.x = wx - (px - w / 2) / v.z; v.y = wy - (py - h / 2) / v.z; apply() }
      view.current = { zoom, home: () => { centre(-40, 0, fitZoom()); apply() }, wide: () => { centre(0, 0, Math.max(least(), fitZoom() * 0.42)); apply() }, look: (q) => { if (q.alt > 0) return; const c = spot(cam(), q); if (c.off) { v.x = q.x; v.y = q.y; apply() } } }
      const size = (q: Plane) => lengthOf(q) * (s.cameras?.main ? s.scaleOf(q) : 1)
      let ui = 0
      s.onFrame = (ms) => {
        const q = simRef.current!, o = live.current
        if (o.phase === 'play') { for (let i = 0; i < o.fast; i++) q.step(Math.min(ms, 80) / 1000); if (q.over) { setPhase('over'); setBest((b) => { const n = Math.max(b, Math.round(q.score)); try { localStorage.setItem('pearson-tower-best', String(n)) } catch {} return n }) } }
        const wx = q.weather; Object.assign(s.state, { hour: q.hour, season: o.season, dark: darkness(q.hour, o.season), from: wx.from, wind: wx.kmh, snowing: wx.sky === 'snow', raining: wx.sky === 'rain', speed: o.fast, paused: o.phase === 'pause' || o.phase === 'over' })
        if (drag && !q.planes.includes(drag.p)) drag = null
        drawHud(hud.current!.getContext('2d')!, cam(), q, o.sel, drag, size, Math.min(2, devicePixelRatio || 1), still)
        music.tick(sound.ac)
        engines.update(sound.ac, q, cam(), o.phase === 'play', o.sel, ms)
        if ((ui += ms) > 125) { ui = 0; measure(); setTick((t) => t + 1) }
      }
      const pts = new Map<number, Pt>(); let gap = 0, down0: Pt = [0, 0], grab: Plane | null = null
      const xy = (e: PointerEvent): Pt => { const b = host.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top] }
      const hit = (at: Pt) => { let b: Plane | null = null, bd = 1; for (const q of simRef.current!.planes) { const c = spot(cam(), q); if (c.off && (!q.alt || q.mode === 'climb')) continue; const R = q.mode === 'gate' && !q.ready ? Math.max(8, size(q) * v.z * 0.5) : Math.max(20, size(q) * v.z * 0.6), d = Math.hypot(c.x - at[0], c.y - at[1]) / R + (q.mode === 'gate' && !q.ready ? 0.35 : 0); if (d < bd) { bd = d; b = q } } return b }
      /** Works out what a drag would do if released here. */
      const aim = (q: Plane, at: Pt): Drag => {
        const g = simRef.current!, wx = v.x + (at[0] - w / 2) / v.z, wy = v.y + (at[1] - h / 2) / v.z, o: Drag = { p: q, at, end: null, roll: null, gate: -1 }
        const flying = q.kind === 'arr' && ['inbound', 'final', 'around'].includes(q.mode), ground = q.kind === 'dep' && (q.mode === 'taxi' || q.mode === 'gate' || q.mode === 'lined')
        const hold = g.nextHold(q), e = q.rw ? g.ground.ends[q.rw] : null
        if (ground && e && (q.mode === 'lined' || (hold?.line && hold.d - q.d < 160))) { const r = g.rel(wx, wy, e); if (Math.abs(r.o) < Math.max(140, 26 / v.z) && -r.s > 60 && -r.s < e.L * 0.9) { o.roll = -r.s > e.L * 0.22 || q.mode === 'lined' ? 'go' : 'line'; return o } }
        if (flying || (ground && q.mode !== 'lined')) { let bd = Math.max(62, 620 * v.z); for (const x of Object.values(g.ground.ends)) { const c = [(x.t[0] - v.x) * v.z + w / 2, (x.t[1] - v.y) * v.z + h / 2], d = Math.hypot(c[0] - at[0], c[1] - at[1]); if (d < bd) { bd = d; o.end = x.id } } }
        if (!o.end && q.kind === 'arr' && q.mode === 'taxi') { let bd = Math.max(60, 24 / v.z); a.stands.forEach((t, i) => { const d = Math.hypot(t.p[0] - wx, t.p[1] - wy); if (d < bd) { bd = d; o.gate = i } }) }
        return o
      }
      const down = (e: PointerEvent) => { if ((e.target as HTMLElement).closest('button')) return; sound.wake(); try { host.setPointerCapture(e.pointerId) } catch {} const at = xy(e); pts.set(e.pointerId, at); gap = 0; const chip = pts.size === 1 && live.current.phase === 'play' ? chipAt(at) : null; if (chip && simRef.current!.quick(chip.p)?.id === chip.id) { simRef.current!.order(chip.p, chip.id); setSel(chip.p); grab = null; drag = null; down0 = at; return } if (pts.size === 1) { down0 = at; grab = live.current.phase === 'play' || live.current.phase === 'pause' || live.current.phase === 'look' ? hit(at) : null; if (grab) setSel(grab) } else { grab = null; drag = null } }
      const move = (e: PointerEvent) => {
        const o = pts.get(e.pointerId); if (!o) { host.style.cursor = hit(xy(e)) ? 'pointer' : ''; return } const n = xy(e); pts.set(e.pointerId, n)
        if (pts.size > 1) { const [q, u] = [...pts.values()], d = Math.hypot(q[0] - u[0], q[1] - u[1]); if (gap) zoom(d / gap, (q[0] + u[0]) / 2, (q[1] + u[1]) / 2); gap = d; return }
        if (grab) { if (drag || Math.hypot(n[0] - down0[0], n[1] - down0[1]) > 8) drag = aim(grab, n) } else { v.x -= (n[0] - o[0]) / v.z; v.y -= (n[1] - o[1]) / v.z; apply() }
      }
      const up = (e: PointerEvent) => {
        if (!pts.delete(e.pointerId)) return; gap = 0
        if (e.type === 'pointerup' && !grab && Math.hypot(xy(e)[0] - down0[0], xy(e)[1] - down0[1]) < 6) setSel(null)
        if (drag && e.type === 'pointerup' && live.current.phase !== 'look') { const q = simRef.current!, d = aim(drag.p, xy(e)); if (d.roll) q.order(d.p, d.roll); else if (d.end) q.assign(d.p, d.end); else if (d.gate >= 0) q.toGate(d.p, d.gate); else if (d.p.kind === 'arr' && d.p.alt > 0) q.vector(d.p, [v.x + (d.at[0] - w / 2) / v.z, v.y + (d.at[1] - h / 2) / v.z]) }
        drag = null; grab = null
      }
      const wheel = (e: WheelEvent) => { e.preventDefault(); const b = host.getBoundingClientRect(); zoom(Math.exp(-e.deltaY * 0.0014), e.clientX - b.left, e.clientY - b.top) }
      host.addEventListener('pointerdown', down); host.addEventListener('pointermove', move); host.addEventListener('pointerup', up); host.addEventListener('pointercancel', up); host.addEventListener('wheel', wheel, { passive: false })
      const hide = () => { if (document.hidden) setPhase((q) => (q === 'play' ? 'pause' : q)) }; document.addEventListener('visibilitychange', hide)
      stop = () => { clearTimeout(timer); ro.disconnect(); document.removeEventListener('visibilitychange', hide); host.removeEventListener('pointerdown', down); host.removeEventListener('pointermove', move); host.removeEventListener('pointerup', up); host.removeEventListener('pointercancel', up); host.removeEventListener('wheel', wheel); game.destroy(true) }
      setField(a); if (/[?&]test/.test(location.search)) (window as unknown as { pearson: unknown }).pearson = { get sim() { return simRef.current }, cam, engines }
    })().catch((e) => !dead && setError(e instanceof Error ? e.message : String(e)))
    return () => { dead = true; stop() }
  }, [fresh])

  const actives = active.join()
  useEffect(() => { refresh.current() }, [season, taxi, gates, actives, ready])
  useEffect(() => { setMute(recall('mute', 0) === 1); setLoud(recall('loud', 70)); setTune(recall('music', 1) === 1); setTuneLoud(recall('music-loud', 50)); setRecalled(true) }, [])
  useEffect(() => { sound.mute = engines.mute = mute; engines.volume = loud / 100; music.on = tune; music.volume = tuneLoud / 100; if (recalled) { keep('mute', Number(mute)); keep('loud', loud); keep('music', Number(tune)); keep('music-loud', tuneLoud) } }, [mute, loud, tune, tuneLoud, recalled])
  const flipSound = () => { sound.wake(); setMute(!mute) }, flipMusic = () => { sound.wake(); setTune(!tune) }
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'Space' && !(e.target as HTMLElement).closest('button,input')) { e.preventDefault(); setPhase((q) => (q === 'play' ? 'pause' : q === 'pause' ? 'play' : q)) } }; addEventListener('keydown', k); return () => removeEventListener('keydown', k) }, [])

  const begin = () => { if (!field) return; sound.wake(); fresh(field, season, startAt); setPhase('play') }
  const pickSeason = (s: Season) => { setSeason(s); if (field) fresh(field, s, startAt) }
  const pickStart = (h: number) => { setStartAt(h); if (field) fresh(field, season, h) }
  const choose = (p: Plane) => { setSel(p); view.current.look(p); if (innerWidth <= 820) document.getElementById('flight-card')?.scrollIntoView({ block: 'start' }) }
  const strips = sim ? sim.planes.filter((p) => (p.mode !== 'gate' || p.ready) && !(p.mode === 'climb' && p.paid)).sort((a, b) => Number(sim.needs(b)) - Number(sim.needs(a)) || a.id - b.id) : []
  const log = sim ? sim.log.filter((l) => sim.time - l.t < 7).slice(-3) : [], playing = phase === 'play' || phase === 'pause', own = w ? !w.auto : false

  return (
    <main>
      <header>
        <h1>Pearson Tower</h1>
        <p><b>{clockText(hour)}</b> {season}</p>
        {w && <p><b>{point(w.from)} {Math.round(w.kmh)}km/h</b>, Gusts: <b>{Math.round(Math.max(w.gust, w.kmh))}km/h</b></p>}
        {flow && <p className="use">Landing <b>{flow.arrivals.join(', ')}</b> Departing <b>{flow.departures.join(', ')}</b></p>}
        {sim && phase !== 'menu' && phase !== 'look' && <p className="score"><span><b>{Math.round(sim.score)}</b> points</span><span><b>{sim.landed}</b> landed</span><span><b>{sim.departed}</b> departed</span><span className="strikes" aria-label={`${sim.strikes} of 3 strikes`}>Strikes {[0, 1, 2].map((i) => <i key={i} className={i < sim.strikes ? 'hit' : ''} />)}</span></p>}
        <p className="ctl audio"><button aria-pressed={tune} title={tune ? 'Music is on' : 'Music is off'} onClick={flipMusic}>♪ Music</button><button aria-pressed={!mute} title={mute ? 'Sound is off' : 'Sound is on'} onClick={flipSound}>Sound</button></p>
        {playing && <p className="ctl"><button aria-pressed={fast === 2} onClick={() => setFast(fast === 2 ? 1 : 2)}>2× speed</button><button onClick={() => setPhase(phase === 'play' ? 'pause' : 'play')}>{phase === 'play' ? 'Pause' : 'Resume'}</button></p>}
      </header>
      <aside className="left">
        <section><h2>Radar</h2>{sim && <Radar sim={sim} selected={picked} onPick={choose} tick={tick} />}</section>
        <section className="dialbox"><h2>{'Wind and runways'}</h2>
          <WindDial from={w?.from ?? 0} kmh={w?.kmh ?? 0} active={active} runways={field?.runways ?? []} onChange={(d) => { if (w && own) { w.from = d; setTick(tick + 1) } }} />
          <p className="note">{flow?.why} {w && !flow?.why.includes('limit') && `Pearson's crosswind limit right now is ${CROSS_LIMIT[w.surface]} km/h.`}</p>
        </section>
      </aside>
      <div className="map" ref={box}>
        <canvas ref={map} /><div className="gold" style={{ opacity: golden * 0.3 }} /><div className="night" style={{ opacity: dark * 0.8 }} /><canvas ref={lamps} style={{ opacity: Math.max(0, dark * 1.25 - 0.2) }} /><canvas ref={names} />
        <div className="stage" ref={stage} /><canvas className="hud" ref={hud} />
        <div className="log" aria-live="polite">{phase !== 'menu' && log.map((l) => <p key={`${l.t}${l.text}`} className={l.bad ? 'bad' : ''}>{l.text}</p>)}</div>
        <div className="zoom"><button aria-label="Zoom in" onClick={() => view.current.zoom(1.6)}>+</button><button aria-label="Zoom out" onClick={() => view.current.zoom(1 / 1.6)}>&minus;</button><button className="fit" onClick={() => view.current.home()}>Airfield</button><button className="fit" onClick={() => view.current.wide()}>Approaches</button></div>
        {(!ready || error) && <p className="wait" role="status">{error ? `The airfield could not load: ${error}` : 'Laying out the airfield…'}</p>}
        {ready && !error && (phase === 'menu' || phase === 'over' || phase === 'pause') && <div className="veil"><div className="menu" role="dialog" aria-label="Shift menu">
          {phase === 'over' && sim ? <><h2>Three strikes</h2><p>{sim.over}. You landed {sim.landed} and sent off {sim.departed} for {Math.round(sim.score)} points{sim.score >= best ? ', your best yet' : `. Your best is ${best}`}.</p></> : phase === 'pause' ? <><h2>Paused</h2><p>You can still select aircraft and give orders.</p></> : <><h2>Take the tower</h2><p>Bring aircraft in, send them out, and keep them from touching. Three strikes end the shift.</p></>}
          {phase !== 'pause' && <><div className="seg" role="group" aria-label="Season">{SEASONS.map((s) => <button key={s} aria-pressed={season === s} onClick={() => pickSeason(s)}>{s}</button>)}</div>
            <div className="seg" role="group" aria-label="Construction">{([['off', 'No closures'], ['later', 'Closures later'], ['early', 'Closures now']] as [Closures, string][]).map(([k, n]) => <button key={k} aria-pressed={plan === k} onClick={() => setPlan(k)}>{n}</button>)}</div>
            <div className="seg" role="group" aria-label="Start time">{STARTS.map((s) => <button key={s.n} aria-pressed={startAt === s.h} onClick={() => pickStart(s.h)}>{s.n}</button>)}</div></>}
          <div className="row"><button className="main" onClick={phase === 'pause' ? () => setPhase('play') : begin}>{phase === 'pause' ? 'Resume' : phase === 'over' ? 'Try again' : 'Start shift'}</button>{phase === 'pause' ? <button onClick={() => { if (field) fresh(field, season, startAt); setPhase('menu') }}>End shift</button> : <button onClick={() => { if (phase === 'over' && field) fresh(field, season, startAt); setPhase('look') }}>Look around</button>}</div>
          {phase === 'menu' && <ul><li><b>Arrivals:</b> drag one to any runway end, or to open sky to send it around.</li><li><b>Departures:</b> they wait at the gate. Drag one to either end of any runway, or tap it and choose. At the runway, press Take off.</li><li><b>Taxiways:</b> pilots queue behind traffic, but you sort out crossing and head-on conflicts.</li><li><b>Closures:</b> crews shut runways and taxiways as the shift goes on. You get a warning first.</li><li><b>Wind:</b> any runway is allowed. Green is easy; red will probably end in the grass.</li></ul>}
        </div></div>}
        {phase === 'look' && <button className="back" onClick={() => setPhase('menu')}>Back to menu</button>}
      </div>
      <aside className="right">
        <section id="flight-card">{picked && sim ? <FlightCard sim={sim} plane={picked} /> : <><h2>Flight card</h2><p>Tap an aircraft, a radar contact or a strip to see its details and orders.</p></>}</section>
        {sim && sim.works.length > 0 && <section className="works"><h2>Closures</h2><ul>{sim.works.map((o) => { const s = Math.max(0, Math.ceil((o.on ? o.until : o.from) - sim.time)); return <li key={o.id} className={o.on ? 'on' : ''}><b>{o.name}</b><span>{o.job[0].toUpperCase() + o.job.slice(1)}. {o.on ? 'Reopens' : 'Closes'} in {Math.floor(s / 60)}:{String(s % 60).padStart(2, '0')}</span></li> })}</ul></section>}
        <section className="strips"><h2>Flight strips</h2>{strips.length ? <ul>{strips.map((p) => <li key={p.id}><button className={`${p.kind}${sim!.needs(p) ? ' need' : ''}`} aria-pressed={p === picked} onClick={() => choose(p)}><b>{p.tag}</b><b>{p.ready || (p.kind === 'arr' && p.mode === 'taxi') ? '' : p.rw}</b><span>{p.kind === 'arr' ? p.city.name : `to ${p.city.name}`}</span><span>{sim!.status(p)}</span></button>{playing && sim!.quick(p) && <button className="main now" aria-label={`${sim!.quick(p)!.label}, ${p.no}`} onClick={() => { sim!.order(p, sim!.quick(p)!.id); setTick(tick + 1) }}>{sim!.quick(p)!.label}</button>}</li>)}</ul> : <p>No traffic yet.</p>}</section>
        <section className="more"><details><summary>Weather, sound and labels</summary>
          <div className="row"><button aria-pressed={own} onClick={() => { if (w) { w.auto = !w.auto; setTick(tick + 1) } }}>Set my own weather</button></div>
          {w && own && <><label>Wind speed <output>{Math.round(w.kmh)} km/h</output><input id="wind-speed" type="range" min={0} max={90} value={Math.round(w.kmh)} onChange={(e) => { w.kmh = +e.target.value; w.gust = w.kmh * 1.3; setTick(tick + 1) }} /></label><div className="seg" role="group" aria-label="Weather">{(['clear', 'rain', 'snow'] as Sky[]).map((s) => <button key={s} aria-pressed={w.sky === s} onClick={() => { w.sky = s; setTick(tick + 1) }}>{s}</button>)}</div><p className="note">Drag the wind dial to turn the wind.</p></>}
          <div className="row"><button aria-pressed={taxi} onClick={() => setTaxi(!taxi)}>Taxiway letters</button><button aria-pressed={gates} onClick={() => setGates(!gates)}>Gate numbers</button></div>
          {!mute && <label>Engine volume <output>{loud}%</output><input id="engine-volume" type="range" min={0} max={100} value={loud} onChange={(e) => setLoud(+e.target.value)} /></label>}
          {tune && <label>Music volume <output>{tuneLoud}%</output><input id="music-volume" type="range" min={0} max={100} value={tuneLoud} onChange={(e) => setTuneLoud(+e.target.value)} /></label>}
          <details><summary>All runways now</summary><table><thead><tr><th>Runway</th><th>Ahead</th><th>Cross</th><th>Length</th></tr></thead><tbody>{list.map((e) => <tr key={e.id} className={sim?.shut(e.id) ? 'bad' : active.includes(e.id) ? 'on' : ''}><th scope="row">{e.id}</th><td>{Math.round(Math.abs(e.head))} {Math.round(e.head) < 0 ? 'tail' : 'head'}</td><td>{Math.round(e.cross)}</td><td>{Math.round(e.length).toLocaleString('en-CA')} m</td></tr>)}</tbody></table></details>
          <p className="note">Private fan project. Not for navigation. Airfield survey: X-Plane apt.dat and FlightGear groundnet (GPL), with runway ends from OurAirports. Roads: Ontario road network. Aerial photos: Region of Peel and City of Mississauga 2020 to 2022, City of Toronto, and Sentinel-2 cloudless by EOX (contains modified Copernicus Sentinel data 2020).</p>
        </details></section>
      </aside>
    </main>
  )
}
