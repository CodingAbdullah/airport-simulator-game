import type { Plane, Sim } from '../lib/sim'

/** Synthesised engine character by aircraft size. Frequencies in Hz at full power. */
type Voice = { prop?: boolean; rumble: number; roar: number; hiss: number; whine: number; whineVol: number; buzz: number; buzzVol: number; blade: number; loud: number; spool: number; reverse: number; tyres: number }
const GROUPS: Record<string, Voice> = {
  light: { prop: true, rumble: 170, roar: 480, hiss: 0.1, whine: 2300, whineVol: 0.012, buzz: 0, buzzVol: 0, blade: 116, loud: 0.5, spool: 1.4, reverse: 0.35, tyres: 1500 },
  turboprop: { prop: true, rumble: 140, roar: 420, hiss: 0.14, whine: 1750, whineVol: 0.02, buzz: 0, buzzVol: 0, blade: 84, loud: 0.72, spool: 1.1, reverse: 0.7, tyres: 1250 },
  regional: { rumble: 190, roar: 900, hiss: 0.42, whine: 3100, whineVol: 0.05, buzz: 0, buzzVol: 0, blade: 0, loud: 0.62, spool: 0.8, reverse: 0.6, tyres: 1150 },
  medium: { rumble: 125, roar: 560, hiss: 0.3, whine: 2150, whineVol: 0.042, buzz: 148, buzzVol: 0.06, blade: 0, loud: 0.82, spool: 0.6, reverse: 0.8, tyres: 900 },
  heavy: { rumble: 82, roar: 330, hiss: 0.2, whine: 1350, whineVol: 0.04, buzz: 96, buzzVol: 0.13, blade: 0, loud: 1.05, spool: 0.4, reverse: 0.95, tyres: 640 },
  four: { rumble: 62, roar: 270, hiss: 0.24, whine: 1080, whineVol: 0.045, buzz: 74, buzzVol: 0.1, blade: 0, loud: 1.2, spool: 0.36, reverse: 1, tyres: 520 },
  hercules: { prop: true, rumble: 98, roar: 300, hiss: 0.16, whine: 1450, whineVol: 0.025, buzz: 0, buzzVol: 0, blade: 102, loud: 1, spool: 1, reverse: 0.85, tyres: 800 },
  airlifter: { rumble: 92, roar: 460, hiss: 0.5, whine: 1650, whineVol: 0.07, buzz: 0, buzzVol: 0, blade: 0, loud: 1.2, spool: 0.45, reverse: 1.1, tyres: 600 },
}
/** Every type gets its own voice: a size group plus what makes that aircraft recognisable. */
const TYPE: Record<string, [string, Partial<Voice>]> = {
  C208: ['light', {}],
  Q400: ['turboprop', {}],
  C130J: ['hercules', {}],
  E175: ['regional', { whine: 2850, hiss: 0.36, roar: 820 }],
  CRJ9: ['regional', { whine: 3650, hiss: 0.56, roar: 1080, rumble: 215, loud: 0.68 }], // small rear engines, sharp and hissy
  A220: ['medium', { whine: 1720, whineVol: 0.055, buzz: 0, buzzVol: 0, hiss: 0.2, roar: 470, loud: 0.7, tyres: 960 }], // geared fan: a soft hum, no buzz
  E195: ['medium', { whine: 1880, whineVol: 0.05, buzz: 0, buzzVol: 0, hiss: 0.24, roar: 520, loud: 0.72, tyres: 1000 }],
  A320: ['medium', { whine: 2240, buzz: 152, roar: 580 }],
  B737: ['medium', { whine: 2480, whineVol: 0.048, buzz: 166, buzzVol: 0.075, roar: 640, tyres: 930 }],
  A321: ['medium', { whine: 2060, buzz: 139, buzzVol: 0.07, roar: 530, rumble: 115, loud: 0.9, tyres: 830 }],
  B757: ['medium', { whine: 1580, buzz: 121, buzzVol: 0.1, roar: 430, rumble: 100, loud: 1.02, spool: 0.7, tyres: 780 }], // overpowered and throaty
  B767: ['heavy', { whine: 1450, buzz: 109, buzzVol: 0.12, roar: 380, rumble: 90, loud: 1 }],
  A330: ['heavy', { whine: 1560, buzz: 101, buzzVol: 0.11, roar: 350, rumble: 86, loud: 1.02 }],
  B787: ['heavy', { whine: 1240, whineVol: 0.034, buzz: 90, buzzVol: 0.07, hiss: 0.26, roar: 310, loud: 0.86, tyres: 620 }],
  A350: ['heavy', { whine: 1130, whineVol: 0.03, buzz: 84, buzzVol: 0.06, hiss: 0.22, roar: 285, loud: 0.84, tyres: 600 }],
  B777: ['heavy', { whine: 1010, buzz: 78, buzzVol: 0.17, roar: 300, rumble: 72, loud: 1.2, spool: 0.36, tyres: 560 }], // giant engines, deep buzz-saw
  B747: ['four', { whine: 1180, buzz: 88, buzzVol: 0.13, roar: 320, rumble: 68, loud: 1.28 }],
  A380: ['four', { whine: 900, buzz: 66, buzzVol: 0.08, roar: 235, rumble: 56, loud: 1.1, tyres: 480 }],
  C17: ['airlifter', {}],
}
export const VOICES: Record<string, Voice> = Object.fromEntries(Object.entries(TYPE).map(([t, [g, own]]) => [t, { ...GROUPS[g], ...own }]))
export const voiceOf = (type: string) => (type in VOICES ? type : 'A320')

