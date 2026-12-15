import test from 'node:test';
import assert from 'node:assert/strict';
import { createRhythm } from '../assets/rhythm.mjs';

const actors = Array.from({length: 9}, (_,i) => {
  const left = i % 3 * 320, top = Math.floor(i/3) * 200;
  return {id:'actor' + i, rect:{left, top, right:left+300, bottom:top+180, width:300, height:180}};
});

test('L17: an early small gesture, real seconds of rest and no catch-up after a long absence', () => {
  const r = createRhythm(11000, () => 0);
  assert.ok(r.next > 11000 && r.next < 12500);
  assert.equal(r.canTravel(14000), false);
  r.rest(14000, ['a'], {seconds:12});
  assert.equal(r.next, 26000);
  r.hush(15000);
  assert.equal(r.next, 26000);
  r.hush(100000);
  assert.ok(r.next >= 103350);
  assert.equal(r.canTravel(r.next), false);
  assert.ok(r.canTravel(120000));
  r.depart(120000);
  r.hush(120100); // interrupted on the way out
  assert.equal(r.canTravel(140000), false);
  r.rest(125000, ['a','b'], {travel:true});
  assert.ok(r.next >= 132000);
  assert.equal(r.canTravel(150000), false);
  assert.ok(r.canTravel(180000));
});

test('L17: each visible actor can start, no required cycle or preferred row', () => {
  let roll = 0;
  const r = createRhythm(0, () => roll);
  for (const [i, a] of actors.entries()) {
    roll = (i+.5)/actors.length;
    assert.equal(r.group(actors, 20, 1000).lead, a);
  }
  const [first, second] = actors;
  roll = .3;
  r.rest(1000,[first.id]);
  assert.equal(r.group([first,second],20,5500).lead,second);
  roll = 0; // A player can still volunteer again, even with an idle neighbor.
  assert.equal(r.group([first,second],20,5500).lead,first);
  roll = .3;
  assert.equal(r.group([first,second],20,21000).lead,first);
  assert.equal(r.group([first,second],20,21000,[0,4]).lead,second);
});

test('L17: neighbors follow exchanged seats, API order follows the roster, a solitary cover can play', () => {
  const r = createRhythm(0, () => 0);
  const [a,b,c,d] = actors;
  const moved = { ...a, rect:c.rect }, other = { ...c, rect:a.rect };
  const {lead,peer,stage} = r.group([moved,b,other],20,1000);
  assert.equal(lead,moved);
  assert.equal(peer,b);
  assert.deepEqual(stage.cast,[a.id,b.id,c.id]);
  assert.equal(r.group([a,d],20,1000).stage.axis, 'column');
  assert.deepEqual(r.group([a,c],20,1000).stage.cast,[a.id]);
  assert.equal(r.group([],20,1000),null);
});

test('L17: an alternative is not a second queued performance', () => {
  const r = createRhythm(0, () => .35);
  const scenes = [{lead:'a'},{lead:'b'}];
  r.rest(1200,['a']);
  assert.equal(r.proposal(scenes,5300),scenes[1]);
  assert.equal(r.proposal(scenes.slice(0,1),5300),scenes[0]);
});
