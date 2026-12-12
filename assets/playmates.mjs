// Likes influence both whom a child seeks out and how they travel. MiniMax
// can suggest a completely different game, even with someone in another row.
const likes = {
  guard:          ['bold',    'chase',   'games',       'logo'],
  games:          ['playful', 'visit',   'cslab',       'coffee'],
  chaoshengli:    ['shy',     'hide',    'putian-voice','coffee'],
  crossborder:    ['curious', 'swap',    'astrolabe',   'filters'],
  'putian-voice': ['shy',     'hide',    'chaoshengli', 'blog'],
  astrolabe:      ['curious', 'explore', 'model-lab',   'footer'],
  atlas:          ['playful', 'swap',    'model-lab',   'github'],
  cslab:          ['bold',    'visit',   'guard',       'filters'],
  'model-lab':    ['curious', 'explore', 'atlas',       'about'],
};

const duration = { visit: 3370, swap: 4660, chase: 4080, hide: 3840, explore: 3590 };
const effort = { visit: 2, swap: 3, chase: 4, hide: 2, explore: 2 };
const paired = kind => kind === 'swap' || kind === 'chase';

// A landmark has a motive even when nobody has visited it yet.
const visitors = {
  logo:    { mood: 'playful', ms: 7240, friends: ['games', 'guard'] },
  coffee:  { mood: 'shy', ms: 3360, friends: ['chaoshengli', 'putian-voice'] },
  filters: { mood: 'bold', ms: 2750, friends: [] },
  blog:    { mood: 'curious', ms: 3240, friends: ['putian-voice', 'atlas'] },
  github:  { mood: 'bold', ms: 3010, friends: ['cslab', 'model-lab'] },
  about:   { mood: 'shy', ms: 3460, friends: ['guard', 'chaoshengli'] },
  footer:  { mood: 'curious', ms: 6820, friends: ['atlas', 'astrolabe'] },
};

// The server can suggest a playmate, but only this tab knows where they sit.
function possible(kind, lead, target, view) {
  if (lead === target) return false;
  const a = lead.rect, b = target.rect;
  if (view.mobile) {
    const dx = Math.abs(a.left + a.width / 2 - b.left - b.width / 2);
    const dy = Math.abs(a.top + a.height / 2 - b.top - b.height / 2);
    if (kind === 'visit') return dy < a.height + 55;
    // Two fully visible neighbors can trade places in a single column.
    // Do not pull the next card up from below the fold while someone reads.
    return kind === 'swap' && dx < view.width * .14 && Math.min(a.width, b.width) > view.width * .72
      && b.top >= 0 && b.bottom <= view.height && Math.abs(a.height - b.height) < 40
      && dy >= Math.max(a.height, b.height) * .84 && dy < (a.height + b.height) / 2 + 52;
  }
  if (kind === 'explore') return target.node && Math.abs(a.top - b.top) > 80;
  if (kind === 'hide') return b.top > 165;
  if (!paired(kind)) return true;
  if (b.top < 0 || b.bottom > view.height || Math.abs(a.top - b.top) > 2
    || Math.abs(a.width - b.width) > 2 || Math.abs(a.height - b.height) > 2) return false;
  const middle = a.top + a.height / 2;
  return kind === 'swap' || Math.max(Math.min(view.height, view.bottom) - middle,
    middle - Math.max(0, view.top)) >= 265;
}