const noises = new WeakMap<BaseAudioContext, AudioBuffer>()
function noise(ac: BaseAudioContext) {
  let b = noises.get(ac); if (b) return b
  const n = ac.sampleRate * 4; b = ac.createBuffer(1, n, ac.sampleRate); const d = b.getChannelData(0), fade = ac.sampleRate / 10; let s = 22222
  for (let i = 0; i < n; i++) { s = (s * 16807) % 2147483647; d[i] = (s / 2147483647) * 2 - 1 }
  for (let i = 0; i < fade; i++) d[i] = d[i] * (i / fade) + d[n - fade + i] * (1 - i / fade)
  noises.set(ac, b); return b
}

/** One aircraft's engines: jet roar from filtered noise, plus fan whine, fan buzz or propeller beat. */
export class Engine {
  readonly v: Voice; private ac: BaseAudioContext; private out: GainNode; private pan: StereoPannerNode; private air: BiquadFilterNode; power = 0.1
  private sources: AudioScheduledSourceNode[] = []; private low: BiquadFilterNode; private lowG: GainNode; private mid: BiquadFilterNode; private midG: GainNode; private hi: BiquadFilterNode; private hiG: GainNode
  private whine: OscillatorNode[]; private whineG: GainNode; private beat: OscillatorNode[] = []; private beatG: GainNode; private beatF: BiquadFilterNode
  constructor(ac: BaseAudioContext, to: AudioNode, kind: string, seed = 0) {
    this.ac = ac; const v = (this.v = VOICES[kind])
    const gain = (x = 0) => { const g = ac.createGain(); g.gain.value = x; return g }, filter = (type: BiquadFilterType, f: number, q = 0.7) => { const b = ac.createBiquadFilter(); b.type = type; b.frequency.value = f; b.Q.value = q; return b }
    this.out = gain(); this.pan = ac.createStereoPanner(); this.air = filter('lowpass', 8000); this.air.connect(this.out).connect(this.pan).connect(to)
    const n = ac.createBufferSource(); n.buffer = noise(ac); n.loop = true; n.start(0, (seed * 0.37) % 3.5); this.sources.push(n)
    this.low = filter('lowpass', v.rumble, 0.9); this.lowG = gain(); n.connect(this.low).connect(this.lowG).connect(this.air)
    this.mid = filter('bandpass', v.roar, 0.6); this.midG = gain(); n.connect(this.mid).connect(this.midG).connect(this.air)
    this.hi = filter('highpass', 2200); this.hiG = gain(); n.connect(this.hi).connect(this.hiG).connect(this.air)
    const osc = (type: OscillatorType, f: number, to2: AudioNode) => { const o = ac.createOscillator(); o.type = type; o.frequency.value = f; o.connect(to2); o.start(); this.sources.push(o); return o }
    this.whineG = gain(); this.whineG.connect(this.air); this.whine = [osc('sine', v.whine, this.whineG), osc('triangle', v.whine * 1.007, this.whineG)]
    this.beatG = gain(); this.beatF = filter('lowpass', v.prop ? 620 : 900, 0.8); this.beatF.connect(this.beatG).connect(this.air)
    // two slightly different propeller or fan speeds make the slow throb heard from a real multi-engine aircraft
    const f = v.prop ? v.blade : v.buzz; if (f) this.beat = [osc('sawtooth', f, this.beatF), osc('sawtooth', f * 1.013, this.beatF)]
  }
  /** `power` 0..1, `air` is airframe rush 0..1, `level` 0..1 loudness at the listener, `shift` the Doppler factor. */
  set(power: number, rush: number, level: number, pan: number, far: number, shift: number, dt: number, at = this.ac.currentTime) {
    const v = this.v; this.power += (power - this.power) * Math.min(1, dt * (power > this.power ? v.spool * 1.6 : 2.6)); const p = this.power, k = 0.09, s = (a: AudioParam, x: number) => a.setTargetAtTime(x, at, k)
    s(this.low.frequency, v.rumble * (0.7 + p) * shift); s(this.lowG.gain, 1.5 * p ** 1.4 + 0.1 * rush)
    s(this.mid.frequency, v.roar * (0.55 + 0.75 * p) * shift); s(this.midG.gain, (v.prop ? 0.4 : 0.95) * p ** 1.25 + 0.2 * rush)
    s(this.hiG.gain, v.hiss * (0.22 * p + 0.1 * rush))
    // fan whine stands out at low power on approach; the deep buzz only appears near full power
    const spin = v.prop ? 0.86 + 0.14 * p : 0.48 + 0.52 * p; this.whine.forEach((o, i) => s(o.frequency, v.whine * spin * shift * (i ? 1.007 : 1))); s(this.whineG.gain, v.whineVol * (0.45 + 0.55 * (1 - Math.abs(p - 0.45))) * Math.min(1, p * 5))
    const f = v.prop ? v.blade : v.buzz; this.beat.forEach((o, i) => s(o.frequency, f * spin * shift * (i ? 1.013 : 1))); s(this.beatG.gain, v.prop ? 0.13 + 0.3 * p : v.buzzVol * Math.max(0, (p - 0.55) / 0.45))
    s(this.out.gain, level * v.loud); s(this.pan.pan, Math.max(-0.85, Math.min(0.85, pan))); s(this.air.frequency, Math.max(700, 9000 / (1 + far / 1400)))
  }
  end() { const t = this.ac.currentTime; this.out.gain.cancelScheduledValues(t); this.out.gain.setTargetAtTime(0, t, 0.25); for (const s of this.sources) s.stop(t + 1.6); setTimeout(() => this.pan.disconnect(), 1900) }
}

