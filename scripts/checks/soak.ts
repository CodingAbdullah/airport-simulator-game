import { readFileSync } from 'node:fs'
import { Sim } from '../../lib/sim.ts'
import { TYPES } from '../../lib/fleet.ts'
const f = JSON.parse(readFileSync(new URL('../../public/data/airfield.json', import.meta.url),'utf8')), secs=Number(process.argv[2]??900), seeds=(process.argv[3]??'1,2,3').split(',').map(Number)
const agg: Record<string, number> = {}; const add=(k:string,n=1)=>agg[k]=(agg[k]??0)+n; const notes: string[]=[]
for (const season of ['winter','spring','summer','fall'] as const) for (const seed of seeds) {
  let z = seed*104729 + season.length*977; const rnd = () => (z = (z*16807)%2147483647)/2147483647
  const s: any = new Sim(f, season, Number(process.argv[6]??7), rnd, (process.argv[4]||'later') as any, Number(process.argv[5]??5), (process.argv[7]||'any') as any); const info = new Map<number, any>()
  s.strike = function(p: any, text: string){ add('strike '+text.replace(/^.*? (ran off|was blown|could not|collided|hit each|landed on closed|started its|hit the)/,'$1').replace(/runway \w+/,'runway')); const I=info.get(p.id)??{}; const o2=s.planes.find((q:any)=>q!==p&&text.includes(q.no)), J=info.get(o2?.id)??{}; const lead = Math.max(I.warnAt? s.time-I.warnAt:0, J.warnAt? s.time-J.warnAt:0); if(/hit each|collided/.test(text)) { notes.push(`${season}${seed} ${s.time|0}s ${text} lead ${lead.toFixed(1)}s alt ${p.alt|0} mode ${p.mode} v ${p.v|0} at ${p.x|0},${p.y|0} ${I.warn??''}`); add(lead<4?'touch with <4s warning':'touch with warning') } }
  const cross=(k:number)=>{const r=f.runways[k].a.id;return r==='05'?['15L','15R']:r==='15L'||r==='15R'?['05']:[]}, kk=(id:string)=>f.runways.findIndex((r:any)=>r.a.id===id)
  for (let i=0;i<secs*20;i++) { s.step(.05); if (i%4) continue
    const stands=new Map<number,any>()
    for (const p of s.planes) { let I=info.get(p.id); if(!I) info.set(p.id,I={born:s.time}); 
      if (!Number.isFinite(p.x+p.y+p.v+p.alt+p.hdg)) { add('NaN'); notes.push('NaN '+p.mode) }
      if (p.stand>=0 && p.mode==='gate') { if (stands.has(p.stand)) add('double gate'); stands.set(p.stand,p) }
      if (p.warn) { if(!I.warn) I.warnAt=s.time; I.warn=p.warn } else { I.warn='' ; I.warnAt=0 }
      if (I.mode!==p.mode) { I.mode=p.mode; I.since=s.time; I.flag=false }
      const lim: any={taxi:330,inbound:480,final:160,rollout:90,lined:120,around:120,climb:280,off:30,takeoff:50}
      if (!I.flag && lim[p.mode] && s.time-I.since>lim[p.mode]) { I.flag=true; add('stuck '+p.mode); notes.push(`${season}${seed} stuck ${p.mode} ${p.tag} ${p.type} ${s.status(p)} rw ${p.rw} hold ${p.hold} v ${p.v.toFixed(1)} wait ${p.wait|0} block ${p.block?.tag}/${p.block&&s.status(p.block)} busy ${s.nextHold(p)?s.busy(s.nextHold(p).k,p):''} d ${p.d|0}/${p.route?.len|0} at ${p.x|0},${p.y|0}`) }
      if (p.warn==='Traffic conflict') add('traffic warning aircraft-seconds',.2)
      // a jam: held up this long by something that is itself standing still, rather than queueing for a busy runway
      if (!I.jam && p.mode==='taxi' && p.wait>300) { let r=p; for (let n=0;n<30;n++) { const w=s.waitsFor?s.waitsFor(r):r.block; if(!w) break; r=w }
        const h=s.nextHold(r), o=h&&!h.clear?s.planes.find((q:any)=>q!==r&&q.alt<5&&q.v<1&&(q.wait>60||q.mode==='lined'||(q.mode==='takeoff'&&q.stop))&&h.k in s.ground.near([q.x,q.y],34,5)):null
        if (!r.hold&&(o||s.status(r)!=='Ready to go'&&p.wait>900)) { I.jam=true; add('jammed'); notes.push(`${season}${seed} ${s.time|0}s jammed ${p.tag} wait ${p.wait|0} behind ${r.tag} ${s.status(r)} d ${r.d|0}/${r.route?.len|0} hold ${h?[h.d|0,h.k,h.line].join():''} by ${o?[o.tag,o.kind,o.mode,s.status(o),'wait '+(o.wait|0),'block '+o.block?.tag,'go '+o.go,'rw '+o.rw,o.x|0,o.y|0].join(' '):''}`) } }
      // sensible player
      if (p.kind==='arr' && (p.mode==='inbound'||p.mode==='final')) { const o=s.outlookFor(p,p.rw), sh=s.shut(p.rw), d=s.rel(p.x,p.y,s.ground.ends[p.rw]).s; if ((o.risk>0||sh)&&(p.mode==='inbound'||d>2700)&&s.time-(I.re??-9)>8) { const b=Object.keys(s.ground.ends).filter(e=>!s.shut(e)).map(id=>({id,o:s.outlookFor(p,id)})).sort((a:any,b:any)=>a.o.risk-b.o.risk||b.o.head-a.o.head)[0]; if (b&&b.id!==p.rw&&(sh||b.o.risk<o.risk)) { I.re=s.time; s.assign(p,b.id) } }
        if (p.mode==='final'&&d<900&&p.warn&&p.warn!=='Traffic conflict'&&p.warn!=='Wind over limits') { s.goAround(p); add('go-arounds') } 
        if (p.warn==='Traffic conflict'&&p.mode==='final'&&s.planes.some((q:any)=>q!==p&&q.warn==='Traffic conflict'&&q.id<p.id&&Math.hypot(q.x-p.x,q.y-p.y)<5000)&&s.time-(I.ga??-20)>20) { I.ga=s.time; s.goAround(p); add('go-arounds') } }
      // turn one of the two away, as a player would by dragging it to open sky
      if (p.kind==='arr' && p.warn==='Traffic conflict' && ['inbound','around'].includes(p.mode) && s.time-(I.vt??-99)>5) {
        const q=s.planes.filter((z:any)=>z!==p&&z.warn==='Traffic conflict'&&z.mode!=='taxi').sort((a:any,b:any)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]
        if (q && (!['inbound','around'].includes(q.mode) || q.id<p.id)) { I.vt=s.time; const side=Math.cos(p.a)*(q.y-p.y)-Math.sin(p.a)*(q.x-p.x)>0?-1:1, a=p.a+side*1.2; s.vector(p,[p.x+Math.cos(a)*5000,p.y+Math.sin(a)*5000]); add('turned away') } }
      if (p.mode==='takeoff' && p.warn && !p.stop && s.orders(p).some((o:any)=>o.id==='abort')) { s.order(p,'abort'); add('aborts') }
      if (p.mode==='taxi' && p.warn==='Taxi conflict') { const o=s.planes.filter((q:any)=>q!==p&&q.warn==='Taxi conflict').sort((a:any,b:any)=>Math.hypot(a.x-p.x,a.y-p.y)-Math.hypot(b.x-p.x,b.y-p.y))[0]; if(o&&!p.hold&&!o.hold&&p.id>o.id&&s.time-(I.free??-9)>6) { if (Math.cos(p.a-o.a)<-.6&&s.time-(I.rt??-9)>6&&(I.rt=s.time,s.reroute(p))) add('reroutes'); else { p.hold=true; I.hs=s.time } } }
      if (p.mode==='taxi' && p.hold && s.time-I.hs>1.5) { p.hold=false; s.contact(); if (p.warn==='Taxi conflict') { p.hold=true; if (s.time-I.hs>9) { p.hold=false; I.free=s.time } else if (s.time-I.hs>5&&s.time-(I.rt??-9)>6) { I.rt=s.time; if(s.time-(I.rt??-9)>6&&(I.rt=s.time,s.reroute(p))) add('reroutes') } } }
      if (p.kind==='dep'&&(p.mode==='taxi'||p.mode==='lined'||p.mode==='gate'&&false)&&s.shut(p.rw)&&s.time-(I.re??-9)>8) { I.re=s.time; const b=Object.keys(s.ground.ends).filter(e=>!s.shut(e)).map(id=>({id,o:s.outlookFor(p,id)})).sort((a:any,b:any)=>a.o.risk-b.o.risk||b.o.head-a.o.head)[0]; if(b) s.assign(p,b.id) }
      if (p.ready) { I.asked??=s.time; if (s.time-I.asked>3) { I.asked=undefined; s.order(p,'send') } continue }
      if (p.mode==='lined' && s.canLeave(p) && (s.facing(p)?.id??1e9)<p.id && s.time-(I.lv??-9)>8) { I.lv=s.time; const k=s.ground.ends[p.rw].k, b=Object.keys(s.ground.ends).filter(e=>!s.shut(e)&&s.ground.ends[e].k!==k).map(id=>({id,o:s.outlookFor(p,id)})).sort((a:any,b:any)=>a.o.risk-b.o.risk||b.o.head-a.o.head)[0]; if(b) { s.assign(p,b.id); add('sent off a runway'); continue } }
      if (s.needs(p)&&p.kind==='dep'&&(p.mode==='taxi'||p.mode==='lined')&&!p.hold&&!s.shut(p.rw)) { const k=s.ground.ends[p.rw].k, all=[k,...cross(k).map(kk)], o=s.outlookFor(p,p.rw); if (o.risk>0&&p.mode==='taxi') { const b=Object.keys(s.ground.ends).filter(e=>!s.shut(e)).map(id=>({id,o:s.outlookFor(p,id)})).sort((a:any,b:any)=>a.o.risk-b.o.risk)[0]; if(b&&b.o.risk<o.risk){s.assign(p,b.id);continue} } if (![p.rw,...cross(k)].some((e:string)=>s.crossing(e,p)||s.occupied(e,p)) && all.every(q=>!s.busy(q,p)&&!s.planes.some((w:any)=>w!==p&&w.mode==='lined'&&s.ground.ends[w.rw].k===q))&&!s.planes.some((w:any)=>w.mode==='climb'&&w.alt<350&&w.rw===p.rw)) s.order(p,'go') }
    } }
  add('landed',s.landed); add('departed',s.departed); add('gates used',s.planes.filter((p:any)=>p.mode==='gate').length); if (process.argv[4]) add('closures', s.closures??0)
}
console.log(agg); console.log(notes.slice(0,80).join('\n'))
