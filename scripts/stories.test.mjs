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

test('the first row can replay only validated requests for the same seats', async () => {
  const { openingReplay } = await import('../assets/stories.mjs');
  const row = ['runner', 'cards', 'chess'];
  for (const [axis, seats] of [['row', row], ['row', row.slice(0,2)], ['column', row.slice(0,2)]]) {
    const batch = openingReplay(axis, seats);
    assert.ok(batch?.scenes.some(s => s.lead === 'cards'));
    assert.ok(batch.scenes.some(s => s.story.to === 'cards'));
    for (const { lead, replayId, story } of batch.scenes) {
      assert.match(replayId, /^[a-f0-9]{12}$/);
      assert.ok(seats.includes(lead) && seats.includes(story.to));
      if (story.join) assert.ok(seats.includes(story.join));
    }
  }
  assert.equal(openingReplay('row', ['chess', 'cards', 'runner']), null);
  assert.equal(openingReplay('column', ['runner', 'chess']), null);
});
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

const pass = { lead: guard.id, to: games.id, reply: 'accept', end: 'pass', join: stall.id };
const decline = { lead: games.id, to: stall.id, reply: 'decline', end: 'keep', join: guard.id };
const relent = { lead: stall.id, to: games.id, reply: 'relent', end: 'return' };
const proposal = ({ lead, ...story }) => ({ lead, story });
const firstRow = [guard, games, stall];

test('L11: use physical order and full faces, including newcomers and a short phone', () => {
  const { seats } = world().stories;
  const ids = firstRow.map(a => a.id);
  assert.deepEqual(seats(ids, 'row', actors, view, 1), ids);
  assert.deepEqual(seats(ids, 'row', [card(games.id,30), card(guard.id,500), stall], view, 2), [games.id,guard.id,stall.id]);
  assert.equal(seats(ids, 'row', [guard, stall, board], view, 3), undefined);
  const phone = [card('glow-board',20),card('glow-dash',20,390),card('next',20,660)];
  assert.deepEqual(seats(phone.map(a => a.id), 'column', phone, { width: 480, height: 722 }, 4), ['glow-board','glow-dash']);
});

test('L11: same cast can pick different proposals, recent attention and the previous lead alter the choice', () => {
  const kids = world(), plans = [pass, decline, relent].map(proposal);
  const pick = (last, at = 10) => kids.stories.pick(plans, actors, view, at, last);
  const first = pick();
  assert.ok(plans.some(p => p.lead === first.lead));
  assert.notEqual(pick(first).lead, first.lead);
  kids.noticed(stall.id, 200);
  assert.deepEqual(pick(null, 250), relent);
  assert.equal(kids.stories.pick(plans, [guard], view, 1), null);
  assert.equal(kids.stories.pick([{}], actors, view, 2), null);
});

test('L11: the invited child can decline. Only a named volunteer can take over, never the refuser', () => {
  const story = world().stories;
  const cue = story.offer(decline, actors, view, 1);
  assert.deepEqual([cue.from, cue.to, cue.volunteer], [games, stall, guard]);
  const substitute = story.answer(cue, actors, view, 1200).next;
  assert.deepEqual([substitute.from, substitute.to, substitute.beat], [games, guard, 'rescue']);
  assert.deepEqual(story.land(substitute, actors, view, 2300), { watch: guard.id });
  // Each alternative starts before anyone has remembered the refusal.
  const absent = world().stories;
  const invitation = absent.offer(decline, actors, view, 1);
  assert.equal(absent.answer(invitation, [guard, games], view, 1200), null);
  assert.deepEqual(absent.answer(invitation, [games, stall, dash], view, 1200), { watch: games.id });
  const solo = world().stories;
  const alone = solo.offer({ ...decline, join: undefined }, actors, view, 1);
  assert.deepEqual(solo.answer(alone, actors, view, 1200), { watch: games.id });
});

test('L11: accept then hand off, change one’s mind then return, or decide to keep it', () => {
  for (const [script, beat, owner] of [[pass,'pass',stall], [relent,'return',stall],
    [{ ...relent, end: 'keep' },null,games]]) {
    const story = world().stories;
    const cue = story.offer(script, actors, view, 1);
    const first = story.answer(cue, actors, view, 1100).next;
    assert.equal(first.to, games);
    const { watch, next } = story.land(first, actors, view, 2400);
    if (beat) {
      assert.equal(next.beat, beat);
      assert.equal(next.to, owner);
      assert.deepEqual(story.land(next, actors, view, 3500), { watch: owner.id });
    } else assert.equal(watch, owner.id);
  }
});

test('L11: recheck before launch and after catching, never force a promise or find an unrelated substitute', () => {
  const kids = world(), story = kids.stories;
  const cue = story.offer(pass, actors, view, 1);
  assert.equal(story.offer(pass, [guard, card(games.id,1100), stall], view, 1), null);
  assert.equal(story.answer(cue, [guard, card(games.id,1100), stall], view, 220), null);
  const first = story.answer(cue, actors, view, 400).next;
  assert.equal(story.land(first, [guard, stall], view, 800), null);
  assert.deepEqual(story.land(first, [guard, games, board, dash], view, 850), { watch: games.id });
  kids.remember({ lead: games, target: guard, kind: 'chase' }, true, 900);
  assert.deepEqual(story.land(first, actors, view, 1000), { watch: games.id });
  assert.equal(story.offer(decline, actors, view, 1020), null);
  const others = world();
  others.meet(games, stall, actors, 210);
  others.meet(games, stall, actors, 410);
  assert.equal(others.stories.offer(decline, actors, view, 500), null);
});

test('L11: saved openings require matching seats. Never substitute a missing neighbor or label a replay as fresh', async () => {
  const { openingReplay } = await import('../assets/stories.mjs');
  const wide = openingReplay('row', firstRow.map(a => a.id));
  assert.equal(wide.replay, true);
  assert.ok(wide.scenes.some(s => s.story.reply === 'decline' && s.story.join));
  assert.ok(wide.scenes.some(s => s.story.end === 'pass'));
  const phone = openingReplay('column', ['guard','games']);
  assert.ok(phone.scenes.length >= 2);
  assert.ok(phone.scenes.every(s => !s.story.join && s.story.to !== s.lead));
  const story = world().stories;
  const first = story.pick(phone.scenes, actors, view, 1);
  assert.ok(first.replayId);
  assert.equal(story.pick([proposal(first)], actors, view, 14500, first), null);
  assert.equal(openingReplay('column', ['games','guard']), null);
  assert.equal(openingReplay('row', ['glow-board','glow-dash','games']), null);
  assert.equal(openingReplay('column'), null);
});

test('L11: three actual starter choices while waiting, a live invitation wins at the footfall', async () => {
  const { openingReplay } = await import('../assets/stories.mjs');
  const stories = world().stories;
  const waiting = openingReplay('row', firstRow.map(a => a.id));
  assert.deepEqual(new Set(waiting.scenes.map(s => s.lead)), new Set(firstRow.map(a => a.id)));
  const step = stories.pick(waiting.scenes, actors, view, 5);
  assert.deepEqual(stories.pick([proposal(decline)], actors, view, 2350, null, step), decline);
  assert.deepEqual(stories.pick(waiting.scenes, actors, view, 2350, null, step), step);
  const withoutLead = actors.filter(a => a.id !== step.lead);
  assert.notEqual(stories.pick(waiting.scenes, withoutLead, view, 2350, null, step)?.lead, step.lead);
});
