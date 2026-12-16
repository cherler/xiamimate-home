import test from 'node:test';
import assert from 'node:assert/strict';
import { bodyFrames, fanFrames, interpret, openingScore, showLook } from '../assets/card-acting.mjs';

test('L17: an idle solo can glance toward a neighbor on either side', () => {
  const solo = direction => openingScore(['cards'],false,null,direction).tracks[0];
  assert.notDeepEqual(solo(-1).looks,solo(1).looks);
});
import { cardIds } from '../director/roster.mjs';
import { character } from '../assets/characters.mjs';

test('L15: the owl feints, follows its partner and deals on the model beat', () => {
  const cue = {lead:'cards', partner:'chess', beats:[[32,2,-1,2,0,0,0],[82,0,0,0,2,1,1]]};
  const left = interpret(cue,'cards',false,-1);
  const right = interpret(cue,'cards',false,1);
  assert.equal(left.accent,.32);
  assert.ok(left.poses[1][3] * left.poses[2][3] < 0);
  assert.equal(left.poses[1][3], -right.poses[1][3]);
  assert.ok(interpret(cue,'chess',false,1).accent > right.accent);
  const at = t => fanFrames(1,t).find(f => f['--spread'] === '1').offset;
  assert.ok(at(.32) < at(.68));
});

test('L15: hesitation holds back the offer and a refusal closes it early', () => {
  for (const side of [-1, 1]) for (const t of [.01,.52,.99]) {
    const played = ['accept','relent','decline'].map(reply => fanFrames(side,t,reply));
    for (const frames of played) {
      assert.equal(frames[0].opacity,0);
      assert.equal(frames.at(-1).opacity,0);
      assert.ok(frames.every(({offset},i) => offset >= 0 && offset <= 1 && (!i || offset > frames[i-1].offset)));
    }
    const when = frames => frames.find(f => f['--spread'] === '1')?.offset;
    assert.ok(when(played[0]) < when(played[1]));
    assert.equal(when(played[2]),undefined);
    const closed = frames => frames.find((f,i) => i > 0 && frames[i-1].opacity && !f.opacity).offset;
    assert.ok(closed(played[2]) < closed(played[0]));
  }
});

const trio = ['guard', 'games', 'chaoshengli'];

test('L14: a runner springs off the ground while a strategist pauses to place a piece', () => {
  assert.equal(character('runner').trait, 'skater');
  assert.equal(character('chess').trait, 'strategist');
  const poses = lead => interpret({ lead, beats: [[42,2,0,2,0,0,0],[82,0,0,0,0,0,0]] }, lead, false, 1).poses;
  assert.ok(poses('runner')[1][2] > 0 && poses('runner')[2][2] < -5);
  assert.equal(poses('chess')[2][3], 0);
  assert.ok(poses('chess')[1][0] > poses('runner')[1][0]);
});

test('an opening without the playground module covers exactly the visible seats', () => {
  for (const ids of [['runner','cards','chess'], ['runner','cards'], ['runner','atlas','chess'], ['runner','atlas'], ['runner'], ['runner','chess','guard'], ['new-card','atlas']]) {
    for (const column of [false, true]) {
      const { tracks, duration } = openingScore(ids, column);
      assert.ok(duration > 0 && duration < 3000);
      assert.deepEqual(tracks.map(t => t.id).sort(), [...ids].sort());
      for (const { poses } of tracks) {
        const frames = bodyFrames(poses, { width: 305, height: 270 }, 16, column);
        assert.ok(frames.every((frame,i) => !i || frame.offset > frames[i-1].offset));
        assert.ok(frames.some(frame => frame.translate !== '0px 0px'));
        assert.equal(frames.at(-1).translate, '0px 0px');
      }
    }
  }
});
const cue = (partner, ms, force) => ({ partner, ms, beats: [[20, force, 1, force], [78, 0, 0, 0]] });

test('the cast gives one impulse distinct interpretations, with a delayed reply', () => {
  const beats = [[20, 1, 0, 1, 1, 0, 1], [59, 2, -1, 2, 2, -1, 2], [86, 1, 0, 0, 1, 0, 0]];
  const moves = new Set();
  for (const id of cardIds) {
    const lead = interpret({ lead: id, beats }, id, false, 1);
    const answer = interpret({ lead: 'neighbor', partner: id, beats }, id, false, 1);
    assert.ok(answer.appear > lead.appear && answer.accent > lead.accent);
    moves.add(JSON.stringify(lead.poses));
  }
  assert.equal(moves.size, cardIds.length);
});

