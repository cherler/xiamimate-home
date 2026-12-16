import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaymates } from '../assets/playmates.mjs';
import { readStage } from '../assets/card-score.mjs';

const card=(id,left=0)=>({id,card:{},rect:{left,top:0,width:300,height:210,right:left+300,bottom:210}});
const a=card('cards'),b=card('chess',320),c=card('games',640),d=card('chaoshengli',320);
const crew=[a,b,c],world=()=>createPlaymates(()=>.34);

test('L20: a real borrower is remembered by the owner, with no blame for bystanders',()=>{
  const w=world();
  assert.equal(w.consequence(b,a,7000),null);
  for(const kind of ['hover','show','interrupted','caught'])assert.equal(w.experience(a,b,kind,1000),null);
  assert.equal(w.consequence(b,a,7000),null);
  assert.equal(w.experience(a,b,'borrow',1600),'borrowed');
  assert.equal(w.consequence(b,a,2000),null);
  assert.equal(w.consequence(b,c,8100),null);
  assert.equal(w.consequence(a,b,8100),null);
  const memory=w.consequence(b,a,8100);
  assert.equal(memory.kind,'guard');
  assert.equal(w.finishMemory(memory,8600),'guarded');
  assert.equal(w.finishMemory(memory,9200),null);
  assert.equal(w.consequence(b,a,9900),null);
  assert.ok(w.cautious(b.id,a.id,13000));
  assert.ok(!w.cautious(b.id,a.id,96000));
});

test('L20: shyness changes the meaning of the same teasing motion, care can repair it',()=>{
  const w=world();
  assert.equal(w.experience(a,b,'tease',0),null);
  assert.equal(w.experience(a,d,'tease',0),'mistaken');
  const cautious=w.consequence(d,a,7100);
  assert.equal(cautious.kind,'shrink');
  assert.equal(w.experience(a,d,'care',9000),'helped');
  assert.equal(w.finishMemory(cautious,9100),null);
  assert.equal(w.cautious(d.id,a.id,9200),false);
  assert.equal(w.consequence(b,a,15000),null);
  const thanks=w.consequence(d,a,16000);
  assert.equal(thanks.kind,'thanks');
  assert.equal(w.finishMemory(thanks,17000),'thanked');
  assert.equal(w.consequence(a,d,30000),null);
  assert.equal(w.consequence(d,a,31000),null);
});

test('L20: a reminder needs the same pair in sight, proximity and time, an outing can expire',()=>{
  const w=world();
  w.experience(a,b,'borrow',1000);
  assert.equal(w.recall([b,c],20,8700),null);
  assert.equal(w.recall([a,card('chess',910)],20,8700),null);
  assert.equal(w.recall(crew,20,8700).actor,b);
  assert.equal(w.recall(crew,20,91000),null);
  w.experience(a,b,'care',92000);
  w.forgetExperiences();
  assert.equal(w.recall(crew,20,105000),null);
});

test('L20: a coffee cup may receive a thank-you only after reaching the recipient',()=>{
  const w=world(),cup={id:'coffee',node:{}};
  w.experience(cup,b,'care',1000);
  assert.equal(w.consequence(a,cup,12000),null);
  assert.equal(w.consequence(b,cup,12000).kind,'thanks');
  assert.equal(w.consequence(b,cup,92000),null);
});

test('L20: only bounded consequences between eligible actors leave the browser',()=>{
  const ids=crew.map(a=>a.id);
  const valid={kind:'bond',lead:'chess',to:'cards',result:'guarded'};
  const read=e=>readStage({cast:['cards'],axis:'row',recent:[],recess:{energy:[4],recent:[],guests:true,
    execution:{mode:'wide',options:[[]],visitors:[],outcomes:[{...valid,...e}],wishes:true}}},ids);
  assert.deepEqual(read({coords:'no'}).recess.execution.outcomes,[valid]);
  for(const broken of [{lead:'logo'},{to:'chess'},{to:'coffee'},{result:'blame'},{to:'unknown'}])assert.equal(read(broken),null);
  assert.ok(read({lead:'coffee',to:'chess',result:'helped'}));
  assert.ok(read({to:'coffee',result:'thanked'}));
});
