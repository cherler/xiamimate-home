import assert from 'node:assert/strict';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { createDirector } from './server.mjs';
import { readScore, readStage } from './roster.mjs';

const stage = { cast: ['guard', 'games'], axis: 'row', recent: [] };
const sample = stage.cast.map((lead, i) => ({
  lead, partner: stage.cast[1 - i], intent: '招呼', ms: 2200, rest: 9, line: '来啦',
  beats: [[22, 1, -1, 2, 0, 0, 0], [66, 1, 0, 1, 2, -1, 0]],
}));
test('only known destinations, partners and coarse memories cross the director boundary', () => {
  const play = { kind: 'hide', to: 'atlas', mood: 'shy' };
  const score = wish => readScore({ scenes: [{ ...sample[0], play: wish }, sample[1]] }, stage.cast)[0];
  assert.deepEqual(score({ ...play, url: 'ignored', x: 234 }).play, play);
  assert.equal(score({ ...play, to: 'guard' }).play, undefined);
  assert.equal(score({ ...play, to: 'coffee' }).play, undefined);
  assert.equal(score({ ...play, kind: 'explore', to: 'coffee' }).play.to, 'coffee');
  assert.equal(score({ ...play, kind: 'navigate' }).play, undefined);
  const event = { lead: 'atlas', kind: 'visit', to: 'guard', result: 'caught' };
  const read = (energy, recent) => readStage({ ...stage, recess: { energy, recent } });
  assert.deepEqual(read([2, 4], [{ ...event, href: 'ignored' }]).recess, { energy: [2, 4], recent: [event] });
  assert.equal(read([2, 5], []), null);
  assert.equal(read([2], []), null);
  assert.equal(read([2, 4], [event, event, event, event]), null);
  assert.equal(read([2, 4], [{ ...event, result: 'arbitrary' }]), null);
  assert.equal(read([2, 4], [{ ...event, to: 'url' }]), null);
});

test('reverse invitations only carry a known visitor and a mood, independent of card wishes', () => {
  const read = guest => readScore({ scenes: [{ ...sample[0], guest }, sample[1]] }, stage.cast)[0];
  const guest = { from: 'coffee', mood: 'shy' };
  assert.deepEqual(read({ ...guest, href: 'ignored', to: 'games' }).guest, guest);
  assert.equal(read({ ...guest, from: 'guard' }).guest, undefined);
  assert.equal(read({ ...guest, mood: 'open' }).guest, undefined);
  const event = { lead: 'logo', kind: 'greet', to: 'games', result: 'done' };
  const take = (e, guests = true) => readStage({ ...stage, recess: { energy: [2, 4], recent: [e], guests } });
  assert.deepEqual(take(event).recess.recent, [event]);
  assert.equal(take({ ...event, to: 'blog' }), null);
  assert.equal(take({ ...event, lead: 'atlas' }), null);
  assert.equal(take(event, false), null);
});

test('old and new plans have separate caches, but moods and memories share a generation budget', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'xiami-play-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const service = createDirector({ file: join(dir, 'state.json'), key: 'test', limit: 3,
    generate: async ({ recess }) => recess ? sample.map(s => ({ ...s, play: { kind: 'explore', to: 'logo', mood: 'bold' },
      guest: recess.guests ? { from: 'coffee', mood: 'shy' } : undefined })) : sample,
  }).listen(0, '127.0.0.1');
  await once(service, 'listening');
  t.after(() => { service.closeAllConnections(); service.close(); });
  const send = async recess => (await fetch('http://127.0.0.1:' + service.address().port + '/api/home/cards/plan', {
    method: 'POST', headers: { Origin: 'https://xiamimate.com', 'Content-Type': 'application/json' },
    body: JSON.stringify({ ...stage, recess }),
  })).json();
  assert.equal((await send()).scenes[0].play, undefined);
  assert.equal((await send({ energy: [4, 4], recent: [] })).scenes[0].play.to, 'logo');
  assert.equal((await send({ energy: [1, 3], recent: [] })).delivery, 'cached');
  assert.equal((await send({ energy: [4, 4], recent: [], guests: true })).scenes[0].guest.from, 'coffee');
  assert.equal((await send({ energy: [1, 2], recent: [], guests: true })).delivery, 'cached');
  assert.equal((await send({ energy: [1, 3], recent: [] })).scenes[0].guest, undefined);
  assert.equal((await send()).delivery, 'cached');
});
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

