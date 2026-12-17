import test from 'node:test';
import assert from 'node:assert/strict';
import { createMimicry } from '../assets/mimicry.mjs';
import { createPlaymates } from '../assets/playmates.mjs';

function seat(id,x=0,y=0) {
  return {id,card:{},rect:{left:x,top:y,right:x+300,bottom:y+240,width:300,height:240}};
}
const skater=seat('runner'), owl=seat('cards',316), chess=seat('chess',632);
const seats=[skater,owl,chess], view={width:958,height:800,gap:16};
const group={lead:owl,peer:skater};
const seen={source:skater,cue:'balance',observer:owl};
function setup(roll=0) {
  const mates=createPlaymates(()=>0);
  let value=roll;
  const copies=createMimicry(mates,()=>value);
  return {mates,copies,set:r=>{value=r;}};
}

test('only the real neighbor who saw a full personal movement can try it later',()=>{
  const {copies}=setup();
  assert.equal(copies.watch(seen,seats,view,0),owl);
  assert.equal(copies.watch(seen,[skater,chess],view,0),null);
  assert.equal(copies.watch({...seen,listener:owl},seats,view,0),null);
  assert.equal(copies.watch({...seen,cue:'rustle'},seats,view,0),null);
  assert.equal(copies.tryIt(group,seats,view,7000),null,'choosing a watcher is not a memory');
  assert.equal(copies.remember(seen,owl,[skater,chess],view,900),false);
  assert.equal(copies.remember(seen,chess,seats,view,900),false);
  assert.equal(copies.remember(seen,owl,seats,view,900),true);
  assert.equal(copies.tryIt(group,seats,view,1600),null,'not a sequel before the pause');
  assert.equal(copies.tryIt({lead:chess},seats,view,6800),null,'no scheduled actor');
  assert.equal(copies.tryIt(group,[owl,chess],view,6800),null,'no stand-in');
  const move=copies.tryIt(group,seats,view,7000);
  assert.equal(move.actor,owl);
  assert.equal(move.other,skater);
  assert.equal(move.cue,'balance');
  assert.equal(copies.tryIt(group,seats,view,15900),null,'an interrupted attempt is spent');
});

test('a change of seat, a refusal, disinterest or the passage of time can end a story',()=>{
  const {copies,mates,set}=setup();
  copies.remember(seen,owl,seats,view,1000);
  const shifted=[seat('runner',632),seat('cards',0)];
  assert.equal(copies.tryIt(group,shifted,view,5500),null);
  set(.999);
  assert.equal(copies.tryIt(group,seats,view,6800),null);
  set(0);
  mates.experience(skater,owl,'borrow',7000);
  assert.equal(copies.tryIt(group,seats,view,8800),null);
  assert.equal(copies.tryIt(group,seats,view,65000),null);
  copies.remember(seen,owl,seats,view,66000);
  copies.clear();
  assert.equal(copies.tryIt(group,seats,view,77300),null);
});

test('recognition depends on what is true halfway through, with no fixed ending',()=>{
  const {copies,mates,set}=setup();
  copies.remember(seen,owl,seats,view,1000);
  const act=copies.tryIt(group,seats,view,6000);
  assert.equal('answer' in act,false);
  assert.equal(copies.react(act,[owl],view,7000),null);
  assert.equal(copies.react(act,seats,view,7000),'encourage');
  set(.99);
  assert.equal(copies.react(act,seats,view,7000),'missed');
  set(.48);
  assert.equal(copies.react(act,seats,view,7000),'caught');
  mates.experience(owl,skater,'borrow',7000);
  assert.equal(copies.react(act,seats,view,7080),null);
});

test('a wish retains its subject and intention, and the original pair cannot bounce the trick back',()=>{
  const {copies}=setup();
  copies.remember(seen,owl,seats,view,1000);
  assert.equal(copies.tryIt({...group,want:'care'},seats,view,6000),null);
  assert.equal(copies.tryIt({lead:owl,peer:chess,want:'curiosity'},seats,view,6000),null);
  const column=[seat('cards'),seat('runner',0,256)];
  const attempt=copies.tryIt({...group,want:'curiosity'},column,view,6100);
  assert.equal(attempt.other,column[1]);
  assert.equal(copies.remember({source:owl,cue:'slip'},skater,seats,view,11000),false);
  assert.equal(copies.tryIt({lead:skater},seats,view,18000),null);
});
