import test from 'node:test';
import assert from 'node:assert/strict';
import { createPlaymates } from '../assets/playmates.mjs';

const view = { width: 1440, height: 920 };
const card = (id, left, top = 114) => ({
  id, card: {}, rect: { left, top, width: 440, height: 250, right: left + 440, bottom: top + 250 },
});
const guard = card('guard', 30), games = card('games', 500), stall = card('chaoshengli', 970);
const board = card('glow-board', 30, 387), dash = card('glow-dash', 500, 387);
const cup = { id: 'coffee', node: {} };
const opening = { lead: games, target: guard, kind: 'tiptoe' };
const actors = [guard, games, stall, board, dash];
const world = () => createPlaymates(() => .2);

test('L9: the first throw follows the turn. A late invitation decides the second leg, only after the catch', () => {
  const kids = world();
  const throwToGuard = kids.stories.open(opening, actors, view, 100);
  assert.equal(throwToGuard.to, guard);
  assert.equal(throwToGuard.beat, 'throw');
  kids.suggest([{ lead: guard.id, play: { kind: 'visit', to: dash.id, mood: 'bold' } }], 700);
  const pass = kids.stories.land(throwToGuard, actors, view, 1200).next;
  assert.deepEqual([pass.from, pass.to, pass.beat], [guard, dash, 'pass']);
  assert.deepEqual(kids.stories.land(pass, actors, view, 2500), { watch: dash.id });
  assert.equal(kids.choose([guard, dash], view, 3100).source, 'minimax');
  assert.deepEqual(kids.history([dash.id], 3100), { recent: [], energy: [4] });
});

test('L9: choose from fresh positions. A shy catcher sends it back, a tired one keeps it', () => {
  const kids = world();
  const first = kids.stories.open({ ...opening, target: stall }, actors, view, 100);
  const moved = card('games', 500, 385);
  const back = kids.stories.land(first, [guard, moved, stall, dash], view, 1050).next;
  assert.deepEqual([back.beat, back.to], ['return', moved]);
  assert.deepEqual(kids.stories.land(back, actors, view, 2270), { watch: games.id });
  kids.remember({ lead: guard, target: board, kind: 'chase' }, true, 2300);
  const tired = kids.stories.open(opening, actors, view, 2400);
  assert.deepEqual(kids.stories.land(tired, actors, view, 3400), { watch: guard.id });
});

test('L9: no throw to a hidden, occupied, distant or wary neighbor. No phantom arrival', () => {
  const kids = world();
  const leg = kids.stories.open(opening, actors, view, 100);
  assert.equal(kids.stories.open(opening, [games], view, 200), null);
  assert.equal(kids.stories.open({ ...opening, target: games }, actors, view, 200), null);
  assert.equal(kids.stories.open(opening, [games, card('guard', 30, -75)], view, 200), null);
  assert.equal(kids.stories.open(opening, [games, card('guard', 970, 660)], view, 200), null);
  assert.equal(kids.stories.land(leg, [games, stall], view, 1000), null);
  kids.meet(games, stall, actors, 1250);
  kids.meet(games, stall, actors, 1400);
  assert.equal(kids.stories.open({ ...opening, target: stall }, actors, view, 1500), null);
});

test('L9: two new neighbors can relay offline on a phone, with no offscreen participant', () => {
  const kids = world(), phone = { width: 480, height: 700, mobile: true };
  const a = card('glow-board', 20), b = card('glow-dash', 20, 382);
  const column = [a, b, card('new-third', 20, 650)];
  const leg = kids.stories.open({ ...opening, lead: a, target: b }, column, phone, 100);
  assert.equal(leg.to, b);
  const reply = kids.stories.land(leg, column, phone, 900);
  assert.equal(reply.next.to, a);
  assert.deepEqual(kids.stories.land(reply.next, column, phone, 1800), { watch: a.id });
});

test('L9: a cup is shared with a tired neighbor. A cancelled gift does nothing. Only a catch gives a small boost', () => {
  const kids = world();
  kids.remember({ lead: board, target: dash, kind: 'chase' }, true, 1000);
  const before = kids.history([board.id], 1020);
  const exchange = kids.meet(cup, guard, actors, 1050);
  const gift = kids.stories.after(exchange, actors, view, 2700);
  assert.deepEqual([gift.from, gift.to, gift.beat], [guard, board, 'share']);
  assert.equal(kids.stories.land(gift, [guard], view, 3700), null);
  assert.deepEqual(kids.history([board.id], 3800), before);
  assert.equal(kids.stories.land(gift, actors, view, 3800), null);
  assert.deepEqual(kids.history([board.id], 3900), { ...before, energy: [1] });
  assert.equal(kids.stories.after(exchange, actors, view, 4200), null);
});

test('L9: a shy neighbor thanks only a real guardian who saw the incident', () => {
  const kids = world();
  const first = kids.meet(games, stall, actors, 50);
  assert.equal(kids.stories.after(first, actors, view, 2000), null);
  const again = kids.meet(games, stall, actors, 2700);
  assert.equal(again.action, 'protect');
  assert.equal(kids.stories.after(again, [games, stall], view, 4850), null);
  const gift = kids.stories.after(again, actors, view, 4900);
  assert.deepEqual([gift.from, gift.to, gift.beat], [stall, guard, 'thanks']);
  assert.equal(kids.stories.land(gift, actors, view, 6100), null);
  assert.equal(kids.mind(guard.id, 6200).mood, 'bold');
  assert.equal(kids.avoiding(stall.id, games.id, 6200), true);
});

test('L9: looking at another child briefly can change the next throw but not override a promise', () => {
  const kids = world();
  const leg = kids.stories.open(opening, actors, view, 10);
  const choose = (at, group = actors) => kids.stories.land(leg, group, view, at).next;
  assert.equal(choose(1100).to, board);
  kids.noticed(dash.id, 1350);
  assert.equal(choose(1500).to, dash);
  assert.ok(choose(1500).waving);
  assert.equal(choose(1500, [guard, games, board]).to, board);
  assert.equal(choose(6000).to, board);
  kids.noticed(dash.id, 6200);
  kids.suggest([{ lead: guard.id, partner: board.id, beats: [[35,2,0,0,0,0,0]] }], 6250);
  assert.equal(choose(6400).to, board);
});

test('L9: neighbors with comparable distance can take different turns without changing the cast', () => {
  const draws = [0, .99];
  const kids = createPlaymates(() => draws.shift() ?? 0);
  const leg = kids.stories.open(opening, actors, view, 10);
  assert.equal(kids.stories.land(leg, actors, view, 1100).next.to, dash);
});
