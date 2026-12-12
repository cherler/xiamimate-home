// One short-lived intention of each kind per actor. No storage, geometry,
// raw model text or pointer history. A refresh starts a new playground.
export function createMinds() {
  const actors = new Map();
  function state(id) {
    if (!actors.has(id)) actors.set(id, { left: 4, restedAt: 0, calmAt: 0 });
    return actors.get(id);
  }
  function energy(id, now) {
    const self = state(id);
    return Math.min(4, self.left + Math.floor(Math.max(0, now - self.restedAt) / 12000));
  }
  function feel(id, mood, now, ms) {
    Object.assign(state(id), { mood, calmAt: now + ms });
  }
  function mood(id, now) {
    const self = state(id);
    return now < self.calmAt ? self.mood : null;
  }
  function spend(id, amount, now) {
    Object.assign(state(id), { left: Math.max(0, energy(id, now) - amount), restedAt: now });
  }
  function encourage(id, mood, now) {
    // Restore one point without restarting the recipient's rest clock.
    if (energy(id, now) < 4) state(id).left++;
    feel(id, mood, now, 12000);
  }
  function receive(lead, target, now) {
    if (lead.id === 'coffee') {
      Object.assign(state(target.id), { left: 4, restedAt: now });
      feel(target.id, 'playful', now, 20000);
    } else if (lead.id === 'logo' || lead.id === 'footer') {
      feel(target.id, 'bold', now, 14000);
    } else if (!mood(target.id, now)) feel(target.id, 'curious', now, 9000);
  }

  function intend(id, slot, idea, now, lifetime = 60000) {
    const self = state(id);
    if (!idea || self[slot]?.until > now) return;
    self[slot] = { ...idea, since: now, ready: now, until: now + lifetime };
  }
  function goal(id, slot, now) {
    const idea = state(id)[slot];
    return idea && idea.ready <= now && idea.until > now ? idea : null;
  }
  function finish(plan, now, reached) {
    const guest = plan.kind === 'greet';
    const self = state(guest ? plan.target.id : plan.lead.id);
    const slot = guest ? 'guest' : plan.reply ? 'reply' : 'play', idea = self[slot];
    if (!idea || (guest ? idea.from !== plan.lead.id :
      (idea.to !== plan.target.id || (!plan.reply && idea.kind !== plan.kind)))) return;
    if (reached) delete self[slot];
    else {
      idea.ready = now + 9000;
      if (plan.short) idea.adapted = true;
    }
  }
  function suggest(scenes, now = 0) {
    for (const s of scenes) {
      intend(s.lead, 'play', s.play, now);
      intend(s.lead, 'guest', s.guest, now);
      if (s.partner && s.beats?.some(b => b[1] >= 2)) {
        intend(s.lead, 'call', { to: s.partner }, now, 24000);
      }
    }
  }

  return { energy, feel, mood, spend, encourage, receive, intend, goal, finish, suggest,
    mind(id, now) { return { energy: energy(id, now), mood: mood(id, now) }; } };
}