test('unlimited homepage keeps usage accounting across 49 generations, a restart and a new day', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'xiami-home-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  let at = Date.UTC(2026, 11, 12, 5), calls = 0;
  const options = { file: join(dir, 'state.json'), key: 'test', now: () => at,
    limit: 'unlimited', generate: async () => {
      calls++;
      return sample.map(s => ({ ...s, intent: '倾听' }));
    } };
  const open = async () => {
    const server = createDirector(options).listen(0, '127.0.0.1');
    await once(server, 'listening');
    t.after(() => { server.closeAllConnections(); server.close(); });
    return 'http://127.0.0.1:' + server.address().port + '/api/home/cards/';
  };
  let url = await open();
  let recent = [];
  for (let i = 0; i < 49; i++) {
    if (i === 48) url = await open();
    const reply = await fetch(url + 'plan', { method: 'POST',
      headers: { Origin: 'https://xiamimate.com', 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...stage, recent }) });
    const data = await reply.json();
    assert.equal(data.delivery, 'generated');
    recent = [{ lead: 'guard', plan: data.id }];
    at += 61000;
  }
  const status = async () => (await fetch(url + 'status')).json();
  const summary = await status();
  assert.equal(calls, 49);
  assert.equal(summary.unlimited, true);
  assert.equal(summary.dailyLimit, null);
  assert.equal(summary.remaining, null);
  assert.equal(summary.usedToday, 49);
  at += 86400000;
  assert.equal((await status()).usedToday, 0);
  assert.throws(() => createDirector({ ...options, limit: -1 }));
});

const execution = {
  mode: 'compact', options: [[['visit','games']], [['chase','guard'],['swap','guard']]],
  visitors: ['logo','coffee'],
  outcomes: [
    { lead: 'games', kind: 'scene', to: 'guard', result: 'done' },
    { lead: 'games', kind: 'chase', to: 'guard', result: 'adapted', reason: 'dash' },
    { lead: 'coffee', kind: 'greet', to: 'games', result: 'redirected', actual: 'guard' },
  ],
};
const withExecution = options => ({ ...stage, recess: { energy: [3,4], guests: true, recent: [], execution: options } });

test('L17: a relaxed batch holds alternatives, without obliging every neighbor to lead or bring props', async () => {
  const { messagesFor } = await import('./minimax.mjs');
  const { readScore } = await import('../assets/card-score.mjs');
  const input = readStage(withExecution({ ...execution, relaxed:true, props:true, paper:stage.cast }));
  assert.equal(input.recess.execution.relaxed, true);
  assert.equal(readStage(withExecution({ ...execution, relaxed:'yes' })).recess.execution.relaxed, undefined);
  for (const repair of ['', 'score_count']) {
    const prompts = messagesFor(input, repair).map(m=>m.content).join(' ');
    assert.doesNotMatch(prompts, /恰好一次|恰好主动一次|每幕写 prop|每位发起者|两人各写|每幕再加|必须写 play/);
    assert.match(prompts, /只选一/);
  }
  const all = [...stage.cast,'cards'];
  const read = scenes => readScore({scenes},all,all,undefined,all,true);
  assert.deepEqual(read([sample[1]]), [sample[1]]);
  assert.deepEqual(read(sample),sample);
  assert.equal(read([]),null);
  assert.equal(read([sample[0], sample[0]]),null);
  assert.equal(read([...sample,{...sample[1],lead:'cards',partner:null}]),null);
  assert.equal(read([{...sample[0],partner:'cards'}]),null);
  assert.equal(read([{...sample[0],lead:'unknown'}]),null);
  assert.equal(readScore({scenes:[sample[1]]}, stage.cast, all),null);
});

