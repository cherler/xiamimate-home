import assert from 'node:assert/strict';
import test from 'node:test';
import { bounds, landing, measure, sidestep } from '../assets/roam.mjs';
import { route } from '../assets/playground.mjs';
import { createPlaymates } from '../assets/playmates.mjs';

function seat(id, left, top, width = 448, height = 252) {
  return { id, rect: { left, top, width, height, right: left + width, bottom: top + height } };
}
const view = { width: 1440, height: 1070, top: 114, bottom: 953, mobile: false };
const guard = seat('guard', 28, 114), games = seat('games', 496, 114), lab = seat('cslab', 496, 679);

test('a wish can span rows, but not hidden targets or incompatible seats', () => {
  const group = createPlaymates(() => .25);
  group.suggest([{ lead: 'games', play: { kind: 'hide', to: 'cslab', mood: 'shy' } }]);
  const first = group.choose([guard, games, lab], view, 0);
  assert.deepEqual([first.lead, first.target, first.kind, first.mood, first.source], [games, lab, 'hide', 'shy', 'minimax']);
  assert.equal(group.choose([guard, games], view, 0).source, 'local');
  group.remember(first, true, 4000);
  // A new, feasible invitation outranks a scheduled second-turn swap.
  group.suggest([{ lead:'guard', play:{ kind:'visit', to:'cslab', mood:'curious' } }], 10000);
  const next = group.choose([guard, games, lab], view, 10100);
  assert.deepEqual([next.kind, next.lead, next.source], ['visit', guard, 'minimax']);
  assert.equal(group.choose([guard, lab], view, 10200).kind, 'visit');
  assert.equal(group.choose([lab], view, 10400), null);
});

test('a caught player takes a breather and recovers, without retaining a page log', () => {
  const group = createPlaymates(() => .5);
  const cast = ['games', 'guard'];
  const plan = { lead: games, target: lab, kind: 'visit' };
  group.remember(plan, false, 4000);
  assert.deepEqual(group.history(cast, 6000), {
    energy: [0, 4], recent: [{ lead: 'games', to: 'cslab', kind: 'visit', result: 'caught' }],
  });
  assert.notEqual(group.choose([guard, games, lab], view, 9000).lead, games);
  assert.deepEqual(group.history(cast, 56000).energy, [4, 4]);
  for (let i = 0; i < 4; ++i) group.remember(plan, true, 60000 + i * 15000);
  assert.equal(group.history(cast, 121000).recent.length, 3);
});

test('a repeatedly cached invitation still leaves room for all five playground games', () => {
  const group = createPlaymates(() => .35), seen = new Set();
  const place = { id: 'logo', node: {}, rect: seat('logo', 20, 8, 32, 32).rect };
  const actors = [guard, games, lab, seat('atlas', 28, 679), seat('chaoshengli', 964, 114)];
  for (let i = 0; i < 10; ++i) {
    group.suggest([{ lead: 'games', play: { kind: 'swap', to: 'guard', mood: 'bold' } }]);
    const plan = group.choose(actors, view, 16000 * i, [place]);
    seen.add(plan.kind);
    group.remember(plan, true, 16000 * i + plan.ms);
  }
  assert.deepEqual(seen, new Set(['visit', 'hide', 'chase', 'swap', 'explore']));
});

test('a phone never follows an invitation across the screen', () => {
  const group = createPlaymates();
  group.suggest([{ lead: 'games', play: { kind: 'chase', to: 'guard', mood: 'bold' } }]);
  const plan = group.choose([guard, games], { ...view, mobile: true }, 0);
  assert.equal(plan.kind, 'visit');
  assert.equal(plan.source, 'local');
});

const room = { hard: [], seats: [], cards: [] };
const fixed = () => .43;
const schedule = (kind, target = lab, lead = games, mood = 'playful') =>
  route({ lead, target, kind, mood }, view, room, fixed);

