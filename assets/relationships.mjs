import { character } from './characters.mjs?v=world-1';
import { landmarks } from './card-score.mjs?v=execution-1';

// A remembers what B did to A. A third party does not inherit that opinion.
export function createRelationships({ intend, feel, energy, receive }) {
  const memories = new Map(), listeningUntil = new Map();
  const key = (a, b) => a + '/' + b;
  function opinion(a, b, now) {
    const record = memories.get(key(a, b));
    if (!record || now - record.at > 70000) return 0;
    return record.value * (1 - (now - record.at) / 70000);
  }
  function wary(a, b, now) {
    return memories.get(key(a, b))?.avoidUntil > now;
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
    const previous = opinion(to, from, now);
    const tease = person && b.nature === 'shy' &&
      (kind === 'chase' || (a.trait === 'rascal' && !reply && kind !== 'hide'));
    const gift = from === 'coffee';
    const value = Math.max(-3, Math.min(3, previous + (tease ? -1 : 1)));
    const alarm = tease && previous < -.45;
    const feeling = alarm ? 'dodge' : tease ? 'startled'
      : previous > .48 ? 'delighted' : gift ? 'thanks' : 'curious';
    for (const [pair, event] of memories) if (now - event.at > 70000) memories.delete(pair);
    memories.set(key(to, from), { at: now, value, avoidUntil: alarm ? now + 18000 : 0 });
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
        if (previous > .48) feel(to, 'playful', now, 13000);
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
  return { meet, wary, opinion };
}
