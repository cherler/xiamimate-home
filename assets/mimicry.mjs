import { character } from './characters.mjs?v=props-16';
import { habit } from './motives.mjs?v=wishes-19';
import { neighborGap } from './staging.mjs?v=paper-1';

// A memory belongs to a particular onlooker, not to a position. It contains
// no future action, ending, screen coordinates, pointer data or DOM references.
export function createMimicry(mates, random=Math.random) {
  const glimpses=new Map(), familiar=new Map();
  const pair=(a,b)=>[a,b].sort().join('/');
  let quietUntil=0;

  function nearby(a,b,view,now) {
    const ready=person=>{
      const r=person?.rect;
      return r && person.card && character(person.id).prop && r.width>=220 && r.top>=0 &&
        r.left>=-1 && r.bottom<=view.height && r.right<=view.width+1 && mates.mind(person.id,now).energy>=2;
    };
    if (!ready(a) || !ready(b) || a.id===b.id) return false;
    const wary=(x,y)=>mates.avoiding(x.id,y.id,now) || mates.cautious(x.id,y.id,now);
    return !wary(a,b) && !wary(b,a) && ['row','column'].some(axis=>
      neighborGap(a.rect,b.rect,axis,view.gap)!==null);
  }
  function recognizable({source,cue}) {
    return source?.card && character(source.id).prop && cue===habit(source);
  }
  function curious(a,b,now) {
    const role=character(a.id), mood=mates.mind(a.id,now).mood || role.nature;
    return ({curious:.67,playful:.61,bold:.45,shy:.32})[mood]
      + (role.friend===b.id ? .14 : 0) + (mates.recentlySeen(a.id,now) ? .08 : 0);
  }

  function watch(idea,actors,view,now) {
    const {source,listener}=idea;
    // A conversation already has a listener. Never choreograph a crowd.
    if (listener || !recognizable(idea) || now<quietUntil) return null;
    let best=null, high=0;
    for (const a of actors) {
      if (!nearby(a,source,view,now) || familiar.get(pair(a.id,source.id))>now) continue;
      const score=curious(a,source,now)-random();
      if (score>high) { high=score; best=a; }
    }
    return best;
  }

  function remember(idea,observer,actors,view,now) {
    if (!observer || !recognizable(idea) || now<quietUntil) return false;
    const actor=actors.find(a=>a.card===observer.card);
    const other=actors.find(a=>a.card===idea.source.card);
    if (!nearby(actor,other,view,now) || familiar.get(pair(actor.id,other.id))>now) return false;
    const old=glimpses.get(actor.id);
    if (old?.from===other.id && now-old.at<24000) return false;
    glimpses.set(actor.id,{from:other.id,cue:idea.cue,at:now});
    return true;
  }

  // Only someone already taking a turn can try it. A wish may be expressed
  // by imitation only if both its intent and its named partner agree.
  function tryIt({lead,peer,want},actors,view,now) {
    if (now<quietUntil || (want && !['company','curiosity'].includes(want))) return null;
    for (const [id,seen] of glimpses) if (now-seen.at>=24000) glimpses.delete(id);
    for (const id of want ? [lead.id] : [lead.id,peer?.id]) {
      const seen=glimpses.get(id);
      if (!seen || now-seen.at<3900 || (want && peer?.id!==seen.from)) continue;
      const actor=actors.find(a=>a.id===id), other=actors.find(a=>a.id===seen.from);
      if (!nearby(actor,other,view,now)) continue;
      const interest=curious(actor,other,now)*(1-(now-seen.at)/34000);
      if (random()>=interest) continue;
      // Spend the glimpse on the attempt, even when the visitor interrupts.
      glimpses.delete(id);
      glimpses.delete(seen.from);
      quietUntil=now+21000;
      for (const [key,until] of familiar) if (until<=now) familiar.delete(key);
      familiar.set(pair(id,seen.from),now+50000);
      return {actor,other,cue:seen.cue};
    }
    return null;
  }

  function react(attempt,actors,view,now) {
    const actor=actors.find(a=>a.card===attempt.actor.card);
    const other=actors.find(a=>a.card===attempt.other.card);
    if (!nearby(actor,other,view,now)) return null;
    const interest=curious(other,actor,now);
    const roll=random();
    if (roll>interest+.19) return 'missed';
    return roll<interest*.69 ? 'encourage' : 'caught';
  }
  return {watch,remember,tryIt,react,clear(){glimpses.clear();familiar.clear();quietUntil=0;}};
}
