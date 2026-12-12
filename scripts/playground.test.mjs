import assert from 'node:assert/strict';
import test from 'node:test';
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
  assert.equal(group.choose([guard, games, lab], view, 10100).kind, 'swap');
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

test('the visitor needs a visible landmark, and the whole route stays clear of the header', () => {
  const group = createPlaymates(() => .5);
  const coffee = { id: 'coffee', node: {}, shelf: 1321, rect: seat('coffee', 1289, 9, 123, 34).rect };
  group.suggest([{ lead: 'games', play: { kind: 'explore', to: 'coffee', mood: 'playful' } }]);
  assert.equal(group.choose([games], view, 0, []), null);
  assert.equal(group.choose([games], { ...view, mobile: true }, 0, [coffee]), null);
  const plan = group.choose([games], view, 0, [coffee]);
  assert.equal(plan.source, 'minimax');
  assert.equal(plan.target, coffee);
  for (const mood of ['shy', 'bold', 'curious', 'playful']) {
    const [{ frames }] = route({ ...plan, mood }, view);
    for (const [i, f] of frames.entries()) {
      if (i) assert.ok(f.offset > frames[i - 1].offset);
      const half = f.scale * (games.rect.height + games.rect.width * Math.abs(f.tilt) * Math.PI / 180) / 2;
      assert.ok(240 + f.y - half > coffee.rect.bottom);
    }
  }
});

test('all excursions leave the grid intact and come back from finite, in-bounds waypoints', () => {
  for (const kind of ['swap', 'visit', 'hide', 'chase']) {
    const target = ['swap', 'chase'].includes(kind) ? guard : lab;
    for (const { actor: { rect }, frames } of route({ lead: games, target, kind }, view)) {
      for (const f of [frames[0], frames.at(-1)]) assert.deepEqual([f.x, f.y, f.scale, f.tilt], [0, 0, 1, 0]);
      let prev = -1;
      for (const f of frames) {
        assert.ok(f.offset > prev && f.offset <= 1);
        prev = f.offset;
        assert.ok(f.scale > 0 && f.scale <= 1);
        const angle = Math.abs(f.tilt) * Math.PI / 180;
        for (const [pos, size, other, distance, bound] of [
          [rect.left, rect.width, rect.height, f.x, view.width], [rect.top, rect.height, rect.width, f.y, view.height],
        ]) {
          const center = pos + size / 2 + distance, half = (size + other * angle) * f.scale / 2;
          assert.ok(center >= half && center + half <= bound, kind + ' at ' + f.offset);
        }
      }
    }
  }
});

test('swap separates crossing lanes and rests exactly on the other seat in both directions', () => {
  const [a, b] = route({ lead: guard, target: games, kind: 'swap' }, view);
  for (const f of a.frames) {
    const g = b.frames.find(p => p.offset === f.offset);
    assert.ok(Math.abs(468 + g.x - f.x) >= 448 * f.scale || Math.abs(f.y - g.y) >= 252 * f.scale);
    if (f.offset === .485 || f.offset === .645) {
      assert.deepEqual([f.x, g.x, f.y, g.y, f.scale, g.scale], [468, -468, 0, 0, 1, 1]);
    }
  }
});

test('a phone visit stays close to the original button and preserves full-size copy', () => {
  const [{ frames }] = route({ lead: seat('games', 16, 388, 358), target: guard, kind: 'visit' },
    { width: 390, height: 844, mobile: true });
  for (const f of frames) assert.ok(Math.abs(f.x) <= 12 && Math.abs(f.y) <= 32 && f.scale >= .85);
});