test('L17: relaxed suggestions never leak into a full-cast client cache', async t => {
  const dir = await mkdtemp(join(tmpdir(),'xm-pace-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const service = createDirector({file:join(dir,'state'),key:'test',generate:async s =>
    s.recess.execution.relaxed ? sample.slice(1) : sample}).listen(0,'127.0.0.1');
  await once(service,'listening');
  t.after(()=>{service.closeAllConnections();service.close()});
  const send = async relaxed => (await fetch('http://127.0.0.1:'+service.address().port+'/api/home/cards/plan',{
    method:'POST',headers:{Origin:'https://xiamimate.com','Content-Type':'application/json'},
    body:JSON.stringify(withExecution({ ...execution, props:true, relaxed })),
  })).json();
  assert.equal((await send(true)).scenes.length,1);
  assert.equal((await send(false)).scenes.length,2);
  assert.equal((await send(true)).delivery,'cached');
});

test('L16: only trusted props and bounded two-player choices reach the stage', async () => {
  const { messagesFor } = await import('./minimax.mjs');
  const prompt = delta => messagesFor(readStage(withExecution({ ...execution, ...delta })));
  assert.ok(!JSON.parse(prompt({})[1].content).随身物品);
  const [system, data] = prompt({ props: true, item: 'visitor text' });
  assert.deepEqual(JSON.parse(data.content).随身物品, { guard: '守护塔', games: '漂移赛车' });
  assert.ok(!data.content.includes('visitor text'));
  assert.match(system.content, /borrow/);
  const read = (prop, partner = 'games') => readScore({
    scenes: [{ ...sample[0], partner, prop }, sample[1]],
  }, stage.cast)[0];
  for (const kind of ['borrow','tease','show']) assert.equal(read(kind).prop, kind);
  assert.equal(read('show', null).prop, 'show');
  assert.equal(read('borrow', null).prop, undefined);
  assert.equal(read('tease', null).prop, undefined);
  for (const extra of ['<img>', { from: 'cards' }, ['show']]) {
    assert.deepEqual(read(extra), sample[0]);
  }
  const event = { ...execution.outcomes[0], prop: 'borrow' };
  const echo = delta => readStage(withExecution({ ...execution, props: true, outcomes: [{ ...event, ...delta }] }));
  assert.deepEqual(echo({ x: 99 }).recess.execution.outcomes[0], event);
  assert.equal(echo({ to: null }), null);
  assert.equal(echo({ prop: 'anything' }), null);
  assert.equal(echo({ result: 'skipped', reason: 'expired' }), null);
});

test('L10: the director accepts only bounded capabilities, outcomes and known gestures', () => {
  const read = delta => readStage(withExecution({ ...execution, ...delta }));
  assert.deepEqual(read({ note: 'private', x: 20 }).recess.execution, execution);
  assert.equal(read({ visitors: ['unknown'] }), null);
  assert.equal(read({ mode: 'unknown' }), null);
  assert.equal(read({ options: [[], [['chase','games']]] }), null);
  assert.equal(read({ options: [[[ 'visit','coffee' ]], []] }), null);
  assert.equal(read({ options: [[], [['chase','guard','fake text']]] }), null);
  assert.equal(read({ options: [[['visit','games']]] }), null);
  assert.equal(read({ outcomes: Array(5).fill(execution.outcomes[0]) }), null);
  for (const invalid of [{ result: 'todo' }, { lead: 'third-party' }, { actual: 'guard' },
    { reason: 'free text' }, { kind: 'greet' }, { to: 'unknown' }, { result: 'adapted', reason: 'wave' }]) {
    assert.equal(read({ outcomes: [{ ...execution.outcomes[0], ...invalid }] }), null);
  }
  const readCue = gesture => readScore({ scenes: [{ ...sample[0], gesture }, sample[1]] }, stage.cast)[0];
  assert.equal(readCue('peek').gesture, 'peek');
  assert.equal(readCue('free text').gesture, undefined);
});

