import {test} from 'node:test';
import assert from 'node:assert/strict';
import { createWishes, impulse } from '../assets/wishes.mjs';
const actor=(id,left)=>({id,rect:{left,right:left+300,width:300,top:0,bottom:200,height:200}});
const owl=actor('cards',0),chess=actor('chess',320),actors=[owl,chess],view={gap:20};
const wish={lead:'cards',partner:'chess',want:'play'};
function world(roll=.25) {
  const events=[], tired=new Set(), blocked=new Set();
  const mates={mind:id=>({energy:tired.has(id)?0:4}),avoiding:(a,b)=>blocked.has(a+'/'+b)};
  const goals=createWishes(mates,e=>events.push(e),()=>roll);
  const decide=(at=800,visible=actors,travel=true)=>goals.decide(visible,view,at,travel);
  return {goals,events,tired,blocked,decide};
}

test('empty and explicit rest leave room for silence, not a request for replacement',()=>{
  const {goals,events,decide}=world();
  goals.offer([],100);
  assert.equal(decide().state,'quiet');
  assert.equal(decide(),null);
  goals.offer([{lead:'cards',partner:null,want:'rest'}],1000);
  assert.equal(decide(2000).state,'quiet');
  assert.equal(goals.resting('cards',3500),true);
  assert.equal(goals.resting('chess',3500),false);
  assert.equal(goals.resting('cards',30000),false);
  assert.deepEqual(events.map(e=>e.result),['quiet']);
});

test('one desire can wait for its own partner, then reconsider using current seats',()=>{
  const {goals,events,decide}=world();
  goals.offer([wish],0);
  assert.equal(decide(900,[owl]).state,'waiting');
  assert.equal(decide(1200,[owl]).state,'waiting');
  assert.equal(events.length,1);
  const moved=actor('chess',324);
  const attempt=decide(9600,[owl,moved]);
  assert.equal(attempt.state,'try');
  assert.equal(attempt.peer,moved);
  assert.equal(events.length,1);
  goals.finish('unanswered',11600);
  goals.finish('done',11700);
  assert.deepEqual(events.map(e=>e.result),['waiting','unanswered']);
  goals.offer([wish],14000);
  assert.notEqual(decide(15500).state,'try');
});
test('unwilling, exhausted and vanished players do not leave a debt',()=>{
  for(const why of ['away','tired','avoid','late']) {
    const {goals,events,tired,blocked,decide}=world();
    goals.offer([wish],100);
    if(why==='tired') tired.add('cards');
    if(why==='avoid') blocked.add('chess/cards');
    if(why==='away')decide(1000,[owl]);
    const at=why==='late'?65000:why==='away'?28000:2500;
    assert.equal(decide(at,why==='away'?[owl]:actors).state,'abandoned');
    assert.equal(events.at(-1).result,'abandoned');
    assert.equal(decide(at+2000),null);
  }
});
test('a quiet neighbor can recover, or the proposal can be cancelled before and after the first hint',()=>{
  const {goals,tired,events,decide}=world();
  goals.offer([wish],0);
  tired.add('chess');
  assert.equal(decide().state,'waiting');
  tired.clear();
  assert.equal(decide(11000).state,'try');
  goals.clear(12000);
  goals.offer([wish],32000);
  goals.clear(34000);
  assert.deepEqual(events.map(e=>e.result),['waiting','interrupted','interrupted']);
  assert.equal(decide(47000),null);
});
test('the same wish admits an outing, an exchange in place or just a glance',()=>{
  const kinds=new Set();
  for (const roll of [.08,.41,.73,.97]) {
    const {goals,decide}=world(roll);
    goals.offer([wish],0);
    kinds.add(decide().form);
  }
  assert.ok(kinds.has('outing') && kinds.has('glance') && kinds.has('move'));
  const {goals,decide}=world(.08);
  goals.offer([wish],0);
  assert.notEqual(decide(1800,actors,false).form,'outing');
  const score=impulse('play',owl,chess,()=>.3);
  assert.ok(score.ms>=1500 && score.ms<=3100 && score.beats.every(b=>b.length===7));
});
