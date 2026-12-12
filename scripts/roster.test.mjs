import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rosterFrom, cardIds } from '../director/roster.mjs';
import { character } from '../assets/characters.mjs';
import { createPlaymates } from '../assets/playmates.mjs';
import { interpret } from '../assets/card-acting.mjs';

const home = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const article = (id, title) =>
  '<article class="app-card" data-key="' + id + '"><h2 class="card-title">' + title + '</h2></article>';
const pair = article('glow-chess', '微光棋盘') + article('glow-dash', '微光疾行');
const cast = ['glow-chess', 'glow-dash'];

test('the template admits newcomers to local and MiniMax play without a hand-written personality', () => {
  const extended = rosterFrom(home + pair);
  assert.equal(extended.ids.length, cardIds.length + 2);
  assert.match(extended.characters['glow-chess'], /^微光棋盘。.+/);
  assert.deepEqual(extended.readStage({ cast, axis: 'row', recent: [] }).cast, cast);
  assert.deepEqual({ ...rosterFrom(pair).characters }, Object.fromEntries(cast.map(id => [id, extended.characters[id]])));
  const scenes = cast.map((lead, i) => ({
    lead, partner: cast[1-i], intent: '招呼', line: '', ms: 1800, rest: 8,
    beats: [[33, 1, -1, 1, 1, -1, 1], [64, 2, 1, 1, 2, 1, 1]],
    play: { kind: 'visit', to: cast[1-i], mood: 'curious' },
  }));
  assert.deepEqual(extended.readScore({ scenes }, cast), scenes);
  assert.notDeepEqual(...scenes.map(s => interpret(s, s.lead, false, 1).poses));
  const actors = cast.map((id, i) => ({ id, rect: { left: 20 + i*430, top: 100, bottom: 332, height: 232, width: 410 } }));
  const group = createPlaymates(() => .4);
  const choose = () => group.choose(actors, { width: 1000, height: 780 }, 0);
  assert.equal(choose().source, 'local');
  group.suggest(scenes);
  assert.equal(choose().source, 'minimax');
  assert.ok(character(choose().lead.id).nature);
});

test('the visitor cannot change the deployed cast, introduce duplicate IDs or reuse the coffee control', () => {
  const extended = rosterFrom(home + pair);
  assert.equal(extended.readStage({ cast: ['stranger'], axis: 'row', recent: [], title: '微光棋盘' }), null);
  assert.throws(() => rosterFrom(home + pair + pair), /duplicate/);
  assert.throws(() => rosterFrom(home + article('coffee', '冲突')), /duplicate/);
  assert.throws(() => rosterFrom(home + article('', '没有编号')), /Invalid/);
});
