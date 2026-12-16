import test from 'node:test';
import assert from 'node:assert/strict';
import { createMotives, habits } from '../assets/motives.mjs';
import { cardIds } from '../director/roster.mjs';
import { character } from '../assets/characters.mjs';

const card = id => ({id, card:{}});
const owl = card('cards'), chess = card('chess'), soup = card('chaoshengli');
const site = id => ({id,node:{}});
function world(roll=.5) {
  const tired = new Set(), avoiding = new Set();
  const mates = {
    mind: id => ({energy:tired.has(id)?0:4}),
    recentlySeen:()=>false,
    avoiding:(a,b)=>avoiding.has(a+'/'+b),
  };
  return { tired, avoiding, ...createMotives(mates,()=>roll) };
}

test('every project can occupy itself, including the next project with no custom art',()=>{
  const w=world(), cues=new Set();
  for(const id of cardIds) {
    const a=card(id);
    const p=w.plan(a,null,1000);
    assert.equal(p.source,a);
    assert.equal(p.cue,habits[character(id).trait]);
    assert.equal(w.answer(p,1800),'alone');
    assert.ok(p.ms>=450 && p.ms<=1400);
    cues.add(p.cue);
  }
  assert.equal(cues.size,12);
  const next=w.plan(card('new-member'),null,1200);
  assert.equal(next.cue,'rustle');
});

test('an invitation is decided after the hint, either side can lose interest and nobody owes a turn',()=>{
  const w=world(.21);
  const m=w.plan(owl,chess,0,{scene:{motive:'entice'}});
  assert.equal(m.source,owl);
  assert.equal(m.cue,'slip');
  assert.equal(w.answer(m,800),'join');
  w.tired.add('chess');
  assert.equal(w.answer(m,810),'ignore');
  w.tired.clear();
  w.avoiding.add('chess/cards');
  assert.equal(w.answer(m,820),'ignore');
  w.avoiding.clear();
  w.dismiss(m,840);
  assert.equal(w.answer(m,1000),'ignore');
  assert.equal(w.answer(m,35000),'join');
  assert.equal(world(.999).answer(m,800),'ignore');
  assert.equal(world(.999).plan(owl,chess,0).source,owl);
});

test('a desired object stirs at its owner, a tired neighbor can be checked on',()=>{
  const w=world(.3);
  const ask=w.plan(owl,chess,100,{prop:'borrow'});
  assert.equal(ask.source,chess);
  assert.equal(ask.listener,owl);
  assert.equal(ask.cue,'ponder');
  assert.equal(w.plan(owl,chess,100,{prop:'tease'}).source,owl);
  const help=w.plan(owl,soup,200,{scene:{motive:'care'}});
  assert.equal(help.source,soup);
  assert.equal(help.cue,'sigh');
  assert.equal(w.plan(owl,chess,200,{scene:{motive:'race'}}).cue,'windup');
});

test('visible activity guides a later patrol but only while fresh and in sight',()=>{
  const w=world(.23);
  const crew=[owl,chess,soup];
  w.remember('cards',1000);
  assert.equal(w.recent(crew,14000),owl);
  assert.equal(w.recent([soup,chess],15000),null);
  assert.equal(w.recent(crew,36000),null);
  const patrol=w.plan(site('logo'),owl,2500,{kind:'greet'});
  assert.equal(patrol.source,owl);
  assert.equal(patrol.landmark.id,'logo');
  assert.equal(w.answer(patrol,3300),'join');
  const coffee=w.plan(site('coffee'),soup,2500,{kind:'greet'});
  assert.equal(coffee.cue,'sigh');
  const visit=w.plan(chess,site('about'),2500,{kind:'explore'});
  assert.equal(visit.source.id,'about');
  w.clear();
  assert.equal(w.recent(crew,3000),null);
});

