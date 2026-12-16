import { neighborGap } from './staging.mjs?v=paper-1';

// A glimpse belongs near the visitor's starting point. Use real positions
// after filtering, restoring scroll or changing the number of columns.
export function openingSeats(actors) {
  if (actors.length<=2) return actors;
  const visible=[...actors].sort((a,b)=>a.rect.top-b.rect.top);
  const row=visible.filter(a=>a.rect.top-visible[0].rect.top<2);
  return row.length>1 ? row : visible.slice(0,2);
}

// Deadlines are measured from the END of a visible action. They are gates,
// never a backlog. The tab has nothing to make up when the visitor returns.
export function createRhythm(start, random = Math.random) {
  let next = start + 225 + random() * 210;
  let travelAt = start + 12500 + random() * 14500;
  const participated = new Map();

  function rest(now, ids, {seconds = 0, travel = false} = {}) {
    for (const [index,id] of ids.entries()) {
      // A quiet listener recovers before the initiator.
      const at = index ? now - 5500 : now;
      participated.set(id, Math.max(at, participated.get(id) ?? -Infinity));
    }
    const gap = travel ? 7500 + random() * 3500 : 3900 + random() * 2700;
    next = Math.max(next, now + (seconds ? seconds * 1000 : gap));
    if (travel) travelAt = now + 30000 + random() * 15000;
  }

  function hush(now) {
    next = Math.max(next, now + 3500);
    travelAt = Math.max(travelAt, now + 9000);
  }

  // Briefly lower the odds for both sides of a duet. No actor earns a debt
  // by staying off screen or by declining to join in.
  function freshness(id, now) {
    const elapsed = now - (participated.get(id) ?? -Infinity);
    return Math.min(1, Math.max(.15, (elapsed - 3000) / 14000));
  }

  function pick(items, weight) {
    if (!items.length) return null;
    const weights = items.map(weight);
    let cursor = random() * weights.reduce((a,b) => a+b, 0);
    for (const [i, value] of weights.entries()) {
      cursor -= value;
      if (cursor < 0) return items[i];
    }
    return items.at(-1);
  }

  function group(actors, gap, now, energy = []) {
    const lead = pick(actors, (a,i) => freshness(a.id,now) * (1 + (energy[i] ?? 4)));
    if (!lead) return null;
    const neighbors = [];
    for (const other of actors) {
      if (lead === other) continue;
      for (const axis of ['row','column']) {
        if (neighborGap(lead.rect, other.rect, axis, gap) !== null) neighbors.push({other,axis});
      }
    }
    const pair = pick(neighbors, n => freshness(n.other.id,now));
    const axis = pair?.axis ?? 'row';
    const peer = pair?.other;
    // Sometimes a third neighbor is in earshot. Include only connected
    // seats, then keep the roster order required by the director protocol.
    const seats = [lead,peer];
    if (peer && random() < .4) {
      const extra = actors.filter(a => !seats.includes(a) &&
        seats.some(s => neighborGap(s.rect,a.rect,axis,gap) !== null));
      seats.push(pick(extra, a => freshness(a.id,now)));
    }
    const cast = actors.filter(a => seats.includes(a)).map(a => a.id);
    return {lead, peer, stage:{axis, cast}};
  }

  return {
    get next() { return next; },
    canTravel: now => now >= travelAt && now >= next,
    // An abandoned trip also occupied the visitor's attention.
    depart(now) { travelAt = now + 30000; },
    rest, hush, group,
    proposal: (scenes, now) => pick(scenes, scene => freshness(scene.lead, now)),
  };
}
