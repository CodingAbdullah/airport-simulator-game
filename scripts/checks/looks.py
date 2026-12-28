import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8129'],cwd='/home/claude/site',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1440,'height':860});pg.on('pageerror',lambda e:print('ERR',e));pg.goto('http://localhost:8129/index.html?test',wait_until='domcontentloaded');pg.wait_for_selector('.wait',state='detached',timeout=90000)
    pg.screenshot(path='/tmp/src/k0.png');pg.click('text=Start shift');wx="const w=pearson.sim.weather;w.auto=false;w.from=230;w.kmh=22;w.gust=30;w.sky='clear';"
    run="n=>{const s=pearson.sim;for(let i=0;i<n;i++){s.step(.05);if(i%40==0)for(const p of s.planes)for(const o of s.orders(p))if(o.id=='go'||o.id=='cross'){if(!/use/.test(s.status(p)))s.order(p,o.id)}}}"
    pg.evaluate("()=>{"+wx+"}");pg.evaluate(run,2300);pg.wait_for_timeout(700);pg.screenshot(path='/tmp/src/k1.png')
    pg.mouse.move(850,400)
    for _ in range(5): pg.mouse.wheel(0,-200)
    pg.wait_for_timeout(900);pg.screenshot(path='/tmp/src/k2.png')
    pg.click('text=Approaches');pg.wait_for_timeout(900);pg.screenshot(path='/tmp/src/k3.png')
    pg.click('button:text-is("Airfield")');pg.evaluate("()=>{pearson.sim.hour=22.5}");pg.wait_for_timeout(1500);pg.screenshot(path='/tmp/src/k4.png')
    pg.click('text=Pause');pg.click('text=End shift');pg.click('button:text-is("winter")');pg.wait_for_timeout(2500);pg.click('text=Start shift');pg.wait_for_timeout(1500);pg.screenshot(path='/tmp/src/k5.png')
    b.close()
finally: srv.kill()