test('L10: send the last actual outcomes to the next generation, not a second request or a new cache per receipt', async t => {
  const dir = await mkdtemp(join(tmpdir(), 'xiami-execution-'));
  t.after(() => rm(dir, { recursive: true, force: true }));
  const input = [];
  const service = createDirector({ file: join(dir, 'state.json'), key: 'test', limit: 6,
    generate: async ctx => { input.push(ctx); return sample; },
  }).listen(0, '127.0.0.1');
  await once(service, 'listening');
  t.after(() => { service.closeAllConnections(); service.close(); });
  const send = async exec => (await fetch('http://127.0.0.1:' + service.address().port + '/api/home/cards/plan', {
    method: 'POST', headers: { Origin: 'https://xiamimate.com', 'Content-Type': 'application/json' },
    body: JSON.stringify(withExecution(exec)),
  })).json();
  assert.equal((await send(undefined)).delivery, 'generated');
  assert.equal((await send(execution)).delivery, 'generated');
  assert.deepEqual(input.at(-1).recess.execution, execution);
  assert.equal((await send({ ...execution, outcomes: [] })).delivery, 'cached');
  assert.equal((await send({ ...execution, mode: 'wide' })).delivery, 'generated');
  assert.equal(input.length, 3);
  const paper = stage.cast;
  assert.equal((await send({ ...execution, paper })).delivery, 'generated');
  assert.equal((await send({ ...execution, paper, outcomes: [] })).delivery, 'cached');
  assert.equal((await send({ ...execution, paper: [...paper].reverse() })).delivery, 'generated');
  assert.equal((await send(execution)).delivery, 'cached');
  assert.equal(input.length, 5);
  assert.equal((await send({ ...execution, paper, props: true })).delivery, 'generated');
  assert.equal((await send({ ...execution, paper, props: true, outcomes: [] })).delivery, 'cached');
  assert.equal((await send({ ...execution, paper })).delivery, 'cached');
  assert.equal(input.length, 6);
});

test('L10: next MiniMax prompt exposes choices and bounded receipts only', async () => {
  const { messagesFor } = await import('./minimax.mjs');
  const input = readStage(withExecution({ ...execution, signal: 'arbitrary visitor text',
    outcomes: execution.outcomes.map(e => ({ ...e, coords: [444,888], intent: 'untrusted' })) }));
  const [system, data] = messagesFor(input);
  assert.match(system.content, /gesture/);
  assert.doesNotMatch(data.content, /arbitrary visitor text|444|888|untrusted/);
  const cast = JSON.parse(data.content);
  assert.equal(cast.场地, '紧凑');
  assert.deepEqual(cast.执行反馈, execution.outcomes);
  assert.deepEqual(cast.可选玩法.games, [{ kind: 'chase', to: 'guard' }, { kind: 'swap', to: 'guard' }]);
  assert.deepEqual(cast.在场访客, ['logo','coffee']);
  assert.equal(JSON.parse(messagesFor(readStage(stage))[1].content).执行反馈, undefined);
});

test('L11: only the eligible cast can propose a paper handoff. Invalid subplots leave the score intact', async () => {
  const { readScore } = await import('../assets/card-score.mjs');
  const cast = [...stage.cast, 'chaoshengli'];
  const scenes = [...sample, { ...sample[1], lead: cast[2], partner: null }];
  const read = (story, paper = cast, i = 0) => readScore({ scenes: scenes.map((s,k) =>
    i === k ? { ...s, story } : s) }, cast, cast, undefined, paper)[i].story;
  const pass = { to: 'games', reply: 'accept', end: 'pass', join: 'chaoshengli' };
  const decline = { to: 'guard', reply: 'decline', end: 'keep', join: 'chaoshengli' };
  assert.deepEqual(read({ ...pass, text: '<img>', x: 30 }), pass);
  assert.deepEqual(read(decline, cast, 1), decline);
  assert.deepEqual(read({ ...pass, reply: 'relent' }), { ...pass, reply: 'relent' });
  assert.equal(read(pass, stage.cast), undefined);
  assert.equal(read(pass, []), undefined);
  for (const bad of [{ to: 'guard' }, { to: 'logo' }, { reply: 'maybe' }, { join: undefined }, { join: 'guard' },
    { end: 'return' }, { reply: 'decline' }, { end: 'run' }, { to: 'chaoshengli', join: 'games' }]) {
    assert.equal(read({ ...pass, ...bad }), undefined);
  }
  assert.equal(read({ ...decline, end: 'return' }, cast, 1), undefined);
});

