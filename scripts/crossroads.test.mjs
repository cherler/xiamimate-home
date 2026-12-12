import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaymates } from '../assets/playmates.mjs';
import { route, arrived } from '../assets/playground.mjs';
import { bounds } from '../assets/roam.mjs';
import { footfall, diversion } from '../assets/detour.mjs';

const view = { width: 1440, height: 920, top: 114, bottom: 920 };
const card = (id, x, y, width = 440, height = 250) => ({
  id, card: {}, rect: { left: x, top: y, width, height, right: x + width, bottom: y + height },
});
const guard = card('guard', 30, 114), games = card('games', 500, 114), stall = card('chaoshengli', 970, 114);
const lab = card('cslab', 500, 390), newKid = card('glow-chess', 30, 390);
const coffee = { id: 'coffee', node: {}, rect: card('coffee', 1260, 13, 120, 36).rect };
const group = [guard, games, stall, lab];
const walk = { lead: games, target: stall, kind: 'visit', mood: 'playful', ms: 3370, source: 'local' };
const world = () => createPlaymates(() => .2);

test('a passing friend can call, only the people in view and within earshot count', () => {
  const kids = world();
  const ask = (actors, rect = games.rect) => kids.crossing(walk, rect, actors, view, 2000);
  assert.equal(ask([games, stall]), null);
  assert.equal(ask([guard]).caller.id, 'guard');
  assert.equal(ask([guard], card('games', 1200, 760, 165, 85).rect), null);
  assert.equal(ask([card('guard', 30, -180)]), null);
  assert.equal(ask([card('guard', 30, 900)]), null);
});

test('a late MiniMax invitation can change the choice. A promise earns a glance but keeps its destination', () => {
  const kids = world();
  const ask = (plan = walk) => kids.crossing(plan, games.rect, [newKid], view, 1500);
  assert.equal(ask(), null);
  kids.suggest([{ lead: newKid.id, partner: games.id, beats: [[34, 2, -1, 0, 1, 0, 0]] }], 1250);
  assert.equal(ask().reason, 'invitation');
  assert.ok(ask().turn);
  assert.equal(ask({ ...walk, reply: true }).turn, false);
  assert.equal(kids.crossing(walk, games.rect, [], view, 1900, newKid.id), null);
  assert.equal(kids.crossing(walk, games.rect, [newKid], view, 42000), null);
});

test('a repeated tease makes the same invitation unwelcome. Only a rested volunteer waves', () => {
  const kids = world();
  const other = { ...walk, target: lab };
  kids.meet(games, stall, group, 100);
  kids.meet(games, stall, group, 1200);
  kids.noticed(stall.id, 1250);
  assert.equal(kids.crossing(other, games.rect, [stall], view, 1300), null);
  kids.remember({ ...walk, lead: guard }, false, 1500);
  assert.equal(kids.crossing(walk, games.rect, [guard], view, 1650), null);
});

test('a coffee can be called away by a tired neighbor, a returning cup and a dragon cannot', () => {
  const kids = world();
  const trip = { lead: coffee, target: stall, kind: 'greet', mood: 'shy', ms: 3360 };
  kids.remember(walk, false, 1000);
  const ask = p => kids.crossing(p, games.rect, group, view, 1500);
  assert.equal(ask(trip).caller, games);
  assert.ok(ask(trip).turn);
  assert.equal(ask({ ...trip, returning: true }), null);
  assert.equal(ask({ ...trip, lead: { ...coffee, id: 'logo' } }), null);
  for (const kind of ['swap', 'chase']) assert.equal(ask({ ...walk, kind }), null);
});

test('a new card can attract attention without network access. A burst of calls is suppressed', () => {
  const kids = world();
  const ask = (now, candidate) => kids.crossing(walk, games.rect, [newKid], view, now, candidate);
  kids.noticed(newKid.id, 4000);
  assert.equal(ask(4200).reason, 'attention');
  kids.called(newKid.id, 4250);
  assert.equal(ask(4600), null);
  assert.equal(ask(4600, newKid.id).caller, newKid);
  assert.equal(ask(31000), null);
});

const room = { hard: [], seats: [], cards: [] };
const fixed = () => .47;
const offer = { caller: guard, turn: true, reason: 'friend' };
function reroute(plan, area = view, invitation = offer, world = room) {
  const [move] = route(plan, area, room, fixed);
  const pivot = footfall(move);
  const changed = diversion(move, plan, invitation, area, world, fixed);
  return { changed, pivot, move };
}

