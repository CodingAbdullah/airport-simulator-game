import subprocess,time
from playwright.sync_api import sync_playwright
srv=subprocess.Popen(['python3','-m','http.server','8129'],cwd='/home/claude/site',stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL);time.sleep(1)
try:
  with sync_playwright() as p:
    b=p.chromium.launch(executable_path='/usr/bin/google-chrome',args=['--no-sandbox','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader'])
    for n,(w,h) in enumerate([(1440,860),(1000,760),(390,1700)]):
      pg=b.new_page(viewport={'width':w,'height':h});pg.on('pageerror',lambda e:print('ERR',e));pg.goto('http://localhost:8129/index.html?test',wait_until='domcontentloaded');pg.wait_for_selector('.wait',state='detached',timeout=90000);pg.click('text=Start shift')
      pg.evaluate("()=>{const s=pearson.sim;for(let i=0;i<1300;i++)s.step(.05);const w=s.weather;w.left=9;w.spell={name:'Cold front passing',from:338,kmh:48,gust:70,sky:'rain',hours:9};w.from=338;w.kmh=48;w.gust=70;w.sky='rain';w.name='Cold front passing'}");pg.wait_for_timeout(500);pg.click('.strips .arr');pg.wait_for_timeout(400);pg.screenshot(path=f'/tmp/src/r{n}.png');pg.close()
    b.close()
finally: srv.kill()
