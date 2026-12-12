import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createDirector } from './server.mjs';
import { readScore, readStage } from '../assets/card-score.mjs';

const stage = { cast: ['guard', 'games'], axis: 'row', recent: [] };
const sample = stage.cast.map((lead, i) => ({
  lead, partner: stage.cast[1 - i], intent: '招呼', ms: 2200, rest: 9, line: '来啦',
  beats: [[22, 1, -1, 2, 0, 0, 0], [66, 1, 0, 1, 2, -1, 0]],
}));
test('only known neighboring actors and bounded numeric motion reach playback', () => {
  assert.deepEqual(readScore({ scenes: sample }, stage.cast), sample);
  assert.equal(readStage({ ...stage, cast: ['games', 'guard'] }), null);
  assert.equal(readStage({ ...stage, recent: [{ lead: 'guard', intent: '自由输入' }] }), null);
  assert.equal(readScore({ scenes: [sample[0], sample[0]] }, stage.cast), null);
  assert.equal(readScore({ scenes: [{ ...sample[0], partner: 'atlas' }, sample[1]] }, stage.cast), null);
  assert.equal(readScore({ scenes: [{ ...sample[0], beats: [[70, 0, 2, 1, 2, 0, 0], [12, 1, 2, 3, 0, 2, 1]] }, sample[1]] }, stage.cast), null);
  const score = readScore({ scenes: [{ ...sample[0], line: '<b>hi</b>', beats: [[22, 100, 0, 0, 0, 0, 0], sample[0].beats[1]] }, sample[1]] }, stage.cast);
  assert.equal(score[0].line, '');
  assert.equal(score[0].beats[0][1], 3);
});

test('one upstream reservation for concurrent visitors; reuse, renew with history, and enforce budget after restart', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'xiami-director-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let at = Date.UTC(2026, 11, 12, 12), calls = 0, release;
  const gate = new Promise(resolve => { release = resolve; });
  const generate = async input => {
    calls++;
    await gate;
    return sample.map(scene => ({ ...scene, intent: input.recent.length ? '倾听' : '招呼' }));
  };
  const options = { file: join(dir, 'state.json'), limit: 2, now: () => at, generate, key: 'test' };
  async function open() {
    const server = createDirector(options);
    server.listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { server.closeAllConnections(); server.close(); });
    return 'http://127.0.0.1:' + server.address().port + '/api/home/cards/';
  }
  let base = await open();
  const send = (payload, origin = 'https://xiamimate.com') => fetch(base + 'plan', {
    method: 'POST', headers: { Origin: origin, 'Content-Type': 'application/json' }, body: JSON.stringify(payload),
  });
  assert.equal((await send(stage, 'https://other.example')).status, 403);
  assert.equal((await send({ ...stage, cast: ['unknown'] })).status, 400);
  const one = send(stage), two = send(stage);
  while (calls === 0) await new Promise(resolve => setTimeout(resolve, 3));
  release();
  const [a, b] = await Promise.all([one, two].map(async r => (await r).json()));
  assert.equal(calls, 1);
  assert.equal(a.id, b.id);
  assert.ok([a.delivery, b.delivery].includes('generated'));
  const recent = [{ lead: 'guard', plan: a.id }];
  assert.equal((await (await send({ ...stage, recent })).json()).delivery, 'reused');
  at += 65000;
  const next = await (await send({ ...stage, recent })).json();
  assert.notEqual(next.id, a.id);
  assert.equal(next.scenes[0].intent, '倾听');
  base = await open();
  assert.equal((await (await send(stage)).json()).delivery, 'cached');
  assert.equal((await send({ ...stage, axis: 'column' })).status, 429);
  assert.equal(calls, 2);
});

test('a cold score may be repaired once and each actual provider call consumes budget', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'xiami-repair-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const repairs = [];
  const service = createDirector({
    file: join(dir, 'state.json'), key: 'test', limit: 2,
    generate: async (input, _, options) => {
      assert.deepEqual(input.recent, []); // Unknown plan IDs supply no model history.
      repairs.push(options.repair);
      if (!options.repair) throw new Error('upstream_score_neighbor');
      return sample;
    },
  }).listen(0, '127.0.0.1');
  await once(service, 'listening');
  t.after(() => { service.closeAllConnections(); service.close(); });
  const base = 'http://127.0.0.1:' + service.address().port + '/api/home/cards/';
  const res = await fetch(base + 'plan', { method: 'POST', headers: { Origin: 'https://xiamimate.com', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...stage, recent: [{ lead: 'guard', plan: '000000000000', intent: '伪造台词' }] }) });
  assert.equal(res.status, 200);
  assert.deepEqual(repairs, [undefined, 'score_neighbor']);
  assert.equal((await (await fetch(base + 'status')).json()).remaining, 0);
});
