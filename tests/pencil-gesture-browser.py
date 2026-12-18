"""Play the three-pencil level via desktop pointer and Chromium touch emulation."""
import json
import math
import os
from pathlib import Path
from playwright.sync_api import sync_playwright
FLAGS='--no-sandbox --no-zygote --single-process --in-process-gpu --use-gl=angle --use-angle=swiftshader --enable-unsafe-swiftshader --disable-dev-shm-usage'.split()
url=Path('pencil-trial.html').resolve().as_uri()+'?qa=1'
def state(q):return q.evaluate('organize.read()')
def item(q,id,live=False):
 s=state(q);return next(x for x in (s['gesture']['items'] if live else s['items']) if x['id']==id)
def screen(q,x,z,y=68.8):return q.evaluate('p=>organize.screen(...p)',[x,z,y])
def position(q,id,f=0):return q.evaluate('a=>organize.position(...a)',[id,f])
def coords(q,p,dx,dz):
 a=screen(q,0,0);b=screen(q,dx,dz)
 return {'x':p['x']+b['x']-a['x'],'y':p['y']+b['y']-a['y']}
def down(q,p):
 q.mouse.move(p['x'],p['y']);q.mouse.down()
def move(q,p,steps=7):q.mouse.move(p['x'],p['y'],steps=steps)
def open_trial(q):
 q.goto(url,wait_until='domcontentloaded');q.wait_for_function('!!window.organize',timeout=23000)
 assert len(state(q)['items'])==3 and not state(q)['ready']
def undo(q):q.locator('#undo').click()
def smooth_angle(a,b):return ((a-b+540)%360)-180
def test_two_ends(q,before):
 id='pencil-c';a=item(q,id);theta=math.radians(a['angle']);out=[]
 for f in [.43,-.43]:
  p=position(q,id,f);down(q,p);move(q,coords(q,p,0,-5.5))
  s=state(q);assert s['gesture']['mode']=='turn',s
  q.mouse.up()
  got=item(q,id);delta=smooth_angle(got['angle'],a['angle'])
  assert 7<abs(delta)<65,(delta,got)
  sign=1 if f>0 else -1;t=math.radians(got['angle'])
  pivot0=(a['x']-sign*8*math.cos(theta),a['z']-sign*8*math.sin(theta))
  pivot1=(got['x']-sign*8*math.cos(t),got['z']-sign*8*math.sin(t))
  assert math.dist(pivot0,pivot1)<.1,(pivot0,pivot1)
  assert state(q)['steps']==1
  out.append(delta);undo(q);assert state(q)['items']==before
 assert out[0]*out[1]<0,out
 print('PASS tip and tail sweep opposite yaw directions with anchored far end; each one undo',flush=True)
with sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.getenv('CHROMIUM'),args=FLAGS if os.getenv('CHROMIUM_SOFTWARE') else [])
 c=b.new_context(viewport={'width':1200,'height':860},offline=True)
 q=c.new_page();errors=[];q.on('pageerror',lambda e:errors.append(str(e)))
 open_trial(q);before=state(q)['items'];a0=item(q,'pencil-a');b0=item(q,'pencil-b')
 pos=position(q,'pencil-a');down(q,pos);move(q,coords(q,pos,0,-4.8));q.mouse.up()
 assert abs(item(q,'pencil-a')['angle']-a0['angle'])<.01 and item(q,'pencil-a')['z']<a0['z']-3 and item(q,'pencil-b')==b0
 undo(q);assert state(q)['items']==before
 test_two_ends(q,before)
 # Colliding with the nearby second pencil transfers motion without a teleport.
 pos=position(q,'pencil-a');down(q,pos);move(q,coords(q,pos,0,7))
 assert item(q,'pencil-b',True)['z']>b0['z']+2, state(q)
 assert state(q)['items']==before
 q.mouse.up();assert state(q)['steps']==1 and item(q,'pencil-b')['z']>b0['z']+2
 undo(q);assert state(q)['items']==before
 pos=position(q,'pencil-a');down(q,pos);move(q,coords(q,pos,0,7))
 assert item(q,'pencil-b',True)['z']>b0['z']+2
 q.dispatch_event('#game','pointercancel',{'pointerId':1,'pointerType':'mouse'})
 q.mouse.up();s=state(q);assert s['items']==before and s['steps']==0 and s['gesture'] is None,s
 print('PASS middle translates; neighbor physically moves; release gives one undo; pointercancel restores both',flush=True)
 pos=position(q,'pencil-a');down(q,pos);q.wait_for_timeout(320)
 s=state(q);assert s['gesture']['mode']=='lift' and s['gesture']['lifted'],s
 vis=s['gesture']['visual'];assert vis and vis['valid'] and abs(vis['landingY']-68)<.1 and vis['modelY']>vis['landingY']+9,vis
 assert s['items']==before
 if os.getenv('EVIDENCE'):
  folder=Path(os.environ['EVIDENCE']);folder.mkdir(parents=True,exist_ok=True);q.screenshot(path=str(folder/'pen-hover.png'))
 q.mouse.up();assert state(q)['steps']==0 and state(q)['items']==before
 pos=position(q,'pencil-a');down(q,pos);q.wait_for_timeout(310);move(q,coords(q,pos,0,8))
 s=state(q);assert s['gesture']['mode']=='lift' and s['gesture']['valid']
 q.mouse.up();assert state(q)['steps']==1 and item(q,'pencil-b')==b0, state(q)
 undo(q);assert state(q)['items']==before
 pt=screen(q,-33,13)
 pre=position(q,'pencil-a');down(q,pt);move(q,{'x':pt['x']+78,'y':pt['y']-15});q.mouse.up()
 post=position(q,'pencil-a');assert math.hypot(pre['x']-post['x'],pre['y']-post['y'])>5 and state(q)['items']==before
 print('PASS stationary lift visibly floats and uses a separate footprint; floating over neighbor leaves it fixed; blank drag orbits',flush=True)
 assert not errors,errors
 q.close()
 m=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2,offline=True)
 n=m.new_page();open_trial(n);cdc=m.new_cdp_session(n)
 start=position(n,'pencil-c',.43);dest=coords(n,start,0,-9)
 def touch(kind,pt=None):
  cdc.send('Input.dispatchTouchEvent',{'type':kind,'touchPoints':[] if pt is None else [{'x':pt['x'],'y':pt['y'],'id':7}]})
 touch('touchStart',start)
 for i in range(1,6):touch('touchMove',{k:start[k]+(dest[k]-start[k])*i/5 for k in ['x','y']})
 touch('touchEnd')
 assert abs(smooth_angle(item(n,'pencil-c')['angle'],14))>8,state(n)
 assert state(n)['steps']==1
 print('PASS touch emulation: finger starts on tip and turns pencil',flush=True)
 b.close()
