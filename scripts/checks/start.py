import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8129'],cwd='/home/claude/site',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    pg=b.new_page(viewport={'width':1440,'height':860});pg.on('pageerror',lambda e:print('ERR',e));pg.goto('http://localhost:8129/index.html?test',wait_until='domcontentloaded');pg.wait_for_selector('.wait',state='detached',timeout=90000);pg.click('text=Start shift')
    for t in (1,5,15,30,60):
      while pg.evaluate("pearson.sim.time")<t: pg.wait_for_timeout(200)
      print(t,pg.evaluate("pearson.sim.planes.filter(p=>p.kind=='arr'&&p.mode!='gate').map(p=>[p.tag,p.mode,Math.round(p.x),Math.round(p.y),Math.round(p.alt)])"))
      pg.screenshot(path=f'/tmp/src/s{t}.png')
    b.close()
finally: srv.kill()