test('L15: a short bluff pauses on the pivot without leaving the viewport or breaking mobile taps', () => {
  for (const area of [view,{width:320,height:680,mobile:true}]) {
    const owl = area.mobile ? seat('cards',16,375,288,250) : seat('cards',496,114);
    const peer = area.mobile ? seat('runner',16,109,288,250) : seat('chess',964,114);
    const [{frames,body,direction}] = route({lead:owl,target:peer,kind:'tiptoe',mood:'playful'},area,room,fixed);
    check(frames,body);
    assert.ok(frames.find(f => f.offset === .29).tilt * direction < -1);
    assert.ok(frames.find(f => f.offset === .42).tilt * direction > 0);
    for (const frame of frames) {
      const r = bounds(body,frame);
      assert.ok(r.left >= 0 && r.right <= area.width && r.top >= 0 && r.bottom <= area.height);
    }
  }
});

test('the visitor starts at its real control, can rest away and needs an eligible host', () => {
  const group = createPlaymates(() => .3);
  const coffee = { id: 'coffee', node: {}, rect: seat('coffee', 1289, 9, 123, 34).rect };
  const logo = { id: 'logo', node: {}, rect: seat('logo', 28, 9, 36, 36).rect };
  group.suggest([{ lead: 'games', guest: { from: 'coffee', mood: 'bold' } }]);
  assert.equal(group.invite([games], view, 0, []), null);
  const plan = group.invite([games], view, 0, [coffee, logo]);
  assert.deepEqual([plan.lead,plan.target,plan.kind,plan.mood,plan.source], [coffee,games,'greet','bold','minimax']);
  const [{end}] = route(plan, view, room, fixed);
  assert.ok(Math.hypot(end.x,end.y) > 130);
  assert.deepEqual(route({ ...plan, returning: true }, view, room, fixed)[0].end, { x:0,y:0,tilt:0,scale:1 });
  group.remember(plan, true, 3500);
  assert.equal(group.invite([games], view, 4300, [coffee, logo]).lead, logo);
  assert.equal(group.history(['games'], 4300).recent[0].lead, 'coffee');
  const button = { ...coffee, id: 'filters', filter: 'tools' };
  assert.equal(group.invite([{ ...games, card:{dataset:{category:'games'}} }],view,0,[button]),null);
});

test('each guest and temperament uses an ordered, bounded path', () => {
  for (const id of ['logo','coffee','filters','blog','github','about','footer']) {
    const source = seat(id, 60, 9, 80, 32);
    for (const mood of ['shy','bold','curious','playful']) {
      const [{frames,body}] = schedule('greet', games, source, mood);
      check(frames,body);
    }
  }
});

function check(frames,body) {
  assert.deepEqual([frames[0].x,frames[0].y,frames[0].scale], [0,0,1]);
  let previous = -1;
  for (const f of frames) {
    assert.ok(f.offset > previous && f.offset <= 1);
    previous = f.offset;
    assert.ok(f.scale > 0 && f.scale <= 1.5);
    const r = bounds(body,f);
    assert.ok(r.left >= 0 && r.right <= view.width && r.top >= 0 && r.bottom <= view.height);
  }
}

test('L14: opening footsteps differ at the same seat, preserving the diversion pivot', () => {
  const motions = ['runner', 'chess', 'atlas'].map(id => {
    const [{frames, body}] = schedule('tiptoe', guard, seat(id,496,114));
    check(frames,body);
    assert.ok(frames.some(f => f.offset === .42));
    return frames;
  });
  const [rush,hold,peek] = motions.map(m => m.find(f => f.offset === .29));
  assert.ok(rush.y < peek.y && peek.y < hold.y);
  assert.ok(Math.abs(hold.x) < Math.abs(rush.x));
});

test('the closing pose is a new starting point, not a reset to the grid', () => {
  for (const kind of ['tiptoe','swap','visit','hide','chase','explore']) {
    const target = ['swap','chase'].includes(kind) ? guard : lab;
    for (const { body,frames,end } of schedule(kind,target)) {
      check(frames,body);
      assert.ok(end.tilt !== 0 || end.x !== 0 || end.y !== 0);
      assert.equal(frames.at(-1).x,end.x);
      assert.equal(frames.at(-1).y,end.y);
    }
  }
});