test('L11: receipts distinguish refusal, a changed ending and an interrupted throw. Never invent a holder', async () => {
  const { messagesFor } = await import('./minimax.mjs');
  const event = { lead: 'games', kind: 'paper', to: 'guard', reply: 'decline', end: 'keep',
    join: 'chaoshengli', result: 'done', owner: 'chaoshengli' };
  const read = (diff, paper = stage.cast) => readStage(withExecution({ ...execution, paper, outcomes: [{ ...event, ...diff }] }));
  const stageWithPaper = read({ private: 'irrelevant' });
  const [system, data] = messagesFor(stageWithPaper);
  assert.match(system.content, /story/);
  assert.doesNotMatch(messagesFor(readStage(withExecution(execution)))[0].content, /"story"/);
  assert.deepEqual(JSON.parse(data.content).纸飞机邻座, { guard: ['games'], games: ['guard'] });
  assert.equal(JSON.parse(data.content).可行的三人配合, undefined);
  const paper = ['chaoshengli', 'guard', 'games'];
  const triple = JSON.parse(messagesFor({ ...stageWithPaper, cast: paper,
    recess: { ...stageWithPaper.recess, energy: [4,4,4], execution: { ...execution, options: [[],[],[]], paper } } })[1].content);
  assert.equal(triple.可行的三人配合.length, 4);
  for (const { lead, story } of triple.可行的三人配合) {
    assert.deepEqual(new Set([lead, story.to, story.join]), new Set(paper));
    assert.equal(story.reply === 'decline' ? lead : story.to, 'guard');
  }
  assert.deepEqual(JSON.parse(data.content).执行反馈, [event]);
  assert.ok(read({ result: 'interrupted', owner: undefined }));
  assert.ok(read({ result: 'adapted', owner: 'games' }));
  for (const bad of [{ owner: 'guard' }, { result: 'interrupted' }, { result: 'adapted' }, { owner: 'logo' },
    { join: 'games' }, { to: 'unknown' }, { reply: 'leave' }, { result: 'guessed' }, { actual: 'games' }]) assert.equal(read(bad), null);
  for (const list of [[], ['guard'], ['guard','guard'], ['games','atlas'], 'guard']) assert.equal(read({}, list), null);
});

test('L18: only bounded motives and an actual unanswered duet can reach the director', async () => {
  const { messagesFor } = await import('./minimax.mjs');
  const { readScore } = await import('../assets/card-score.mjs');
  const event = {kind:'scene',lead:'guard',to:'games',result:'skipped',reason:'unanswered'};
  const send = (outcomes=[], extra={}) => readStage(withExecution({...execution, relaxed:true, motives:true, outcomes, ...extra}));
  const input = send([event]);
  assert.equal(input.recess.execution.motives,true);
  assert.equal(send([], {motives:'true'}).recess.execution.motives,undefined);
  assert.equal(send([], {relaxed:false}).recess.execution.motives,undefined);
  assert.equal(send([{...event,to:null}]),null);
  assert.equal(send([{...event,result:'done'}]),null);
  assert.equal(send([{...event,prop:'borrow'}]),null);
  const choose = (motive,partner='games') => readScore({scenes:[{...sample[0],motive,partner}]},stage.cast,stage.cast,undefined,[],true)[0];
  for (const motive of ['practice','entice','notice','care','race']) {
    assert.equal(choose(motive).motive,motive);
    assert.match(messagesFor(input)[0].content,new RegExp(motive));
  }
  const example = messagesFor(input)[0].content.split('\n').find(s => s.startsWith('格式 '));
  assert.equal(JSON.parse(example.slice(3,-1)).scenes[0].motive,'practice');
  assert.equal(choose('care',null).motive,undefined);
  assert.equal(choose('<img>').motive,undefined);
  assert.equal(choose({code:'hello'}).motive,undefined);
  assert.doesNotMatch(messagesFor(send([],{motives:false}))[0].content,/"motive"/);
});

