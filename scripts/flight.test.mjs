import test from 'node:test';
import assert from 'node:assert/strict';
import { arc } from '../assets/flight.mjs';

test('the paper follows its curve, returns from the exact catch, and never spins across the angle seam', () => {
  const view = { width: 1440, height: 880 };
  const a = { x: 810, y: 144 }, b = { x: 350, y: 140 };
  const first = arc(a, b, view, 'throw');
  const back = arc(first.at(-1), a, view, 'return');
  assert.ok(Math.min(...first.map(f => f.y)) < 110);
  assert.deepEqual(first.at(-1), { ...back[0], offset: 1 });
  assert.equal(back.at(-1).x, a.x);
  assert.equal(back.at(-1).y, a.y);
  const middle = first[Math.floor(first.length / 2)];
  assert.ok(Math.cos(middle.angle) < -.8);
  for (const frames of [first, back]) {
    for (let i=1; i<frames.length; i++) {
      assert.ok(frames[i].offset > frames[i-1].offset);
      assert.ok(Math.abs(frames[i].angle - frames[i-1].angle) < Math.PI);
    }
  }
});

test('on a phone the plane banks sideways. Hearts stay upright, including on the return trip', () => {
  const view = { width: 320, height: 650, mobile: true };
  const a = { x: 218, y: 55 }, b = { x: 220, y: 582 };
  for (const beat of ['throw','return','share','thanks']) {
    const frames = arc(b, a, view, beat);
    assert.ok(Math.max(...frames.map(f => f.x)) > 245);
    for (const f of frames) {
      assert.ok(f.y > 22 && f.y < view.height - 22 && f.x > 22 && f.x < view.width - 22);
      if (['share','thanks'].includes(beat)) assert.ok(Math.abs(f.angle) < .35);
    }
  }
});

test('the first toss clears the category buttons, even with a tilted sender', () => {
  const view = { width: 1440, height: 950, top: 114 };
  const points = arc({ x: 815, y: 149 }, { x: 345, y: 164 }, view, 'throw');
  for (const p of points) assert.ok(p.y - p.scale * 23 >= 102);
});