test('a hesitation or no answer is possible, even when both are visible and rested',()=>{
  const w=world(.6);
  const m=w.plan(owl,soup,0,{scene:{motive:'entice'}});
  const seen=new Set(Array.from({length:100},(_,i)=>world(i/100).answer(m,1200)));
  assert.deepEqual(seen,new Set(['join','hesitate','ignore']));
  assert.equal(w.answer(w.plan(owl,owl,0),1000),'alone');
});

test('each cue can be interrupted at rest or handed to the next movement without a flash',async()=>{
  const { hintFrames, tuckFrames } = await import('../assets/anticipation.mjs');
  const starts=new Set();
  for (const cue of [...Object.values(habits),'sigh','rustle','windup']) {
    const raised = hintFrames(cue);
    assert.equal(raised[0].opacity,0);
    assert.equal(raised.at(-1).opacity,1);
    starts.add(JSON.stringify(raised));
    for (const answer of ['join','hesitate','ignore','alone','continue']) {
      const out=tuckFrames(cue,answer);
      assert.equal(out[0].transform,raised.at(-1).transform);
      assert.equal(out.at(-1).opacity,0);
      for(const frames of [raised,out]) {
        assert.equal(frames[0].offset,0);
        assert.equal(frames.at(-1).offset,1);
        assert.ok(frames.every((f,i)=>!i||f.offset>frames[i-1].offset));
      }
    }
  }
  assert.equal(starts.size,15);
});

test('a quiet pair stays quiet during another encounter, a new lineup forgets both',()=>{
  const w=world(.12);
  const a=w.plan(owl,chess,110),b=w.plan(chess,soup,200);
  w.dismiss(a,300);
  w.dismiss(b,400);
  assert.equal(w.answer(a,800),'ignore');
  assert.equal(w.answer(b,810),'ignore');
  w.clear();
  assert.equal(w.answer(a,1200),'join');
});

test('noise can divert the patrol, but not towards another or invisible card',async()=>{
  const {createPlaymates}=await import('../assets/playmates.mjs');
  const row=[card('runner'),card('chess')], patrol=site('logo');
  for(const a of [...row,patrol])a.rect={top:0};
  const mates=createPlaymates(()=>.25),view={height:800};
  assert.equal(mates.invite(row,view,900,[patrol]).target,row[0]);
  assert.equal(mates.invite(row,view,900,[patrol],row[1]).target,row[1]);
  assert.equal(mates.invite([row[0]],view,900,[patrol],row[1]).target,row[0]);
});

test('a distant partner is less likely to notice activity than an adjacent friend',()=>{
  const w=world(.73);
  const a=w.plan(owl,chess,500);
  const far=w.plan(owl,chess,500,{distant:true});
  assert.equal(w.answer(a,1400),'join');
  assert.notEqual(w.answer(far,1400),'join');
});

test('mobile: a noise can prompt a glance, but cannot keep calling attention back to itself',()=>{
  const w=world(.31);
  w.remember('cards',1000);
  const runner=card('runner');
  assert.equal(w.plan(runner,owl,1700,{scene:{intent:'抢先起跑'}}).motive,'race');
  const glance=w.plan(chess,owl,1800);
  assert.equal(glance.source,owl);
  w.answer(glance,2500);
  w.remember('cards',3000);
  assert.equal(w.plan(chess,owl,6200).source,chess);
  const echo=w.plan(chess,owl,6300,{scene:{motive:'notice'}});
  assert.equal(echo.source,owl);
  assert.notEqual(echo.cue,glance.cue);
  w.clear();
  assert.equal(w.plan(chess,owl,6500).source,chess);
});

test('L21: a borrower can notice the same object without replaying its whole reveal',()=>{
  for(const owner of [owl,card('runner')]){
    const w=world(.31);
    const hint=w.plan(owner,null,200,{scene:{motive:'practice'}});
    w.answer(hint,1100);
    const next=w.plan(chess,owner,8700,{prop:'borrow'});
    assert.equal(next.source,owner);
    assert.notEqual(next.cue,hint.cue);
    assert.equal(w.plan(chess,owner,45000,{prop:'borrow'}).cue,hint.cue);
  }
});
