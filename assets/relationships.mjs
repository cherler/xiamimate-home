import { character } from './characters.mjs?v=props-16';
import { landmarks } from './card-score.mjs?v=motives-18';

// A remembers what B did to A. A third party does not inherit that opinion.
export function createRelationships({ intend, feel, energy, receive }) {
  const memories = new Map(), listeningUntil = new Map();
  const key = (a, b) => a + '/' + b;
  // Meeting someone again must not renew an older favour or a refusal.
  function record(a, b, now, event) {
    for (const [pair, old] of memories) {
      if (old.at + 70000 <= now && !(old.helpUntil > now || old.quietUntil > now)) memories.delete(pair);
    }
    const pair = key(a, b);
    memories.set(pair, { at: -Infinity, ...memories.get(pair), ...event });
  }
  function impression(a, b, now) {
    const record = memories.get(key(a, b));
    if (!record || now - record.at >= 70000) return 0;
    return record.value * (1 - (now - record.at) / 70000);
  }
  function gratitude(a, b, now) {
    const until = memories.get(key(a, b))?.helpUntil;
    return until > now ? 3 * (until - now) / 180000 : 0;
  }
  function opinion(a, b, now) {
    return impression(a, b, now) + gratitude(a, b, now);
  }
  function avoiding(from, to, now) {
    const self = memories.get(key(from, to));
    // Teasing calls for distance on both sides. "No thanks" only restrains
    // the original asker. The other child is free to come back first.
    return self?.quietUntil > now || self?.avoidUntil > now || memories.get(key(to, from))?.avoidUntil > now;
  }
  function witness(actors, lead, target, trait, now) {
    const distance = (a, b) => Math.hypot(
      (a.left + a.width / 2 - b.left - b.width / 2) / a.width,
      (a.top + a.height / 2 - b.top - b.height / 2) / a.height);
    return actors.find(({ id, rect }) => id !== lead.id && id !== target.id
      && character(id).trait === trait && energy(id, now) >= 2 && rect.top >= 0
      && Math.min(distance(rect, lead.rect), distance(rect, target.rect)) < 1.95);
  }
  function meet(lead, target, actors, now, { kind = 'drop', reply = false } = {}) {
    const from = lead.id, to = target.id;
    const person = !landmarks.includes(from);
    const a = character(from), b = character(to);
    const previous = impression(to, from, now);
    const familiar = previous + gratitude(to, from, now) > .48;
    const tease = person && b.nature === 'shy' &&
      (kind === 'chase' || (a.trait === 'rascal' && !reply && kind !== 'hide'
        && !gratitude(from, to, now) && !gratitude(to, from, now)));
    const gift = from === 'coffee';
    const value = Math.max(-3, Math.min(3, previous + (tease ? -1 : 1)));
    const alarm = tease && previous < -.45;
    const feeling = alarm ? 'dodge' : tease ? 'startled'
      : familiar ? 'delighted' : gift ? 'thanks' : 'curious';
    record(to, from, now, { at: now, value, avoidUntil: alarm ? now + 18000 : 0 });
    if (kind === 'drop') receive(lead, target, now);

    let helper, action;
    if (tease) {
      feel(to, 'shy', now, alarm ? 18000 : 5000);
      if (alarm) {
        helper = witness(actors, lead, target, 'guardian', now);
        if (helper) {
          action = 'protect';
          feel(from, 'shy', now, 10500);
          intend(helper.id, 'reply', { to, mood: 'bold' }, now, 24000);
        }
      }
    } else {
      if (person && !reply && kind !== 'hide' && kind !== 'wave') {
        // An answer is a single initiative. It cannot queue another answer.
        intend(to, 'reply', { to: from, mood: b.nature }, now, 40000);
        if (familiar) feel(to, 'playful', now, 13000);
      }
      if (!gift && !reply && kind !== 'hide') {
        helper = witness(actors, lead, target, 'echo', now);
        if (helper && listeningUntil.get(helper.id) > now) helper = undefined;
        if (helper) {
          action = 'echo';
          listeningUntil.set(helper.id, now + 24000);
        }
      }
    }
    return { lead, target, feeling, helper, action };
  }
  return {
    meet, avoiding, opinion, gratitude,
    declined(asker, refuser, now) { record(asker, refuser, now, { quietUntil: now + 90000 }); },
    helped(recipient, helper, now) { record(recipient, helper, now, { helpUntil: now + 180000 }); },
  };
}