test('swap takes two different lanes and finishes on opposite sides', () => {
  const [a,b] = schedule('swap',games,guard);
  for (const f of a.frames) {
    const g = b.frames.find(p => p.offset === f.offset);
    const l = bounds(a.body,f), r = bounds(b.body,g);
    assert.ok(l.right < r.left || l.left > r.right || l.top > r.bottom || l.bottom < r.top);
  }
  assert.ok(a.end.x > 445 && b.end.x < -445);
});

test('a phone tiptoe stays near the original target. A direct hit never repels a link', () => {
  const small = {width:390,height:844,mobile:true};
  const lead = seat('games',16,388,358);
  const [{frames}] = route({ lead,target:guard,kind:'visit' }, small,room,fixed);
  for (const f of frames) assert.ok(Math.abs(f.x) <= 36 && Math.abs(f.y) <= 32 && f.scale >= .85);
  const body=measure(games);
  assert.equal(sidestep(body,view,room,{x:520,y:180}),null);
  assert.ok(sidestep(body,view,room,{x:478,y:180}).x > 0);
});

test('two visible phone neighbors can pass without taking a card from off screen', () => {
  const phone = { width: 390, height: 844, mobile: true };
  const group = createPlaymates(fixed);
  const first = seat('guard', 16, 103, 358, 250);
  const second = seat('games', 16, 369, 358, 250);
  const third = seat('chaoshengli', 16, 635, 358, 250);
  group.suggest([{ lead: 'games', play: { kind:'swap', to:'guard', mood:'playful' } }]);
  const plan = group.choose([first, second], phone, 0);
  assert.equal(plan.kind, 'swap');
  assert.equal(group.choose([second, third], phone, 0).kind, 'visit');
  const [a,b] = route(plan, phone, room, fixed);
  assert.ok(a.end.y < -249 && b.end.y > 249 && a.end.scale >= .90);
  for (let i = 0; i < a.frames.length; ++i) {
    const l = bounds(a.body, a.frames[i]), r = bounds(b.body, b.frames[i]);
    assert.ok(l.left >= 0 && r.right <= phone.width);
    assert.ok(l.right < r.left || l.top > r.bottom || l.bottom < r.top);
  }
});

test('no free space means no landing on a protected control', () => {
  const blocked = { ...room,hard:[seat('',0,0,view.width,view.height).rect] };
  assert.equal(landing(measure(games),lab.rect,view,blocked,fixed),undefined);
});

test('L17: one traveler comes back to the seat they left, even after a swap or a drag', async () => {
  const { homeward } = await import('../assets/playground.mjs');
  for (const kind of ['visit','chase','hide','explore','tiptoe','greet']) {
    const lead = kind==='greet' ? seat('coffee',1200,10,120,36) : games;
    const moves = schedule(kind,guard,lead);
    assert.equal(moves.length,1);
    const move = moves[0];
    const previous = {x:-468,y:0,tilt:-1,scale:.96};
    if (kind!=='greet') move.body.start = previous;
    const back = homeward(move,view);
    const pose = ({x,y,tilt,scale}) => ({x,y,tilt,scale});
    assert.deepEqual(pose(back[0]),move.end);
    assert.deepEqual(pose(back.at(-1)),move.body.start);
    assert.ok(back[1].offset>0 && back.at(-1).offset===1);
    for(const [i,f] of back.entries()) {
      assert.ok(!i || f.offset > back[i-1].offset);
      assert.ok(f.scale>0);
    }
  }
});

test('L17: only swaps keep a different seat. Both entrances stay at normal size',async () => {
  const { homeward } = await import('../assets/playground.mjs');
  for(const m of schedule('swap',games,guard)){
    assert.equal(homeward(m,view),null);
    assert.equal(m.end.scale,1);
    assert.equal(m.end.tilt,0);
    assert.equal(Math.abs(m.end.x),468);
    assert.equal(m.end.y,0);
  }
  assert.equal(homeward(schedule('greet',games,seat('logo',24,8,32,32))[0],view),null);
});

