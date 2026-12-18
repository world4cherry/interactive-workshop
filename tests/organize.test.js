import test from 'node:test';
import assert from 'node:assert/strict';
import {parseOrganize} from '../src/organize/contract.js';
import {evaluateGoals} from '../src/organize/rules.js';
import {makeOrganizeScene,inspectPlacement,supportHeight} from '../src/organize/model.js';
import {SHELF,DESK,BLANK} from '../src/organize/templates.js';
import {loadPhysics} from '../src/snow/physics.js';
import {PlaySession} from '../src/session.js';
import {createDocumentEditor} from '../src/snow-editor/model.js';
await loadPhysics();
const copy=structuredClone;
const scene=d=>makeOrganizeScene(parseOrganize(d),{evaluate:evaluateGoals});
function solved(reverse=false){
 const d=copy(SHELF),[a,b,c,boxA,boxB]=d.items;
 for(const [item,x] of [[a,-29],[b,0],[c,29]])Object.assign(item,{x,z:reverse?0:4,angle:0,support:'upper'});
 const [under,over]=reverse?[boxB,boxA]:[boxA,boxB];
 Object.assign(under,{x:reverse?4:-24,z:1,angle:0,support:'lower'});
 Object.assign(over,{x:under.x,z:1,angle:0,support:under.id});
 return d;
}
test('generic template normalization is deterministic and initial samples are legal but unfinished',()=>{
 for(const d of [SHELF,DESK,BLANK]){const normalized=parseOrganize(d);assert.deepEqual(parseOrganize(JSON.parse(JSON.stringify(normalized))),normalized);const s=new PlaySession(scene(d));assert.equal(s.goal.ready,false);}
});
test('parser rejects schema pollution, cycles, duplicate IDs and invalid goal references',()=>{
 for(const mutate of [d=>d.items[1].id=d.items[0].id,d=>d.items[0].support=d.items[0].id,d=>d.goals[0].items[0]='ghost',d=>d.script='x',d=>d.items[0].lock=['fly'],d=>d.items[0].x=Infinity]){const d=copy(SHELF);mutate(d);assert.throws(()=>parseOrganize(d));}
});
test('two different orderly layouts pass; near-misses for align, group or stack do not',()=>{
 for(const reverse of [false,true]){const s=new PlaySession(scene(solved(reverse)));assert(s.goal.ready);}
 for(const [ix,mut] of [[0,d=>d.items[2].support='lower'],[1,d=>d.items[0].z-=4],[2,d=>d.items[4].support='lower']]){
  const d=solved();mut(d);const g=evaluateGoals(d);assert.equal(g.ready,false);assert.equal(g.checks[ix].ok,false);
 }
});
test('front/back and equal-spacing rules test projected edges, not prescribed positions',()=>{
 const d=solved();d.goals[1].spacing=true;assert(evaluateGoals(d).checks[1].ok);
 d.items[1].x+=5;assert(!evaluateGoals(d).checks[1].ok);
 d.goals[1].spacing=false;d.items[1].angle=180;assert(!evaluateGoals(d).checks[1].ok);
 d.goals[1].orientation=false;assert(evaluateGoals(d).checks[1].ok);
});
test('real support checks reject floating, oversized, non-stackable and through-shelf placement',()=>{
 const s=copy(SHELF),book=s.items[0],cup={kind:'cup',x:0,z:0,angle:0,id:'cup',support:'upper'};
 s.items.push(cup);assert(!inspectPlacement(s,s.items,{...book,support:'cup',x:0,z:0}).valid);
 assert(!inspectPlacement(s,s.items,{...book,x:100}).valid);
 const d=solved();d.surfaces[0].y=45;
 assert(!inspectPlacement(d,d.items,d.items.at(-1)).valid);
 assert.equal(supportHeight(d,d.items,'box-a'),42);
});
test('PlaySession keeps one undo for a cross-level lift and cancels illegal preview',()=>{
 const s=new PlaySession(scene(SHELF)),id='book-c',p=s.items.find(p=>p.id===id);
 assert(s.begin(id,p.x,p.z));assert(s.lift());s.hand.engine.setAngle(0);s.hand.engine.target('upper');s.move(30,4);
 assert(s.end());assert.equal(s.steps,1);assert.equal(s.items.find(p=>p.id===id).support,'upper');
 assert(s.undo());assert.deepEqual(s.items.find(p=>p.id===id),p);
 assert(s.begin(id,p.x,p.z));assert(s.lift());s.move(100,400);assert(!s.end());assert.deepEqual(s.items.find(p=>p.id===id),p);assert.equal(s.steps,0);
});
test('author can lock actions, and queued rejection never creates a committed gesture',()=>{
 const d=copy(SHELF);d.items[0].lock=['push','lift','rotate'];
 const m=scene(d),s=new PlaySession(m),p=s.items[0];assert(s.begin(p.id,p.x,p.z));assert.equal(s.lift(),null);assert(s.move(p.x,p.z+6).blocked);assert(!s.end());assert.equal(m.rotate(s.items,p.id,15),null);
 d.items[0].lock=['top'];assert(!inspectPlacement(d,d.items,{...d.items[1],support:d.items[0].id,x:p.x,z:p.z}).valid);
});
test('generic author changes use r174 history and rejected document preserves undo and redo',()=>{
 const m=createDocumentEditor(SHELF,parseOrganize),a=copy(m.level),b={...a,title:'第二个架子'};
 assert(m.change(b));assert(m.canUndo);m.undo();assert.equal(m.level.title,a.title);
 assert.throws(()=>m.change({...a,items:[{...a.items[0],support:'missing'}]}));assert(m.canRedo);m.redo();assert.equal(m.level.title,b.title);
});
