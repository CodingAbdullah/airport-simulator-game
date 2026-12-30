import type { Surface } from './types'

/** Approximate public figures. Weights in tonnes, speeds in m/s, accelerations in m/s². */
export type Perf = { empty: number; maxLand: number; maxTake: number; vref: number; vlof: number; accel: number; cross: number; climb: number }
export const PERF: Record<string, Perf> = {
  A220: { empty: 37, maxLand: 58, maxTake: 70, vref: 68, vlof: 70, accel: 1.65, cross: 65, climb: 13 },
  A320: { empty: 43, maxLand: 66, maxTake: 78, vref: 70, vlof: 75, accel: 1.56, cross: 65, climb: 12 },
  A321: { empty: 50, maxLand: 78, maxTake: 94, vref: 73, vlof: 79, accel: 1.52, cross: 65, climb: 11 },
  B737: { empty: 45, maxLand: 69, maxTake: 82, vref: 74, vlof: 78, accel: 1.56, cross: 63, climb: 12 },
  B757: { empty: 58, maxLand: 95, maxTake: 116, vref: 71, vlof: 76, accel: 1.65, cross: 56, climb: 14 },
  B767: { empty: 86, maxLand: 148, maxTake: 187, vref: 73, vlof: 80, accel: 1.45, cross: 60, climb: 11 },
  A330: { empty: 125, maxLand: 187, maxTake: 242, vref: 71, vlof: 80, accel: 1.38, cross: 74, climb: 10 },
  A350: { empty: 142, maxLand: 207, maxTake: 280, vref: 74, vlof: 84, accel: 1.42, cross: 70, climb: 11 },
  B787: { empty: 129, maxLand: 193, maxTake: 254, vref: 74, vlof: 83, accel: 1.4, cross: 74, climb: 11 },
  B777: { empty: 168, maxLand: 251, maxTake: 351, vref: 77, vlof: 88, accel: 1.5, cross: 70, climb: 10 },
  B747: { empty: 197, maxLand: 346, maxTake: 448, vref: 81, vlof: 90, accel: 1.45, cross: 60, climb: 9 },
  A380: { empty: 277, maxLand: 395, maxTake: 575, vref: 71, vlof: 84, accel: 1.35, cross: 65, climb: 8 },
  E175: { empty: 21.5, maxLand: 34, maxTake: 40, vref: 65, vlof: 70, accel: 1.63, cross: 70, climb: 13 },
  E195: { empty: 36, maxLand: 54, maxTake: 62, vref: 68, vlof: 73, accel: 1.67, cross: 70, climb: 13 },
  CRJ9: { empty: 21.8, maxLand: 34, maxTake: 38.3, vref: 72, vlof: 76, accel: 1.65, cross: 50, climb: 12 },
  Q400: { empty: 17.8, maxLand: 28, maxTake: 30.5, vref: 61, vlof: 63, accel: 1.9, cross: 59, climb: 10 },
  C208: { empty: 2.1, maxLand: 3.9, maxTake: 4, vref: 41, vlof: 38, accel: 1.8, cross: 37, climb: 5 },
  C130J: { empty: 36, maxLand: 59, maxTake: 74, vref: 60, vlof: 60, accel: 1.87, cross: 65, climb: 10 },
  C17: { empty: 128, maxLand: 202, maxTake: 265, vref: 62, vlof: 70, accel: 1.4, cross: 56, climb: 10 },
}
/** Average braking with reverse thrust. */
const BRAKE: Record<Surface, number> = { dry: 2.6, wet: 1.95, snow: 1.35 }
/** Share of the dry crosswind limit left. Snow is taken as ploughed, where airliners manage about 25 knots. */
const GRIP: Record<Surface, number> = { dry: 1, wet: 0.8, snow: 0.7 }
const DRAG: Record<Surface, number> = { dry: 0, wet: 0.05, snow: 0.2 }
export const TOUCHDOWN = 300
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v))

export type Air = { from: number; kmh: number; gust: number; surface: Surface }
export type Verdict = 'good' | 'costly' | 'risky' | 'dangerous'
export type Outlook = { head: number; cross: number; crossLimit: number; need: number; have: number; vRef: number; overrun: number; veer: number; risk: number; verdict: Verdict; brake: number; accel: number }

/** Speeds scale with the square root of weight. */
export const refSpeed = (type: string, tonnes: number) => PERF[type].vref * Math.sqrt(tonnes / PERF[type].maxLand)
/** Speed of an arrival from entering the map until it slows to land. Set by size: a Cessna is slowest, an A380 a little faster than an airliner. */
export const entrySpeed = (type: string, tonnes: number) => Math.max(84 * (0.6 + 0.07 * Math.log(PERF[type].maxTake)), refSpeed(type, tonnes) + 3)
export const liftSpeed = (type: string, tonnes: number) => PERF[type].vlof * Math.sqrt(tonnes / PERF[type].maxTake)

/** Works out one landing or takeoff before it happens. `heading` is true degrees; `have` is usable metres. */
export function outlook(kind: 'land' | 'take', type: string, tonnes: number, heading: number, have: number, air: Air): Outlook {
  const p = PERF[type], d = ((air.from - heading) * Math.PI) / 180
  const head = air.kmh * Math.cos(d), cross = Math.abs(Math.max(air.kmh, air.gust) * Math.sin(d)), h = head / 3.6
  const brake = BRAKE[air.surface], accel = Math.max(0.5, p.accel * (p.maxTake / tonnes) - DRAG[air.surface])
  let need: number, vRef: number
  if (kind === 'land') {
    vRef = refSpeed(type, tonnes)
    const float = Math.max(0, -head - 19) * 9 // strong tailwinds make the aircraft float past the touchdown point
    need = TOUCHDOWN + 120 + float + Math.max(12, vRef - h) ** 2 / (2 * brake)
  } else { vRef = liftSpeed(type, tonnes); need = Math.max(8, vRef - h) ** 2 / (2 * accel) + 60 }
  const crossLimit = p.cross * GRIP[air.surface], overrun = clamp((need / have - 0.93) / 0.14, 0, 1), veer = clamp((cross / crossLimit - 1) * 1.5, 0, 0.95)
  const risk = 1 - (1 - overrun) * (1 - veer)
  const verdict: Verdict = risk > 0.35 ? 'dangerous' : risk > 0 ? 'risky' : head < -9 || cross > crossLimit * 0.7 || need > have * 0.85 ? 'costly' : 'good'
  return { head, cross, crossLimit, need, have, vRef, overrun, veer, risk, verdict, brake, accel }
}
/** `luck` in 0..1 is fixed per aircraft, so the chance shown is the chance played. */
export const overruns = (o: Outlook, luck: number) => (o.need / o.have) * (0.93 + 0.14 * luck) > 1
export const actualNeed = (o: Outlook, luck: number) => o.need * (0.93 + 0.14 * luck)

/** How nimble an aircraft is: bank angle in turns, circuit size, and the height where it may turn after takeoff. */
export function agility(type: string) {
  const t = PERF[type].maxTake
  return t < 10 ? { bank: 36, circuit: 0.55, turnAt: 130 } : t < 45 ? { bank: 33, circuit: 0.68, turnAt: 190 } : t < 130 ? { bank: 27, circuit: 0.88, turnAt: 320 } : t < 400 ? { bank: 23, circuit: 1, turnAt: 430 } : { bank: 21, circuit: 1.1, turnAt: 500 }
}
