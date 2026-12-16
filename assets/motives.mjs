import { character } from './characters.mjs?v=props-16';

// Pick a cause first. Only when it becomes visible do we ask the other
// player to respond. All references are to real seats in the current tab.
export const habits = {
  skater:'balance', messenger:'slip', strategist:'ponder', guardian:'scan',
  rascal:'rev', host:'steam', collector:'shuffle', organizer:'branch',
  weigher:'weigh', echo:'listen', observer:'orbit', forecaster:'plot',
};

function habit(actor) {
  if (actor.node) return 'landmark';
  const role = character(actor.id);
  return role.prop && habits[role.trait] || 'rustle';
}

export function createMotives(mates, random = Math.random) {
  let last;
  const missed = new Map();
  const recent = (actors, now) => last && now-last.at < 24000
    ? actors.find(a=>a.id===last.id) || null : null;

  function plan(lead, peer, now, {scene, prop, kind, distant = false} = {}) {
    if (peer === lead) peer = null;
    const landmark = lead.node ? lead : peer?.node ? peer : null;
    const role = character(lead.id);
    let motive = scene?.motive;
    if (kind === 'greet') motive = lead.id === 'coffee' ? 'care' : 'notice';
    else if (kind === 'explore' || prop === 'borrow') motive = 'notice';
    else if (prop === 'tease') motive = 'entice';
    else if (!motive) {
      if (kind === 'chase' || scene?.gesture === 'dash') motive = 'race';
      else if (peer && role.trait==='guardian' && mates.mind(peer.id,now).energy < 3) motive = 'care';
      else if (peer && !prop && (recent([peer],now) || scene?.gesture === 'listen')) motive = 'notice';
      else if (peer && !prop && (role.trait==='messenger' || role.nature==='playful')) motive = 'entice';
      else if (!prop && ['skater','rascal'].includes(role.trait) && random()<.46) motive = 'race';
      else motive = 'practice';
    }

    const watch = peer && (motive==='notice' || motive==='care');
    const source = watch ? peer : lead, listener = watch ? lead : peer;
    let cue = motive==='care' ? 'sigh' : motive==='race' ? 'windup' : habit(source);
    // A faint rustle can recall the last movement without replaying the
    // same flourish. Don't hide the object if it is about to change hands.
    if (!prop && !source.node && !['sigh','windup'].includes(cue) &&
        recent([source],now) && random()<.6) cue='rustle';
    const slow = ['ponder','steam','slip','sigh'].includes(cue);
    const ms = Math.round((landmark ? 1020 : slow ? 760 : cue==='windup' ? 460 : 560) + 300*random());
    return {lead, peer, source, listener, landmark, motive, cue, ms, kind, distant};
  }

  function answer({lead, peer, source, listener, landmark, kind, distant}, now) {
    if (!listener) return 'alone';
    // A landmark can check on someone without requiring them to answer.
    if (landmark) return 'join';
    const a=source.id, b=listener.id;
    const me = mates.mind(b,now), you = mates.mind(a,now);
    if (!me.energy || mates.avoiding(a,b,now) || mates.avoiding(b,a,now)
        || missed.get(a+'/'+b)>now) return 'ignore';
    const role = character(b);
    let interest = .61 + (me.energy - 3)*.08;
    if (role.friend===a || character(a).friend===b) interest+=.14;
    if (distant) interest-=.25;
    if (me.mood==='shy' || role.nature==='shy') interest-=.15;
    if (me.mood==='curious' || mates.recentlySeen(b,now)) interest+=.09;
    if (you.energy < 2 && role.trait==='guardian') interest+=.18;
    if (kind==='swap' && (mates.mind(lead.id,now).energy < 2 || mates.mind(peer.id,now).energy < 2)) return 'ignore';
    const roll = random(), join = Math.min(.88,interest);
    return roll<join ? 'join' : roll<Math.min(.95,join+.14) ? 'hesitate' : 'ignore';
  }

  return {
    plan, answer, recent,
    remember(id,at) { last={id,at}; },
    dismiss({source,listener}, now) {
      for (const [pair,until] of missed) if (until<=now) missed.delete(pair);
      if (listener) missed.set(source.id+'/'+listener.id, now+18000);
    },
    clear() { last=null; missed.clear(); },
  };
}
