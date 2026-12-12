import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaymates } from '../assets/playmates.mjs';
import { createQueue } from '../assets/staging.mjs';

const view = { width: 1440, height: 920, top: 100, bottom: 920, gap: 30 };
const card = (id, left, top = 114) => ({
  id, card: {}, rect: { left, top, width: 440, height: 250, right: left + 440, bottom: top + 250 },
});
const a = card('guard', 30), b = card('games', 500), c = card('chaoshengli', 970);
const row = [a, b, c], ids = row.map(actor => actor.id);
const world = () => createPlaymates(() => .2);
const decline = { lead: b.id, to: a.id, reply: 'decline', end: 'keep', join: c.id };
const pass = { lead: a.id, to: b.id, reply: 'accept', end: 'pass', join: c.id };
const invite = (stories, script = decline, actors = row) =>
  stories.answer(stories.offer(script, actors, view, 10), actors, view, 1000);
function rescue(kids) {
  const { next } = invite(kids.stories);
  assert.deepEqual(kids.stories.land(next, row, view, 2000), { watch: c.id });
}
const pair = leg => leg && [leg.beat, leg.from.id, leg.to.id];

test('L12: only a completed refusal changes the same invitation, in one direction for 90 seconds', () => {
  const kids = world(), s = kids.stories;
  const reverse = { lead: a.id, to: b.id, reply: 'accept', end: 'keep' };
  assert.ok(s.offer(decline, row, view, 1));
  assert.deepEqual(invite(s, decline, [a,b]), { watch: b.id });
  assert.equal(s.offer(decline, row, view, 2000), null);
  assert.equal(s.open({ lead: b, target: a, kind: 'tiptoe' }, row, view, 2100), null);
  assert.ok(s.offer(reverse, row, view, 2200));
  assert.deepEqual(s.seats(ids, 'row', row, view, 2300), ids);
  assert.equal(s.followUp(row, view, 15000), null);
  assert.equal(kids.avoiding(b.id, a.id, 90999), true);
  assert.ok(s.offer(decline, row, view, 91000));
  assert.ok(world().stories.offer(decline, row, view, 2100));
});

test('L12: older model choices, new plans, diversions and onward passes respect a refusal', () => {
  const kids = world(), s = kids.stories;
  const wish = { lead: b.id, partner: a.id, play: { kind: 'visit', to: a.id, mood: 'playful' } };
  const queue = createQueue(() => assert.fail('fresh scene should wait'));
  queue.add([{ scene: wish, axis: 'row' }], 100);
  invite(s, decline, [a,b]);
  kids.suggest([wish], 2700);
  assert.equal(queue.take(row, 30, 3000, kids.avoiding).entry, undefined);
  assert.equal(kids.options([b.id], row, view, 3010, [])[0].some(([,to]) => to === a.id), false);
  assert.notEqual(kids.choose(row, view, 3010).source, 'minimax');
  assert.equal(kids.crossing({ lead: a, target: c, kind: 'visit' }, b.rect, row, view, 3100), null);
  const onward = { lead: c.id, to: b.id, reply: 'accept', end: 'pass', join: a.id };
  const first = s.answer(s.offer(onward, row, view, 3200), row, view, 4100).next;
  assert.deepEqual(s.land(first, row, view, 5200), { watch: b.id });
});

test('L12: interrupted rescue and a change of mind leave no false debt or rejection', () => {
  const kids = world(), s = kids.stories;
  assert.equal(s.land(invite(s).next, [a,b], view, 2100), null);
  assert.equal(kids.avoiding(b.id, a.id, 2200), false);
  const script = { lead: b.id, to: a.id, reply: 'relent', end: 'return' };
  const leg = s.answer(s.offer(script, row, view, 2500), row, view, 3900).next;
  const back = s.land(leg, row, view, 5000).next;
  assert.deepEqual(s.land(back, row, view, 6100), { watch: b.id });
  assert.ok(s.offer(script, row, view, 6300));
  assert.equal(s.followUp(row, view, 30000), null);
});

test('L12: wait through new proposals, changed seats, absence and fatigue, then find the same helper once', () => {
  const kids = world(), s = kids.stories;
  rescue(kids);
  assert.equal(s.followUp(row, view, 2100), null);
  assert.equal(s.followUp([a,b], view, 12000), null);
  assert.equal(s.followUp([b,card(c.id,970,-15)], view, 13000), null);
  assert.equal(s.followUp([card(b.id,30),c], view, 14000), null);
  kids.suggest([{ lead: b.id, play: { kind: 'swap', to: c.id, mood: 'bold' } }], 15000);
  for (let i = 0; i < 4; i++) kids.remember({ lead: b, target: a, kind: 'chase' }, true, 16000 + i);
  assert.equal(s.followUp(row, view, 18000), null);
  const moved = card(c.id, 30), group = [moved,b,card(a.id,970)];
  const leg = s.followUp(group, view, 61000);
  assert.deepEqual(pair(leg), ['thanks',b.id,c.id]);
  assert.equal(leg.to, moved);
  assert.equal(leg.memory, true);
  assert.equal(s.land(leg, group, view, 62500), null);
  assert.equal(s.followUp(group, view, 89000), null);
  assert.deepEqual(Object.keys(kids.history(ids, 90000)).sort(), ['energy','recent']);
  assert.ok(kids.history(ids, 90000).recent.every(event => event.kind === 'chase'));
});

