import type { Airfield, Pt } from './types'

export type End = { id: string; k: number; t: Pt; u: Pt; L: number; displaced: number; heading: number; phi: number }
export type Hold = { d: number; k: number; line: boolean; clear: boolean }
export type Route = { p: Pt[]; cum: number[]; len: number; holds: Hold[]; push: number; ids: number[] }
const HOLD = 78

/** Runway geometry plus shortest-path routing over the surveyed taxi network. */
export class Ground {
  ends: Record<string, End> = {}
  readonly nodes: { p: Pt; gate: boolean; on: Record<number, number> }[]
  private adj: { to: number; d: number; push: boolean }[][]
  readonly standNode: number[]
  readonly main: Set<number>
  readonly field: Airfield
  /** Taxiway nodes behind barriers. */
  shut = new Set<number>()
  constructor(field: Airfield) {
    this.field = field
    field.runways.forEach((r, k) => [[r.a, r.b], [r.b, r.a]].forEach(([e, o]) => { const dx = o.p[0] - e.p[0], dy = o.p[1] - e.p[1], L = Math.hypot(dx, dy); this.ends[e.id] = { id: e.id, k, t: e.p, u: [dx / L, dy / L], L, displaced: e.displaced, heading: (Math.atan2(dx, -dy) * 57.29578 + 360) % 360, phi: Math.atan2(dy, dx) } }))
    this.nodes = field.net.nodes.map((n) => ({ p: n.p, gate: !!n.gate, on: this.near(n.p, 26, 70) }))
    this.adj = this.nodes.map(() => [])
    const link = (a: number, b: number, push: boolean) => { if (a !== b && !this.adj[a].some((e) => e.to === b)) this.adj[a].push({ to: b, d: Math.hypot(this.nodes[a].p[0] - this.nodes[b].p[0], this.nodes[a].p[1] - this.nodes[b].p[1]), push }) }
    for (const [a, b, , push] of field.net.arcs) { link(a, b, !!push); link(b, a, !!push) }
    // taxiways the source leaves a few metres short of a runway: extend them onto it
    this.nodes.slice().forEach((n, i) => {
      if (n.gate || this.adj[i].length !== 1 || Object.keys(n.on).length) return
      const [k, s] = Object.entries(this.near(n.p, 145, 20))[0] ?? []; if (k === undefined) return
      const r = field.runways[+k], L = Math.hypot(r.b.p[0] - r.a.p[0], r.b.p[1] - r.a.p[1]), q: Pt = [r.a.p[0] + ((r.b.p[0] - r.a.p[0]) * s) / L, r.a.p[1] + ((r.b.p[1] - r.a.p[1]) * s) / L]
      this.nodes.push({ p: q, gate: false, on: { [k]: s } }); this.adj.push([]); link(i, this.nodes.length - 1, false); link(this.nodes.length - 1, i, false)
    })
    const main = this.reach(this.nodeNear(this.ends['23'].t, (i) => this.adj[i].length > 0))
    this.main = main
    this.standNode = field.stands.map((s) => { let best = -1, bd = 130; this.nodes.forEach((n, i) => { if (!main.has(i)) return; const d = Math.hypot(n.p[0] - s.p[0], n.p[1] - s.p[1]) - (n.gate ? 25 : 0); if (d < bd) { bd = d; best = i } }); return best })
  }
  private reach(s: number) { const seen = new Set([s]), q = [s]; while (q.length) for (const e of this.adj[q.pop()!]) if (!seen.has(e.to)) { seen.add(e.to); q.push(e.to) } return seen }
  /** Runways whose strip contains this point, with distance along from end `a`. */
  near(p: Pt, wide: number, extra = 30) { const o: Record<number, number> = {}; this.field.runways.forEach((r, k) => { const L = Math.hypot(r.b.p[0] - r.a.p[0], r.b.p[1] - r.a.p[1]), ux = (r.b.p[0] - r.a.p[0]) / L, uy = (r.b.p[1] - r.a.p[1]) / L, dx = p[0] - r.a.p[0], dy = p[1] - r.a.p[1], s = dx * ux + dy * uy; if (Math.abs(dy * ux - dx * uy) < wide && s > -extra && s < L + extra) o[k] = s }); return o }
  nodeNear(p: Pt, ok: (i: number) => boolean) { let b = -1, bd = 1e9; this.nodes.forEach((n, i) => { const d = Math.hypot(n.p[0] - p[0], n.p[1] - p[1]); if (d < bd && ok(i)) { bd = d; b = i } }); return b }
  along(e: End, p: Pt) { return (p[0] - e.t[0]) * e.u[0] + (p[1] - e.t[1]) * e.u[1] }
  /** Places an aircraft can leave the runway, by distance from this end. */
  exits(e: End) { return this.nodes.map((n, i) => ({ i, s: this.along(e, n.p) })).filter(({ i, s }) => e.k in this.nodes[i].on && this.main.has(i) && !this.shut.has(i) && s > -70 && s < e.L + 60 && this.adj[i].some((a) => !(e.k in this.nodes[a.to].on))).sort((a, b) => a.s - b.s) }
  /** A stretch of taxiway that can close while every gate still reaches every runway. */
  stretch(rnd: () => number): { name: string; nodes: number[] } | null {
    const arcs = this.field.net.arcs.filter(([a, b, n]) => /^[A-HJNRT]$/.test(n) && this.main.has(a) && this.main.has(b) && !this.nodes[a].gate && !this.nodes[b].gate)
    for (let tries = 0; tries < 24; tries++) {
      const [a, b, name] = arcs[Math.floor(rnd() * arcs.length)], set = [a, b]
      for (const [c, d, n] of arcs) if (n === name && set.length < 5) { const l = set[set.length - 1]; if (c === l && !set.includes(d)) set.push(d) }
      if (set.some((i) => Object.keys(this.nodes[i].on).length)) continue
      const no = new Set(set), seen = new Set<number>(), q = [this.nodeNear(this.ends['23'].t, (i) => this.main.has(i) && !no.has(i))]; seen.add(q[0])
      while (q.length) for (const e of this.adj[q.pop()!]) if (!seen.has(e.to) && !no.has(e.to)) { seen.add(e.to); if (!this.nodes[e.to].gate) q.push(e.to) }
      if (this.standNode.every((i) => i < 0 || seen.has(i)) && Object.values(this.ends).every((e) => { const l = this.exits(e), start = l.filter((x) => x.s < 420); return l.filter((x) => seen.has(x.i)).length >= Math.min(3, l.length - 1) && (start.length ? start : l.slice(0, 1)).some((x) => seen.has(x.i)) })) return { name, nodes: set }
    }
    return null
  }
  find(from: number, to: number, avoid?: Set<string>, shut?: Set<number>): number[] | null {
    const n = this.nodes, d = new Float64Array(n.length).fill(1e12), pr = new Int32Array(n.length).fill(-1), heap: [number, number][] = [[0, from]]; d[from] = 0
    while (heap.length) {
      let m = 0; for (let i = 1; i < heap.length; i++) if (heap[i][0] < heap[m][0]) m = i
      const [c, u] = heap[m]; heap[m] = heap[heap.length - 1]; heap.pop(); if (u === to) break; if (c > d[u]) continue
      for (const e of this.adj[u]) {
        if ((n[e.to].gate && e.to !== to) || ((shut?.has(e.to) || this.shut.has(e.to)) && e.to !== to)) continue
        const along = Object.keys(n[u].on).some((k) => k in n[e.to].on), w = c + e.d * (along ? 5 : 1) + (Object.keys(n[e.to].on).length ? 160 : 0) + (avoid?.has(`${e.to}>${u}`) ? 1500 : 0)
        if (w < d[e.to]) { d[e.to] = w; pr[e.to] = u; heap.push([w, e.to]) }
      }
    }
    if (pr[to] < 0 && to !== from) return null
    const o = [to]; while (o[0] !== from) o.unshift(pr[o[0]]); return o
  }
  build(start: Pt, ids: number[], tail: Pt[], to?: End, leaving = false): Route {
    let push = 0; const p: Pt[] = [start]
    const add = (q: Pt) => { const l = p[p.length - 1]; if (Math.hypot(q[0] - l[0], q[1] - l[1]) > 1.5) p.push(q) }
    ids.forEach((i) => add(this.nodes[i].p)); tail.forEach(add)
    // round the corners so aircraft sweep through turns
    const q: Pt[] = [p[0]]
    for (let i = 1; i < p.length - 1; i++) { const a = p[i - 1], b = p[i], c = p[i + 1], la = Math.hypot(b[0] - a[0], b[1] - a[1]), lc = Math.hypot(c[0] - b[0], c[1] - b[1]), r = Math.min(28, la / 2.05, lc / 2.05), A: Pt = [b[0] - ((b[0] - a[0]) / la) * r, b[1] - ((b[1] - a[1]) / la) * r], C: Pt = [b[0] + ((c[0] - b[0]) / lc) * r, b[1] + ((c[1] - b[1]) / lc) * r]; for (let t = 0; t <= 1; t += 0.25) q.push([(1 - t) ** 2 * A[0] + 2 * t * (1 - t) * b[0] + t * t * C[0], (1 - t) ** 2 * A[1] + 2 * t * (1 - t) * b[1] + t * t * C[1]]) }
    if (p.length > 1) q.push(p[p.length - 1])
    const cum = [0]; for (let i = 1; i < q.length; i++) cum.push(cum[i - 1] + Math.hypot(q[i][0] - q[i - 1][0], q[i][1] - q[i - 1][1]))
    if (leaving) { let i = 0; while (i < ids.length - 1 && push < 150 && (this.adj[ids[i]].find((e) => e.to === ids[i + 1])?.push || push < 55)) { push += Math.hypot(this.nodes[ids[i + 1]].p[0] - this.nodes[ids[i]].p[0], this.nodes[ids[i + 1]].p[1] - this.nodes[ids[i]].p[1]); i++ } push = Math.min(push + Math.hypot(this.nodes[ids[0]].p[0] - start[0], this.nodes[ids[0]].p[1] - start[1]), 170) }
    const route: Route = { p: q, cum, len: cum[cum.length - 1], holds: [], push, ids }
    let was = Object.keys(this.near(q[0], 42)).map(Number)
    const enters = (d: number, k: number) => { for (let x = d; x < Math.min(route.len, d + 270) + 1; x += 6) if (k in this.near(this.point(route, x).p, 30, 40)) return true; return false }
    for (let d = 0; d < route.len; d += 6) { const now = Object.keys(this.near(this.point(route, d).p, HOLD, 60)).map(Number); for (const k of now) if (!was.includes(k) && enters(d, k)) route.holds.push({ d: Math.max(0, d - 8), k, line: false, clear: false }); was = d === 0 ? [...new Set([...was, ...now])] : now }
    if (to) { const last = [...route.holds].reverse().find((h) => h.k === to.k); if (last) last.line = true; else route.holds.push({ d: Math.max(0, route.len - 150), k: to.k, line: true, clear: false }) }
    return route
  }
  point(r: Route, d: number): { p: Pt; a: number } { let lo = 1, hi = r.cum.length - 1; if (hi < 1) return { p: r.p[0], a: 0 }; while (lo < hi) { const m = (lo + hi) >> 1; if (r.cum[m] < d) lo = m + 1; else hi = m } const a = r.p[lo - 1], b = r.p[lo], L = r.cum[lo] - r.cum[lo - 1] || 1, t = Math.max(0, Math.min(1, (d - r.cum[lo - 1]) / L)); return { p: [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t], a: Math.atan2(b[1] - a[1], b[0] - a[0]) } }
  toRunway(start: Pt, node: number, e: End, leaving: boolean, avoid?: Set<string>, shut?: Set<number>) {
    const entry = this.exits({ ...e }).filter((x) => x.s < 420)
    for (const x of entry.length ? entry : this.exits(e).slice(0, 1)) { const ids = this.find(node, x.i, avoid, shut); if (ids) { const on = Math.max(x.s, 25); return this.build(start, ids, [[e.t[0] + e.u[0] * (on + 70), e.t[1] + e.u[1] * (on + 70)], [e.t[0] + e.u[0] * (on + 100), e.t[1] + e.u[1] * (on + 100)]], e, leaving) } }
    return null
  }
}
