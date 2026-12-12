import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaymates } from '../assets/playmates.mjs';

const view = { width: 1440, height: 920, top: 114, bottom: 920 };
const card = (id, x, y, width = 440, height = 250) => ({
  id, card: {}, rect: { left: x, top: y, width, height, right: x + width, bottom: y + height },
});
const guard = card('guard', 30, 114), games = card('games', 500, 114), stall = card('chaoshengli', 970, 114);
const lab = card('cslab', 500, 390), newKid = card('glow-chess', 30, 390);
const coffee = { id: 'coffee', node: {}, rect: card('coffee', 1260, 13, 120, 36).rect };
const group = [guard, games, stall, lab];
const walk = { lead: games, target: stall, kind: 'visit', mood: 'playful', ms: 3370, source: 'local' };
const world = () => createPlaymates(() => .2);

test('a passing friend can call, only the people in view and within earshot count', () => {
  const kids = world();
  const ask = (actors, rect = games.rect) => kids.crossing(walk, rect, actors, view, 2000);
  assert.equal(ask([games, stall]), null);
  assert.equal(ask([guard]).caller.id, 'guard');
  assert.equal(ask([guard], card('games', 1200, 760, 165, 85).rect), null);
  assert.equal(ask([card('guard', 30, -180)]), null);
  assert.equal(ask([card('guard', 30, 900)]), null);
});

test('a late MiniMax invitation can change the choice. A promise earns a glance but keeps its destination', () => {
  const kids = world();
  const ask = (plan = walk) => kids.crossing(plan, games.rect, [newKid], view, 1500);
  assert.equal(ask(), null);
  kids.suggest([{ lead: newKid.id, partner: games.id, beats: [[34, 2, -1, 0, 1, 0, 0]] }], 1250);
  assert.equal(ask().reason, 'invitation');
  assert.ok(ask().turn);
  assert.equal(ask({ ...walk, reply: true }).turn, false);
  assert.equal(kids.crossing(walk, games.rect, [], view, 1900, newKid.id), null);
  assert.equal(kids.crossing(walk, games.rect, [newKid], view, 42000), null);
});

test('a repeated tease makes the same invitation unwelcome. Only a rested volunteer waves', () => {
  const kids = world();
  const other = { ...walk, target: lab };
  kids.meet(games, stall, group, 100);
  kids.meet(games, stall, group, 1200);
  kids.noticed(stall.id, 1250);
  assert.equal(kids.crossing(other, games.rect, [stall], view, 1300), null);
  kids.remember({ ...walk, lead: guard }, false, 1500);
  assert.equal(kids.crossing(walk, games.rect, [guard], view, 1650), null);
});

test('a coffee can be called away by a tired neighbor, a returning cup and a dragon cannot', () => {
  const kids = world();
  const trip = { lead: coffee, target: stall, kind: 'greet', mood: 'shy', ms: 3360 };
  kids.remember(walk, false, 1000);
  const ask = p => kids.crossing(p, games.rect, group, view, 1500);
  assert.equal(ask(trip).caller, games);
  assert.ok(ask(trip).turn);
  assert.equal(ask({ ...trip, returning: true }), null);
  assert.equal(ask({ ...trip, lead: { ...coffee, id: 'logo' } }), null);
  for (const kind of ['swap', 'chase']) assert.equal(ask({ ...walk, kind }), null);
});

test('a new card can attract attention without network access. A burst of calls is suppressed', () => {
  const kids = world();
  const ask = (now, candidate) => kids.crossing(walk, games.rect, [newKid], view, now, candidate);
  kids.noticed(newKid.id, 4000);
  assert.equal(ask(4200).reason, 'attention');
  kids.called(newKid.id, 4250);
  assert.equal(ask(4600), null);
  assert.equal(ask(4600, newKid.id).caller, newKid);
  assert.equal(ask(31000), null);
});
