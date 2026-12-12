import { character } from './characters.mjs?v=world-1';
import { readStory } from './card-score.mjs?v=paper-1';

// Only the paper fields from verified MiniMax-M3.1-Flash scores. A waiting
// opener can use a starter from here. The live score gets first say on landing.
const saved = [
  { id: '6280b2628e64', axis: 'row', seats: ['guard', 'games', 'chaoshengli'], scenes: [
    { lead: 'chaoshengli', story: { to: 'games', reply: 'decline', end: 'keep' } },
  ] },
  { id: '664b9cad17a0', axis: 'row', seats: ['guard', 'games', 'chaoshengli'], scenes: [
    { lead: 'guard', story: { to: 'games', reply: 'relent', end: 'return' } },
    { lead: 'games', story: { to: 'guard', reply: 'decline', end: 'keep', join: 'chaoshengli' } },
  ] },
  { id: 'c0ed9556e6c6', axis: 'row', seats: ['guard', 'games', 'chaoshengli'], scenes: [
    { lead: 'guard', story: { to: 'games', reply: 'accept', end: 'pass', join: 'chaoshengli' } },
    { lead: 'games', story: { to: 'guard', reply: 'relent', end: 'keep' } },
  ] },
  { id: 'f4b0b4af2027', axis: 'column', seats: ['guard', 'games'], scenes: [
    { lead: 'guard', story: { to: 'games', reply: 'relent', end: 'return' } },
    { lead: 'games', story: { to: 'guard', reply: 'accept', end: 'keep' } },
  ] },
];

export function openingReplay(axis, seats) {
  if (!seats) return null;
  const scenes = [];
  for (const plan of saved) {
    if (plan.axis !== axis || plan.seats.join(',') !== seats.join(',')) continue;
    for (const proposal of plan.scenes) {
      const story = readStory(proposal.lead, proposal.story, seats);
      if (story) scenes.push({ lead: proposal.lead, story, replayId: plan.id });
    }
  }
  return scenes.length ? { replay: true, scenes } : null;
}

function visible(actors, view) {
  // The caller already excluded cards in use. Keep faces, including the one
  // receiving the next throw, comfortably inside the visible area.
  return actors.filter(({ rect: r }) => r.width >= 150 && r.top >= 0 && r.bottom <= view.height
    && r.left >= 0 && r.right <= view.width);
}

function distance(a, b) {
  const x = a.left + a.width / 2 - b.left - b.width / 2;
  const y = a.top + a.height / 2 - b.top - b.height / 2;
  return Math.hypot(x * 2 / (a.width + b.width), y * 2 / (a.height + b.height));
}