/** Tyres meeting the runway: higher and shorter for small aircraft, lower and longer for big ones. */
export function tyres(ac: BaseAudioContext, to: AudioNode, kind: string, level: number, pan: number) {
  const v = VOICES[kind], wheels = v.loud > 1 ? 3 : 2
  for (let i = 0; i < wheels; i++) { const t = ac.currentTime + i * 0.11, n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), p = ac.createStereoPanner(), len = 0.12 + 90 / v.tyres; n.buffer = noise(ac); f.type = 'bandpass'; f.Q.value = 5; f.frequency.setValueAtTime(v.tyres * 1.5, t); f.frequency.exponentialRampToValueAtTime(v.tyres, t + len); g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(level * 0.9, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + len); p.pan.value = pan; n.connect(f).connect(g).connect(p).connect(to); n.start(t, i); n.stop(t + len + 0.05) }
}

/** Engine power and airframe rush for whatever the aircraft is doing. */
export function throttle(p: Plane): [number, number] {
  const fast = Math.min(1, p.v / 80)
  switch (p.mode) {
    case 'takeoff': return p.stop ? [0.75, fast * 0.5] : [1, fast * 0.5]
    case 'climb': return [p.alt < 450 ? 0.95 : 0.78, 0.45]
    case 'around': return [1, 0.6]
    case 'final': return p.alt < 14 ? [0.14, 0.75] : [0.36 + 0.06 * Math.sin(p.x / 260), 0.7]
    case 'inbound': return [p.vs > 1 ? 0.7 : 0.3, 0.5]
    case 'rollout': return p.v > 34 && p.t > 5 ? [-1, fast * 0.6] : [0.12, fast * 0.6] // -1 = reverse thrust
    case 'lined': return p.go ? [0.4, 0] : [0.13, 0]
    default: return [0.12, 0]
  }
}