test('L10: in a narrow column the same partners can play in place without faking a completed trip', () => {
  for (const [kind, short] of [['chase','dash'], ['hide','peek'], ['visit','wave']]) {
    const group = createPlaymates(() => .3);
    const up = seat('guard', 16, 106, 358, 250), down = seat('games', 29, 361, 338, 248);
    const phone = { ...view, width: 390, height: 844, mobile: true };
    group.suggest([{ lead: 'games', play: { kind, to: 'guard', mood: 'playful' } }], 0);
    const plan = group.choose([up, down], phone, 1800);
    assert.deepEqual([plan.lead.id,plan.target.id,plan.source,plan.short], ['games','guard','minimax',short]);
    group.deferred(plan, 3200);
    assert.deepEqual(group.history(['guard','games'], 4200), { energy: [4,4], recent: [] });
    assert.equal(group.choose([up,down], phone, 26000).short, undefined);
    const still = kind === 'hide' ? [games,seat('guard', 28, 392)] : [games,guard];
    const next = group.choose(still, view, 28000);
    assert.equal(next.source, 'minimax');
    assert.equal(next.kind, kind);
    assert.equal(next.short, undefined);
  }
});
test('L10: a half-visible or faraway friend cannot be dragged into a phone chase', () => {
  const group = createPlaymates(() => .3);
  const phone = { ...view, width: 390, height: 670, mobile: true };
  group.suggest([{ lead: 'games', play: { kind: 'chase', to: 'guard', mood: 'bold' } }]);
  for (const y of [435, 635, 78]) {
    const plan = group.choose([seat('games', 16, 140, 358, 250),seat('guard', 16, y, 358, 250)], phone, 700);
    assert.equal(plan?.short, undefined);
  }
});

test('L10: an unreachable return visit does not drown out a feasible phone exchange', () => {
  const group = createPlaymates(() => .3);
  const a = seat('guard',16,106,358,250), b = seat('games',29,361,338,248);
  const phone = { ...view, width: 390, height: 844, mobile: true };
  group.suggest([{ lead: b.id, play: { kind: 'chase', to: a.id, mood: 'bold' } }], 0);
  group.meet(a, b, [a,b], 14900, { kind: 'scene' });
  assert.equal(group.choose([a,b], phone, 16600).short, 'dash');
});

test('L10: affordable choices use current visible neighbors and never send geometry to the director', () => {
  const group = createPlaymates();
  const up = seat('guard',16,106,358,250), down = seat('games',29,361,338,248);
  const phone = { ...view, width:390, height:844, mobile:true };
  const choices = group.options(['guard','games','cslab'], [up,down], phone, 0, []);
  assert.deepEqual(choices[2], []);
  assert.deepEqual(choices[1], [['visit','guard'], ['swap','guard'], ['chase','guard'], ['hide','guard']]);
  assert.equal(JSON.stringify(choices).includes('358'), false);
  group.remember({ lead: down, target: up, kind: 'visit' }, false, 100);
  assert.deepEqual(group.options(['games'], [up,down], phone, 200, []), [[]]);
});

test('L10: a leaning desktop racer responds to its intended neighbor without a risky seat exchange', () => {
  const group = createPlaymates(() => .3);
  const tilted = seat('games',478.7,106.6,415.4,253.5);
  group.suggest([{ lead: 'games', play: { kind: 'chase', to: 'guard', mood: 'bold' } }]);
  const plan = group.choose([guard,tilted,lab], view, 12000);
  assert.deepEqual([plan.kind,plan.target.id,plan.short,plan.source], ['chase','guard','dash','minimax']);
  assert.equal(group.choose([guard,games], view, 12000).short, undefined);
  assert.equal(group.choose([tilted,lab], view, 12000).source, 'local');
});
