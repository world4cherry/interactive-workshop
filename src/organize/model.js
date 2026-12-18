import R from '@dimforge/rapier3d-compat';
import {prefabs,stackable} from './prefabs.js';
export {prefabs};
const eps=1e-5;
const rad=a=>(a||0)*Math.PI/180;
const norm=a=>((a%360)+540)%360-180;
const zOf=p=>p.z??p.y;
const axis=a=>{const c=Math.cos(rad(a)),s=Math.sin(rad(a));return [[c,s],[-s,c]];};
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1];
function box(p,shape=prefabs[p.kind]){return {x:p.x,z:zOf(p),w:shape.w,d:shape.d,a:axis(p.angle),angle:rad(p.angle)};}
const radius=(r,u)=>(Math.abs(dot(r.a[0],u))*r.w+Math.abs(dot(r.a[1],u))*r.d)/2;
const shapes=new Map();
function collider(o){
 const k=o.w+'/'+o.d;
 if(!shapes.has(k)){if(shapes.size>128)shapes.clear();shapes.set(k,new R.Cuboid(o.w*.005,.04,o.d*.005));}
 return shapes.get(k);
}
const position=o=>({x:o.x*.01,y:0,z:o.z*.01});
const orientation=o=>({x:0,y:-Math.sin(o.angle*.5),z:0,w:Math.cos(o.angle*.5)});
function overlap(a,b){
 if(Math.hypot(a.x-b.x,a.z-b.z)>Math.hypot(a.w,a.d)/2+Math.hypot(b.w,b.d)/2)return false;
 return collider(a).contactShape(position(a),orientation(a),collider(b),position(b),orientation(b),0)?.distance<-.000002;
}
const inside=(a,b)=>b.a.every((u,i)=>Math.abs(dot([a.x-b.x,a.z-b.z],u))+radius(a,u)<=(i?b.d:b.w)/2+eps);
const index=items=>new Map(items.map(p=>[p.id,p]));
const shapeOk=k=>Object.hasOwn(prefabs,k);
function supportInfo(doc,by,id,seen=new Set()){
 if(typeof id!=='string'||seen.has(id))return null;
 const s=doc.surfaces.find(x=>x.id===id);if(s)return {height:s.y,foot:box(s,s)};
 const p=by.get(id);if(!p||!stackable.has(p.kind)||p.lock?.includes('top'))return null;
 const chain=new Set(seen);chain.add(id);
 const below=supportInfo(doc,by,p.support,chain);if(!below)return null;
 return {height:below.height+prefabs[p.kind].h,foot:box(p)};
}
export const supportHeight=(doc,items,support)=>supportInfo(doc,index(items),support)?.height??null;
const failure=(reason,blocker)=>({valid:false,reason,blocker});
function inspect(doc,by,pose){
 if(!shapeOk(pose.kind)||![pose.x,zOf(pose),pose.angle].every(Number.isFinite))return failure('pose');
 const support=supportInfo(doc,by,pose.support,new Set([pose.id]));if(!support)return failure('support');
 if(pose.lock?.includes('stack')&&!doc.surfaces.some(s=>s.id===pose.support))return failure('support');
 const own=box(pose);if(!inside(own,support.foot))return failure('edge');
 const maxY=support.height+prefabs[pose.kind].h;
 for(const s of doc.surfaces){
   // Other boards have a 2 cm slab; a low layer may not pass through a board.
   if(s.id!==pose.support&&maxY>s.y-2+eps&&support.height<s.y-eps&&overlap(own,box(s,s)))return failure('board',s.id);
 }
 for(const p of by.values()){
  if(p.id===pose.id||!shapeOk(p.kind))continue;
  const other=supportInfo(doc,by,p.support,new Set([p.id]));if(!other)continue;
  if(other.height>=maxY-eps||other.height+prefabs[p.kind].h<=support.height+eps)continue;
  if(overlap(own,box(p)))return failure('collision',p.id);
 }
 return {valid:true,reason:null,height:support.height};
}
export function inspectPlacement(doc,items,pose){const by=index(items);by.set(pose.id,pose);return inspect(doc,by,pose);}
export const legalPose=(doc,items,pose)=>inspectPlacement(doc,items,pose).valid;
const sync=p=>({...p,y:zOf(p),z:zOf(p),angle:norm(p.angle)});
function group(items,id){const ids=new Set([id]);for(let changed=true;changed;){changed=false;for(const p of items)if(!ids.has(p.id)&&ids.has(p.support)){ids.add(p.id);changed=true;}}return ids;}
function shift(items,id,x,z,angle,support){
 const p=items.find(i=>i.id===id), ids=group(items,id),da=norm(angle-p.angle),[[c,s]]=axis(da);
 return items.map(i=>{if(!ids.has(i.id))return i;if(i.id===id)return sync({...i,x,z,angle,support});const dx=i.x-p.x,dz=zOf(i)-zOf(p);return sync({...i,x:x+dx*c-dz*s,z:z+dx*s+dz*c,angle:i.angle+da});});
}
function firstInvalid(doc,items){const by=index(items);for(const p of items){const r=inspect(doc,by,p);if(!r.valid)return {...r,owner:p.id};}return null;}
export function makeOrganizeScene(doc,{evaluate=()=>({ready:false,viewable:true})}={}){
 const initial=doc.items.map(sync);
 function validate(items){
  if(!Array.isArray(items)||items.length!==initial.length||new Set(items.map(p=>p.id)).size!==initial.length)throw Error('关卡物件集合不符');
  const by=index(items);
  const out=initial.map(p=>{const q=by.get(p.id);if(!q||q.kind!==p.kind||![q.x,zOf(q),q.angle].every(Number.isFinite))throw Error('物件或位置不符');return sync({...p,x:q.x,z:zOf(q),angle:q.angle,support:q.support});});
  const bad=firstInvalid(doc,out);if(bad)throw Error('无效摆放：'+bad.reason);return out;
 }
 const goal=items=>({viewable:true,...evaluate(doc,items)});
 function drag(items,id,point,options={}){
  const start=items.find(p=>p.id===id);if(!start)return null;
  const no=k=>start.lock?.includes(k);
  if((options.mode==='lift'&&no('lift'))||(options.mode==='turn'&&no('rotate')))return null;
  let lifted=options.mode==='lift',target=start.support,current=items,x=start.x,z=zOf(start),a=start.angle;
  const pose=()=>current.find(i=>i.id===id);
  const view=(extra={})=>({items:current,valid:true,lifted,support:target,...extra});
  function turn(deg,pivot){
   if(no('rotate'))return view({blocked:true,reason:'locked'});
   if(!Number.isFinite(deg))return view({blocked:true,reason:'pose'});
   const p=pose(),px=pivot?.x??p.x,pz=pivot?.z??pivot?.y??zOf(p);
   if(![px,pz].every(Number.isFinite))return view({blocked:true,reason:'pose'});
   deg=norm(deg);if(Math.abs(deg)<1e-5)return view();
   if(lifted){a=norm(a+deg);return move(x,z);}
   const ids=group(current,id),base=current;
   const radius=Math.max(...current.filter(i=>ids.has(i.id)).map(i=>Math.hypot(i.x-px,zOf(i)-pz)+Math.hypot(prefabs[i.kind].w,prefabs[i.kind].d)/2));
   const arc=Math.abs(rad(deg))*radius;
   const n=Math.max(1,Math.min(512,Math.ceil(Math.max(Math.abs(deg)/2,arc/.45))));
   const at=t=>{const da=deg*t,[[c,s]]=axis(da),dx=p.x-px,dz=zOf(p)-pz;return shift(base,id,px+dx*c-dz*s,pz+dx*s+dz*c,p.angle+da,p.support);};
   let bad=null,good=0;
   for(let j=1;j<=n;j++){
    const t=j/n,candidate=at(t);bad=firstInvalid(doc,candidate);
    if(!bad){current=candidate;good=t;continue;}
    let hi=t;
    for(let k=0;k<10;k++){const mid=(good+hi)/2,probe=at(mid);if(firstInvalid(doc,probe))hi=mid;else{good=mid;current=probe;}}
    break;
   }
   const accepted=pose();x=accepted.x;z=zOf(accepted);a=accepted.angle;
   return view(bad?{blocked:true,reason:bad.reason,blocker:bad.blocker}:{});
  }
  function move(nx,nz,nextSupport){
   if(!Number.isFinite(nx)||!Number.isFinite(nz))return view({valid:false,reason:'pose'});
   if(nextSupport!==undefined&&lifted)target=nextSupport;
   if(lifted){x=nx;z=nz;const candidate=shift(items,id,nx,nz,a,target),bad=firstInvalid(doc,candidate);return view({items:candidate,valid:!bad,reason:bad?.reason??null,preview:true});}
   if(no('push'))return view({blocked:true,reason:'locked'});
   const p=pose(),dx=nx-p.x,dz=nz-zOf(p);
   const n=Math.max(1,Math.min(512,Math.ceil(Math.hypot(dx,dz)/.55))),ux=dx/n,uz=dz/n;
   const pushed=new Set();
   for(let j=0;j<n;j++){
    const cur=pose(),peers=new Set(),owned=group(current,id),layer=cur.support;
    let trial,bad,valid=false;
    for(let k=0;k<=items.length;k++){
     const scale=1/(1+.22*peers.size),sx=ux*scale,sz=uz*scale;
     trial=shift(current,id,cur.x+sx,zOf(cur)+sz,cur.angle,layer);
     const shifted=new Set(owned);
     for(const peer of peers){const b=trial.find(i=>i.id===peer);for(const q of group(trial,peer))shifted.add(q);trial=shift(trial,peer,b.x+sx,zOf(b)+sz,b.angle,b.support);}
     bad=firstInvalid(doc,trial);
     if(!bad){valid=true;break;}
     if(bad.reason!=='collision')break;
     const left=shifted.has(bad.owner),right=shifted.has(bad.blocker);
     if(left===right)break;
     const b=trial.find(i=>i.id===(left?bad.blocker:bad.owner));
     if(!b||b.support!==layer||b.lock?.includes('push'))break;
     peers.add(b.id);
    }
    if(!valid){x=pose().x;z=zOf(pose());return view({peers:[...pushed],blocked:true,reason:bad?.reason,blocker:bad?.blocker});}
    if(Math.abs(ux)+Math.abs(uz)>1e-7)for(const peer of peers)pushed.add(peer);
    current=trial;
   }
   x=pose().x;z=zOf(pose());return view({peers:[...pushed]});
  }
  return {move,turn,setAngle(next){if(!no('rotate')&&Number.isFinite(next)){if(lifted)a=norm(next);else return turn(norm(next-pose().angle));}},lift(){if(no('lift'))return null;a=pose().angle;lifted=true;return move(x,z);},target(next){if(lifted)target=next;},rotate(deg,pivot){return turn(deg,pivot);}};
 }
 function alignAssist(items,id){
  const p=items.find(o=>o.id===id);if(!p)return items;
  for(const g of doc.goals.filter(g=>g.type==='align'&&g.items.includes(id))){
   const edge=g.edge??'front',edges=edge==='back-or-left'?['back','left']:[edge],options=[];
   for(const side of edges){
    const axisKey=['left','right'].includes(side)?'x':'z',cross=axisKey==='x'?'z':'x',sign=['left','back'].includes(side)?-1:1;
    const u=axisKey==='x'?[1,0]:[0,1],v=axisKey==='x'?[0,1]:[1,0],our=radius(box(p),u);
    for(const o of items.filter(o=>o.id!==id&&o.support===p.support&&g.items.includes(o.id))){
     if(edges.length>1&&Math.abs(p[cross]-o[cross])<radius(box(p),v)+radius(box(o),v)-.05)continue;
     const value=o[axisKey]+sign*(radius(box(o),u)-our),dist=Math.abs(value-p[axisKey]);
     if(dist>.001&&dist<=1.25)options.push({axisKey,value,dist});
    }
   }
   options.sort((a,b)=>a.dist-b.dist);
   for(const {axisKey,value} of options){const trial=shift(items,id,axisKey==='x'?value:p.x,axisKey==='z'?value:p.z,p.angle,p.support);if(!firstInvalid(doc,trial))return trial;}

  }return items;
 }
 return {id:doc.title,alignAssist,make:()=>initial.map(p=>({...p})),validate,evaluate:goal,drag,
  archive:items=>validate(items).map(({y,...p})=>p),
  reopen:(record,completed=false)=>{const items=validate(record);if(completed&&!goal(items).ready)throw Error('关卡目标未达成');return items;},
  rotate(items,id,deg){const p=items.find(i=>i.id===id);if(!p||p.lock?.includes('rotate')||!Number.isFinite(deg))return null;const steps=Math.max(1,Math.ceil(Math.abs(deg)/8));let next;for(let j=1;j<=steps;j++){next=shift(items,id,p.x,zOf(p),p.angle+deg*j/steps,p.support);if(firstInvalid(doc,next))return null;}return next;}};
}
