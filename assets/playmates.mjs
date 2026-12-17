import { character } from './characters.mjs?v=props-16';
import { createMinds } from './minds.mjs?v=execution-1';
import { neighborGap } from './staging.mjs?v=paper-1';
import { createStories } from './stories.mjs?v=wishes-19';
import { createRelationships } from './relationships.mjs?v=wishes-19';
import { createCrossroads } from './crossroads.mjs?v=props-16';

const duration = { visit: 3370, swap: 4660, chase: 4080, hide: 3840, explore: 3590 };
const effort = { visit: 2, swap: 3, chase: 4, hide: 2, explore: 2 };
const paired = kind => kind === 'swap' || kind === 'chase';

// Neighbors can answer from their own seats when travel is unsafe. Do not
// recruit a hidden friend or turn a swap into a mock arrival.
function shortForm(kind, lead, target, view) {
  if (lead.id === target.id || target.rect.top < 0 || target.rect.bottom > view.height) return;
  if (!view.mobile && possible(kind, lead, target, view)) return;
  const action = { chase: 'dash', hide: 'peek', visit: 'wave' }[kind];
  const axis = view.mobile ? 'column' : 'row';
  if (action && neighborGap(lead.rect, target.rect, axis, view.gap ?? 16) !== null) return action;
}

