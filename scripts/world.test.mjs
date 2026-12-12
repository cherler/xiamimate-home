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
