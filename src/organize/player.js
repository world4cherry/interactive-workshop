import {PlaySession} from '../session.js';
import {createProgress} from '../progress.js';
import {bindButtonTap} from '../buttonTap.js';
import {parseOrganize} from './contract.js';
import {evaluateGoals} from './rules.js';
import {makeOrganizeScene,supportHeight} from './model.js';
import {prefabs,stackable} from './prefabs.js';
import {makeOrganizeStage} from './stage.js';
import {loadPhysics} from '../snow/physics.js';
import {makeMusic} from '../snow/music.js';
import {motionIsTangent} from '../manipulation/intent.js';
import {beginTipGesture,nearestTurnAngle,passedIntentSlop} from './gesture-intent.js';

const $=id=>document.getElementById(id);
const explain={edge:'会伸出边缘',support:'这里不能承托',collision:'碰到邻物了',board:'这一层高度不够',pose:'这里不能放',locked:'此物件不能推移'};
const within=(x,z,o)=>{const c=Math.cos(o.angle*Math.PI/180||0),s=Math.sin(o.angle*Math.PI/180||0),a=x-o.x,b=z-o.z;return Math.abs(a*c+b*s)<=o.w/2&&Math.abs(b*c-a*s)<=o.d/2;};
export async function startOrganize(raw,preview){
 await loadPhysics();
 const doc=parseOrganize(raw),canvas=$('game');
 const scene=makeOrganizeScene(doc,{evaluate:evaluateGoals}),session=new PlaySession(scene);
 const stage=makeOrganizeStage(canvas,doc);
 const identity=JSON.stringify(doc);
 let hash=2166136261;for(const ch of identity)hash=Math.imul(hash^ch.charCodeAt(0),16777619);
 // Normalizing and comparing the entire authored document prevents cross-layout restores.
 const {archive,reopen}=scene;
 const adapter={...scene,archive:items=>({identity,items:archive(items)}),reopen:(x,done)=>{if(x?.identity!==identity)throw Error('开局不一致');return reopen(x.items,done);}};
 const progress=createProgress({scene:adapter,session,key:'tidy.organize.1.'+(hash>>>0).toString(36),blind:preview,store:()=>localStorage});
 // PlaySession validates its own reopened record, so expose the same wrapper through the scene it holds.
 Object.assign(scene,adapter);
 // archive/reopen call the original methods captured above; do not store rehearsal inside the adapter.
 progress.load();
 const foley=makeMusic();
 let selected=null,drag=null,muted=false,audio=null,status=null,carry=false,lastPreview=null;
 const show=$('depart').querySelector('span');show.textContent='看看摆法';
 $('depart').querySelector('use').setAttribute('href','#i-check');
 $('guide').querySelector('.eyebrow').lastChild.textContent='整理小屋';
 $('brand').querySelector('.eyebrow').childNodes.forEach(n=>{if(n.nodeType===3)n.textContent='整理小屋';});
 $('how').textContent='排齐、放好、叠稳';
 $('guide').querySelector('p').textContent='按目标把这一组物件整理齐。可以用自己的位置和顺序。';
 const instructions=['抓住笔身拖动，像在桌上平推，碰到旁边的笔会带动它。','像《极光快递》一样按住不动，物件提起后再搬；青色落点可放，红色松手会回原位。','抓住笔尖或笔尾向侧面拨，笔会绕另一端转。也可用按钮或 Q / E。','拖空白处转动视角，点眼睛切换俯视。'];
 $('guide').querySelectorAll('.tips span').forEach((n,i)=>n.textContent=instructions[i]);
 const minor=$('guide').querySelector('.minor');minor.firstChild.textContent='用 [ / ] 换选，方向键微调，Z 撤销。';
 $('storage-tip').textContent=preview?'试玩不会改变正式进度。':'按「收好」保存到当前浏览器。';
 $('replay').lastChild.textContent='再看看';$('replay').querySelector('use').setAttribute('href','#i-eye');
 $('night').hidden=$('snow').hidden=true;canvas.setAttribute('aria-label','整理场景。拖笔身平推，拨笔尖或笔尾转动，长按提起。');
 document.querySelector('header').style.color='#292c29';
 const shade=document.createElement('style');shade.textContent='header #brand{text-shadow:0 1px 12px #fff9}header #brand .eyebrow{color:#485c52}.bottom #message{background:#122139ee;border-radius:16px;padding:6px 13px;max-width:93vw}';document.head.append(shade);
 document.title=doc.title+' · 整理小屋';document.querySelector('h1').textContent=doc.title;
 const selectedItem=()=>session.committed.find(p=>p.id===selected);
 function tap(freq=235){if(muted)return;try{audio??=new AudioContext();void audio.resume();const o=audio.createOscillator(),g=audio.createGain(),t=audio.currentTime;o.frequency.value=freq;g.gain.setValueAtTime(.027,t);g.gain.exponentialRampToValueAtTime(.0001,t+.12);o.connect(g).connect(audio.destination);o.start(t);o.stop(t+.125);}catch{}}
 function refresh(){
  const {phase,goal,hand}=session,editing=phase==='edit';
  $('edit').hidden=!editing;$('review').hidden=editing;$('watch').hidden=true;
  $('save').hidden=phase==='saved';$('depart').disabled=!goal.ready||!!hand;$('depart').classList.toggle('go',goal.ready&&!hand);
  $('undo').disabled=!session.steps||!!hand;$('reset').disabled=!session.canReset;
  $('ccw').disabled=$('cw').disabled=!selected||!!hand;
  const todo=goal.checks.find(c=>!c.ok),done=goal.checks.filter(c=>c.ok).length;
  $('message').textContent=status??(phase==='saved'?'摆法已收好':phase==='review'?'这就是你的摆法。':goal.ready?done+'/'+goal.checks.length+' · 整理齐了，可以看看摆法。':done+'/'+goal.checks.length+' · '+(todo?.label??'没有设置目标'));
  const p=hand?.view?.preview?hand.view.items.find(o=>o.id===hand.id):null;
  lastPreview=p?{...p,lifted:true,valid:hand.view.valid,dropHeight:supportHeight(doc,session.committed,p.support)??drag?.contact}:null;
  canvas.dataset.interaction=drag?.mode??'idle';
  stage.render({items:session.items,selected,preview:lastPreview});
 }
 function choose(id){selected=id;status=null;refresh();}
 function findDrop(e,p){
  const moving=new Set([p.id]);for(let again=true;again;){again=false;for(const q of session.committed)if(!moving.has(q.id)&&moving.has(q.support)){moving.add(q.id);again=true;}}
  const candidates=[...doc.surfaces,...session.committed.filter(q=>!moving.has(q.id)&&stackable.has(q.kind)&&!q.lock?.includes('top')&&!p.lock?.includes('stack')).map(q=>({...q,...prefabs[q.kind],y:supportHeight(doc,session.committed,q.support)+prefabs[q.kind].h}))].sort((a,b)=>b.y-a.y);
  for(const b of candidates){const hit=stage.project(e,b.y+(drag?.grabY??0));if(!hit)continue;
   // Snap to an eligible stack only near its center, with matching orientation.
   if(within(hit.x,hit.z,b)){const x=hit.x-(drag?.ox??0),z=hit.z-(drag?.oz??0),lower=session.committed.find(q=>q.id===b.id);
     const diff=lower?Math.abs(((p.angle-lower.angle)%360+540)%360-180):360;
     if(lower&&diff<=18&&Math.hypot(x-lower.x,z-lower.z)<=5)return {x:lower.x,z:lower.z,support:b.id,snap:lower.angle};
     return {x,z,support:b.id};
   }
  }return null;
 }
 function contacts(v,before){
  const peers=v.effect?.peers??v.peers??[];
  const blocked=v.effect?.blocked??v.blocked;
  let touched=peers.length>0;
  if(!touched&&drag?.mode==='push'){
   const map=new Map(before?.items?.map(p=>[p.id,p]));
   touched=v.items.some(p=>p.id!==selected&&map.has(p.id)&&Math.hypot(p.x-map.get(p.id).x,p.z-map.get(p.id).z)>.08);
  }
  const now=performance.now();
  if((touched||blocked)&&(!drag.contactActive||now-drag.contactTime>160)){
   foley.effect('hit');
   const pts=peers.map(id=>typeof id==='string'?v.items.find(p=>p.id===id):null).filter(Boolean);
   const blocker=v.items.find(p=>p.id===(v.blocker??v.effect?.blocker));
   const impacted=pts.length?pts:blocker?[blocker]:v.items.filter(p=>p.id!==selected&&before?.items?.some(o=>o.id===p.id&&Math.hypot(p.x-o.x,p.z-o.z)>.08));
   for(const p of impacted){
    stage.impact?.({x:p.x,z:p.z,y:supportHeight(doc,v.items,p.support)??drag.contact});
   }
   drag.contactTime=now;
  }
  drag.contactActive=!!(touched||blocked);
  return {touched,blocked};
 }
 function move(e,ending=false){
  if(!drag||drag.pointer!==e.pointerId)return;
  const g=drag;g.releaseX=e.clientX;g.releaseY=e.clientY;
  if(!g.mode){
   if(!passedIntentSlop(g.startScreen,e,g.slop))return;
   clearTimeout(g.timer);
   if(g.blank)g.mode='orbit';
   else{
    const pt=stage.project(e,g.height);
    if(!pt)return;
    const along=g.tip&&motionIsTangent(g.start.x-g.item.x,g.start.z-g.item.z,pt.x-g.start.x,pt.z-g.start.z,1.12);
    if(along&&!ending&&!passedIntentSlop(g.startScreen,e,g.turnSlop))return;
    if(along){
     session.cancel();
     if(session.begin(g.item.id,g.start.x,g.start.z,{mode:'turn'}))g.mode='turn';
     else return;
    }else g.mode='push';
   }
  }
  if(g.mode==='orbit'){
   const dx=e.clientX-g.lastClientX,dy=e.clientY-g.lastClientY;
   g.lastClientX=e.clientX;g.lastClientY=e.clientY;
   stage.orbitBy?.(dx,dy);refresh();return;
  }
  const previous=session.hand?.view;
  if(!previous)return;
  if(g.mode==='lift'){
   g.liftMoved ||= passedIntentSlop(g.startScreen,e,g.slop);
   const p=selectedItem(),hit=p&&findDrop(e,p);g.over=!!hit;
   if(hit){session.hand.engine.target(hit.support);session.hand.engine.setAngle(hit.snap??p.angle);session.move(hit.x+g.ox,hit.z+g.oz);}
   else{const pt=stage.project(e,g.height);if(pt){session.hand.engine.target(null);session.move(pt.x,pt.z);}}
  }else if(g.mode==='turn'){
   const pt=stage.project(e,g.height),p=previous.items.find(o=>o.id===g.item.id)??g.item;
   const next=pt&&g.tip.pose(pt,p.angle);
   if(next&&session.hand.engine.turn)session.hand.view=session.hand.engine.turn(nearestTurnAngle(next.angle,p.angle)-p.angle,g.tip.pivot);
  }else{
   const pt=stage.project(e,g.height);if(pt)session.move(pt.x,pt.z);
  }
  const v=session.hand.view;
  if(g.mode==='lift')status=!g.over?'提着 · 移向能承托的地方':v.valid?'已提起 · 松手会落在青色位置':'放不下 · '+(explain[v.reason]??'换个位置');
  else{const {touched,blocked}=contacts(v,previous);
   status=blocked?(explain[v.reason]??'碰到边缘或邻物'):touched?'碰到旁边的物件 · 已带动':g.mode==='turn'?'绕另一端拨转':'笔身贴着台面平推';
  }
  refresh();
 }
 function stop(accept=false){
  if(!drag)return;
  const old=drag;drag=null;clearTimeout(old.timer);canvas.style.cursor='';foley.rest();
  if(canvas.hasPointerCapture(old.pointer))canvas.releasePointerCapture(old.pointer);
  if(old.blank){if(!old.mode&&accept)selected=null;status=null;refresh();return;}
  if(accept&&old.mode){
   const hand=session.hand;
   if(old.mode==='push'&&hand?.view.valid)hand.view={...hand.view,items:scene.alignAssist(hand.view.items,hand.id)};
   if(session.end(old.mode!=='lift'||old.over&&old.liftMoved)){foley.effect('drop');status=null;}
   else status=old.mode==='lift'&&old.liftMoved?'没放下，已回原位':null;
  }else{
   session.cancel();status=accept&&old.item.kind==='pencil'?'笔身平推 · 笔端拨转 · 长按提起':null;
  }
  refresh();
 }
 canvas.addEventListener('contextmenu',e=>e.preventDefault());
 canvas.addEventListener('pointerdown',e=>{
  if(drag){if(drag.pointer!==e.pointerId)stop();return;}
  if(!e.isPrimary||e.button!==0)return;
  if(carry&&session.phase==='edit'){
   carry=false;const p=selectedItem(),hit=p&&findDrop(e,p);
   if(p&&hit&&session.begin(p.id,p.x,p.z,{mode:'lift'})){session.hand.engine.target(hit.support);session.hand.engine.setAngle(hit.snap??p.angle);session.move(hit.x,hit.z);const ok=session.end(true);status=ok?null:'放不下，保持原位';if(ok)foley.effect('drop');}else status='没有可放的位置';
   refresh();return;
  }
  const id=session.phase==='edit'?stage.pick(e):null;
  const common={pointer:e.pointerId,slop:e.pointerType==='touch'?4.5:2,turnSlop:e.pointerType==='touch'?9:6,
   startScreen:{clientX:e.clientX,clientY:e.clientY},lastClientX:e.clientX,lastClientY:e.clientY,mode:null};
  if(!id){
   drag={...common,blank:true};e.preventDefault();canvas.setPointerCapture(e.pointerId);return;
  }
  choose(id);const p=selectedItem();if(!p)return;
  const contact=supportHeight(doc,session.committed,p.support)??0,grabY=prefabs[p.kind].h*.5,height=contact+grabY,point=stage.project(e,height);
  if(!point||!session.begin(id,point.x,point.z))return;
  e.preventDefault();canvas.setPointerCapture(e.pointerId);canvas.style.cursor='grabbing';
  const g={...common,item:p,start:point,tip:p.lock?.includes('rotate')?null:beginTipGesture(p,prefabs[p.kind].w,point),
   height,contact,grabY,ox:point.x-p.x,oz:point.z-p.z,over:true,contactTime:0,contactActive:false};
  drag=g;
  g.timer=setTimeout(()=>{if(drag!==g||g.mode)return;if(session.lift()){g.mode='lift';g.tip=null;status='已提起 · 移向青色落点';foley.effect('pick');}else status='此物件不能提起';refresh();},235);
 });
 canvas.addEventListener('pointermove',e=>{if(drag)move(e);else if(e.pointerType==='mouse')canvas.style.cursor=stage.pick(e)?'grab':'default';});
 canvas.addEventListener('pointerup',e=>{
  if(drag?.pointer!==e.pointerId)return;
  const r=canvas.getBoundingClientRect();if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom){stop();return;}
  // Do not re-apply the same pointer position after an accepted move.
  if(!drag.mode||drag.releaseX!==e.clientX||drag.releaseY!==e.clientY)move(e,true);
  stop(true);
 });
 for(const name of ['pointercancel','lostpointercapture'])canvas.addEventListener(name,e=>{if(drag?.pointer===e.pointerId)stop();});
 window.addEventListener('blur',()=>stop());
 document.addEventListener('visibilitychange',()=>{if(document.hidden)stop();});
 function rotate(d){const p=selectedItem();if(!p||drag)return;const target=Math.round(p.angle/15)*15;const delta=Math.abs(target-p.angle)>1.5&&Math.sign(target-p.angle)===Math.sign(d)?target-p.angle:target+d-p.angle;const next=scene.rotate(session.committed,selected,delta);if(next&&session.apply(next)){foley.effect('drop');status=null;}else status='这里转不开';refresh();}
 function undo(){stop();carry=false;session.undo();status=null;refresh();}
 function review(){if(session.goal.ready&&session.watch()&&session.review()){status=null;tap(342);if(preview)window.parent.postMessage({type:'organize:review'},'*');refresh();}}
 function reset(){stop();carry=false;session.reset();choose(null);}
 $('depart').onclick=review;$('save').onclick=()=>{const r=progress.record(true);status=r==='invalid'?'未能收好':r==='blind'?'试玩已完成，不写入正式存档':r==='memory'?'摆法只保留在此页':'摆法已收好';tap(410);refresh();};
 $('again').onclick=()=>{session.edit();status=null;refresh();};$('replay').onclick=()=>{tap(300);status='这是你自己的摆法。';refresh();};
 $('undo').onclick=undo;$('reset').onclick=reset;$('ccw').onclick=()=>rotate(-15);$('cw').onclick=()=>rotate(15);
 $('view').onclick=()=>{stop();$('view').setAttribute('aria-pressed',String(stage.changeView()));refresh();};
 $('help').onclick=()=>{stop();$('guide').showModal();};$('close').onclick=()=>$('guide').close();
 $('sound').onclick=()=>{muted=!muted;foley.mute(muted);$('sound').setAttribute('aria-pressed',String(!muted));$('sound').querySelector('use').setAttribute('href',muted?'#i-mute':'#i-sound');if(!muted)tap();};
 window.addEventListener('resize',()=>{stop();stage.resize();refresh();});
 document.addEventListener('keydown',e=>{
  if($('guide').open||/^(button|input|select)$/i.test(e.target.tagName)&&e.key===' ')return;
  const k=e.key.toLowerCase();
  if(k==='escape'){carry=false;stop();status=null;refresh();return;}
  if(k===' '&&session.phase==='edit'){e.preventDefault();review();return;}
  if(session.phase!=='edit'||drag)return;
  if(k==='['||k===']'){const a=session.items,i=a.findIndex(p=>p.id===selected);if(a.length)choose(a[(i+a.length+(k===']'?1:-1))%a.length].id);}
  else if(k==='p'&&selected){carry=!carry;status=carry?'已选中 · 点要放的位置，Esc 取消':null;refresh();}
  else if(k==='z')undo();
  else if(k==='q'||k==='e')rotate(k==='q'?-15:15);
  else if(k.startsWith('arrow')&&selected&&!drag){const v={arrowleft:[-1,0],arrowright:[1,0],arrowup:[0,-1],arrowdown:[0,1]}[k],p=selectedItem();if(v&&p){e.preventDefault();if(session.begin(p.id,p.x,p.z)){const n=e.shiftKey?4:1;session.move(p.x+v[0]*n,p.z+v[1]*n);session.end(true);status=null;refresh();}}}
 });
 if(new URLSearchParams(location.search).has('qa')||preview)window.organize=Object.freeze({
  read:()=>({preview,phase:session.phase,steps:session.steps,ready:session.goal.ready,checks:session.goal.checks,selected,items:session.committed,
   gesture:drag?{mode:drag.mode,items:session.items,lifted:drag.mode==='lift',valid:session.hand?.view.valid??null,peers:session.hand?.view.peers??session.hand?.view.effect?.peers??[],landing:lastPreview,visual:stage.readLift?.()??null}:null}),
  screen:stage.screen,position:(id,fraction=0)=>{const p=session.committed.find(o=>o.id===id),r=p.angle*Math.PI/180,along=prefabs[p.kind].w*fraction;
   return stage.screen(p.x+Math.cos(r)*along,p.z+Math.sin(r)*along,(supportHeight(doc,session.committed,p.support)??0)+prefabs[p.kind].h*.5);
  }});
 document.addEventListener('pointerdown',foley.unlock,{capture:true});
 document.addEventListener('keydown',foley.unlock,{capture:true});
 bindButtonTap();$('load').hidden=true;$('controls').hidden=false;refresh();
}
