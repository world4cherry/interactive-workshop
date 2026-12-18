import {createDocumentEditor} from '../snow-editor/model.js';
import {parseOrganize} from './contract.js';
import {evaluateGoals,goalNames} from './rules.js';
import {inspectPlacement,supportHeight} from './model.js';
import {makeOrganizeStage} from './stage.js';
import {prefabs,stackable} from './prefabs.js';
const $=id=>document.getElementById(id);
const el=(tag,text='')=>{const e=document.createElement(tag);e.textContent=text;return e;};
const reasons={edge:'伸出承托面',support:'不能承托',collision:'和另一件物品重叠',board:'层高不足'};
let seq=0;
const next=(items,prefix)=>{let id;do{id=prefix+'-'+(++seq);}while(items.some(x=>x.id===id));return id;};
const opts=(select,list,value,empty)=>{select.replaceChildren();if(empty!=null)select.add(new Option(empty,''));for(const o of list)select.add(new Option(o.label,o.id));select.value=value??'';};
export function openOrganize(raw,{canvas:snowCanvas,notify,save,revision}){
 const model=createDocumentEditor(raw,parseOrganize),doc=()=>model.level;
 const canvas=snowCanvas.cloneNode(false);canvas.id='organize-canvas';canvas.setAttribute('aria-label','编辑整理开局三维视口');snowCanvas.after(canvas);snowCanvas.id='snow-canvas';
 const parts=['organizeAssets','organizePanel','organizeItem','organizeGoals'];for(const id of parts)$(id).hidden=false;
 document.body.dataset.organize='1';let draggedKind=null,stage,stamp='',selected=null,surface=doc().surfaces[0].id,goal=null,hasGoal=false,drag=null,closed=false,top=false,thumbs=null;
 const handlers=[];
 const on=(id,event,fn)=>{const e=typeof id==='string'?$(id):id;e.addEventListener(event,fn);handlers.push(()=>e.removeEventListener(event,fn));};
 const current=()=>doc().items.find(p=>p.id===selected);
 const label=p=>prefabs[p.kind].label+' · '+p.id;
 const sk=['x','z','w','d','y'];
 const locks=['Push','Lift','Rotate','Top','Stack'];
 function change(fn){
  const next=structuredClone(doc());try{fn(next);if(model.change(next)){revision();sync(true);}else sync();}catch(e){notify(e.message);sync();}
 }
 function render(preview=null){
  if(!stage)return;
  if(stage.setLayer)stage.setLayer($('surfaceFocus').checked?surface:null,false);
  stage.render({items:doc().items,selected,preview});
 }
 function selection(id){
  selected=id;
  const p=current();if(p){let it=p;for(let i=0;i<doc().items.length;i++){const next=doc().items.find(o=>o.id===it.support);if(!next)break;it=next;}
   if(doc().surfaces.some(s=>s.id===it.support))surface=it.support;
  }
  sync();
 }
 function sync(write=false){
  if(closed)return;
  const d=doc(),sig=JSON.stringify(d.surfaces);
  if(sig!==stamp||!stage){stage?.dispose();stage=makeOrganizeStage(canvas,d,{editor:true});stamp=sig;if(top)stage.changeView();if(!thumbs){try{thumbs=stage.thumbnails();for(const [kind,url] of Object.entries(thumbs)){const img=$('asset-'+kind)?.querySelector('img');if(img){img.src=url;img.hidden=false;}}}catch(error){console.warn('无法绘制道具缩略图',error);}}}
  if(!d.surfaces.some(s=>s.id===surface))surface=d.surfaces[0].id;
  const s=d.surfaces.find(s=>s.id===surface),p=current();
  $('name').textContent=d.title;$('count').textContent=d.items.length+' 件';$('organizeTitle').value=d.title;
  $('undoBtn').disabled=!model.canUndo;$('redoBtn').disabled=!model.canRedo;
  opts($('surfaceList'),d.surfaces,surface);$('surfaceLabel').value=s.label;
  for(const k of sk)$('surface'+k.toUpperCase()).value=s[k];
  $('surfaceRemove').disabled=d.surfaces.length<2||d.items.some(o=>o.support===surface)||d.goals.some(g=>g.surface===surface);
  $('organizeItemName').textContent=p?label(p):'未选中';
  for(const k of ['X','Z','Angle']){$('organize'+k).disabled=!p;$('organize'+k).value=p?.[k.toLowerCase()]??'';}
  opts($('organizeSupport'),[...d.surfaces,...d.items.filter(o=>o.id!==selected&&stackable.has(o.kind)&&!o.lock?.includes('top')&&!p?.lock?.includes('stack')).map(o=>({...o,label:label(o)}))],p?.support);
  for(const lock of locks){const box=$('lock'+lock);box.disabled=!p||lock==='Top'&&!stackable.has(p.kind);box.checked=!!p?.lock?.includes(lock.toLowerCase());}
  $('organizeSupport').disabled=!p;$('organizeRemove').disabled=!p||d.items.some(o=>o.support===selected);
  $('objects').replaceChildren();
  for(const o of d.items){const b=el('button',label(o));b.id='obj-'+o.id;b.dataset.object=o.id;b.dataset.selected=String(o.id===selected);
   if(!inspectPlacement(d,d.items,o).valid){const tag=el('small','冲突');b.append(tag);}b.onclick=()=>selection(o.id);$('objects').append(b);}
  const inspection=inspect(),r=evaluateGoals(d);$('organizeCheck').textContent=inspection??(r.ready?'开局已经达标 · 建议只错开几件':'开局合法 · '+r.checks.filter(c=>c.ok).length+'/'+r.checks.length+' 项已经达标');
  $('goalList').replaceChildren();for(const g of d.goals){const c=r.checks.find(c=>c.id===g.id),b=el('button',(c?.ok?'✓ ':'○ ')+(c?.label??goalNames[g.type]));b.onclick=()=>showGoal(g);$('goalList').append(b);}
  render();if(write)save(d);
 }
 function inspect(){
  const d=doc();if(!d.items.length||!d.goals.length)return '请至少放入物件并设置一个整理目标。';
  for(const p of d.items){const issue=inspectPlacement(d,d.items,p);if(!issue.valid)return label(p)+'：'+(reasons[issue.reason]??'无效摆放');}
  return null;
 }
 function place(kind,point=null){
  const d=doc(),s=d.surfaces.find(o=>o.id===surface),dim=prefabs[kind],id=next(d.items,'item');
  const candidate={id,kind,x:s.x,z:s.z,angle:0,support:s.id};
  if(point){const p={...candidate,x:point.x,z:point.z};if(!inspectPlacement(d,d.items,p).valid){notify('此处放不下，可换一个位置或承托面。');return;}selected=id;change(n=>n.items.push(p));return;}
  let found;
  outer:for(let z=s.z-s.d/2+dim.d/2;z<=s.z+s.d/2-dim.d/2+.001;z+=2)for(let x=s.x-s.w/2+dim.w/2;x<=s.x+s.w/2-dim.w/2+.001;x+=2){const p={...candidate,x,z};if(inspectPlacement(d,d.items,p).valid){found=p;break outer;}}
  if(!found){notify('这一层没有空位，换一层再添加。');return;}
  selected=id;change(n=>n.items.push(found));
 }
 $('organizePalette').replaceChildren();
 for(const [kind,p] of Object.entries(prefabs)){const b=el('button'),plus=el('span','+'),img=el('img'),name=el('span',p.label);b.id='asset-'+kind;b.classList.add('asset-card');b.title='添加'+p.label;plus.className='asset-add';plus.setAttribute('aria-hidden','true');img.alt='';img.hidden=true;img.draggable=false;name.className='asset-name';b.append(plus,img,name);b.draggable=true;b.ondragstart=e=>{draggedKind=kind;e.dataTransfer.setData('application/x-organize-prefab',kind);e.dataTransfer.effectAllowed='copy';};b.ondragend=()=>{draggedKind=null;};b.onclick=()=>place(kind);$('organizePalette').append(b);}
 on('organizeTitle','change',e=>change(n=>n.title=e.target.value));
 on('surfaceList','change',e=>{surface=e.target.value;sync();});
 on('surfaceFocus','change',()=>render());
 on('surfaceLabel','change',e=>change(n=>n.surfaces.find(s=>s.id===surface).label=e.target.value));
 for(const k of sk)on('surface'+k.toUpperCase(),'change',e=>change(n=>n.surfaces.find(s=>s.id===surface)[k]=e.target.valueAsNumber));
 on('surfaceAdd','click',()=>{const d=doc(),old=d.surfaces.find(s=>s.id===surface),id=next(d.surfaces,'surface');surface=id;change(n=>n.surfaces.push({...old,id,label:'承托面 '+(n.surfaces.length+1),y:Math.min(500,old.y+28)}));});
 on('surfaceRemove','click',()=>change(n=>n.surfaces=n.surfaces.filter(s=>s.id!==surface)));
 for(const k of ['X','Z','Angle'])on('organize'+k,'change',e=>change(n=>{const p=n.items.find(p=>p.id===selected);if(p)p[k.toLowerCase()]=e.target.valueAsNumber;}));
 on('organizeSupport','change',e=>change(n=>{const p=n.items.find(p=>p.id===selected),s=n.surfaces.find(o=>o.id===e.target.value)??n.items.find(o=>o.id===e.target.value);if(p&&s)Object.assign(p,{support:s.id,x:s.x,z:s.z});}));
 for(const lock of locks)on('lock'+lock,'change',e=>change(n=>{const p=n.items.find(o=>o.id===selected);if(!p)return;const k=lock.toLowerCase(),items=new Set(p.lock??[]);if(e.target.checked)items.add(k);else items.delete(k);p.lock=[...items];}));
 on('organizeRemove','click',()=>change(n=>{n.items=n.items.filter(o=>o.id!==selected);n.goals=n.goals.map(g=>({...g,items:g.items.filter(id=>id!==selected)})).filter(g=>g.items.length>=2);selected=null;}));
 function showGoal(g){
  hasGoal=true;goal=g?.id??null;
  $('goalFields').hidden=false;$('goalType').value=g?.type??'align';$('goalEdge').value=g?.edge??'front';
  $('goalTolerance').value=g?.tolerance??'';$('goalOrientation').checked=g?.orientation??true;$('goalSpacing').checked=g?.spacing??false;
  opts($('goalSurface'),doc().surfaces,g?.surface,'不限承托面');
  $('goalItems').replaceChildren();
  for(const p of doc().items){const l=el('label',label(p)),input=el('input');input.type='checkbox';input.value=p.id;input.checked=g?.items.includes(p.id)??false;l.prepend(input);$('goalItems').append(l);}
  $('goalRemove').disabled=!goal;goalType();
 }
 function goalType(){for(const id of ['goalEdgeLabel','goalOrientation','goalSpacing']){const e=$(id);(e.tagName==='INPUT'?e.parentElement:e).hidden=$('goalType').value!=='align';}}
 on('goalType','change',goalType);
 on('goalAdd','click',()=>showGoal());
 on('goalRemove','click',()=>{if(goal){change(n=>n.goals=n.goals.filter(g=>g.id!==goal));$('goalFields').hidden=true;hasGoal=false;}});
 on('goalSave','click',()=>{
  if(!hasGoal)return;
  const fields={id:goal??next(doc().goals,'goal'),type:$('goalType').value,items:[...$('goalItems').querySelectorAll(':checked')].map(i=>i.value)};
  if($('goalSurface').value)fields.surface=$('goalSurface').value;
  if(fields.type==='align'){fields.edge=$('goalEdge').value;fields.orientation=$('goalOrientation').checked;fields.spacing=$('goalSpacing').checked;}
  if($('goalTolerance').value)fields.tolerance=$('goalTolerance').valueAsNumber;
  if(fields.items.length<2){notify('至少选两件物件。');return;}
  change(n=>{if(goal)n.goals=n.goals.map(g=>g.id===goal?fields:g);else n.goals.push(fields);});
  if(doc().goals.some(g=>g.id===fields.id)){$('goalFields').hidden=true;hasGoal=false;}
 });
 on(canvas,'dragover',e=>{if(draggedKind){e.preventDefault();e.dataTransfer.dropEffect='copy';}});
 on(canvas,'drop',e=>{
  if(!draggedKind||!Object.hasOwn(prefabs,draggedKind))return;
  e.preventDefault();const name=draggedKind;draggedKind=null;
  const layer=doc().surfaces.find(s=>s.id===surface),point=layer&&stage.project(e,layer.y);
  if(point)place(name,point);
 });
 on(canvas,'pointerdown',e=>{
  if(!e.isPrimary||e.button!==0)return;
  selection(stage.pick(e));const p=current();if(!p)return;
  const y=(supportHeight(doc(),doc().items,p.support)??0)+prefabs[p.kind].h*.5,hit=stage.project(e,y);if(!hit)return;
  drag={id:e.pointerId,ox:hit.x-p.x,oz:hit.z-p.z,y,preview:null};canvas.setPointerCapture(e.pointerId);e.preventDefault();
 });
 on(canvas,'pointermove',e=>{if(drag?.id!==e.pointerId)return;const p=current(),h=stage.project(e,drag.y);if(!p||!h)return;
  const q={...p,x:h.x-drag.ox,z:h.z-drag.oz};drag.preview=q;render({...q,valid:inspectPlacement(doc(),doc().items,q).valid});});
 on(canvas,'pointerup',e=>{if(drag?.id!==e.pointerId)return;const q=drag.preview;drag=null;if(q)change(n=>n.items=n.items.map(o=>o.id===q.id?q:o));else render();});
 on(canvas,'pointercancel',()=>{drag=null;render();});
 on(window,'resize',()=>{stage.resize();render();});
 sync(true);
 return {get level(){return doc();},xy(x,z,y){return stage.screen(x,z,y);},valid:inspect,undo(){model.undo();revision();sync(true);},redo(){model.redo();revision();sync(true);},
  view(){top=stage.changeView();$('view').querySelector('span').textContent=top?'斜视':'俯视';render();},
  keys(e){if(e.key==='Escape'&&drag){drag=null;render();return;}
   const k=e.key.toLowerCase();if((e.ctrlKey||e.metaKey)&&['z','y'].includes(k)&&!e.target.matches('input,textarea')){e.preventDefault();if(k==='y'||e.shiftKey)this.redo();else this.undo();}},
  dispose(){closed=true;handlers.forEach(f=>f());stage.dispose();canvas.remove();snowCanvas.id='game';for(const i of parts)$(i).hidden=true;$('goalFields').hidden=true;delete document.body.dataset.organize;}
 };
}