/** Keeps the nearest and loudest few aircraft sounding, heard from the middle of the view. */
export class EngineMix {
  volume = 0.7; mute = false; private live = new Map<number, { e: Engine; mode: string; d: number; fade: number }>(); private bus: GainNode | null = null; private ac: AudioContext | null = null
  private setup(ac: AudioContext) { this.ac = ac; const c = ac.createDynamicsCompressor(); c.threshold.value = -16; c.ratio.value = 5; this.bus = ac.createGain(); this.bus.gain.value = 0; this.bus.connect(c).connect(ac.destination) }
  get count() { return this.live.size }
  update(ac: AudioContext | null, sim: Sim, cam: { x: number; y: number; z: number; w: number; h: number }, on: boolean, sel: Plane | null, ms: number) {
    if (!ac || ac.state !== 'running') return
    if (this.ac !== ac) this.setup(ac)
    const dt = Math.min(0.1, ms / 1000), playing = on && !this.mute; this.bus!.gain.setTargetAtTime(playing ? this.volume * 0.62 : 0, ac.currentTime, 0.12)
    const ear = 420 + 0.12 / cam.z * 1000, reach = 1100 + 380 / cam.z
    const heard = (playing ? sim.planes : []).filter((p) => ['takeoff', 'climb', 'around', 'final', 'rollout', 'lined'].includes(p.mode) || (p.mode === 'inbound' && p.alt < 1100)).map((p) => {
      const dx = p.x - cam.x, dy = p.y - cam.y, d = Math.hypot(dx, dy, p.alt + ear); return { p, d, dx, level: Math.min(0.9, (reach / (reach + d)) ** 2 * 1.5) * (p === sel ? 1.25 : 1) * (p.mode === 'lined' ? 0.4 : 1) }
    }).filter((q) => q.level > 0.025).sort((a, b) => b.level - a.level).slice(0, 7)
    const keep = new Set(heard.map((q) => q.p.id))
    for (const { p, d, dx, level } of heard) {
      let l = this.live.get(p.id); if (!l) { l = { e: new Engine(ac, this.bus!, voiceOf(p.type), p.id), mode: p.mode, d, fade: 0 }; this.live.set(p.id, l) }
      const pan = (dx * cam.z) / (cam.w / 2), closing = dt > 0 ? (l.d - d) / dt : 0, shift = Math.max(0.86, Math.min(1.16, 1 + Math.max(-520, Math.min(520, closing)) / 3400))
      if (l.mode !== 'rollout' && p.mode === 'rollout') tyres(ac, this.bus!, voiceOf(p.type), level, Math.max(-0.8, Math.min(0.8, pan)))
      l.mode = p.mode; l.d = d; l.fade = Math.min(1, l.fade + dt * 1.4); let [power, rush] = throttle(p); if (power < 0) power = l.e.v.reverse * 0.85
      l.e.set(power, rush, level * l.fade, pan, d, shift, dt)
    }
    for (const [id, l] of this.live) if (!keep.has(id)) { l.e.end(); this.live.delete(id) }
  }
}
export const engines = new EngineMix()