test('rerouting preserves every keyframe through the footfall and changes the real landing', () => {
  for (const kind of ['visit', 'explore', 'greet', 'tiptoe']) {
    const plan = { ...walk, kind, lead: kind === 'greet' ? coffee : games, target: kind === 'explore' ? coffee : stall };
    const { changed, pivot, move } = reroute(plan);
    assert.ok(changed, kind);
    const { frames, end } = changed.move;
    const prefix = move.frames.filter(f => f.offset <= pivot);
    assert.deepEqual(frames.slice(0, prefix.length), prefix);
    assert.notDeepEqual(end, move.end);
    assert.equal(changed.plan.target, guard);
    assert.equal(changed.plan.kind, kind === 'explore' ? 'visit' : kind);
    assert.equal(plan.target.id, kind === 'explore' ? 'coffee' : 'chaoshengli');
    assert.equal(frames.at(-1).x, end.x);
    assert.equal(frames.at(-1).y, end.y);
    if (kind !== 'tiptoe') assert.equal(arrived(changed.plan, changed.move), true);
    assert.ok(frames.every((f,i) => i === 0 || f.offset > frames[i-1].offset));
    for (const f of frames) {
      const r = bounds(move.body, f);
      assert.ok(r.left >= 0 && r.right <= view.width && r.top >= 0 && r.bottom <= view.height);
    }
  }
});

test('a waving friend leaves room to visit below the eyes, even on a tilted card', () => {
  const eyes = card('eyes', 353, 136, 66, 34).rect;
  const space = { ...room, hard: [eyes], cards: [guard.rect] };
  const [move] = route(walk, view, room, fixed);
  let seed = 3;
  const random = () => ((seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296);
  for (let i = 0; i < 40; i++) {
    const next = diversion(move, walk, offer, view, space, random);
    assert.ok(next && arrived(next.plan, next.move));
    const r = bounds(move.body, next.move.end);
    assert.ok(r.left >= eyes.right || r.right <= eyes.left || r.top >= eyes.bottom || r.bottom <= eyes.top);
  }
});

test('a glance does not affect the old route, nor does a blocked destination or an off-screen caller', () => {
  assert.equal(reroute(walk, view, { ...offer, turn: false }).changed, null);
  assert.equal(reroute(walk, view, offer, { ...room, hard:[card('', 0, 0, 1440, 920).rect] }).changed, null);
  assert.equal(reroute(walk, view, { ...offer, caller: card('guard', -600, 88) }).changed, null);
  assert.equal(reroute({ ...walk, kind: 'chase' }).changed, null);
});

test('the outcome follows the new visitor, the original unfulfilled wish can be tried later', () => {
  const kids = world();
  kids.suggest([{lead:'games', play:{ kind:'visit', to:stall.id, mood:'playful' }}], 100);
  const { changed } = reroute({ ...walk, source: 'minimax' });
  kids.remember(changed.plan, true, 3200);
  assert.deepEqual(kids.history([games.id],3200), { energy: [2], recent: [{ lead: 'games', kind: 'visit', to: 'guard', result: 'done' }] });
  assert.equal(kids.choose([games,stall], view, 44000).source, 'minimax');
});

test('single column turning keeps the original tap area in its row', () => {
  const phone = {width:390,height:844,mobile:true};
  const plan = { ...walk, lead:card('games',16,367,358), target:card('chaoshengli',16,617,358),kind:'tiptoe' };
  const { changed } = reroute(plan,phone,{ ...offer,caller:card('guard',16,95,358) });
  assert.ok(changed);
  for (const f of changed.move.frames) {
    assert.ok(Math.abs(f.x) <= 38 && Math.abs(f.y) <= 33 && f.scale >= .82);
    const r = bounds(changed.move.body, f);
    assert.ok(r.left >= 0 && r.right <= phone.width);
  }
});

test('a compressed fallback step cannot turn itself into a full-size flight with the wrong timing', () => {
  const blocked = { ...room, hard: [card('', 0, 0, 1440, 920).rect] };
  const [move] = route(walk, view, blocked, fixed);
  assert.equal(move.kind, 'tiptoe');
  assert.equal(diversion(move, walk, offer, view, room, fixed), null);
});

test('a category button can only greet matching cards along the way', () => {
  const kids = world();
  const plan = { lead: { ...coffee, id:'filters', filter:'tools' }, target: lab, kind:'greet', mood:'bold' };
  const actors = [{ ...newKid, card:{ dataset:{ category:'games' } } }];
  kids.noticed(newKid.id, 100);
  assert.equal(kids.crossing(plan, games.rect, actors, view, 200), null);
  actors[0].card.dataset.category = 'tools';
  assert.equal(kids.crossing(plan, games.rect, actors, view, 200).caller.id, newKid.id);
});