test('L18: a legacy relaxed score is not reused in place of a motivated proposal', async t => {
  const dir = await mkdtemp(join(tmpdir(),'xm-intent-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const service = createDirector({file:join(dir,'state'),key:'test',generate:async s =>
    [{...sample[0],...(s.recess.execution.motives && {motive:'care'})}]}).listen(0,'127.0.0.1');
  await once(service,'listening');
  t.after(()=>{service.closeAllConnections();service.close()});
  const send = async motives => (await fetch('http://127.0.0.1:'+service.address().port+'/api/home/cards/plan',{
    method:'POST',headers:{Origin:'https://xiamimate.com','Content-Type':'application/json'},
    body:JSON.stringify(withExecution({ ...execution, props:true, relaxed:true, motives })),
  })).json();
  assert.equal((await send(false)).scenes[0].motive,undefined);
  assert.equal((await send(true)).scenes[0].motive,'care');
  assert.equal((await send(true)).delivery,'cached');
  assert.equal((await send(false)).scenes[0].motive,undefined);
});

test('L19: requests for wishes accept silence, never model-authored movement or responses', async()=>{
  const {readWishes}=await import('../assets/card-score.mjs');
  const {messagesFor}=await import('./minimax.mjs');
  const want={lead:'guard',partner:'games',want:'company'};
  const read=(...wishes)=>readWishes({wishes},stage.cast);
  assert.deepEqual(read(),[]);
  assert.deepEqual(read({...want,ms:1,line:'title',beats:[1],reply:'accept'}),[want]);
  assert.equal(read(want,want),null);
  for (const override of [{lead:'nope'},{partner:'guard'},{partner:null},{want:'rest'},{want:'point'},{want:['rest']}])
    assert.equal(read({...want,...override}),null);
  assert.equal(readWishes({scenes:sample},stage.cast),null);
  assert.deepEqual(read({lead:'games',partner:null,want:'rest'}),[{lead:'games',partner:null,want:'rest'}]);
  const input=readStage(withExecution({...execution,wishes:true}));
  assert.equal(input.recess.execution.wishes,true);
  const prompt=messagesFor(input).map(m=>m.content).join(' ');
  assert.match(prompt,/wishes/);
  assert.doesNotMatch(prompt,/beats|\bms\b|scenes|纸飞机要求|节拍|位移|台词/);
  const event={kind:'wish',lead:'guard',to:'games',want:'company',result:'abandoned'};
  const history=e=>readStage(withExecution({...execution,wishes:true,outcomes:[e]}));
  assert.deepEqual(history({...event,location:'ignored'}).recess.execution.outcomes,[event]);
  assert.equal(history({...event,to:'bad'}),null);
  assert.equal(history({...event,result:'scheduled'}),null);
});

test('L19: a wish and an old show can share a cast, never a cache or prompt history',async t=>{
  const dir=await mkdtemp(join(tmpdir(),'xm-wish-'));
  t.after(()=>rm(dir,{recursive:true,force:true}));
  const calls=[];
  const service=createDirector({file:join(dir,'state'),key:'test',generate:async s=>{
    calls.push(s.recent);
    return s.recess.execution.wishes?[]:sample;
  }}).listen(0,'127.0.0.1');
  await once(service,'listening');
  t.after(()=>{service.closeAllConnections();service.close()});
  const send=async(wishes,recent=[])=> (await fetch('http://127.0.0.1:'+service.address().port+'/api/home/cards/plan',{
    method:'POST',headers:{Origin:'https://xiamimate.com','Content-Type':'application/json'},
    body:JSON.stringify({...withExecution({...execution,wishes}),recent}),
  })).json();
  const legacy=await send(false);
  const silent=await send(true,[{plan:legacy.id,lead:'guard'}]);
  assert.deepEqual(silent.wishes,[]);
  assert.equal(silent.scenes,undefined);
  assert.equal((await send(true)).delivery,'cached');
  assert.deepEqual(calls,[[],[]]);
  assert.equal((await send(false)).id,legacy.id);
});
