import test from 'node:test';
import assert from 'node:assert/strict';
import { createQueue, neighborGap, tripResult } from '../assets/staging.mjs';

const actor = (id, x, y, width = 448, height = 252) => ({ id,
  rect: { left: x, top: y, width, height, right: x + width, bottom: y + height } });
const guard = actor('guard', 28, 113.6), games = actor('games', 478.7, 106.6, 415.4, 253.5);
const soup = actor('chaoshengli', 964, 113.6);
const phone = [actor('guard', 16, 106, 358, 250), actor('games', 29, 360.5, 338.5, 248)];
const duet = { lead: 'games', partner: 'guard' }, solo = { lead: 'chaoshengli', partner: null };
const batch = scenes => scenes.map(scene => ({ id: '21161708fffe', axis: 'row', scene }));

test('L10: slightly tilted neighbors still see one another and share only the free space', () => {
  const left = neighborGap(guard.rect, games.rect, 'row', 20);
  assert.ok(left > 0 && left < 3);
  assert.equal(neighborGap(games.rect, soup.rect, 'row', 20), 20);
  assert.equal(neighborGap(guard.rect, soup.rect, 'row', 20), null);
  assert.equal(neighborGap(guard.rect, games.rect, 'column', 20), null);
  assert.equal(neighborGap(guard.rect, actor('over', 122, 112).rect, 'row', 20), null);
  assert.equal(neighborGap(phone[0].rect, phone[1].rect, 'column', 16), 4.5);
});

test('L10: waiting for a partner does not block another lead, or require a new plan', () => {
  const log = [], q = createQueue(e => log.push(e));
  q.add(batch([duet, solo]), 0);
  assert.equal(q.take([games, soup], 20, 25).entry.scene, solo);
  assert.ok(q.take([games, soup], 20, 100).wait > 0);
  const ready = q.take([games, guard], 20, 2000);
  assert.equal(ready.entry.scene, duet);
  assert.equal(ready.partner, guard);
  assert.equal(ready.axis, 'row');
  assert.equal(q.items.length, 0);
  assert.equal(log.length, 0);
});

test('L10: keep the partner after rotation or a swap, with a distant answer only after waiting', () => {
  const q = createQueue(() => assert.fail());
  q.add(batch([duet]), 0);
  assert.equal(q.take(phone, 16, 100).adjustment, 'axis');
  q.add(batch([duet]), 200);
  const across = [guard, { ...soup, id: 'games' }, { ...games, id: 'chaoshengli' }];
  assert.ok(q.take(across, 20, 210).wait > 0);
  const ready = q.take(across, 20, 3000);
  assert.equal(ready.partner, guard);
  assert.equal(ready.adjustment, 'distance');
  assert.equal(q.items.length, 0);
});

test('L10: a missing or unwilling partner never gets replaced, even at the deadline', () => {
  const log = [], q = createQueue(e => log.push(e));
  q.add(batch([duet, { lead: 'hidden', partner: null }]), 0);
  for (const time of [0, 4000, 9000, 13500]) {
    assert.equal(q.take([games, guard], 20, time, () => true).entry, undefined);
  }
  assert.deepEqual(log.map(e => [e.lead, e.to, e.result, e.reason]),
    [['games', 'guard', 'skipped', 'unavailable'], ['hidden', null, 'skipped', 'unavailable']]);
  q.add(batch([duet]), 14000);
  q.clear();
  assert.equal(q.items.length, 0);
  assert.equal(log.at(-1).result, 'interrupted');
  q.add(batch([duet]), 15000);
  assert.equal(q.take([games, guard], 20, 80000).entry, undefined);
  assert.equal(log.at(-1).reason, 'expired');
});

test('L10: a changed destination is reported separately from a completed appointment', () => {
  const trip = { lead: games, target: guard, kind: 'visit' };
  assert.deepEqual(tripResult(trip, 'done', { target: soup }), {
    lead: 'games', kind: 'visit', to: 'guard', result: 'redirected', actual: 'chaoshengli',
  });
  assert.equal(tripResult(trip, 'deferred', { target: soup }).actual, undefined);
  assert.deepEqual(tripResult({ ...trip, short: 'wave' }, 'adapted'), {
    lead: 'games', kind: 'visit', to: 'guard', result: 'adapted', reason: 'wave',
  });
});

test('L11: hold a paper receipt until a normal plan acknowledges it, even when regular beats have filled the four slots', async () => {
  const { createOutcomes } = await import('../assets/staging.mjs');
  const out = createOutcomes(), scene = { kind: 'scene' };
  const first = { kind: 'paper', result: 'interrupted' }, second = { kind: 'paper', result: 'done' };
  out.add(first);
  for (let i = 0; i < 5; i++) out.add({ ...scene, i });
  const sent = out.snapshot();
  assert.deepEqual(sent.map(e => e.i), [undefined,2,3,4]);
  assert.equal(sent[0], first);
  assert.deepEqual(out.snapshot(), sent);
  out.add(second);
  out.confirm(sent);
  for (let i = 5; i < 10; i++) out.add({ ...scene, i });
  assert.equal(out.snapshot()[0], second);
  out.confirm(out.snapshot());
  assert.deepEqual(out.snapshot().map(e => e.i), [6,7,8,9]);
});
