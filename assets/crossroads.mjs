import { character } from './characters.mjs?v=props-16';

// A visitor can draw attention to a card by looking at it and moving on.
// Only the ID and the moment of departure stay in this tab.
export function createCrossroads({ goal, mood, energy }, { avoiding, opinion }) {
  let seen, lastCall;
  function noticed(id, now) {
    seen = { id, at: now };
  }
  function recentlySeen(id, now) {
    return seen?.id === id && now - seen.at < 3600;
  }
  function called(id, now) {
    lastCall = { id, at: now };
  }

  // Ask once on the approach and again at the next footfall. When a caller
  // is already waving, nobody else can take over that particular invitation.
  function crossing(plan, here, actors, view, now, answering) {
    const { lead, target, kind } = plan;
    if (plan.returning || !['tiptoe', 'visit', 'explore', 'greet'].includes(kind)
      || ['logo', 'footer'].includes(lead.id)) return null;
    if (!answering && lastCall && now - lastCall.at < 11000) return null;
    const traveler = character(lead.id);
    const temperament = mood(lead.id, now) || plan.mood || traveler.nature;
    const wish = goal(lead.id, 'play', now);
    const busy = plan.reply || energy(lead.id, now) < 2;
    let best = null, high = -Infinity;
    for (const caller of actors) {
      const { id, rect } = caller;
      if (id === target.id || id === lead.id || (answering && id !== answering)) continue;
      if (!answering && id === lastCall?.id && now - lastCall.at < 25000) continue;
      if (lead.filter && lead.filter !== 'all' && lead.filter !== caller.card.dataset.category) continue;
      if (rect.top < 0 || rect.bottom > view.height || rect.left < 0 || rect.right > view.width) continue;
      // The bystander is the one calling out to the traveler.
      if (avoiding(id, lead.id, now)) continue;
      const distance = Math.hypot((here.left + here.width / 2 - rect.left) / rect.width - .5,
        (here.top + here.height / 2 - rect.top) / rect.height - .5);
      if (distance > (view.mobile ? 1.24 : 1.72)) continue;
      const tired = energy(id, now) < 2;
      const wantsCoffee = lead.id === 'coffee' && tired;
      if (tired && !wantsCoffee) continue;

      const other = character(id);
      const invitation = goal(id, lead.node ? 'guest' : 'play', now);
      const invited = lead.node ? invitation?.from === lead.id
        : invitation?.to === lead.id || goal(id, 'call', now)?.to === lead.id;
      const friends = other.friend === lead.id || traveler.friend === id
        || opinion(id, lead.id, now) > .45 || opinion(lead.id, id, now) > .45;
      const noticed = recentlySeen(id, now);
      const reason = wantsCoffee ? 'rest' : invited ? 'invitation' : noticed ? 'attention'
        : friends ? 'friend' : other.nature === 'playful' && distance < 1.2 ? 'play' : null;
      if (!reason) continue;
      const pull = { rest: 8, invitation: 6, attention: 7, friend: 4, play: 2 }[reason]
        + (friends ? 1 : 0) + (wish?.to === id ? 2 : 0) - distance;
      if (pull <= high) continue;
      const resolve = { playful: 1, curious: 2, bold: 3, shy: 4 }[temperament]
        + (plan.source === 'minimax' && kind !== 'tiptoe' ? 1 : 0)
        + (wish?.to === target.id ? 1 : 0);
      high = pull;
      best = { caller, reason, turn: !busy && pull > resolve };
    }
    return best;
  }
  return { crossing, noticed, called, recentlySeen };
}
