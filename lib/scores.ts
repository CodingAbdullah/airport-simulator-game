import type { Sim } from './sim.ts'
import { grade } from './report.ts'

/** One finished shift in the list of best scores. */
export type Score = { points: number; grade: string; landed: number; departed: number; strikes: number; season: string; day: string }
/** How many scores are kept for each traffic level and shift length. */
export const KEEP = 5

export const scoreOf = (sim: Sim, day: string): Score => ({ points: Math.round(sim.score), grade: grade(sim), landed: sim.landed, departed: sim.departed, strikes: sim.strikes, season: sim.season, day })
/** Puts a score in its place. `rank` is 1 for the best and 0 when it did not make the list. An equal score goes below the one that was there first. */
export function enter(list: Score[], s: Score): { list: Score[]; rank: number } {
  if (s.points <= 0) return { list, rank: 0 }
  const at = list.findIndex((o) => s.points > o.points), i = at < 0 ? list.length : at
  return { list: [...list.slice(0, i), s, ...list.slice(i)].slice(0, KEEP), rank: i < KEEP ? i + 1 : 0 }
}
/** Reads a stored list. Before the list only one best score was kept, so that one is carried over. */
export function readScores(text: string | null, old = 0): Score[] {
  try { const l = JSON.parse(text ?? 'null'); if (Array.isArray(l)) return l.filter((s) => s && Number.isFinite(s.points)).sort((a, b) => b.points - a.points).slice(0, KEEP) } catch {}
  return old > 0 ? [{ points: old, grade: '', landed: 0, departed: 0, strikes: 0, season: '', day: '' }] : []
}
