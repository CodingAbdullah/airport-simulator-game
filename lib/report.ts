import { CLOCK } from './clock.ts'
import { LIVERY } from './fleet.ts'
import { clockText, type Sim } from './sim.ts'

export type Table = { title: string; head: string[]; rows: string[][]; none: string }
export type Report = { title: string; intro: string; figures: [string, string][]; tables: Table[] }

const lasting = (minutes: number) => { const m = Math.round(minutes), h = Math.floor(m / 60); return h ? `${h} h${m % 60 ? ` ${m % 60} min` : ''}` : `${m} min` }
const LEVELS: Record<string, string> = { off: 'no closures', later: 'closures later', early: 'closures from the start' }
const SKY: Record<string, string> = { any: 'changing', clear: 'clear', rain: 'rainy', snow: 'snowy', storm: 'stormy' }

/** A to F from the average points per flight, before bonuses, less 8 for every strike. */
export function grade(sim: Sim) { const n = sim.landed + sim.departed; if (n < 3) return 'None'; const g = sim.stats.earned / n - sim.strikes * 8; return g >= 90 ? 'A' : g >= 80 ? 'B' : g >= 70 ? 'C' : g >= 55 ? 'D' : 'F' }

/** Everything worth knowing about a finished shift. The page and the downloaded file both show exactly this. */
export function report(sim: Sim): Report {
  const s = sim.stats, played = sim.time * CLOCK * 60, flights = sim.landed + sim.departed, clock = (h: number) => clockText(h), n = String
  const title = sim.end === 'complete' ? 'Shift complete' : sim.end === 'strikes' ? 'Three strikes' : 'Shift ended early'
  const intro = `${sim.end === 'strikes' ? `${sim.over}. ` : ''}${clock(s.began)} to ${clock(sim.hour)}, ${lasting(played)} on the clock${Number.isFinite(sim.length) ? ` of ${sim.length === 8 ? 'an' : 'a'} ${sim.length} hour shift` : ''}. ${sim.season[0].toUpperCase() + sim.season.slice(1)}, ${sim.weather.auto ? SKY[sim.weather.forecast] : 'own'} weather, ${LEVELS[sim.plan]}, traffic level ${sim.level}.`
  const runways = Object.keys(sim.ground.ends).sort().map((id) => { const t = sim.tally[id] ?? { arr: 0, dep: 0 }, shut = s.shut[id] ?? 0; return [id, n(t.arr), n(t.dep), n(t.arr + t.dep), shut ? lasting(shut * CLOCK * 60) : '0'] })
  return {
    title, intro,
    figures: [
      ['Arrivals', n(sim.landed)], ['Departures', n(sim.departed)], ['Strikes', `${sim.strikes} of 3`], ['Points', Math.round(sim.score).toLocaleString('en-CA')], ['Grade', grade(sim)],
      ['Flights per hour', played > 5 ? (flights / (played / 60)).toFixed(1) : '0'], ['Arrivals on time', sim.landed ? `${Math.round((s.onTime / sim.landed) * 100)}%` : 'None'], ['Average delay on arrival', sim.landed ? lasting(s.late / sim.landed) : 'None'], ['Average wait to depart', sim.departed ? lasting(s.wait / sim.departed) : 'None'], ['Longest wait to depart', sim.departed ? lasting(s.waitMost) : 'None'],
      ['Go-arounds', n(s.around)], ['Aborted takeoffs', n(s.aborts)], ['Emergencies landed in time', s.urgent + s.missed ? `${s.urgent} of ${s.urgent + s.missed}` : 'None'],
    ],
    tables: [
      { title: 'Runways', head: ['Runway', 'Arrivals', 'Departures', 'Total', 'Closed'], rows: [...runways, ['All', n(sim.landed), n(sim.departed), n(flights), '']], none: '' },
      { title: 'Strikes', head: ['Time', 'What happened'], rows: s.strikes.map((x) => [clock(x.at), x.text]), none: 'No strikes. Every aircraft got through safely.' },
      { title: 'Hour by hour', head: ['From', 'Arrivals', 'Departures'], rows: Array.from(s.hours, (h, i) => [clock(s.began + i), n(h?.arr ?? 0), n(h?.dep ?? 0)]), none: 'No flights.' },
      { title: 'Airlines', head: ['Airline', 'Arrivals', 'Departures'], rows: Object.entries(s.airlines).sort(([, a], [, b]) => b.arr + b.dep - a.arr - a.dep).map(([k, t]) => [LIVERY[k].name, n(t.arr), n(t.dep)]), none: 'No flights.' },
      { title: 'Closures', head: ['Closed', 'Where', 'Why'], rows: s.works.map((x) => [clock(x.at), x.name, x.job[0].toUpperCase() + x.job.slice(1)]), none: 'No closures.' },
      { title: sim.weather.when ? `Weather, as recorded at Pearson on ${sim.weather.when}` : 'Weather', head: ['From', 'Wind', 'Sky', 'Conditions'], rows: s.weather.map((x) => [clock(x.at), x.wind, x.sky, x.name]), none: '' },
    ],
  }
}

const safe = (t: string) => t.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`)
/** The report as one page that opens in any browser and prints cleanly. */
export function reportPage(r: Report, date: string) {
  const table = (t: Table) => `<section><h2>${safe(t.title)}</h2>${t.rows.length ? `<table><thead><tr>${t.head.map((h) => `<th>${safe(h)}</th>`).join('')}</tr></thead><tbody>${t.rows.map((row) => `<tr>${row.map((c) => `<td>${safe(c)}</td>`).join('')}</tr>`).join('')}</tbody></table>` : `<p>${safe(t.none)}</p>`}</section>`
  return `<!DOCTYPE html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Airport Simulator shift report, ${safe(date)}</title>
<style>body{font:15px/1.45 Overpass,"Segoe UI",Arial,sans-serif;color:#14212b;background:#fff;max-width:820px;margin:0 auto;padding:28px 20px}h1{font-size:32px;line-height:1.1;margin:0 0 6px}h2{font-size:19px;margin:28px 0 6px}dl{display:grid;grid-template-columns:repeat(auto-fit,minmax(165px,1fr));gap:12px 18px;margin:20px 0;padding:14px 0;border-block:3px solid #14212b}dt{color:#50626e;font-size:13px}dd{margin:0;font-size:22px;font-weight:700}table{width:100%;border-collapse:collapse;font-variant-numeric:tabular-nums}th,td{text-align:left;padding:4px 8px 4px 0;border-bottom:1px solid #ccd5da}th{color:#50626e;font-weight:400;font-size:13px}tr{break-inside:avoid}</style></head>
<body><h1>${safe(r.title)}</h1><p>Airport Simulator shift report, ${safe(date)}</p><p>${safe(r.intro)}</p><dl>${r.figures.map(([k, v]) => `<div><dt>${safe(k)}</dt><dd>${safe(v)}</dd></div>`).join('')}</dl>${r.tables.map(table).join('')}</body></html>
`
}
