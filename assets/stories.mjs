import { character } from './characters.mjs?v=world-1';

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
  function open(plan, actors, view, now) {
    const group = visible(actors, view);
    const from = group.find(a => a.id === plan.lead.id);
    const to = group.find(a => a.id === plan.target.id);
    if (!from || !to || from === to || plan.kind !== 'tiptoe' || energy(from.id, now) < 2
      || avoiding(from.id, to.id, now) || distance(from.rect, to.rect) > 1.75) return null;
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
    if (leg.beat === 'throw' && energy(catcher.id, now) >= 2) {
      const other = neighbor(catcher, group, now, sender.id, false);
      return { next: { from: catcher, to: other?.actor || sender, beat: other ? 'pass' : 'return', waving: !!other?.waving } };
    }
    return { watch: catcher.id };
  }
  return { open, after, land };
}
