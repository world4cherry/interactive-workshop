"""Real pointer/visible controls and a fresh same-origin page for persistent storage."""
from contextlib import contextmanager
from functools import partial
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler
from pathlib import Path
from threading import Thread
import os
from playwright.sync_api import sync_playwright
flags=['--no-sandbox','--no-zygote','--single-process','--in-process-gpu','--use-gl=angle','--use-angle=swiftshader','--enable-unsafe-swiftshader','--disable-dev-shm-usage']
@contextmanager
def server():
 class Quiet(SimpleHTTPRequestHandler):
  def log_message(self,*args): pass
 s=ThreadingHTTPServer(('127.0.0.1',0),partial(Quiet,directory=Path.cwd()))
 Thread(target=s.serve_forever,daemon=True).start()
 try: yield 'http://127.0.0.1:'+str(s.server_port)
 finally: s.shutdown();s.server_close()
def state(q): return q.evaluate('organize.read()')
def item(q,id): return next(x for x in state(q)['items'] if x['id']==id)
def screen(q,x,z,y): return q.evaluate('p=>organize.screen(...p)',[x,z,y])
def pos(q,id): return q.evaluate('id=>organize.position(id)',id)
def click(q,p): q.mouse.click(p['x'],p['y'])
def drag(q,id,t,long=False):
 p=pos(q,id); q.mouse.move(p['x'],p['y']); q.mouse.down()
 if long: q.wait_for_timeout(340)
 q.mouse.move(t['x'],t['y'],steps=12)
 q.mouse.up()
def angle0(q,id):
 p=pos(q,id); click(q,p)
 assert state(q)['selected']==id,(id,p,state(q))
 for _ in range(24):
  a=item(q,id)['angle']
  if abs(a)<.001:return
  q.locator('#ccw' if a>0 else '#cw').click()
 raise AssertionError((id,item(q,id)))
def open_level(q,url):
 q.goto(url+'?qa=1',wait_until='domcontentloaded');q.wait_for_function('!!window.organize',timeout=17000)
with server() as base,sync_playwright() as p:
 b=p.chromium.launch(executable_path=os.environ.get('CHROMIUM') or None,args=flags if os.environ.get('CHROMIUM_SOFTWARE') else ['--no-sandbox'])
 c=b.new_context(viewport={'width':1230,'height':860});q=c.new_page()
 issues=[];q.on('pageerror',lambda e:issues.append(str(e)))
 open_level(q,base+'/shelf.html')
 assert not state(q)['ready']
 # Push with the mouse, then confirm one-step undo (no exposed mutators).
 angle0(q,'book-a');current=item(q,'book-a');steps=state(q)['steps']
 drag(q,'book-a',screen(q,current['x'],4,69.5))
 assert abs(item(q,'book-a')['z']-4)<.6,(item(q,'book-a'),state(q),q.locator('#message').inner_text())
 assert abs(item(q,'book-a')['z']-4)<.6,(item(q,'book-a'),state(q))
 assert state(q)['steps']==steps+1
 q.locator('#undo').click();assert item(q,'book-a')==current
 drag(q,'book-a',screen(q,current['x'],4,69.5))
 assert abs(item(q,'book-a')['z']-4)<.6,(item(q,'book-a'),state(q),q.locator('#message').inner_text())
 angle0(q,'book-b');drag(q,'book-b',screen(q,0,4,69.5))
 angle0(q,'book-c')
 steps=state(q)['steps'];drag(q,'book-c',{'x':12,'y':500},True)
 assert item(q,'book-c')['support']=='lower' and state(q)['steps']==steps
 drag(q,'book-c',screen(q,30,4,69.5),True)
 assert item(q,'book-c')['support']=='upper',(item(q,'book-c'),q.locator('#message').inner_text())
 assert state(q)['checks'][1]['ok'],state(q)
 angle0(q,'box-a');angle0(q,'box-b')
 base_box=item(q,'box-a')
 drag(q,'box-b',screen(q,base_box['x'],base_box['z'],46),True)
 assert item(q,'box-b')['support']=='box-a',(item(q,'box-b'),state(q),q.locator('#message').inner_text())
 assert state(q)['ready'],state(q)
 # Take the stacked object back off and undo to demonstrate recomposable stacking.
 drag(q,'box-b',screen(q,11,-4,38),True)
 assert item(q,'box-b')['support']=='lower',state(q)
 q.locator('#undo').click()
 assert item(q,'box-b')['support']=='box-a' and state(q)['ready']
 q.locator('#depart').click();assert state(q)['phase']=='review'
 q.locator('#save').click();assert state(q)['phase']=='saved'
 saved=state(q)['items'];q.close()
 q=c.new_page();open_level(q,base+'/shelf.html')
 assert state(q)['phase']=='saved' and state(q)['items']==saved,state(q)
 print('PASS: real desktop push, one-step undo, invalid lift rollback, cross-level placement, stacking, unstacking, review and reopen')
 # Mobile viewport renders the same controls; this is emulation, not a device check.
 m=b.new_context(viewport={'width':390,'height':844},has_touch=True,is_mobile=True,device_scale_factor=2)
 narrow=m.new_page();open_level(narrow,base.replace('127.0.0.1','localhost')+'/shelf.html')
 for selector in ['#view','#sound','#help','#undo','#depart','#ccw','#cw']:
  r=narrow.locator(selector).bounding_box();assert r and r['x']>=0 and r['x']+r['width']<=391,(selector,r)
 cdp=m.new_cdp_session(narrow)
 start=pos(narrow,'book-c');dest=screen(narrow,30,4,69.5)
 def touch(kind,point=None):
  params={'type':kind,'touchPoints':[] if point is None else [{'x':point['x'],'y':point['y'],'id':1}]}
  cdp.send('Input.dispatchTouchEvent',params)
 touch('touchStart',start);narrow.wait_for_timeout(340)
 for j in range(1,9):touch('touchMove',{k:start[k]+(dest[k]-start[k])*j/8 for k in ['x','y']})
 touch('touchEnd')
 assert item(narrow,'book-c')['support']=='upper',state(narrow)
 print('PASS: emulated touch long-press/drag between shelf layers')
 assert not issues,issues
 if os.getenv('EVIDENCE'):
  path=Path(os.environ['EVIDENCE']);path.mkdir(parents=True,exist_ok=True)
  q.screenshot(path=str(path/'shelf-saved-desktop.png'))
  narrow.screenshot(path=str(path/'shelf-edit-narrow.png'))
 print('PASS: narrow emulated viewport controls stay on screen')
 b.close()
