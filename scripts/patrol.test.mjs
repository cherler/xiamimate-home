import assert from 'node:assert/strict';
import test from 'node:test';
import { bounds } from '../assets/roam.mjs';
import { route } from '../assets/playground.mjs';
import { spine } from '../assets/patrol.mjs';

function rect(left, top, width, height) {
  return { left, top, width, height, right: left + width, bottom: top + height };
}

function flight(id, width, height, mood = 'curious') {
  const mobile = width < 768;
  const size = mobile ? 30 : 36;
  const lead = { id, rect: rect(mobile ? 10 : 28, id === 'logo' ? 8 : height - 52, size, size) };
  const target = { rect: rect(16, id === 'logo' ? 106 : height - 326, Math.min(448, width - 32), 250) };
  return route({ kind: 'greet', lead, target, mood }, { width, height, mobile })[0];
}

test('the head carries the link across the screen and curls back into the same mark', () => {
  for (const [w,h] of [[320,568], [390,844], [900,480], [1440,965], [1920,1080]]) {
    for (const id of ['logo', 'footer']) {
      const { kind, at, frames, body } = flight(id,w,h);
      assert.equal(kind, 'patrol');
      assert.deepEqual(at(0).x, at(1).x);
      assert.deepEqual(at(0).y, at(1).y);
      assert.equal(at(0).alpha + at(1).alpha, 0);
      assert.ok(at(.415).look > .99);
      assert.ok(at(.695).x - at(0).x > w * .43);
      for (const f of frames) {
        const box = bounds(body, f);
        assert.ok(box.left >= 0 && box.top >= 0 && box.right <= w && box.bottom <= h);
        const head = at(f.offset);
        assert.ok(Math.abs(box.left + box.width / 2 - head.x) < .01);
        assert.ok(Math.abs(box.top + box.height / 2 - head.y) < .01);
      }
    }
  }
});

test('the shrimp unfolds, turns, and swims without stretching individual links', () => {
  const { at } = flight('logo', 1440, 965, 'bold');
  assert.equal(at(.08).horns, 0);
  assert.equal(at(.31).horns, 1);
  assert.ok(Math.cos(at(.31).heading(.31)) > .9);
  assert.ok(Math.cos(at(.8).heading(.8)) < -.9);
  const distance = (a,b) => Math.hypot(a.x - b.x, a.y - b.y);
  const reach = t => distance(spine(at(t), t * 7).at(-1), { x:0, y:0 }) * at(t).scale;
  assert.ok(reach(.31) > 4 * reach(.06));
  for (let i = 0; i <= 100; i++) {
    const pose = at(i / 100);
    const points = spine(pose, i * .07);
    for (let j = 1; j < points.length; j++) {
      assert.ok(Math.abs(distance(points[j], points[j-1]) - distance(points[0], points[1])) < .001);
      assert.ok(Math.hypot(points[j].x, points[j].y) * pose.scale < 222);
    }
  }
});
