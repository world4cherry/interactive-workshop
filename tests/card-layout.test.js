import test from 'node:test';
import assert from 'node:assert/strict';
import {loadPhysics} from '../src/snow/physics.js';
import {parseOrganize} from '../src/organize/contract.js';
import {makeOrganizeScene} from '../src/organize/model.js';
import {evaluateGoals} from '../src/organize/rules.js';
import {PlaySession} from '../src/session.js';
await loadPhysics();

const pose=(id,kind,x,z,support,angle=0)=>({id,kind,x,z,support,angle});
const fixture=(p,q,edge='back-or-left')=>parseOrganize({
 version:1,kind:'organize',title:'画桌整理规则检验',
 surfaces:[{id:'worktop',label:'画画桌面',x:0,z:0,w:104,d:66,y:64},{id:'side',label:'右侧笔台',x:75,z:-6,w:38,d:44,y:56}],
 items:[pose('a','card',...p),pose('b','card',...q),pose('tray','tray',-29,-16,'worktop'),
  pose('p1','pencil',74,-14,'side'),pose('p2','pencil',74,-6,'side'),pose('p3','pencil',74,2,'side')],
 goals:[{id:'cards',type:'align',items:['a','b'],surface:'worktop',edge,tolerance:1.7},
  {id:'pencils',type:'align',items:['p1','p2','p3'],surface:'side',edge:'left',tolerance:2.1,orientation:true,spacing:true}]
});
const row=[[-35,-20,'tray'],[-23,-20,'tray']],column=[[-29,-21,'tray'],[-29,-11,'tray']];
const evaluate=d=>new PlaySession(makeOrganizeScene(d,{evaluate:evaluateGoals})).goal;
test('cards in the screenshot-style row and a column both pass on the tray',()=>{
 for(const points of [row,column,[...row].reverse(),[...column].reverse()]){
  const d=fixture(...points);assert.deepEqual(parseOrganize(JSON.parse(JSON.stringify(d))),d);
  const goal=evaluate(d);assert(goal.ready);assert.deepEqual(goal.checks.map(c=>c.ok),[true,true]);
  assert.match(goal.checks[0].label,/并排齐上沿，或纵排齐左沿/);
 }
});
test('diagonal, not co-supported and a crosswise rotation fail the card rule only',()=>{
 for(const points of [
  [[-35,-21,'tray'],[-23,-14,'tray']],
  [[-35,-20,'tray'],[20,-20,'worktop']],
  [[-35,-20,'tray'],[-23,-20,'tray',90]]
 ]){
  const goal=evaluate(fixture(...points));assert(!goal.ready);assert.deepEqual(goal.checks.map(c=>c.ok),[false,true]);
 }
});
test('legacy one-edge goals still require their actual edge',()=>{
 assert(!evaluate(fixture(...row,'left')).ready);
 assert(evaluate(fixture(...row,'back')).ready);
 assert(evaluate(fixture(...column,'left')).ready);
 assert(!evaluate(fixture(...column,'back')).ready);
});