test('L12: an unstarted goal expires. Interrupting a launched heart cannot encourage or retry it', () => {
  const kids = world(), late = world();
  rescue(kids);
  rescue(late);
  assert.equal(late.stories.followUp(row, view, 122000), null);
  const leg = kids.stories.followUp(row, view, 13000);
  assert.ok(leg);
  assert.equal(kids.stories.land(leg, [b], view, 14500), null);
  assert.equal(kids.mind(c.id, 14600).mood, null);
  assert.equal(kids.stories.followUp(row, view, 45000), null);
});

test('L12: the actual helper gets a warmer reception and preference even after thanks, then fades', () => {
  const kids = world(), plain = world();
  rescue(kids);
  const leg = kids.stories.followUp(row, view, 13000);
  kids.stories.land(leg, row, view, 14100);
  const visit = (k, at) => k.options([b.id], row, view, at, [])[0].find(([kind]) => kind === 'visit')[1];
  assert.equal(visit(plain, 104000), a.id);
  assert.equal(visit(kids, 104000), c.id);
  assert.equal(kids.meet(c,b,row,104000).feeling, 'delighted');
  assert.equal(plain.meet(c,b,row,104000).feeling, 'curious');
  assert.equal(kids.meet(b,c,row,105000).feeling, 'curious');
  assert.equal(visit(kids, 182000), a.id);
  assert.equal(kids.meet(c,b,row,183000).feeling, 'curious');
});

test('L12: a pass goes back to the previous thrower, including a shortened relay. No second loop', () => {
  for (const third of [true,false]) {
    const s = world().stories;
    const landed = s.land(invite(s, pass).next, third ? row : [a,b], view, 2200);
    if (third) s.land(landed.next, row, view, 3300);
    const leg = s.followUp(row, view, 19000);
    assert.deepEqual(pair(leg), third ? ['return',c.id,b.id] : ['return',b.id,a.id]);
    s.land(leg, row, view, 20300);
    assert.equal(s.followUp(row, view, 43000), null);
  }
});

test('L12: only the latest owner can return a plane. Offline play and new IDs use the same rule', () => {
  const s = world().stories;
  const first = invite(s, { ...pass, end: 'keep', join: undefined }).next;
  s.land(first, row, view, 2200);
  const group = [card('next-app',30),card('glow-board',500),card('glow-dash',970)];
  const leg = s.open({ lead: group[0], target: group[1], kind: 'tiptoe' }, group, view, 4500);
  const next = s.land(leg, group, view, 5800).next;
  s.land(next, group, view, 7000);
  assert.equal(s.followUp(row, view, 22000), null);
  assert.deepEqual(pair(s.followUp(group, view, 23000)), ['return','glow-dash','glow-board']);
});

test('L12: a meeting can settle a pending favour early, but only when the right two meet', () => {
  const kids = world(), s = kids.stories;
  rescue(kids);
  assert.equal(s.after(kids.meet(a,b,row,5000), row, view, 8000), null);
  const leg = s.after(kids.meet(c,b,row,10000), row, view, 12000);
  assert.deepEqual(pair(leg), ['thanks',b.id,c.id]);
  assert.equal(leg.memory, true);
  s.land(leg, row, view, 13300);
  assert.equal(s.followUp(row, view, 35000), null);
});

test('L12: sharing earns thanks only on receipt. A guardian can be remembered through the gift cooldown', () => {
  const kids = world(), s = kids.stories;
  const gift = { from: a, to: b, beat: 'share' };
  s.land(gift, [a], view, 100);
  assert.equal(s.followUp(row, view, 8300), null);
  s.land(gift, row, view, 9000);
  const near = [card(a.id,30),card(c.id,500),card(b.id,970)];
  const [guard, stall, games] = near;
  kids.meet(games,stall,near,10000);
  const exchange = kids.meet(games,stall,near,12000);
  assert.equal(exchange.helper, guard);
  assert.equal(s.after(exchange, near, view, 14000), null);
  assert.equal(s.followUp(near, view, 20500), null);
  const protection = s.followUp(near, view, 22000);
  assert.deepEqual(pair(protection), ['thanks',c.id,a.id]);
  s.land(protection, near, view, 23200);
  assert.equal(s.followUp(row, view, 32500), null);
  const shared = s.followUp(row, view, 40000);
  assert.deepEqual(pair(shared), ['thanks',b.id,a.id]);
  s.land(shared, row, view, 41200);
  assert.equal(s.followUp(row, view, 58000), null);
});

test('L12: a friendly exchange with another child does not renew an old refusal or penalize the bystander', () => {
  const kids = world(), s = kids.stories;
  invite(s, decline, [a,b]);
  kids.meet(a,b,row,80000);
  assert.ok(s.offer({ ...decline, to:c.id, join:undefined }, row, view, 83000));
  assert.equal(kids.avoiding(b.id,a.id,84000), true);
  assert.equal(kids.avoiding(b.id,a.id,91001), false);
  assert.equal(kids.avoiding(c.id,a.id,91002), false);
});
