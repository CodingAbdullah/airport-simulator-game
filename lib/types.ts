/** All map coordinates are metres from the field centre: x east, y south. */
export type Pt = [number, number]
export type RunwayEnd = { id: string; p: Pt; displaced: number }
export type Runway = { width: number; a: RunwayEnd; b: RunwayEnd }
export type Stand = { p: Pt; h: number; name: string }
export type TaxiNode = { p: Pt; rw: number; gate?: string; codes?: string }
export type Airfield = {
  runways: Runway[]
  pavement: { s: number; n: string; r: Pt[][] }[]
  lines: Record<string, Pt[][]>
  stands: Stand[]
  tower: Pt
  net: { nodes: TaxiNode[]; arcs: [number, number, string, number][] }
  signs: { n: string; p: Pt }[]
  buildings: { n: string; h: number; p: Pt[] }[]
}
export type Road = { n: string; lanes: number; kmh: number; shield: number; p: Pt[] }
export type Roads = { named: Road[]; local: Pt[][] }
export type Season = 'winter' | 'spring' | 'summer' | 'fall'
export type Surface = 'dry' | 'wet' | 'snow'