export function createPlaymates(random = Math.random) {
  const wishes = new Map(), tired = new Map(), lastGame = new Map(), recent = [];
  const invitations = new Map(), visits = new Map();
  let completed = 0, rounds = 0;
  function energy(id, now) {
    const rest = tired.get(id);
    return rest ? Math.min(4, rest.left + Math.floor((now - rest.at) / 12000)) : 4;
  }
  function remember(plan, played, now) {
    const { kind, lead, target } = plan;
    const rest = (id, cost) => tired.set(id, { at: now, left: Math.max(0, energy(id, now) - cost) });
    if (kind === 'greet') {
      visits.set(lead.id, ++rounds);
      if (plan.source === 'minimax') invitations.delete(target.id);
    } else {
      rest(lead.id, played ? effort[kind] : 4);
      if (paired(kind)) rest(target.id, played ? effort[kind] - 1 : 2);
      if (played) lastGame.set(kind, ++completed);
      if (plan.source === 'minimax') wishes.delete(lead.id);
    }
    recent.push({ lead: lead.id, kind, to: target.id, result: played ? 'done' : 'caught' });
    if (recent.length > 3) recent.shift();
  }

  function invite(actors, view, now, places) {
    const last = recent.at(-1);
    let best = null, high = -Infinity;
    for (const lead of places) {
      const role = visitors[lead.id];
      if (!role) continue;
      for (const target of actors) {
        if (target.rect.top < 0 || target.rect.top + 155 > view.height) continue;
        if (lead.filter && lead.filter !== 'all' && target.card.dataset.category !== lead.filter) continue;
        const distance = Math.abs(lead.rect.top - target.rect.top);
        if (view.mobile && distance > 400) continue;
        const proposal = invitations.get(target.id);
        const invited = proposal?.from === lead.id;
        const reply = last?.kind === 'explore' && last.to === lead.id && last.lead === target.id && last.result === 'done';
        let score = random() * 4 + (invited ? 5 : 0) + (reply ? 9 : 0);
        if (role.friends.includes(target.id)) score += 1.6;
        if (lead.id === 'coffee') score += 4 - energy(target.id, now);
        if (lead.id === 'filters' && lead.filter === 'all') score -= 2;
        if (!rounds && (lead.id === 'logo' || lead.id === 'coffee')) score += 1.8;
        if (view.mobile) score -= distance / 125;
        const absence = rounds - (visits.get(lead.id) ?? 0);
        score += Math.min(10, absence * 1.7);
        if (rounds && absence === 0) score -= 10;
        if (recent.some(e => e.kind === 'greet' && e.to === target.id)) score -= 2;
        if (score <= high) continue;
        high = score;
        best = { kind: 'greet', lead, target, mood: invited ? proposal.mood : role.mood,
          ms: view.mobile ? (['logo', 'footer'].includes(lead.id) ? 6080 : 2240) : role.ms,
          source: invited ? 'minimax' : 'local' };
      }
    }
    return best;
  }

  function choose(actors, view, now, places = []) {
    const last = recent.at(-1);
    const first = !completed && recent.every(e => e.kind === 'greet');
    let best = null, high = -Infinity;
    for (const lead of actors) {
      if (lead.rect.top < 0 || lead.rect.bottom > view.height || !likes[lead.id]) continue;
      const [nature, favorite, friend, place] = likes[lead.id];
      const wish = wishes.get(lead.id);
      const stamina = energy(lead.id, now);
      const justCaught = last?.lead === lead.id && last.result === 'caught';
      for (const kind of Object.keys(duration)) {
        for (const target of kind === 'explore' ? places : actors) {
          if (!possible(kind, lead, target, view)) continue;
          const invited = wish?.kind === kind && wish.to === target.id;
          const returning = last?.to === lead.id && last.lead === target.id && last.result === 'done';
          let score = random() * 3 + (invited ? 7 : 0) + (favorite === kind ? 2 : 0);
          // A shared score may keep proposing the same games. Give the ones
          // missing from that score a turn during a longer visit.
          const missed = completed - (lastGame.get(kind) ?? 0);
          score += Math.min(10, Math.max(0, missed - 2) * 4);
          if (target.id === friend || target.id === place) score += 1.7;
          if (returning && kind !== last.kind) score += 3;
          if (justCaught || (paired(kind) && energy(target.id, now) < 2)) score -= 7;
          score -= Math.max(0, effort[kind] - stamina) * 3;
          for (const event of recent) {
            if (event.kind === kind) score -= 4;
            if (event.lead === lead.id) score -= 3;
            if (event.to === target.id) score -= 1.5;
          }
          // Make the first outing unmistakable. Give the first pair who want
          // to trade seats a chance before returning to slower solo scenes.
          if (first && lead.id === 'games') score += 4;
          if (first && kind === 'visit' && Math.abs(target.rect.top - lead.rect.top) > 170) score += 3;
          if (completed === 1 && !lastGame.has('swap') && kind === 'swap') score += 10;
          if (score <= high) continue;
          high = score;
          const mood = justCaught ? 'shy' : invited ? wish.mood : nature;
          const pace = { bold: .94, playful: .98, curious: 1.03, shy: 1.08 }[mood];
          best = { lead, target, kind, mood, source: invited ? 'minimax' : 'local',
            ms: view.mobile ? (kind === 'swap' ? 2650 : 1820) : Math.round(duration[kind] * pace) };
        }
      }
    }
    return best;
  }

  return {
    choose, invite, remember,
    suggest(scenes) {
      for (const { lead, play, guest } of scenes) {
        if (play) wishes.set(lead, play);
        if (guest) invitations.set(lead, guest);
      }
    },
    history(cast, now) {
      return { recent: recent.slice(), energy: cast.map(id => energy(id, now)) };
    },
  };
}
