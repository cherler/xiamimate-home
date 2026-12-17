import test from 'node:test';
import assert from 'node:assert/strict';
import { cardIds } from '../director/roster.mjs';
import { character } from '../assets/characters.mjs';
import { propPlan, propFrames, propDuration, propIcon, chooseOpening, createPropMemory } from '../assets/props.mjs';

const view = { width: 1366, height: 850, gap: 20 };
function seat(id, x, y, width = 390, height = 250) {
  return {id, rect:{left:x,top:y,right:x+width,bottom:y+height,width,height}};
}
const a = seat('cards',40,130), b = seat('chess',450,130);

test('a live proposal does not repeat the opening joke, even after a different duet', () => {
  const memory = createPropMemory();
  const borrowed = propPlan('borrow',a,b,view);
  assert.ok(memory.start(borrowed,0,2300));
  assert.ok(!memory.start(propPlan('tease',b,a,view),2500,2400));
  assert.ok(memory.start(propPlan('tease',b,a,view),7200,2400));
  assert.ok(!memory.start({...borrowed,source:'minimax'},13000,2500));
  assert.ok(memory.start(propPlan('borrow',b,a,view),14000,2100));
  assert.ok(memory.start(borrowed,46000,2400));
  assert.ok(createPropMemory().start(borrowed,10,2400));
});

test('each known signature has its own inline illustration, a newcomer still plays without one', () => {
  const known = cardIds.filter(id => character(id).prop);
  assert.ok(known.length >= 12);
  const drawings = known.map(propIcon);
  assert.equal(new Set(drawings).size, known.length);
  for (const drawing of drawings) {
    assert.match(drawing, /<path/);
    assert.doesNotMatch(drawing, /href|src=|https:|script|<image/i);
  }
  assert.equal(propPlan('show',seat('future',40,130),null,view),null);
});

test('the physical source changes with the game and stays with its owner after seats change', () => {
  for (const [caller,peer] of [[a,b],[b,a]]) for (const kind of ['show','borrow','tease']) {
    const plan = propPlan(kind,caller,peer,view);
    const owner = kind === 'borrow' ? peer : caller;
    assert.equal(plan.owner,owner.id);
    const {item} = propFrames(plan);
    assert.equal(item[0].scale,0);
    assert.equal(item.at(-1).scale,0);
    for (const frame of [item[0],item.at(-1)]) {
      assert.ok(frame.x > owner.rect.left && frame.x < owner.rect.right);
    }
    const other = owner === peer ? caller : peer;
    assert.equal(item.some(f=>f.scale > .6 && f.x > other.rect.left && f.x < other.rect.right),kind !== 'show');
  }
  const moved = propPlan('borrow',seat('cards',450,130),seat('chess',40,130),view);
  assert.equal(moved.owner,'chess');
  assert.ok(propFrames(moved).item[0].x < 430);
});

test('hands and items stay in view and use a shared ordered timeline', () => {
  const small = {width:320,height:665,gap:16};
  const top = seat('runner',16,100,288), low = seat('cards',16,366,288);
  for (const [lead,peer,screen] of [[top,low,small],[low,top,small],[a,b,view],[b,a,view]]) {
    for (const kind of ['show','borrow','tease']) {
      const plan = propPlan(kind,lead,peer,screen);
      const paths = propFrames(plan);
      for (const frames of [paths.item,paths.hand,paths.answer]) {
        for (const [i,f] of frames.entries()) {
          assert.ok(f.offset >= 0 && f.offset <= 1 && (!i || f.offset > frames[i-1].offset));
          const r = f.scale * 32;
          assert.ok(f.x >= r && f.x <= screen.width - r && f.y >= r && f.y <= screen.height - r);
          if (screen===small && f.scale > 0) assert.ok(f.x > screen.width*.65);
        }
      }
    }
  }
});

test('a missing, distant or clipped peer cannot lend an item, and solo shows remain playable', () => {
  assert.ok(propPlan('show',a,null,view));
  for (const peer of [a,null,seat('unknown',450,130),seat('chess',860,130),seat('chess',450,-12)]) {
    assert.equal(propPlan('borrow',a,peer,view),null);
  }
  assert.equal(propPlan('tease',a,null,view),null);
  assert.equal(propPlan('borrow',a,b,view,()=>true),null);
  assert.equal(propPlan('script',a,b,view),null);
  assert.equal(chooseOpening(a,b,view,{lead:'cards',partner:'chess',prop:'borrow'}).source,'minimax');
  assert.equal(chooseOpening(a,b,view,{lead:'cards',partner:'runner',prop:'borrow'}).source,'local');
});

test('L24: the prize stays legible from its owner to a sustained hold, a shared tug and a return', () => {
  const phone = {width:390,height:844,gap:14};
  const high=seat('runner',16,110,358), low=seat('cards',16,374,358);
  for (const [lead,owner,screen] of [[low,high,phone],[high,low,phone],[a,b,view],[b,a,view]]) {
    const plan=propPlan('borrow',lead,owner,screen);
    const {item,hand,answer}=propFrames(plan);
    const duration=propDuration(plan,1680);
    assert.ok(duration>=4900 && duration<=5600);
    const axis=plan.vertical?'y':'x', dir=Math.sign(plan.b[axis]-plan.a[axis]);
    const held=item.filter(p=>Math.abs(p[axis]-plan.a[axis])<62 && p.scale>=plan.size);
    assert.ok((held.at(-1).offset-held[0].offset)*duration>=1300);
    const tug=[];
    for (const p of item.filter(p=>p.offset>=.1 && p.offset<=.92)) {
      assert.ok(p.scale>=plan.size*.94, 'keep the silhouette in flight');
      const hands=[hand,answer].map(track=>track.find(f=>f.offset===p.offset && f.contact));
      if (p.offset>=.2 && p.offset<.9) assert.ok(hands.some(Boolean),'no loose frames');
      for (const h of hands.filter(Boolean)) {
        const reach=Math.hypot(p.x-h.x,p.y-h.y)/plan.size;
        assert.ok(reach>=22 && reach<=37);
      }
      if (hands.every(Boolean)) {
        assert.ok((hands[1][axis]-hands[0][axis])*dir>40*plan.size);
        tug.push(p.offset);
      }
    }
    assert.ok((tug.at(-1)-tug[0])*duration>=350);
    assert.ok(answer.find(f=>f.contact).offset>held[0].offset);
    assert.ok(item.some(p=>p.offset>=.88 && p.scale>=plan.size && Math.abs(p[axis]-plan.b[axis])<50));
    for (const kind of ['tease','show']) assert.equal(propDuration({...plan,kind},1680),1680);
    assert.equal(propDuration(null,1680),1680);
  }
});

test('L24: a repeat reach stops short and the original owner shields the same object',()=>{
  for(const [lead,peer] of [[a,b],[b,a],[seat('runner',40,420),a],[a,seat('runner',40,420)]]) {
    const plan=propPlan('borrow',lead,peer,{...view,gap:40});
    const {hand,item,answer}=propFrames({...plan,kind:'guard'});
    const axis=plan.vertical?'y':'x';
    assert.ok(hand.some(f=>Math.abs(f[axis]-plan.b[axis])<115));
    assert.ok(!hand.some(f=>f.contact));
    assert.ok(answer.some(f=>f.contact));
    assert.ok(item.every(p=>Math.abs(p[axis]-plan.b[axis])<62));
  }
  assert.equal(propPlan('guard',a,b,view),null,'only an actual memory can cause guarding');
});
