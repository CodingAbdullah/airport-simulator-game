'use client'
import { type ReactNode, useEffect, useMemo, useState } from 'react'
import { type Report, reportPage } from '../lib/report'
import type { Score } from '../lib/scores'

type Downloads = { save: (r: { filename: string; data: string }) => Promise<unknown> }
type Host = { use?: (name: string) => Promise<Downloads | null> }
const host = () => (window as unknown as { claude?: Host }).claude

/** The best shifts for one traffic level and shift length. `rank` marks the one just played. */
export function Best({ list, rank = 0 }: { list: Score[]; rank?: number }) {
  return <table className="best"><thead><tr><th></th><th>Points</th><th>Grade</th><th>Flights</th><th>Strikes</th><th>Season</th><th>Date</th></tr></thead><tbody>{list.map((s, i) => <tr key={i} className={i + 1 === rank ? 'on' : ''}><th scope="row">{i + 1}</th><td>{s.points.toLocaleString('en-CA')}</td>{s.day ? <><td>{s.grade}</td><td>{s.landed + s.departed}</td><td>{s.strikes}</td><td>{s.season[0].toUpperCase() + s.season.slice(1)}</td><td>{s.day}</td></> : <td colSpan={5}>From before the list was kept</td>}</tr>)}</tbody></table>
}

/** The final report of a shift, with a button that saves it as a file. */
export default function ShiftReport({ data, list, rank, children }: { data: Report; list: Score[]; rank: number; children: ReactNode }) {
  const [note, setNote] = useState(''), [saver, setSaver] = useState<Downloads | null>(null), day = useMemo(() => new Date(), [])
  useEffect(() => { let live = true; host()?.use?.('downloads').then((d) => { if (live) setSaver(d) }, () => {}); return () => { live = false } }, [])
  const save = async () => {
    const two = (n: number) => String(n).padStart(2, '0'), filename = `airport-simulator-shift-${day.getFullYear()}-${two(day.getMonth() + 1)}-${two(day.getDate())}-${two(day.getHours())}${two(day.getMinutes())}.html`, page = reportPage(data, day.toLocaleDateString('en-CA', { dateStyle: 'long' }))
    // the online page may not start a download by itself and has to ask its host
    if (host()?.use) {
      if (!saver) { setNote('Saving is not ready or not allowed in this view. Try again in a moment.'); return }
      try { await saver.save({ filename, data: page }); setNote('Report saved.') } catch (e) { setNote((e as { code?: string }).code === 'declined' ? 'Not saved.' : 'The report could not be saved in this view.') }
      return
    }
    const url = URL.createObjectURL(new Blob([page], { type: 'text/html' })), a = document.createElement('a'); a.href = url; a.download = filename; a.click(); setTimeout(() => URL.revokeObjectURL(url), 5000); setNote('Report saved to your downloads.')
  }
  return (
    <div className="report">
      <h2>{data.title}</h2><p>{data.intro}</p>
      <p>{rank === 1 ? 'Your best score yet for this traffic level and shift length.' : `${rank ? `Number ${rank} on your list. ` : ''}${list[0] ? `Your best for this traffic level and shift length is ${list[0].points.toLocaleString('en-CA')} points.` : ''}`}</p>
      <div className="row">{children}<button onClick={save}>Download report</button></div>
      <p className="note" role="status">{note}</p>
      <dl>{data.figures.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>
      {list.length > 0 && <section><h3>Best scores</h3><Best list={list} rank={rank} /></section>}
      {data.tables.map((t) => <section key={t.title}><h3>{t.title}</h3>{t.rows.length ? <table><thead><tr>{t.head.map((h) => <th key={h}>{h}</th>)}</tr></thead><tbody>{t.rows.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody></table> : <p>{t.none}</p>}</section>)}
    </div>
  )
}
