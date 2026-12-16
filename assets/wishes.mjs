import { character } from './characters.mjs?v=props-16';
import { neighborGap } from './staging.mjs?v=paper-1';

const identity = w => [w.lead,w.partner,w.want].join('/');
const motive = {
  play:'race', curiosity:'notice', company:'entice', mischief:'entice',
  practice:'practice', care:'care', explore:'notice',
};

// A proposal is disposable. Keep only IDs between turns, never a DOM node,
// an animation callback, an untrusted label or the original screen geometry.
export function createWishes(mates, report, random=Math.random) {
  const pending = [], restingUntil = new Map(), recently = new Map();
  let active, silence = false;
  const resting = (id, now) => restingUntil.get(id)>now;
  function send(wish,result) {
    report({kind:'wish',lead:wish.lead,to:wish.partner,want:wish.want,result});
  }
  function finish(result,now) {
    if (!active) return;
    const wish=active;
    active=null;
    if (result!=='interrupted') recently.set(identity(wish),now+35000);
    send(wish,result);
  }
  function offer(wishes,now) {
    if (active || pending.length || silence) return;
    for (const [key,until] of recently) if (now>=until) recently.delete(key);
    silence=!wishes.length;
    for(const wish of wishes) pending.push({...wish,until:now+36000});
  }
  function clear(now) {
    finish('interrupted',now);
    for (const w of pending.splice(0)) send(w,'interrupted');
    silence=false;
    restingUntil.clear();
    recently.clear();
  }
  function decide(actors,view,now,travel) {
    if (silence) {
      silence=false;
      return {state:'quiet'};
    }
    if (active || !pending.length) return null;
    const w=pending.shift();
    const {lead:id,partner:to,want}=w;
    function giveUp() {
      send(w,'abandoned');
      return {state:'abandoned'};
    }
    function wait() {
      // Let someone else have the next opportunity. No rapid retries.
      if (!w.ready) {
        send(w,'waiting');
        w.ready=now+4200;
        w.until=Math.min(w.until,now+15500);
      }
      pending.push(w);
      return {state:'waiting'};
    }
    if (now>=w.until || recently.get(identity(w))>now) return giveUp();
    if (want==='rest') {
      restingUntil.set(id,now+8000+random()*5500);
      send(w,'quiet');
      return {state:'quiet'};
    }
    const me=mates.mind(id,now);
    if (!me.energy || (to && (mates.avoiding(id,to,now) || mates.avoiding(to,id,now)))) return giveUp();
    const lead=actors.find(a=>a.id===id),peer=to && actors.find(a=>a.id===to);
    if ((w.ready && now<w.ready) || !lead || resting(id,now) || (to && (!peer || resting(to,now)))) return wait();
    const role=character(id);
    const other=to && mates.mind(to,now);
    if (peer && !other.energy && want!=='care') return wait();
    const axis=peer ? ['row','column'].find(a=>neighborGap(lead.rect,peer.rect,a,view.gap)!==null) : 'row';
    const canGo=travel && me.energy>=2 && !lead.card?.classList.contains('placed') &&
      !peer?.card?.classList.contains('placed');
    const roll=random();
    const shy=me.mood==='shy' || (role.nature==='shy' && me.mood!=='playful');
    const eager=me.energy>=3 && !shy && (role.friend===to || me.mood==='playful');
    let form='glance',prop;
    if (want==='explore') {
      if (!canGo) return wait();
      form='outing';
    } else if (peer && !axis) {
      if (!canGo || want==='mischief') return wait();
      form='outing';
    } else if (shy && peer && !w.ready && roll<.28) {
      return wait();
    } else if (me.energy>=2 && (!other || other.energy>=2)) {
      if (canGo && ['play','company'].includes(want) && roll<(eager ? .33 : .18)) form='outing';
      else if (want==='mischief' && !shy && roll<.82) {
        form='move';
        prop=roll<.48?'borrow':'tease';
      } else if (want==='curiosity' && !shy && roll<.32) {
        form='move';
        prop='borrow';
      } else if (want==='practice' && role.prop && roll<.40) {
        form='move';
        prop='show';
      } else if (want!=='curiosity' && roll<(shy ? .38 : .79)) form='move';
    }
    active=w;
    return {state:'try',lead,peer,want,form,prop,axis,motive:motive[want]};
  }
  return {offer,decide,finish,clear,resting,
    get pending(){return silence || pending.length>0;},
    get current(){return active?.want;},
  };
}

// Small gestures stay local. The character's weight, reach and reaction
// come from interpret(). Vary how long the lead holds and how far it leans.
export function impulse(want,lead,peer,random=Math.random) {
  const nature=character(lead.id).nature;
  const fast=want==='play' || nature==='bold';
  const hold=fast?18:30;
  const pause=hold+14+Math.round(random()*13);
  const reach=want==='care'?1:1+Math.round(1.8*random());
  const gesture=({care:'shield',play:'dash',practice:'balance',company:'echo',mischief:'peek'})[want] || 'listen';
  const beats=[
    [hold,fast?-1:1,fast?1:0,-1,0,0,0],
    [pause,reach,fast?-2:-1,1,0,0,0],
    [pause+12,1,0,0,want==='company'?-1:1,-1,-1],
    [79+Math.round(random()*7),0,0,0,0,0,1],
  ];
  if (!peer) for (const b of beats) b.fill(0,4);
  return {lead:lead.id,partner:peer?.id||null,gesture,beats,ms:Math.round((fast?1730:2120)+random()*590)};
}
