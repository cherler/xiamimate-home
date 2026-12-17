import { character } from './characters.mjs?v=props-16';
import { readStory } from './card-score.mjs?v=wishes-19';

// Only the paper fields from verified MiniMax-M3.1-Flash scores. A matching
// group may use one while waiting for a live plan, after its usual rest.
const saved = [
  { id: '1fc3f6a30065', axis: 'row', seats: ['runner', 'cards', 'chess'], scenes: [
    { lead: 'cards', story: { to: 'chess', reply: 'relent', end: 'return' } },
    { lead: 'chess', story: { to: 'cards', reply: 'accept', end: 'pass', join: 'runner' } },
  ] },
  { id: 'c66e6b95af4e', axis: 'row', seats: ['runner', 'cards'], scenes: [
    { lead: 'runner', story: { to: 'cards', reply: 'relent', end: 'return' } },
    { lead: 'cards', story: { to: 'runner', reply: 'accept', end: 'keep' } },
  ] },
  { id: '0755fe23e392', axis: 'column', seats: ['runner', 'cards'], scenes: [
    { lead: 'runner', story: { to: 'cards', reply: 'relent', end: 'return' } },
    { lead: 'cards', story: { to: 'runner', reply: 'decline', end: 'keep' } },
  ] },
  { id: 'f04ef2204b93', axis: 'row', seats: ['runner', 'atlas', 'chess'], scenes: [
    { lead: 'runner', story: { to: 'atlas', reply: 'accept', end: 'pass', join: 'chess' } },
    { lead: 'atlas', story: { to: 'chess', reply: 'relent', end: 'return' } },
    { lead: 'chess', story: { to: 'atlas', reply: 'accept', end: 'pass', join: 'runner' } },
  ] },
  { id: '1cd76861dd53', axis: 'row', seats: ['runner', 'atlas'], scenes: [
    { lead: 'runner', story: { to: 'atlas', reply: 'relent', end: 'return' } },
    { lead: 'atlas', story: { to: 'runner', reply: 'accept', end: 'keep' } },
  ] },
  { id: 'b0b5cbb5d6ff', axis: 'column', seats: ['runner', 'atlas'], scenes: [
    { lead: 'runner', story: { to: 'atlas', reply: 'relent', end: 'return' } },
    { lead: 'atlas', story: { to: 'runner', reply: 'accept', end: 'keep' } },
  ] },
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
export function createStories({ energy, goal, encourage, mood }, { avoiding, opinion, recentlySeen, declined, helped, cautious }, random) {
  let nextGift = 0;
  // One plane, and at most one outstanding thank-you per child. Keep IDs,
  // never seats, DOM nodes, timers or a copy of the director's proposal.
  const pending = new Map();
  const close = (a, b, now) => a && b && a.id !== b.id && !avoiding(a.id, b.id, now)
    && distance(a.rect, b.rect) <= 1.75;

  function rememberHelp(from, to, now, immediate = false) {
    helped(from, to, now);
    const key = 'thanks/' + from;
    if (immediate) pending.delete(key);
    else pending.set(key, { from, to, beat: 'thanks', since: now });
  }

  // Commit only at the actual end of an exchange. A volunteer can disappear
  // between raising a hand and catching the plane. A pass can stop short.
  function finishPaper(leg, owner, now) {
    pending.delete('plane');
    if (leg.script?.reply === 'decline') {
      declined(leg.script.lead, leg.script.to, now);
      if (leg.beat === 'rescue') rememberHelp(leg.from.id, owner, now);
    } else if (leg.beat !== 'return') {
      pending.set('plane', { from: owner, to: leg.from.id, beat: 'return', since: now });
    }
    if (!leg.live) return { watch: owner };
    // Complete a record for the existing outcome protocol only now. A raised
    // hand is not a receipt if the volunteer has since stepped away.
    const script = { end: 'keep', ...leg.script };
    if (script.reply === 'decline' && leg.beat !== 'rescue') delete script.join;
    return { watch: owner, script };
  }

  function followUp(actors, view, now, meeting) {
    if (!pending.size) return null;
    const group = visible(actors, view);
    for (const [key, idea] of pending) {
      const age = now - idea.since;
      if (age >= 120000) { pending.delete(key); continue; }
      if (meeting && !(meeting.includes(idea.from) && meeting.includes(idea.to))) continue;
      if (age < 5500 || (idea.beat === 'thanks' && now < nextGift)) continue;
      const from = group.find(a => a.id === idea.from);
      const to = group.find(a => a.id === idea.to);
      if (!close(from, to, now) || energy(from.id, now) < 2 || energy(to.id, now) < 2) continue;
      if (cautious(from.id, to.id, now) || cautious(to.id, from.id, now)) continue;
      // Once launched, cancellation must not cause another attempt.
      pending.delete(key);
      return { from, to, beat: idea.beat, memory: true };
    }
    return null;
  }

  // Pass only the IDs of a contiguous group in its current seating order.
  // The cast is at most three. After a swap DOM order can be misleading.
  function seats(cast, axis, actors, view, now) {
    const edge = axis === 'column' ? 'top' : 'left';
    const group = visible(actors, view).filter(a => cast.includes(a.id) && energy(a.id, now) >= 2)
      .sort((a, b) => a.rect[edge] - b.rect[edge]);
    // Seating is undirected. Recheck the actual invitation in offer().
    const neighbors = (a, b) => close(a, b, now) || close(b, a, now);
    for (let i = 1; i < group.length; i++) {
      if (!neighbors(group[i - 1], group[i])) continue;
      const count = neighbors(group[i], group[i + 1]) ? 3 : 2;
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

  function fold(lead, peer, actors, view, now) {
    const pair = offer({ lead: lead.id, to: peer.id }, actors, view, now);
    if (!pair || cautious(lead.id, peer.id, now)) return null;
    return { from: pair.from, to: pair.to, beat: 'fold' };
  }

  const shy = (id, now) => (mood(id, now) || character(id).nature) === 'shy';

  // The target sees the paper after the fold. If it declines, someone
  // within reach of the sender can volunteer without joining the flight yet.
  function replyTo(leg, actors, view, now) {
    const pair = fold(leg.from, leg.to, actors, view, now);
    if (!pair) return null;
    const { from, to } = pair;
    const timid = shy(to.id, now);
    const friend = character(to.id).friend === from.id;
    const interest = .75 + (friend ? .1 : 0) + .07 * opinion(to.id, from.id, now)
      + (recentlySeen(to.id, now) ? .08 : 0) - (timid ? .2 : 0);
    const chance = cautious(to.id, from.id, now) ? 0 : Math.min(.93, interest);
    const roll = random();
    const reply = roll >= chance ? 'decline' : roll < chance * (timid ? .45 : .7) ? 'accept' : 'relent';
    const other = reply === 'decline' && neighbor(from, visible(actors, view), now, to.id, false, true);
    const volunteer = other && (other.waving || random() < .65) ? other.actor : null;
    const script = { lead: from.id, to: to.id, reply, ...(volunteer && { join: volunteer.id }) };
    return { from, to, volunteer, script, live: true };
  }

  function answer(cue, actors, view, now) {
    const { script } = cue;
    const fresh = offer(script, actors, view, now);
    if (!fresh) return null;
    const { from, to, volunteer } = fresh;
    const state = cue.live ? { live: true } : {};
    if (cue.live && (cautious(from.id, to.id, now)
      || (script.reply !== 'decline' && cautious(to.id, from.id, now)))) return null;
    if (script.reply !== 'decline') return { next: { from, to, beat: 'throw', script, ...state } };
    if (!cue.volunteer || !volunteer || (cue.live && (cautious(volunteer.id, from.id, now)
      || cautious(from.id, volunteer.id, now)))) return finishPaper(cue, from.id, now);
    return { next: { from, to: volunteer, beat: 'rescue', script, ...state } };
  }

  function open(plan, actors, view, now) {
    const group = visible(actors, view);
    const from = group.find(a => a.id === plan.lead.id);
    const to = group.find(a => a.id === plan.target.id);
    if (!close(from, to, now) || plan.kind !== 'tiptoe' || energy(from.id, now) < 2) return null;
    return { from, to, beat: 'throw' };
  }

  function neighbor(from, group, now, except, sharing, interestedOnly = false) {
    const me = character(from.id);
    const wants = (a, b) => goal(a, 'play', now)?.to === b || goal(a, 'call', now)?.to === b;
    let best, high = -Infinity;
    for (const actor of group) {
      const { id } = actor;
      if (id === from.id || id === except || avoiding(from.id, id, now)) continue;
      const away = distance(actor.rect, from.rect);
      if (away > 1.7) continue;
      const asks = wants(id, from.id);
      const invited = asks || wants(from.id, id);
      const noticed = recentlySeen(id, now);
      const friend = me.friend === id || character(id).friend === from.id;
      const trust = opinion(id, from.id, now) + opinion(from.id, id, now);
      const tired = 4 - energy(id, now);
      if (interestedOnly && ((!invited && !noticed && !friend && trust <= .48)
        || cautious(id, from.id, now) || cautious(from.id, id, now) || avoiding(id, from.id, now))) continue;
      if (sharing && !tired && !friend && trust <= 0) continue;
      if (!sharing && (tired > 2 || (me.nature === 'shy' && !invited && trust <= 0))) continue;
      const motive = sharing ? tired * 6 : invited ? 9 : noticed ? 4 : 0;
      const score = motive + (friend ? 2 : 0) + trust - away + random() * .8;
      if (score > high) { best = { actor, waving: asks || noticed }; high = score; }
    }
    return best;
  }

  function after(exchange, actors, view, now) {
    // If they happen to meet, there's no need to wait for a free outing.
    if (exchange.lead.card && !exchange.action && ['delighted', 'curious'].includes(exchange.feeling)) {
      return followUp(actors, view, now, [exchange.lead.id, exchange.target.id]);
    }
    const group = visible(actors, view);
    const from = group.find(a => a.id === exchange.target.id);
    if (!from) return null;
    if (exchange.action === 'protect') {
      const to = group.find(a => a.id === exchange.helper?.id);
      if (to) {
        const immediate = now >= nextGift && !avoiding(from.id, to.id, now);
        rememberHelp(from.id, to.id, now, immediate);
        if (immediate) return { from, to, beat: 'thanks' };
      }
    }
    if (exchange.lead.id === 'coffee' && now >= nextGift) {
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
    if (leg.live && !close(sender, catcher, now)) return null;
    if (leg.beat === 'share' || leg.beat === 'thanks') {
      if (leg.beat === 'share') rememberHelp(catcher.id, sender.id, now);
      encourage(catcher.id, leg.beat === 'thanks' ? 'bold' : 'playful', now);
      nextGift = now + 12000;
      return null;
    }
    if (leg.memory) return null;
    if (leg.live && leg.beat === 'throw') {
      if (energy(catcher.id, now) < 2) return finishPaper(leg, catcher.id, now);
      const other = neighbor(catcher, group, now, sender.id, false, true);
      const roll = random();
      const pass = other && roll < (other.waving ? .88 : .42);
      const sendBack = roll < (shy(catcher.id, now) ? .29 : .52) + .06 * opinion(catcher.id, sender.id, now)
        && close(catcher, sender, now) && !cautious(catcher.id, sender.id, now) && energy(sender.id, now) >= 2;
      if (!pass && !sendBack) return finishPaper(leg, catcher.id, now);
      const end = pass ? 'pass' : 'return';
      const to = pass ? other.actor : sender;
      const script = { ...leg.script, end, ...(pass && { join: to.id }) };
      return { next: { from: catcher, to, beat: end, waving: !!(pass && other.waving), script, live: true } };
    }
    if (leg.script) {
      const { end, join } = leg.script;
      if (leg.beat === 'throw' && end !== 'keep' && energy(catcher.id, now) >= 2) {
        const to = end === 'pass' ? group.find(a => a.id === join) : sender;
        if (close(catcher, to, now) && energy(to.id, now) >= 2) {
          return { next: { from: catcher, to, beat: end, waving: end === 'pass', script: leg.script } };
        }
      }
      return finishPaper(leg, catcher.id, now);
    }
    if (leg.beat === 'throw' && energy(catcher.id, now) >= 2) {
      const other = neighbor(catcher, group, now, sender.id, false);
      return { next: { from: catcher, to: other?.actor || sender, beat: other ? 'pass' : 'return', waving: !!other?.waving } };
    }
    return finishPaper(leg, catcher.id, now);
  }
  function clear() { pending.clear(); nextGift = 0; }
  return { seats, pick, offer, fold, replyTo, answer, open, after, land, followUp, clear };
}
