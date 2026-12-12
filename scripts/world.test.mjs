import test from 'node:test';
import assert from 'node:assert/strict';
import { nearest, gaze } from '../assets/perception.mjs';

const screen = { width: 1440, height: 790 };
function actor(id, x, y, w = 404, h = 250) {
  return { id, rect: { left: x - w/2, right: x + w/2, top: y - h/2, bottom: y + h/2, width: w, height: h } };
}
const guard = actor('guard', 245, 235);
const games = actor('games', 720, 235);
const stall = actor('chaoshengli', 1195, 235);
const group = [guard, games, stall];

test('L5: a dropped object addresses the neighbor at its real position, including after a swap', () => {
  const cup = actor('coffee', 1295, 285, 120, 32);
  assert.equal(nearest(cup, group, screen), stall);
  assert.equal(nearest(cup, [actor('guard', 1195, 235), actor('chaoshengli', 245, 235)], screen).id, 'guard');
  assert.equal(nearest(cup, group.slice(0, 2), screen), null);
  assert.equal(nearest(cup, [actor('games', 1480, 285)], screen), null);
  assert.equal(nearest(games, [games], screen), null);
  assert.ok(gaze(stall.rect, cup.rect).x > 0);
  assert.ok(gaze(cup.rect, stall.rect).x < 0);
  assert.ok(gaze(games.rect, actor('atlas',720,520).rect).y > 0);
});

import { createPlaymates } from '../assets/playmates.mjs';
const stage = { ...screen, top: 98, bottom: 920, mobile: false };
const cup = { ...actor('coffee', 1320, 28, 100, 34), node: {} };

test('L6: a pending invitation survives a missing partner and a new score, then expires', () => {
  const world = createPlaymates(() => .1);
  const wish = { lead: 'games', play: { kind: 'visit', to: 'chaoshengli', mood: 'curious' } };
  world.suggest([wish], 100);
  assert.equal(world.choose([games, guard], stage, 120).source, 'local');
  world.suggest([{ lead: 'games', play: { ...wish.play, to: 'guard' } }], 4500);
  const plan = world.choose(group, stage, 9100);
  assert.equal(plan.target, stall);
  assert.equal(plan.source, 'minimax');
  assert.equal(world.choose(group, stage, 90000).source, 'local');
});

test('L6: being caught changes the next choice, a coffee restores energy and courage', () => {
  const world = createPlaymates(() => .2);
  const trip = { lead: games, target: stall, kind: 'visit' };
  world.remember(trip, false, 100);
  assert.equal(world.mind('games', 200).mood, 'shy');
  assert.notEqual(world.choose(group, stage, 200).lead, games);
  assert.equal(world.invite(group, stage, 200, [cup]).target, games);
  world.receive(cup, games, 350);
  assert.equal(world.mind('games', 360).mood, 'playful');
  assert.equal(world.mind('games', 360).energy, 4);
  assert.equal(world.history(['games'], 360).recent.length, 1);
  assert.equal(world.mind('games', 70000).mood, null);
});

test('L6: a blocked route does not satisfy the wish or claim success', () => {
  const world = createPlaymates(() => .1);
  world.suggest([{ lead: 'games', play: { kind: 'visit', to: 'chaoshengli', mood: 'bold' } }]);
  const plan = world.choose(group, stage, 800);
  world.deferred(plan, 1100);
  assert.deepEqual(world.history(['games'], 1200), { recent: [], energy: [4] });
  assert.equal(world.choose(group, stage, 1200).source, 'local');
  assert.equal(world.choose(group, stage, 14000).source, 'minimax');
});

import { arrived } from '../assets/playground.mjs';
import { measure } from '../assets/roam.mjs';
test('L6: a tiny step or a vacant seat far away cannot count as delivering a drink', () => {
  const trip = { kind: 'greet', lead: cup, target: guard };
  const move = { kind: 'greet', body: measure(cup), end: { x: -1040, y: 230, tilt: 0, scale: 1 } };
  assert.equal(arrived(trip, move), true);
  assert.equal(arrived(trip, { ...move, kind: 'tiptoe' }), false);
  assert.equal(arrived(trip, { ...move, end: { ...move.end, x: -200 } }), false);
});
