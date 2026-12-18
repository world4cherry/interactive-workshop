import test from 'node:test';
import assert from 'node:assert/strict';
import {motionIsTangent} from '../src/manipulation/intent.js';
import {beginTipGesture,nearestTurnAngle} from '../src/organize/gesture-intent.js';
import {PENCIL_TRIAL} from '../src/organize/pencil-trial.js';
import {parseOrganize} from '../src/organize/contract.js';
import {makeOrganizeScene} from '../src/organize/model.js';
import {evaluateGoals} from '../src/organize/rules.js';
import {loadPhysics} from '../src/snow/physics.js';
import {PlaySession} from '../src/session.js';
await loadPhysics();
const scene=()=>makeOrganizeScene(parseOrganize(PENCIL_TRIAL),{evaluate:evaluateGoals});
const delta=(a,b)=>Math.abs(a-b);
test('Aurora tangential test distinguishes lengthwise push and a side flick',()=>{
 assert(!motionIsTangent(7,0,3,.32));assert(motionIsTangent(7,0,.12,2.8));
 assert.equal(nearestTurnAngle(-179,179),181);
});
test('both ends use actual cursor hit without a grab jump; the center cannot request pencil yaw',()=>{
 const p={kind:'pencil',x:10,z:2,angle:0};assert.equal(beginTipGesture(p,16,{x:10,z:2}),null);
 for(const side of [-1,1]){
  const origin={x:10+side*6,z:2.25},g=beginTipGesture(p,16,origin);
  assert.deepEqual(g.pose(origin),{x:10,z:2,angle:0});
  const r=g.pose({...origin,z:-2});assert(side*r.angle< -10);
  const t=r.angle*Math.PI/180;assert(delta(r.x-side*8*Math.cos(t),g.pivot.x)<1e-6&&delta(r.z-side*8*Math.sin(t),g.pivot.z)<1e-6);
 }
});
test('swept turn stops before a neighbor and keeps the last legal pose',()=>{
 const s=scene(),start=s.make(),p=start[0],t=s.drag(start,p.id,{x:p.x,z:p.z},{mode:'turn'});
 const v=t.turn(75,{x:p.x-8,z:p.z});
 assert(v.blocked&&v.valid);assert(v.items[0].angle>0&&v.items[0].angle<75);
 assert.deepEqual(v.items[1],start[1]);assert.doesNotThrow(()=>s.validate(v.items));
});
test('collision chain preserves gap and is one gesture; cancel ignores any neighbor preview',()=>{
 const s=new PlaySession(scene()),origin=s.committed,p=s.items[0];
 s.begin(p.id,p.x,p.z);const v=s.move(p.x,p.z+8);
 assert(v.peers.includes('pencil-b'));assert(v.items[1].z>origin[1].z+2);
 s.cancel();assert.deepEqual(s.committed,origin);assert.equal(s.steps,0);
 s.begin(p.id,p.x,p.z);s.move(p.x,p.z+8);assert(s.end());assert.equal(s.steps,1);
 s.undo();assert.deepEqual(s.committed,origin);
});