// Only the current throw exists. The next player is chosen at the catch,
// after a new score, a change of seat or someone leaving can affect it.
export function createStories({ energy, goal, encourage }, { avoiding, opinion, recentlySeen }, random) {
  let nextGift = 0;
  const close = (a, b, now) => a && b && a.id !== b.id && !avoiding(a.id, b.id, now)
    && distance(a.rect, b.rect) <= 1.75;

  // Pass only the IDs of a contiguous group in its current seating order.
  // The cast is at most three. After a swap DOM order can be misleading.
  function seats(cast, axis, actors, view, now) {
    const edge = axis === 'column' ? 'top' : 'left';
    const group = visible(actors, view).filter(a => cast.includes(a.id) && energy(a.id, now) >= 2)
      .sort((a, b) => a.rect[edge] - b.rect[edge]);
    for (let i = 1; i < group.length; i++) {
      if (!close(group[i - 1], group[i], now)) continue;
      const count = close(group[i], group[i + 1], now) ? 3 : 2;
      return group.slice(i - 1, i - 1 + count).map(a => a.id);
    }
  }

  function offer(script, actors, view, now) {
    const group = visible(actors, view);
    const from = group.find(a => a.id === script.lead);
    const to = group.find(a => a.id === script.to);
    if (!close(from, to, now) || energy(from.id, now) < 2 || energy(to.id, now) < 2) return null;
    const volunteer = script.reply === 'decline' && group.find(a => a.id === script.join);
    return { script, from, to, volunteer: close(from, volunteer, now) && energy(volunteer.id, now) >= 2 ? volunteer : null };
  }

  // The director proposes alternatives, not a queue of successive planes.
  // A noticed child gets first say. The same invitation yields to a new one.
  function pick(scenes, actors, view, now, last, step) {
    let best = null, high = -Infinity;
    for (const { lead, story, replayId } of scenes) {
      if (!story) continue;
      const script = { lead, ...story, ...(replayId && { replayId }) };
      const cue = offer(script, actors, view, now);
      if (!cue) continue;
      const again = last?.lead === lead && last.to === story.to && last.reply === story.reply;
      // A late score can have a different ID yet contain the same opening.
      if (again && last.replayId && last.end === story.end && last.join === story.join) continue;
      const friend = character(lead).friend === story.to;
      const ready = !story.join || (story.reply === 'decline' ? cue.volunteer
        : visible(actors, view).some(a => a.id === story.join && energy(a.id, now) >= 2 && close(cue.to, a, now)));
      if (ready && replayId && step?.replayId === replayId && step.lead === lead) return script;
      const score = random() * 4 + (recentlySeen(lead, now) ? 8 : 0) + (friend ? .4 : 0)
        + opinion(lead, story.to, now) * .3 - (again ? 6 : 0) - (ready ? 0 : 5);
      if (score > high) { high = score; best = script; }
    }
    return best;
  }

  function answer(cue, actors, view, now) {
    const { script } = cue;
    const fresh = offer(script, actors, view, now);
    if (!fresh) return null;
    const { from, to, volunteer } = fresh;
    if (script.reply !== 'decline') return { next: { from, to, beat: 'throw', script } };
    if (!cue.volunteer || !volunteer) return { watch: from.id };
    return { next: { from, to: volunteer, beat: 'rescue', script } };
  }

  function open(plan, actors, view, now) {
    const group = visible(actors, view);
    const from = group.find(a => a.id === plan.lead.id);
    const to = group.find(a => a.id === plan.target.id);
    if (!close(from, to, now) || plan.kind !== 'tiptoe' || energy(from.id, now) < 2) return null;
    return { from, to, beat: 'throw' };
  }

  function neighbor(from, group, now, except, sharing) {
    const me = character(from.id);
    const wants = (a, b) => goal(a, 'play', now)?.to === b || goal(a, 'call', now)?.to === b;
    let best, high = -Infinity;
    for (const actor of group) {
      const { id } = actor;
      if (id === from.id || id === except || avoiding(id, from.id, now)) continue;
      const away = distance(actor.rect, from.rect);
      if (away > 1.7) continue;
      const asks = wants(id, from.id);
      const invited = asks || wants(from.id, id);
      const noticed = recentlySeen(id, now);
      const friend = me.friend === id || character(id).friend === from.id;
      const trust = opinion(id, from.id, now) + opinion(from.id, id, now);
      const tired = 4 - energy(id, now);
      if (sharing && !tired && !friend && trust <= 0) continue;
      if (!sharing && (tired > 2 || (me.nature === 'shy' && !invited && trust <= 0))) continue;
      const motive = sharing ? tired * 6 : invited ? 9 : noticed ? 4 : 0;
      const score = motive + (friend ? 2 : 0) + trust - away + random() * .8;
      if (score > high) { best = { actor, waving: asks || noticed }; high = score; }
    }
    return best;
  }

  function after(exchange, actors, view, now) {
    if (now < nextGift) return null;
    const group = visible(actors, view);
    const from = group.find(a => a.id === exchange.target.id);
    if (!from) return null;
    if (exchange.action === 'protect') {
      const to = group.find(a => a.id === exchange.helper?.id);
      if (to && !avoiding(from.id, to.id, now)) return { from, to, beat: 'thanks' };
    }
    if (exchange.lead.id === 'coffee') {
      const to = neighbor(from, group, now, null, true)?.actor;
      if (to) return { from, to, beat: 'share' };
    }
    return null;
  }

  function land(leg, actors, view, now) {
    const group = visible(actors, view);
    const catcher = group.find(a => a.id === leg.to.id);
    const sender = group.find(a => a.id === leg.from.id);
    if (!catcher || !sender || avoiding(sender.id, catcher.id, now)) return null;
    if (leg.beat === 'share' || leg.beat === 'thanks') {
      encourage(catcher.id, leg.beat === 'thanks' ? 'bold' : 'playful', now);
      nextGift = now + 12000;
      return null;
    }
    if (leg.script) {
      const { end, join } = leg.script;
      if (leg.beat === 'throw' && end !== 'keep' && energy(catcher.id, now) >= 2) {
        const to = end === 'pass' ? group.find(a => a.id === join) : sender;
        if (close(catcher, to, now) && energy(to.id, now) >= 2) {
          return { next: { from: catcher, to, beat: end, waving: end === 'pass', script: leg.script } };
        }
      }
      return { watch: catcher.id };
    }
    if (leg.beat === 'throw' && energy(catcher.id, now) >= 2) {
      const other = neighbor(catcher, group, now, sender.id, false);
      return { next: { from: catcher, to: other?.actor || sender, beat: other ? 'pass' : 'return', waving: !!other?.waving } };
    }
    return { watch: catcher.id };
  }
  return { seats, pick, offer, answer, open, after, land };
}
