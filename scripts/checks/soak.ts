import { readFileSync } from 'node:fs'
import { Sim } from '/root/pearson-tower/lib/sim.ts'
import { TYPES } from '/root/pearson-tower/lib/fleet.ts'
const f = JSON.parse(readFileSync('/root/pearson-tower/public/data/airfield.json','utf8')), secs=Number(process.argv[2]??900), seeds=(process.argv[3]??'1,2,3').split(',').map(Number)
const agg: Record<string, number> = {}; const add=(k:string,n=1)=>agg[k]=(agg[k]??0)+n; const notes: string[]=[]
for (const season of ['winter','spring','summer','fall'] as const) for (const seed of seeds) {
  let z = seed*104729 + season.length*977; const rnd = () => (z = (z*16807)%2147483647)/2147483647
  const s: any = new Sim(f, season, 7, rnd, ...(process.argv[4]?[process.argv[4]]:[]) as any); const info = new Map<number, any>()
  s.strike = function(p: any, text: string){ add('strike '+text.replace(/^.*? (ran off|was blown|could not|collided|hit each|landed on closed|started its|hit the)/,'$1').replace(/runway \w+/,'runway')); const I=info.get(p.id)??{}; const o2=s.planes.find((q:any)=>q!==p&&text.includes(q.no)), J=info.get(o2?.id)??{}; const lead = Math.max(I.warnAt? s.time-I.warnAt:0, J.warnAt? s.time-J.warnAt:0); if(/hit each|collided/.test(text)) { notes.push(`${season}${seed} ${s.time|0}s ${text} lead ${lead.toFixed(1)}s alt ${p.alt|0} mode ${p.mode} v ${p.v|0} at ${p.x|0},${p.y|0} ${I.warn??''}`); add(lead<4?'touch with <4s warning':'touch with warning') } }
  const cross=(k:number)=>{const r=f.runways[k].a.id;return r==='05'?['15L','15R']:r==='15L'||r==='15R'?['05']:[]}, kk=(id:string)=>f.runways.findIndex((r:any)=>r.a.id===id)
  for (let i=0;i<secs*20;i++) { s.step(.05); if (i%4) continue
    const stands=new Map<number,any>()
    for (const p of s.planes) { let I=info.get(p.id); if(!I) info.set(p.id,I={born:s.time}); 
      if (!Number.isFinite(p.x+p.y+p.v+p.alt+p.hdg)) { add('NaN'); notes.push('NaN '+p.mode) }
      if (p.stand>=0 && p.mode==='gate') { if (stands.has(p.stand)) add('double gate'); stands.set(p.stand,p) }
      if (p.warn) { if(!I.warn) I.warnAt=s.time; I.warn=p.warn } else { I.warn='' ; I.warnAt=0 }
      if (I.mode!==p.mode) { I.mode=p.mode; I.since=s.time; I.flag=false }
      const lim: any={taxi:330,inbound:240,final:80,rollout:60,lined:120,around:60,climb:140,off:30,takeoff:50}
      if (!I.flag && lim[p.mode] && s.time-I.since>lim[p.mode]) { I.flag=true; add('stuck '+p.mode); notes.push(`${season}${seed} stuck ${p.mode} ${p.tag} ${p.type} ${s.status(p)} rw ${p.rw} hold ${p.hold} v ${p.v.toFixed(1)} wait ${p.wait|0} block ${p.block?.tag}/${p.block&&s.status(p.block)} busy ${s.nextHold(p)?s.busy(s.nextHold(p).k,p):''} d ${p.d|0}/${p.route?.len|0} at ${p.x|0},${p.y|0}`) }
      // sensible player
      if (p.kind==='arr' && (p.mode==='inbound'||p.mode==='final')) { const o=s.outlookFor(p,p.rw), sh=s.shut(p.rw), d=s.rel(p.x,p.y,s.ground.ends[p.rw]).s; if ((o.risk>0||sh)&&(p.mode==='inbound'||d>2700)&&s.time-(I.re??-9)>8) { const b=Object.keys(s.ground.ends).filter(e=>!s.shut(e)).map(id=>({id,o:s.outlookFor(p,id)})).sort((a:any,b:any)=>a.o.risk-b.o.risk||b.o.head-a.o.head)[0]; if (b&&b.id!==p.rw&&(sh||b.o.risk<o.risk)) { I.re=s.time; s.assign(p,b.id) } }
        if (p.mode==='final'&&d<900&&p.warn&&p.warn!=='Traffic conflict'&&p.warn!=='Wind over limits') { s.goAround(p); add('go-arounds') } 
        if (p.warn==='Traffic conflict'&&p.mode==='final'&&s.planes.some((q:any)=>q!==p&&q.warn==='Traffic conflict'&&q.id<p.id&&Math.hypot(q.x-p.x,q.y-p.y)<5000)&&s.time-(I.ga??-20)>20) { I.ga=s.time; s.goAround(p); add('go-arounds') } }
      if (p.mode==='takeoff' && p.warn && !p.stop && s.orders(p).some((o:any)=>o.id==='abort')) { s.order(p,'abort'); add('aborts') }
      if (p.mode==='taxi' && p.warn==='Taxi conflict') { const o=s.planes.filter((q:any)=>q!==p&&q.warn==='Taxi conflict').sort((a:any,b:any)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]; if(o&&!p.hold&&!o.hold&&p.id>o.id&&s.time-(I.free??-9)>6) { if (Math.cos(p.a-o.a)<-.6&&s.time-(I.rt??-9)>6&&(I.rt=s.time,s.reroute(p))) add('reroutes'); else { p.hold=true; I.hs=s.time } } }
      if (p.mode==='taxi' && p.hold && s.time-I.hs>1.5) { p.hold=false; s.contact(); if (p.warn==='Taxi conflict') { p.hold=true; if (s.time-I.hs>9) { p.hold=false; I.free=s.time } else if (s.time-I.hs>5&&s.time-(I.rt??-9)>6) { I.rt=s.time; if(s.time-(I.rt??-9)>6&&(I.rt=s.time,s.reroute(p))) add('reroutes') } } }
      if (p.kind==='dep'&&(p.mode==='taxi'||p.mode==='lined'||p.mode==='gate'&&false)&&s.shut(p.rw)&&s.time-(I.re??-9)>8) { I.re=s.time; const b=Object.keys(s.ground.ends).filter(e=>!s.shut(e)).map(id=>({id,o:s.outlookFor(p,id)})).sort((a:any,b:any)=>a.o.risk-b.o.risk||b.o.head-a.o.head)[0]; if(b) s.assign(p,b.id) }
      if (s.needs(p)&&p.kind==='dep'&&p.mode==='taxi'&&!p.hold&&!s.shut(p.rw)) { const k=s.ground.ends[p.rw].k, all=[k,...cross(k).map(kk)], o=s.outlookFor(p,p.rw); if (o.risk>0) { const b=Object.keys(s.ground.ends).filter(e=>!s.shut(e)).map(id=>({id,o:s.outlookFor(p,id)})).sort((a:any,b:any)=>a.o.risk-b.o.risk)[0]; if(b&&b.o.risk<o.risk){s.assign(p,b.id);continue} } if (![p.rw,...cross(k)].some((e:string)=>s.crossing(e,p)||s.occupied(e,p)) && all.every(q=>!s.busy(q,p)&&!s.planes.some((w:any)=>w!==p&&w.mode==='lined'&&s.ground.ends[w.rw].k===q))&&!s.planes.some((w:any)=>w.mode==='climb'&&w.alt<350&&w.rw===p.rw)) s.order(p,'go') }
    } }
  add('landed',s.landed); add('departed',s.departed); add('gates used',s.planes.filter((p:any)=>p.mode==='gate').length); if (process.argv[4]) add('closures', s.closures??0)
}
console.log(agg); console.log(notes.slice(0,40).join('\n'))