// A landmark has a motive even when nobody has visited it yet.
const visitors = {
  logo:    { mood: 'playful', ms: 7240, friends: ['runner', 'games', 'guard'] },
  coffee:  { mood: 'shy', ms: 3360, friends: ['chaoshengli', 'putian-voice'] },
  filters: { mood: 'bold', ms: 2750, friends: ['chess'] },
  blog:    { mood: 'curious', ms: 3240, friends: ['putian-voice', 'atlas', 'cards'] },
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
  const minds = createMinds();
  const { energy, spend, feel, mood, mind, receive, goal, finish, suggest } = minds;
  const relationships = createRelationships(minds);
  const { meet, avoiding, opinion, gratitude } = relationships;
  const crossroads = createCrossroads(minds, { avoiding, opinion });
  const stories = createStories(minds, { ...relationships, recentlySeen: crossroads.recentlySeen }, random);
  const lastGame = new Map(), recent = [], visits = new Map();
  let completed = 0, rounds = 0, blocked = null;
  function remember(plan, played, now) {
    const { kind, lead, target } = plan;
    finish(plan, now, played);
    if (kind === 'greet') {
      visits.set(lead.id, ++rounds);
      if (played) receive(lead, target, now);
    } else {
      spend(lead.id, played ? effort[kind] : 4, now);
      if (paired(kind)) spend(target.id, played ? effort[kind] - 1 : 2, now);
      if (played) lastGame.set(kind, ++completed);
      else feel(lead.id, 'shy', now, 20000);
    }
    recent.push({ lead: lead.id, kind, to: target.id, result: played ? 'done' : 'caught' });
    if (recent.length > 3) recent.shift();
  }

  function invite(actors, view, now, places, stirred) {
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
        const proposal = goal(target.id, 'guest', now);
        const invited = proposal?.from === lead.id;
        const reply = last?.kind === 'explore' && last.to === lead.id && last.lead === target.id && last.result === 'done';
        let score = random() * 4 + (invited ? 5 : 0) + (reply ? 9 : 0);
        if (target === stirred && (lead.id === 'logo' || lead.id === 'footer')) score += 3.2;
        if (role.friends.includes(target.id)) score += 1.6;
        score += opinion(target.id, lead.id, now);
        if (lead.id === 'coffee') score += (4 - energy(target.id, now)) * 2;
        if (lead.id === 'filters' && lead.filter === 'all') score -= 2;
        if (view.mobile) score -= distance / 125;
        const absence = rounds - (visits.get(lead.id) ?? 0);
        score += Math.min(1.5, absence * .35);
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

  function rested(actor, view, now) {
    return actor.rect.top >= 0 && actor.rect.bottom <= view.height && energy(actor.id, now) > 0
      && !(blocked?.id === actor.id && now - blocked.at < (view.mobile ? 18000 : 9000));
  }

  function willing(kind, lead, target, now) {
    return !avoiding(lead.id, target.id, now) && (!paired(kind)
      || (energy(lead.id, now) >= 2 && energy(target.id, now) >= 2));
  }

  // One feasible destination per game, with a preference for familiar faces.
  // This is a hint. The same checks run again at departure, after any delay.
  function options(cast, actors, view, now, places) {
    return cast.map(id => {
      const lead = actors.find(a => a.id === id);
      if (!lead || !rested(lead, view, now)) return [];
      const { friend, place } = character(id);
      const choices = [];
      for (const kind of Object.keys(duration)) {
        const targets = kind === 'explore' ? places : actors;
        const candidates = targets.filter(target => willing(kind, lead, target, now)
          && (view.mobile && kind !== 'swap' ? shortForm(kind, lead, target, view) : possible(kind, lead, target, view)));
        if (!candidates.length) continue;
        const helper = kind === 'visit' && candidates.find(a => gratitude(id, a.id, now) > 0);
        const target = helper || candidates.find(a => a.id === friend || a.id === place) || candidates[choices.length % candidates.length];
        choices.push([kind, target.id]);
      }
      return choices;
    });
  }

  function choose(actors, view, now, places = [], desire) {
    const last = recent.at(-1);
    let best = null, high = -Infinity;
    for (const lead of actors) {
      if (desire && lead !== desire.lead) continue;
      if (!rested(lead, view, now)) continue;
      const { nature, favorite, friend, place } = character(lead.id);
      const wish = goal(lead.id, 'play', now);
      const answer = goal(lead.id, 'reply', now);
      const stamina = energy(lead.id, now);
      const impulse = mood(lead.id, now);
      for (const kind of Object.keys(duration)) {
        for (const target of kind === 'explore' ? places : actors) {
          if (desire) {
            if (desire.peer && target !== desire.peer) continue;
            if (desire.want==='explore' && kind!=='explore') continue;
            if (desire.want!=='play' && paired(kind)) continue;
            if (desire.want!=='mischief' && kind==='hide') continue;
          }
          const requested = wish?.kind === kind && wish.to === target.id;
          const short = requested && !wish.adapted && shortForm(kind, lead, target, view);
          if (!short && !possible(kind, lead, target, view)) continue;
          if (!willing(kind, lead, target, now)) continue;
          const invited = requested && (short || !view.mobile || kind === 'swap');
          const reply = !short && answer?.to === target.id && kind === 'visit';
          const returning = last?.to === lead.id && last.lead === target.id && last.result === 'done';
          // An appointment that survived a diversion should outrank the
          // routine swap before it expires, when both players are free.
          let score = random() * 3 + (invited ? 7 + Math.min(10, (now - wish.since) / 4500) : 0)
            + (favorite === kind ? 2 : 0);
          // In a column a full return visit cannot land. Let a feasible
          // invitation take precedence over another tiny step in place.
          if (reply) score += view.mobile ? 3 : 12;
          score += opinion(lead.id, target.id, now) + opinion(target.id, lead.id, now);
          // Novelty is a nudge, never an appointment for a particular trip.
          const missed = completed - (lastGame.get(kind) ?? 0);
          score += Math.min(2, Math.max(0, missed - 2) * .5);
          if (target.id === friend || target.id === place) score += 1.7;
          if (returning && kind !== last.kind) score += 3;
          if (impulse === 'shy') score += kind === 'hide' ? 4 : -4;
          if (impulse === 'bold' && paired(kind)) score += 2;
          if (impulse === 'playful' && kind === 'visit') score += 3;
          if (impulse === 'curious' && kind === 'explore') score += 3;
          score -= Math.max(0, effort[kind] - stamina) * 3;
          for (const event of recent) {
            if (event.kind === kind) score -= 4;
            if (event.lead === lead.id) score -= 3;
            if (event.to === target.id) score -= 1.5;
          }
          if (score <= high) continue;
          high = score;
          const attitude = impulse || (reply ? answer.mood : invited ? wish.mood : nature);
          const pace = { bold: .94, playful: .98, curious: 1.03, shy: 1.08 }[attitude];
          best = { lead, target, kind, reply, mood: attitude, source: desire ? 'wish' : invited ? 'minimax' : 'local',
            ...(short && { short }),
            ms: short ? Math.round(1820 * pace) : view.mobile ? (kind === 'swap' ? 2650 : 1820) : Math.round(duration[kind] * pace) };
        }
      }
    }
    return best;
  }

  return {
    choose, invite, options, remember, receive, suggest, mind, meet, avoiding, stories, ...crossroads,
    // Give the next real choice a different starting mood. No new goal,
    // stamina or invitation, and nothing to undo if the glance went unseen.
    afterImitation({actor}, answer, now) {
      if (answer === 'caught') feel(actor.id, 'shy', now, 10500);
      if (answer === 'encourage') feel(actor.id, 'playful', now, 13000);
    },
    experience:relationships.experience, consequence:relationships.consequence,
    recall:relationships.recall, finishMemory:relationships.finishMemory,
    cautious:relationships.cautious, forgetExperiences:relationships.forgetExperiences,
    deferred(plan, now) {
      finish(plan, now, false);
      blocked = { id: plan.lead.id, at: now };
    },
    history(cast, now) {
      return { recent: recent.slice(), energy: cast.map(id => energy(id, now)) };
    },
  };
}
