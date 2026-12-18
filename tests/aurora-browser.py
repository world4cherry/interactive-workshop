import json,os,sys
from pathlib import Path
from playwright.sync_api import sync_playwright
src=Path(sys.argv[1] if len(sys.argv)>1 else 'aurora.html').resolve()
flags=['--no-sandbox','--no-zygote','--single-process','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),headless=True,args=flags if os.getenv('CHROMIUM_SOFTWARE') else [])
 page=b.new_page(viewport={'width':880,'height':620},offline=True,reduced_motion='reduce')
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(src.as_uri(),wait_until='domcontentloaded',timeout=30000)
 page.wait_for_function('!!window.snow',polling=150,timeout=55000)
 read=lambda:page.evaluate('snow.read()')
 assert len(read()['items'])==12 and len(read()['blocked'])==9
 page.locator('#depart').click();assert read()['phase']=='edit'
 # Feed the production keydown handler; do not inject scene state.
 plan=json.loads(Path(__file__).with_name('snow-keys.json').read_text())
 report=page.evaluate("""plan=>plan.map(({id,commands})=>{
  const key=(key,shiftKey=false)=>window.dispatchEvent(new KeyboardEvent('keydown',{key,shiftKey,bubbles:true,cancelable:true}));
  for(let k=0;k<13&&snow.read().selected!==id;k++)key(']');
  if(snow.read().selected!==id)throw Error('Cannot select '+id);
  for(const [name,shift] of commands)key(name,shift);
  return snow.read().blocked;
 })""",plan)
 assert report==[m['blocked'] for m in plan],report
 print('PASS production keyboard controls clear nine obstacles',flush=True)
 assert read()['ready']
 page.locator('#depart').click()
 # Software-rendered CI checks actual departure transition and uses the game’s Skip button.
 page.wait_for_function("snow.read().phase==='watch' || snow.read().phase==='review'",timeout=12000)
 if read()['phase']=='watch': page.locator('#skip').click()
 page.wait_for_function("snow.read().phase==='review'",polling=180,timeout=55000)
 page.locator('#save').click()
 page.wait_for_function("snow.read().phase==='saved'",polling=180,timeout=12000)
 captured={x['id']:(x['x'],x['y'],x['angle']) for x in read()['items']}
 page.reload(wait_until='commit',timeout=65000);page.wait_for_function("window.snow?.read?.().phase==='saved'",polling=180,timeout=35000)
 assert {x['id']:(x['x'],x['y'],x['angle']) for x in read()['items']}==captured
 assert not errors,errors
 print('PASS actual Snow clear-track, departure, save, and reload in common player',flush=True);b.close()
