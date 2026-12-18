import {prefabs} from './prefabs.js';
const reach=(o,axis)=>{const {w,d}=prefabs[o.kind],a=o.angle*Math.PI/180,c=Math.abs(Math.cos(a)),s=Math.abs(Math.sin(a));return axis==='x'?(c*w+s*d)/2:(s*w+c*d)/2;};
const gap=(a,b)=>Math.hypot(...['x','z'].map(k=>Math.max(0,Math.abs(a[k]-b[k])-reach(a,k)-reach(b,k))));
const bearing=(a,b)=>{const d=((a-b)%360+360)%360;return Math.min(d,360-d);};
export const goalNames={align:'排齐',group:'放在一起',stack:'叠放整齐'};
export function evaluateGoals(doc,items=doc.items){
 const surfaces=new Map(doc.surfaces.map(s=>[s.id,s])),byId=new Map(items.map(o=>[o.id,o]));
 const supportOf=o=>{const seen=new Set();while(o&&!seen.has(o.id)){seen.add(o.id);if(surfaces.has(o.support))return o.support;o=byId.get(o.support);}return null;};
 const checks=doc.goals.map(g=>{
  const a=g.items.map(id=>byId.get(id));
  let ok=a.length>=2&&a.every(o=>o&&Object.hasOwn(prefabs,o.kind));
  const s=ok?supportOf(a[0]):null;
  if(ok)ok=!!s&&a.every(o=>supportOf(o)===s)&&(!g.surface||g.surface===s);
  if(ok&&g.type==='align'){
   const edge=g.edge??'front',either=edge==='back-or-left',tol=(g.tolerance??2.5)+1e-6;
   const aligned=(e)=>{
    const axis=['left','right'].includes(e)?'x':'z',cross=axis==='x'?'z':'x',sign=['left','back'].includes(e)?-1:1;
    const lines=a.map(o=>o[axis]+sign*reach(o,axis));
    if(Math.max(...lines)-Math.min(...lines)>tol)return false;
    if(either||g.spacing){
     const sorted=[...a].sort((u,v)=>u[cross]-v[cross]);
     const gaps=sorted.slice(1).map((u,i)=>u[cross]-sorted[i][cross]-reach(u,cross)-reach(sorted[i],cross));
     if(either&&gaps.some(x=>x<-.05))return false;
     if(g.spacing&&gaps.length>1&&Math.max(...gaps)-Math.min(...gaps)>tol)return false;
    }
    return true;
   };
   ok=a.every(o=>o.support===a[0].support)&&(!(g.orientation??true)||a.every(o=>bearing(o.angle,a[0].angle)<=12));
   if(ok)ok=either?(aligned('back')||aligned('left')):aligned(edge);
  }else if(ok&&g.type==='group'){
   const seen=new Set([a[0]]),queue=[a[0]];
   for(let i=0;i<queue.length;i++)for(const o of a)if(!seen.has(o)&&gap(o,queue[i])<=(g.tolerance??24)+1e-6){seen.add(o);queue.push(o);}
   ok=seen.size===a.length;
  }else if(ok&&g.type==='stack'){
   const ids=new Set(g.items),roots=a.filter(o=>!ids.has(o.support));
   if(roots.length!==1)ok=false;
   else{let cur=roots[0],count=1;
    while(ok&&count<a.length){const child=a.filter(o=>o.support===cur.id);if(child.length!==1){ok=false;break;}
     const n=child[0];ok=Math.hypot(cur.x-n.x,cur.z-n.z)<=(g.tolerance??4)+1e-6&&bearing(cur.angle,n.angle)<=12;cur=n;count++;
    }
    ok=ok&&count===a.length;
   }
  }else if(ok)ok=false;
  const names=a.map(o=>o?prefabs[o.kind].label:'物件').join('、');
  const subject=a.length===2&&a.every(o=>o?.kind==='card')?'两张卡片':names;
  const label=g.type==='align'&&g.edge==='back-or-left'
    ?subject+'：并排齐上沿，或纵排齐左沿'
    :goalNames[g.type]+'：'+names+(g.surface?' · '+surfaces.get(g.surface)?.label:'');
  return {id:g.id,ok,label};
 });
 return {ready:checks.length>0&&checks.every(c=>c.ok),checks};
}
