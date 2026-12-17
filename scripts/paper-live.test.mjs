import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaymates } from '../assets/playmates.mjs';
import { paperOwner, readStory } from '../assets/card-score.mjs';

const kid=(id,x)=>({id,card:{},rect:{left:x,top:90,width:300,height:240,right:x+300,bottom:330}});
const view={width:1000,height:660,gap:16};
const a=kid('runner',0), b=kid('cards',316), c=kid('chess',632);
const row=[a,b,c];
const roster=row.map(p=>p.id);
function world() {
  let roll=0;
  const kids=createPlaymates(()=>roll);
  const s=kids.stories;
  const start=s.fold(a,b,row,view,0);
  return {kids,s,start,set:n=>{roll=n;}};
}
function caught(value) {
  const {s,start}=value;
  const cue=s.replyTo(start,row,view,550);
  assert.equal(cue.script.reply,'accept');
  assert.equal('end' in cue.script,false);
  const first=s.answer(cue,row,view,1350).next;
  assert.equal(first.beat,'throw');
  assert.equal('end' in first.script,false);
  return first;
}
function valid({script,watch}) {
  assert.ok(readStory(script.lead,script,roster,false));
  assert.equal(paperOwner(script.lead,script),watch);
}
test('folding names no future answer or flight. The same invitation can receive a different reply',()=>{
  const {kids,s,start,set}=world();
  assert.deepEqual(Object.keys(start).sort(),['beat','from','to']);
  assert.equal(s.replyTo(start,[a,c],view,600),null);
  assert.equal(s.replyTo(start,row,view,600).script.reply,'accept');
  set(.63);
  assert.equal(s.replyTo(start,row,view,600).script.reply,'relent');
  set(0);
  kids.experience(a,b,'borrow',300);
  const no=s.replyTo(start,row,view,600);
  assert.equal(no.script.reply,'decline');
  assert.equal(no.volunteer,null);
  assert.equal(kids.avoiding(a.id,b.id,900),false,'cancelling an invitation commits nothing');
  const result=s.answer(no,row,view,1800);
  valid(result);
  assert.equal(result.watch,a.id);
  assert.equal(kids.avoiding(a.id,b.id,2000),true);
  assert.equal(s.fold(a,b,row,view,2000),null);
});
test('an actual nearby volunteer may rescue a declined invitation. No substitute for a missing volunteer',()=>{
  const {kids,s}=world();
  const first=s.fold(b,a,row,view,0);
  kids.experience(b,a,'borrow',300);
  const no=s.replyTo(first,row,view,500);
  assert.equal(no.volunteer.id,c.id);
  const rescue=s.answer(no,row,view,1500).next;
  assert.equal(rescue.beat,'rescue');
  const result=s.land(rescue,row,view,2600);
  valid(result);
  assert.equal(result.watch,c.id);
  assert.equal(s.followUp(row,view,11000).beat,'thanks');
  const fresh=world();
  const orig=fresh.s.fold(b,a,row,view,0);
  fresh.kids.experience(b,a,'borrow',300);
  const cue=fresh.s.replyTo(orig,row,view,500);
  assert.equal(fresh.s.answer(cue,[a,b],view,1500).watch,b.id);
  assert.equal(fresh.s.followUp(row,view,11000),null);
});
test('decide who gets the next throw at the catch. A late wave, distance and fatigue matter',()=>{
  const value=world(), {s,kids,set}=value;
  const leg=caught(value);
  set(.94);
  const keep=s.land(leg,row,view,2300);
  valid(keep);
  assert.equal(keep.script.end,'keep');
  assert.equal('end' in leg.script,false);
  set(.1);
  const back=s.land(leg,[a,b],view,2300).next;
  assert.equal(back.beat,'return');
  assert.equal(back.to,a);
  valid(s.land(back,[a,b],view,3400));
  kids.noticed(c.id,2200);
  const pass=s.land(leg,row,view,2300).next;
  assert.equal(pass.beat,'pass');
  assert.equal(pass.to,c);
  assert.equal(pass.waving,true);
  assert.equal(s.land(pass,[a,b],view,3400),null);
  const received=s.land(pass,row,view,3400);
  assert.equal(received.next,undefined);
  valid(received);
  kids.remember({kind:'chase',lead:b,target:a},true,3000);
  assert.equal(s.land(leg,row,view,4200).script.end,'keep');
});
test('no lingering handoff after an interruption, missing catcher or reset',()=>{
  const v=world(), {s,set}=v, leg=caught(v);
  assert.equal(s.land(leg,[a,c],view,2400),null);
  assert.equal(s.followUp(row,view,10000),null);
  set(.99);
  s.land(leg,row,view,11000);
  s.clear();
  assert.equal(s.followUp(row,view,20000),null);
});

test('a new disagreement or separation can end a handoff, including a later return',()=>{
  const first=world(), leg=caught(first);
  assert.equal(first.s.land(leg,[a,kid(b.id,644)],view,2450),null);
  assert.equal(first.s.followUp(row,view,13000),null);
  const next=world(), hold=caught(next);
  next.set(.99);
  assert.equal(next.s.land(hold,row,view,2450).watch,b.id);
  next.kids.experience(a,b,'borrow',6500);
  assert.equal(next.s.followUp(row,view,13000,[b.id,a.id]),null);
});
