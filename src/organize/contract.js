import {prefabs} from './prefabs.js';
export const GOAL_TYPES=['align','group','stack'];
export const GOAL_EDGES=['front','back','left','right','back-or-left'];
const obj=o=>o!==null&&typeof o==='object'&&(Object.getPrototypeOf(o)===Object.prototype||Object.getPrototypeOf(o)===null);
const fail=(p,msg)=>{throw new TypeError(p+'：'+msg)};
function keys(o,p,req,opt=[]){if(!obj(o)||req.some(k=>!Object.hasOwn(o,k))||Object.keys(o).some(k=>!req.includes(k)&&!opt.includes(k)))fail(p,'字段不符');}
function list(v,p,min,max){if(!Array.isArray(v)||v.length<min||v.length>max)fail(p,'数量须为 '+min+'–'+max);return Array.from(v);}
function str(v,p,max){if(typeof v!=='string'||!v.trim()||v.trim().length>max||[...v].some(c=>c.charCodeAt(0)<32||c.charCodeAt(0)===127))fail(p,'名称无效');return v.trim();}
function id(v,p){if(typeof v!=='string'||!/^[a-zA-Z][a-zA-Z0-9_-]{0,39}$/.test(v)||['__proto__','constructor','prototype'].includes(v))fail(p,'编号无效');return v;}
function num(v,p,lo,hi){if(typeof v!=='number'||!Number.isFinite(v)||v<lo||v>hi)fail(p,'数值超出范围');return +(v.toFixed(4))||0;}
function unique(entries,p){const out=new Map();for(const v of entries){if(out.has(v.id))fail(p,'重复编号 '+v.id);out.set(v.id,v);}return out;}
export function parseOrganize(raw){
 keys(raw,'整理关卡',['version','kind','title','surfaces','items','goals']);
 if(raw.version!==1||raw.kind!=='organize')fail('整理关卡','类型或版本不支持');
 const title=str(raw.title,'标题',40);
 const surfaces=list(raw.surfaces,'承托面',1,12).map((o,i)=>{const p='承托面 '+(i+1);keys(o,p,['id','label','x','z','w','d','y']);return {id:id(o.id,p),label:str(o.label,p,32),x:num(o.x,p,-1000,1000),z:num(o.z,p,-1000,1000),w:num(o.w,p,1,1000),d:num(o.d,p,1,1000),y:num(o.y,p,0,500)};});
 const items=list(raw.items,'物件',0,80).map((o,i)=>{const p='物件 '+(i+1);keys(o,p,['id','kind','x','z','angle','support'],['lock']);if(!Object.hasOwn(prefabs,o.kind))fail(p,'未知的物件类型');const a=num(o.angle,p,-36000,36000);const next={id:id(o.id,p),kind:o.kind,x:num(o.x,p,-1000,1000),z:num(o.z,p,-1000,1000),angle:num(((a%360)+540)%360-180,p,-180,180),support:id(o.support,p)};if(Object.hasOwn(o,'lock')){const actions=list(o.lock,p,0,5);const valid=['push','lift','rotate','top','stack'];if(actions.some(v=>!valid.includes(v))||new Set(actions).size!==actions.length)fail(p,'操作限制无效');if(actions.length)next.lock=valid.filter(v=>actions.includes(v));}return next;});
 const sm=unique(surfaces,'承托面'),im=unique(items,'物件');
 for(const o of items){if(sm.has(o.id))fail('物件','与承托面重名 '+o.id);let q=o;const seen=new Set();while(q){if(seen.has(q.id))fail('承托关系','出现循环 '+q.id);seen.add(q.id);if(sm.has(q.support))break;q=im.get(q.support);if(!q)fail('承托关系','不存在的承托 '+o.support);}}
 const goals=list(raw.goals,'目标',0,24).map((o,i)=>{const p='目标 '+(i+1);keys(o,p,['id','type','items'],['surface','edge','tolerance','orientation','spacing']);if(!GOAL_TYPES.includes(o.type))fail(p,'未知目标类型');const ids=list(o.items,p,2,80).map(v=>id(v,p));if(new Set(ids).size!==ids.length||ids.some(x=>!im.has(x)))fail(p,'目标含重复或未知物件');const g={id:id(o.id,p),type:o.type,items:ids};if(Object.hasOwn(o,'surface')){if(!sm.has(o.surface))fail(p,'未知承托面');g.surface=o.surface;}if(Object.hasOwn(o,'edge')){if(o.type!=='align'||!GOAL_EDGES.includes(o.edge))fail(p,'无效对齐边');g.edge=o.edge;}if(Object.hasOwn(o,'tolerance'))g.tolerance=num(o.tolerance,p,0,200);for(const k of ['orientation','spacing'])if(Object.hasOwn(o,k)){if(o.type!=='align'||typeof o[k]!=='boolean')fail(p,'无效排齐选项');g[k]=o[k];}return g;});
 unique(goals,'目标');
 return {version:1,kind:'organize',title,surfaces,items,goals};
}
