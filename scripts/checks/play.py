import subprocess,time,sys
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8124'],cwd=sys.argv[1],stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1440,'height':860});pg.on('pageerror',lambda e:print('ERR',e))
    pg.goto('http://localhost:8124/index.html?test',wait_until='domcontentloaded');pg.wait_for_selector('.wait',state='detached',timeout=90000);pg.wait_for_timeout(900);pg.screenshot(path='/tmp/src/p1.png')
    pg.click('text=Start shift');pg.wait_for_timeout(1500)
    adv=lambda s:pg.evaluate('(s)=>{const q=pearson.sim;for(let i=0;i<s*20;i++)q.step(.05)}',s)
    adv(38);pg.wait_for_timeout(500)
    print(pg.evaluate("()=>pearson.sim.planes.filter(p=>p.mode!='gate').map(p=>[p.tag,p.mode,p.rw,Math.round(p.alt),Math.round(p.x),Math.round(p.y)].join(' ')).join(' | ')"))
    # drag an arrival to runway 33L through the real pointer path
    q=pg.evaluate("""()=>{const s=pearson.sim,c=pearson.cam(),b=document.querySelector('.map').getBoundingClientRect();const p=s.planes.find(p=>p.kind=='arr'&&p.mode=='inbound'&&p.rw!='33L');if(!p)return null;let x=(p.x-c.x)*c.z+c.w/2,y=(p.y-c.y)*c.z+c.h/2;if(x<0||y<0||x>c.w||y>c.h){const dx=x-c.w/2,dy=y-c.h/2,k=Math.min((c.w/2-20)/Math.abs(dx),(c.h/2-20)/Math.abs(dy));x=c.w/2+dx*k;y=c.h/2+dy*k;if(x<340&&y>c.h-80)y=c.h-80}const e=s.ground.ends['33L'].t;return{id:p.id,was:p.rw,x:x+b.left,y:y+b.top,X:(e[0]-c.x)*c.z+c.w/2+b.left,Y:(e[1]-c.y)*c.z+c.h/2+b.top}}""")
    print(q)
    pg.mouse.move(q['x'],q['y']);pg.mouse.down();pg.mouse.move(q['X']-60,q['Y']+30,steps=6);pg.mouse.move(q['X'],q['Y'],steps=4);pg.wait_for_timeout(250);pg.screenshot(path='/tmp/src/p2.png');pg.mouse.up();pg.wait_for_timeout(200)
    print('now',pg.evaluate("(i)=>{const p=pearson.sim.planes.find(p=>p.id==i);return p&&[p.rw,p.mode]}",q['id']))
    adv(45);pg.wait_for_timeout(400)
    if pg.query_selector('.strips .need'): pg.click('.strips .need');pg.wait_for_timeout(300);print('card',pg.inner_text('.card')[:260].replace('\n',' / '))
    pg.screenshot(path='/tmp/src/p3.png')
    pg.click('text=Approaches');pg.wait_for_timeout(900);pg.screenshot(path='/tmp/src/p4.png')
    fps=pg.evaluate("()=>new Promise(r=>{let n=0,t=performance.now();const f=()=>{n++;performance.now()-t>3000?r(n/3):requestAnimationFrame(f)};f()})");print('fps (software gl)',round(fps))
    m=b.new_page(viewport={'width':390,'height':800},device_scale_factor=2,has_touch=True);m.on('pageerror',lambda e:print('ERR',e));m.goto('http://localhost:8124/index.html?test',wait_until='domcontentloaded');m.wait_for_selector('.wait',state='detached',timeout=90000);m.click('text=Start shift');m.evaluate('()=>{const q=pearson.sim;for(let i=0;i<900;i++)q.step(.05)}');m.wait_for_timeout(500);m.click('.strips button');m.wait_for_timeout(600);m.screenshot(path='/tmp/src/p5.png');b.close()
finally: srv.kill()
