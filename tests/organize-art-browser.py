"""Live model thumbnails and workbench add/drag, tested without external requests."""
from pathlib import Path
from playwright.sync_api import sync_playwright
import os
FLAGS='--no-sandbox --no-zygote --single-process --in-process-gpu --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --disable-dev-shm-usage'.split()
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM'),args=FLAGS if os.environ.get('CHROMIUM_SOFTWARE') else [])
 page=b.new_page(viewport={'width':1300,'height':860},offline=True)
 errors=[];page.on('pageerror',lambda e:errors.append(str(e)))
 page.goto(Path('snow-editor.html').resolve().as_uri(),wait_until='domcontentloaded')
 page.wait_for_function('!!window.workshop')
 page.locator('#projects').click();page.locator('#organizeBlank').click()
 page.wait_for_function("Array.from(document.querySelectorAll('#organizePalette img')).every(x=>x.complete&&x.naturalWidth===168)")
 icons=page.evaluate("""() => Array.from(document.querySelectorAll('#organizePalette img')).map(i=>{
    const c=document.createElement('canvas'); c.width=i.naturalWidth;c.height=i.naturalHeight;
    const x=c.getContext('2d');x.drawImage(i,0,0);const data=x.getImageData(0,0,c.width,c.height).data;
    return {url:i.src, ink:data.filter((v,k)=>k%4===3&&v>70).length,alpha:data[3]};
 })""")
 assert len({i['url'] for i in icons})==6
 assert all(i['ink']>150 and i['alpha']<10 for i in icons),[(i['ink'],i['alpha']) for i in icons]
 page.locator('#asset-book').click();d=page.evaluate('workshop.read().level')
 assert [o['kind'] for o in d['items']]==['book']
 xy=page.evaluate('workshop.xy(22,6,64)');target=page.locator('#organize-canvas');box=target.bounding_box()
 page.locator('#asset-box').drag_to(target,target_position={'x':xy['x']-box['x'],'y':xy['y']-box['y']})
 d=page.evaluate('workshop.read().level')
 assert [o['kind'] for o in d['items']]==['book','box'],d
 assert abs(d['items'][1]['x']-22)<2 and abs(d['items'][1]['z']-6)<2,d
 assert not errors,errors
 if os.getenv('EVIDENCE'):
  page.locator('#organizePalette').screenshot(path=os.environ['EVIDENCE'],timeout=50000)
 print('PASS: six transparent model thumbnails, real click and drag placement, correct drop position')
 b.close()