test('valid edge beats keep body and expression keyframes finite and ordered', () => {
  function check(frames) {
    let last = 0;
    for (const frame of frames) {
      assert.ok(frame.offset >= last && frame.offset <= 1);
      assert.doesNotMatch(JSON.stringify(frame), /NaN|undefined|Infinity/);
      last = frame.offset;
    }
  }
  const face = { querySelector: () => ({ children: [{}, {}] }) };
  for (const id of cardIds) for (const peak of [1, 99]) for (const vertical of [false, true]) {
    const beats = [1, 99].map(t => t === peak ? [t, -3, 3, 3, 3, -3, -3] : [t, 0, 0, 0, 0, 0, 0]);
    for (const lead of [id, 'neighbor']) {
      const track = interpret({ lead, beats }, id, vertical, -1);
      check(bodyFrames(track.poses, { width: 288, height: 280 }, 16, vertical));
      showLook(face, track, vertical, (_, frames) => check(frames));
    }
  }
});

test('opening is short, readable in order and responsive to MiniMax direction and tempo', () => {
  const { tracks: [racer, soup, guard], duration } = openingScore(trio, false);
  assert.ok(duration < 3000);
  assert.ok(racer.accent < soup.accent && soup.accent < guard.accent);
  assert.ok(racer.poses[1][2] > 0 && racer.poses[2][2] < 0);
  assert.ok(soup.poses[2][3] * soup.poses[3][3] < 0);
  const left = openingScore(trio, false, cue('guard', 1500, 1));
  const right = openingScore(trio, false, cue('chaoshengli', 3400, 3));
  assert.ok(left.tracks[0].poses[2][1] < 0 && right.tracks[0].poses[2][1] > 0);
  assert.ok(left.duration < right.duration && right.duration < 3000);
  const up = openingScore(trio.slice(0, 2), true);
  assert.deepEqual(up.tracks.map(t => t.id), ['games', 'guard']);
  assert.ok(up.tracks[0].poses[2][2] < 0);
});

test('every visible subset returns home and leaves a gutter on narrow and wide screens', () => {
  for (const ids of [trio, trio.slice(0, 2), trio.slice(1), ['games'], ['guard']]) {
    for (const [width, height, gap, vertical] of [[288, 296, 16, true], [720, 235, 16, true], [342, 300, 20, false], [480, 278, 20, false]]) {
      for (const signal of [undefined, cue('guard', 1500, 3), cue('chaoshengli', 3400, 3)]) {
        const { tracks } = openingScore(ids, vertical, signal);
        assert.deepEqual(tracks.map(t => t.id).sort(), [...ids].sort());
        for (const { poses } of tracks) {
          const frames = bodyFrames(poses, { width, height }, gap, vertical);
          assert.equal(frames[0].offset, 0);
          assert.equal(frames.at(-1).offset, 1);
          assert.equal(frames.at(-1).translate, '0px 0px');
          assert.equal(frames.at(-1).rotate, '0deg');
          assert.equal(frames.at(-1).scale, '1 1');
          for (const [i, f] of frames.entries()) {
            assert.ok(!i || frames[i - 1].offset < f.offset);
            const [x, y] = f.translate.split(' ').map(parseFloat);
            const [sx, sy] = f.scale.split(' ').map(Number);
            const r = Math.abs(parseFloat(f.rotate)) * Math.PI / 180;
            assert.ok(sx > .85 && sy > .85);
            assert.ok(Math.abs(x) + (height * r + width * (sx - 1)) / 2 < (vertical ? gap : gap / 2));
            assert.ok(Math.abs(y) + (width * r + height * (sy - 1)) / 2 < (vertical ? gap / 2 : gap));
          }
        }
      }
    }
  }
});

test('L10: a cue changes anticipation and focus while retaining the score and personality', () => {
  const lead = 'newcomer', beats = [[16, 1, 0, 1, 1, 0, 1], [64, 2, -1, 2, 2, -1, 2]];
  const act = (intent, gesture) => interpret({ lead, beats, intent, gesture }, lead, false, 1);
  assert.notDeepEqual(act('试探超车').poses, act('提前挡风').poses);
  assert.notDeepEqual(act('偷听回音').looks, act('压低蓄力').looks);
  assert.deepEqual(act('试探超车', 'shield'), act('提前挡风'));
  assert.deepEqual(act('平常'), act(undefined));
  for (const gesture of ['dash', 'shield', 'peek', 'balance', 'listen', 'echo']) {
    const track = act('平常', gesture);
    assert.ok(track.poses.some(p => p[0] === .64));
    assert.notDeepEqual(track, act());
    assert.equal(track.id, lead);
  }
});

test('L18: ordinary beats settle before the eyes do, a late beat still lands on time', () => {
  const act=(lead,t)=>interpret({lead,partner:'chess',beats:[[21,1,1,1,1,1,1],[t,2,1,1,2,1,1]]}, lead,false,-1);
  const a=act('runner',65), b=act('chaoshengli',65);
  for(const track of [a,b]) {
    assert.ok(track.poses.at(-2).length===1 && track.poses.at(-2)[0]<track.looks.at(-1)[0]);
    assert.equal(track.poses.at(-1)[0],1);
  }
  assert.notDeepEqual(a.looks.at(-1),b.looks.at(-1));
  const late=act('chess',99);
  assert.equal(late.poses.at(-2)[0],.99);
});
