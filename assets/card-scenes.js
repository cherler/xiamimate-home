import { paperOwner, readWishes } from './card-score.mjs?v=wishes-19';
import { createOutcomes, neighborGap, tripResult } from './staging.mjs?v=paper-1';
import { openingSeats } from './rhythm.mjs?v=wishes-19';
import { createWishes, impulse } from './wishes.mjs?v=wishes-19';
import { createPlaymates } from './playmates.mjs?v=wishes-19';
import { character } from './characters.mjs?v=props-16';
import { createMotives } from './motives.mjs?v=wishes-19';
import { createMimicry } from './mimicry.mjs';
import { imitate } from './imitation.mjs';
import { beginHint, recognize } from './anticipation.mjs?v=wishes-19';
import { foldPlane, invitePlane, pocketPlane, toss } from './flight.mjs?v=stories-23';
import { nearest, respond } from './perception.mjs?v=world-1';
import { chooseOpening, createPropMemory, playProp, propPlan, propDuration } from './props.mjs?v=props-16';
import { bodyFrames, interpret, lookFor, mitten, openingScore, showLook } from './card-acting.mjs?v=wishes-19';

const endpoint = 'https://api.xiamimate.com/api/home/cards/plan';
export function startDirector(gallery, control, rhythm, opening) {
  const cards = [...gallery.querySelectorAll('.app-card')];
  const cardIds = cards.map(card => card.dataset.key);
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const hover = matchMedia('(hover: hover)');
  const menu = document.querySelector('.module-menu');
  const prepareDelay = 120;
  const recent = [], cooldowns = new Map();
  let enabled = control.getAttribute('aria-pressed')==='true';
  let inView = false, focused = document.hasFocus(), held = false;
  let nextRequest = 0, timer = 0;
  let request = null, animations = [];
  const props = [];
  const propMemory = createPropMemory();
  let preview = null;
  let interrupt = null;
  const outcomes = createOutcomes();
  function report(result) {
    outcomes.add(result);
    gallery.dispatchEvent(new CustomEvent('card-outcome', { detail: { ...result } }));
  }
  let firstLook = !opening, current = null;
  const playmates = createPlaymates();
  const motives = createMotives(playmates);
  const mimicry = createMimicry(playmates);
  // Bind controls immediately. Only the next spontaneous action has to wait.
  let introducing = !!opening, prime = false;
  if (opening) {
    // A late download can still catch the end of a gesture. Never infer a
    // spectator retroactively when the object is already back in its pocket.
    let sighting;
    opening.onTuck=source=>{
      if (!available(true)) return;
      const idea={source,cue:opening.cue}, now=performance.now();
      const actor=mimicry.watch(idea,availableSeats(now),viewport(),now);
      if (!actor) return;
      gallery.dataset.watching=actor.id;
      sighting={idea,actor};
      return {actor,lookFor};
    };
    opening.finished.then(() => {
      introducing = false;
      delete gallery.dataset.watching;
      delete opening.onTuck;
      if (!opening.interrupted) {
        motives.remember(opening.id,opening.at,opening.cue);
        if (sighting && available()) {
          mimicry.remember(sighting.idea,sighting.actor,availableSeats(opening.at),viewport(),opening.at);
        }
        prime = true;
      }
      if (available()) wake(0);
    });
  }
  const wishes = createWishes(playmates, report);
  let hint = null;
  let yard, trip, lastMove = -Infinity, pointer = null, flinchAfter = Infinity;
  let nextPaper = 0, caughtPlane = null;
  let grip = null, suppressClick = false, reaction = null;
  // Load playtime independently of first paint and of the half-second opening.
  import('./playground.mjs?v=wishes-19').then(module => {
    yard = module;
    if (available() && !current) wake(0);
  }).catch(() => {});

  function status(state, model = '') {
    control.dataset.director = state;
    const labels = { waiting: '等待 MiniMax 提议', composing: 'MiniMax 正在考虑角色愿望', generated: 'MiniMax 新愿望',
      shared: 'MiniMax 本轮愿望', cached: 'MiniMax 缓存愿望', reused: 'MiniMax 已有愿望', unavailable: '愿望服务暂不可用，稍后重试' };
    control.title = enabled ? '暂停并归位 · Esc 归位 · ' + labels[state] + (model ? ' · ' + model : '') : '开启卡片小动作';
  }

  function available(duringOpening=false) {
    return (!introducing || duringOpening) && enabled && motion.matches && inView && focused && !document.hidden && !held
      && !menu?.open && !gallery.closest('[inert]') && !gallery.querySelector('a:focus-visible');
  }

  function actorsOnScreen(partial = false) {
    return cards.filter(card => !card.hidden && !yard?.reserved(card) && !card.contains(document.activeElement)
      && !(hover.matches && card.matches(':hover'))).map(card => ({
        card, id: card.dataset.key, rect: card.getBoundingClientRect(),
      })).filter(({rect:r}) => {
        const visible = partial ? Math.min(r.bottom, innerHeight) - Math.max(r.top, 0) >= 120
          : r.top >= 0 && r.bottom <= innerHeight;
        return visible && r.left >= -1 && r.right <= innerWidth + 1;
      });
  }

  function settle(ids, options) {
    const now = performance.now();
    if (cardIds.includes(ids[0])) motives.remember(ids[0], now);
    rhythm.rest(now, ids, options);
    if (available()) wake(rhythm.next - now);
  }

  function dropHint() {
    if (introducing) return;
    hint?.stop();
    hint = null;
    for (const key of ['motive','cue','starter','answer','want','cause','watching','echo']) delete gallery.dataset[key];
  }

  function clearStage() {
    wishes.finish('interrupted',performance.now());
    dropHint();
    const canceled = interrupt;
    interrupt = null;
    canceled?.();
    if (reaction) {
      reaction.stop();
      reaction = null;
      delete gallery.dataset.encounter;
      delete gallery.dataset.story;
      delete gallery.dataset.storySource;
      delete gallery.dataset.replay;
      delete gallery.dataset.from;
      delete gallery.dataset.to;
    }
    if (trip) {
      trip.stop();
      trip = null;
      delete gallery.dataset.recess;
      delete gallery.dataset.recessSource;
      delete gallery.dataset.visitor;
    }
    current = null;
    for (const animation of animations) animation.cancel();
    animations = [];
    for (const node of props.splice(0)) node.remove();
  }

  function experienced(lead,peer,action) {
    if (!peer) return;
    const result=playmates.experience(lead,peer,action,performance.now());
    if (result) report({kind:'bond',lead:lead.id,to:peer.id,result});
  }

  function recollect(memory) {
    const {actor,other,kind}=memory;
    const pocket=kind==='guard' && propPlan('borrow',other,actor,viewport());
    const protect=pocket && ((run,nodes)=>playProp({...pocket,kind:'guard',source:'memory'},run,nodes,other.card,actor.card));
    const part=kind!=='thanks' ? recognize(memory,lookFor,mitten,protect)
      : other.node ? respond({lead:other,target:actor,feeling:'thanks'},lookFor)
      : toss({from:actor,to:other,beat:'thanks',memory:true},viewport(),lookFor);
    Object.assign(gallery.dataset,{cause:kind,starter:actor.id,to:other.id});
    showReaction(part,(_actors,_view,now)=>{
      const result=playmates.finishMemory(memory,now);
      if (result) report({kind:'bond',lead:actor.id,to:other.id,result});
    },[actor.id,other.id]);
  }

  function availableSeats(now) {
    return actorsOnScreen().filter(a=>!wishes.resting(a.id,now));
  }

  function echo(attempt) {
    const {actor,other,cue}=attempt;
    const part=reaction=imitate(attempt,lookFor);
    Object.assign(gallery.dataset,{starter:actor.id,to:other.id,cause:'imitate',echo:cue});
    if (wishes.current) gallery.dataset.want=wishes.current;
    current=part.clock;
    current.onfinish=()=>{
      if (current!==part.clock) return;
      const at=performance.now();
      const answer=available() && mimicry.react(attempt,availableSeats(at),viewport(),at);
      if (!answer) return activity();
      gallery.dataset.answer=answer;
      part.clock=part.finish(answer);
      part.commit=()=>{
        const now=performance.now();
        playmates.afterImitation(attempt,answer,now);
        wishes.finish(answer==='missed'?'unanswered':'done',now);
      };
      showReaction(part,()=>{},answer==='missed'?[actor.id]:[actor.id,other.id]);
    };
  }

  // Nothing has been spent or promised yet. Only decide after the physical
  // cue, when we know both players are still there and nobody is browsing.
  function consider(lead, peer, options, proceed) {
    const { plan, partial } = options;
    const now=performance.now();
    const idea = motives.plan(lead, peer, now, options);
    if (!plan && peer?.card && lead.card && idea.motive!=='care') {
      const memory=playmates.consequence(peer,lead,now);
      if (memory && memory.kind!=='thanks' && (options.prop || Math.random()<.62)) {
        wishes.finish('abandoned',now);
        return recollect(memory);
      }
      if (options.prop && playmates.cautious(peer.id,lead.id,now)) {
        wishes.finish('abandoned',now);
        return settle([]);
      }
    }
    if (!partial && !plan && !idea.listener) {
      idea.observer=mimicry.watch(idea,availableSeats(now),viewport(),now);
      if (idea.observer) gallery.dataset.watching=idea.observer.id;
    }
    const part = hint = beginHint(idea, lookFor);
    const {source, listener, landmark} = idea;
    Object.assign(gallery.dataset, {motive:idea.motive, cue:idea.cue, starter:source.id});
    if (wishes.current) gallery.dataset.want = wishes.current;
    if (plan?.source === 'minimax') interrupt = () => report(tripResult(plan, 'interrupted'));
    current = part.clock;
    current.onfinish = () => {
      if (current !== part.clock || hint !== part) return;
      const visible = actorsOnScreen(partial);
      const present = actor => actor.node
        ? yard?.visiblePlaces(viewport(), true).some(p => p.node === actor.node)
        : visible.some(a => a.card === actor.card);
      if (!available() || !present(lead) || (peer && !present(peer))) return activity();
      const at = performance.now();
      const answer = gallery.dataset.answer = motives.answer(idea, at);
      if (idea.observer) {
        mimicry.remember(idea,idea.observer,availableSeats(at),viewport(),at);
        delete gallery.dataset.watching;
      }
      interrupt = current = null;
      if (answer==='join' && idea.motive==='care' && !landmark) {
        part.finish('continue');
        const gift=toss({from:lead,to:peer,beat:'share'},viewport(),lookFor);
        gallery.dataset.cause='care';
        gift.commit=()=>{
          wishes.finish('done',performance.now());
          experienced(lead,peer,'care');
        };
        return showReaction(gift,()=>{},[lead.id,peer.id]);
      }
      if (proceed && (answer === 'alone' || answer === 'join')) {
        // Release the actual header icon before its travelling body is measured.
        if (landmark) part.stop();
        else part.finish('continue');
        return proceed(at);
      }
      if (answer === 'ignore' || answer === 'hesitate') {
        motives.dismiss(idea, at);
        if (plan) {
          playmates.deferred(plan, at);
          if (plan.source === 'minimax') report(tripResult(plan, 'deferred'));
        }
      }
      const watching=listener?.card && !landmark && (answer==='join'||answer==='hesitate');
      if (watching) gallery.dataset.watching=listener.id;
      const finish = current = part.finish(answer);
      finish.onfinish = () => {
        if (current !== finish) return;
        const joined = answer === 'join';
        if (watching) {
          const time=performance.now();
          mimicry.remember(idea,listener,availableSeats(time),viewport(),time);
        }
        wishes.finish(joined || !listener ? 'done' : 'unanswered',performance.now());
        clearStage();
        if (joined) playmates.meet(source, listener, actorsOnScreen(), performance.now(), {kind:'wave', reply:true});
        settle(joined || answer === 'hesitate' ? [source.id, listener.id] : [source.id]);
      };
    };
  }

  // Both spontaneous impulses and wishes use the same acting vocabulary.
  // Record only completed performances. Losing focus cancels the clock.
  function play(tracks, duration, prop, gap, vertical) {
    const proposed = prop && propPlan(prop,tracks[0].actor,tracks[1]?.actor,viewport());
    const trick = propMemory.start(proposed,performance.now(),propDuration(proposed,duration)) && proposed;
    duration = propDuration(trick,duration);
    const animate = (el, frames, id = '') => {
      animations.push(el.animate(frames, { duration, id }));
    };
    for (const track of tracks) {
      const { actor: { card, rect, id }, poses, accent } = track;
      const face = card.querySelector('.card-face');
      if (trick?.kind==='borrow') {
        lookFor(face);
        continue;
      }
      if (!(hover.matches && card.matches(':hover'))) {
        animate(face, bodyFrames(poses, rect, gap, vertical), (wishes.current ? 'wish-' : 'opening-') + id);
      }
      showLook(face, track, vertical, animate);
      animate(card.querySelector('.card-type'), [
        { offset: 0, '--preview': '0' }, { offset: Math.max(0, accent - .14), '--preview': '0' },
        { offset: accent, '--preview': '1' }, { offset: Math.min(1, accent + .21), '--preview': '1' }, { offset: 1, '--preview': '0' },
      ]);
    }
    if (trick) playProp({...trick,source:'wish'}, animate, props, tracks[0].actor.card, tracks[1]?.actor.card);
    const clock = animations.at(-1);
    current = clock;
    clock.onfinish = () => {
      if (current !== clock) return;
      const now=performance.now();
      wishes.finish('done',now);
      clearStage();
      if (tracks.length === 2) {
        playmates.meet(tracks[0].actor,tracks[1].actor,actorsOnScreen(),now,{kind:'scene'});
        if (trick) experienced(tracks[0].actor,tracks[1].actor,trick.kind);
      }
      settle(tracks.map(t=>t.actor.id));
    };
  }

  function pursue(choice, view, now) {
    if (choice.state !== 'try') return settle([]);
    const {lead,peer,form,prop,motive,axis,want}=choice;
    if (form==='outing') {
      const options=want==='explore' ? yard.visiblePlaces(view).filter(p=>!p.node.classList.contains('placed')) : [];
      const plan=playmates.choose(peer ? [lead,peer] : [lead], view, now, options, choice);
      if (!plan) {
        wishes.finish('abandoned',now);
        return settle([]);
      }
      return consider(lead,plan.target,{kind:plan.kind,plan},()=>takeTrip(plan,view));
    }
    const options={scene:{motive},prop};
    if (form==='glance') return consider(lead,peer,options);
    consider(lead,peer,options,()=>{
      const s=impulse(want,lead,peer);
      const vertical=axis==='column';
      const edge=vertical?'top':'left';
      const dir=peer && peer.rect[edge]<lead.rect[edge] ? -1 : 1;
      const gap=peer ? neighborGap(lead.rect,peer.rect,axis,view.gap) : view.gap;
      const tracks=[lead,peer].filter(Boolean).map(actor=>({actor,...interpret(s,actor.id,vertical,dir)}));
      play(tracks,s.ms,prop,gap,vertical);
    });
  }

  function wake(delay) {
    clearTimeout(timer);
    timer = setTimeout(tick, Math.max(1, delay));
  }

  function viewport() {
    const bounds = gallery.getBoundingClientRect();
    return { width: document.documentElement.clientWidth, height: innerHeight,
      top: bounds.top, bottom: bounds.bottom,
      gap: parseFloat(getComputedStyle(gallery).gap),
      mobile: !hover.matches || innerWidth <= 760 };
  }

  // A visitor can still introduce two neighbors by dragging. Autonomous
  // encounters update memory without automatically staging another scene.
  function notice(lead) {
    if (!lead || !available() || current || trip) return;
    const actors = actorsOnScreen();
    const target = nearest(lead, actors, viewport());
    if (!target || target.id === lead.id) return;
    const exchange = playmates.meet(lead, target, actors, performance.now());
    gallery.dataset.encounter = exchange.feeling;
    showReaction(respond(exchange, lookFor), (actors, view, now) => {
      const gift = playmates.stories.after(exchange, actors, view, now);
      if (gift) deliver(gift, view);
    }, [lead.id, target.id]);
  }

  // One clock owns the stage. The continuation belongs to that clock only.
  // A click, filter, scroll or blur cancels it along with the visible action.
  function showReaction(part, follow, ids) {
    reaction = part;
    current = part.clock;
    current.onfinish = () => {
      if (current !== part.clock) return;
      if (available()) part.commit?.();
      const cancel = interrupt;
      interrupt = null;
      clearStage();
      if (!available()) { cancel?.(); return; }
      follow(actorsOnScreen(), viewport(), performance.now());
      if (!current && !trip) settle(ids);
    };
  }

  function paperResult({ replayId, ...script }, owner) {
    const result = !owner ? 'interrupted' : owner === paperOwner(script.lead, script) ? 'done' : 'adapted';
    report({ kind: 'paper', ...script, result, ...(owner && { owner }) });
  }

  function playPaper(part, leg, decide) {
    const { script, from, to } = leg;
    gallery.dataset.story = leg.beat || script.reply;
    gallery.dataset.storySource = leg.memory ? 'memory' : 'local';
    gallery.dataset.from = from.id;
    gallery.dataset.to = to.id;
    if (script?.end) interrupt = () => paperResult(script);
    showReaction(part, (actors, screen, now) => {
      const present = actors.filter(a => !wishes.resting(a.id, now));
      const caught = decide(leg, present, screen, now);
      if (leg.beat === 'fold') {
        if (caught) playPaper(invitePlane(caught, screen, lookFor, part.end), caught, playmates.stories.answer);
        return;
      }
      if (caught?.next) return deliver(caught.next, screen, part.end);
      const actual = caught?.script || script;
      if (actual?.end) paperResult(actual, caught?.watch);
      // A patrol may happen to meet the catcher. The catch itself never
      // schedules a patrol or advances the travel clock.
      const recalled=leg.memory && leg.beat==='return';
      if (!caught?.watch && !recalled) return;
      if (leg.beat && caught?.watch) caughtPlane = {owner:caught.watch, pose:part.end, until:now+24000};
      if (leg.live || recalled) {
        const owner = leg.beat ? to : from;
        Object.assign(gallery.dataset, { story:'tuck', storySource:recalled?'memory':'local', from:owner.id });
        showReaction(pocketPlane(owner, part.end, lookFor, part.owner), () => {}, [from.id, to.id]);
      }
    }, [from.id, to.id]);
  }

  function deliver(leg, view, previous) {
    if (leg.memory && leg.beat === 'return') caughtPlane = null;
    playPaper(toss(leg, view, lookFor, previous), leg, playmates.stories.land);
  }

  function roam(actors, view, now) {
    // A manually placed actor keeps the visitor's arrangement until reset.
    const free = actors.filter(a => !a.card.classList.contains('placed'));
    if (!free.length) return false;
    const places = guests => yard.visiblePlaces(view, guests).filter(p => !p.node.classList.contains('placed'));
    const guest = () => playmates.invite(free, view, now, places(true), motives.recent(free, now));
    const outing = () => playmates.choose(free, view, now, places(false));
    const plan = Math.random() < .4 ? guest() || outing() : outing() || guest();
    if (!plan) return false;
    if (plan.kind === 'greet' && ['logo','footer'].includes(plan.lead.id)
        && caughtPlane?.owner === plan.target.id && now < caughtPlane.until) {
      plan.paper = caughtPlane.pose;
    }
    caughtPlane = null;
    consider(plan.lead, plan.target, {kind:plan.kind, plan}, () => takeTrip(plan, view));
    return true;
  }

  function takeTrip(plan, view) {
    const local = plan.kind === 'tiptoe';
    const requested = plan.source === 'minimax';
    if (requested) interrupt = () => report(tripResult(plan, 'interrupted'));
    if (plan.short) {
      gallery.dataset.encounter = plan.short;
      showReaction(yard.shortExchange(plan, view, lookFor), (_actors, _view, at) => {
        playmates.deferred(plan, at);
        report(tripResult(plan, 'adapted'));
      }, [plan.lead.id, plan.target.id]);
      return;
    }
    const travel = !local && !(view.mobile && plan.kind === 'visit');
    if (travel) rhythm.depart(performance.now());
    gallery.dataset.recess = plan.kind;
    gallery.dataset.recessSource = plan.source;
    if (plan.kind === 'greet') gallery.dataset.visitor = plan.lead.id;
    const consult = (rect, answering) => {
      if (!available() || local || plan.prop) return null;
      const at = performance.now();
      const offer = playmates.crossing(plan, rect, actorsOnScreen(), view, at, answering);
      if (offer && !answering) playmates.called(offer.caller.id, at);
      return offer;
    };
    trip = yard.performTrip(plan, view, lookFor, (played, reached, outcome) => {
      wishes.finish(!played ? 'interrupted' : reached && outcome.target.id===plan.target.id ? 'done' : 'abandoned',performance.now());
      dropHint();
      interrupt = null;
      if (requested) report(tripResult(plan, !played ? 'caught' : reached ? 'done' : 'deferred', outcome));
      trip = null;
      delete gallery.dataset.recess;
      delete gallery.dataset.recessSource;
      delete gallery.dataset.visitor;
      const {lead, target} = outcome;
      const at = performance.now();
      if (played && plan.prop?.peer) experienced(lead,target,plan.prop.kind);
      if (played && reached && lead.id==='coffee') experienced(lead,target,'care');
      if (played && reached && plan.kind==='chase') experienced(lead,target,'chase');
      if (!local) {
        if (played && !reached) playmates.deferred(outcome, at);
        else playmates.remember(outcome, played, at);
        if (played && reached && target.card && !['logo','footer'].includes(lead.id)) {
          playmates.meet(lead, target, actorsOnScreen(), at, outcome);
        }
      }
      flinchAfter = at + 850;
      settle([lead.id, target.id], {travel});
    }, consult);
  }

  async function fetchPlan(stage, key) {
    const ticket = new AbortController();
    nextRequest = performance.now() + 20000;
    const askedAt=performance.now();
    request = ticket;
    const timeout = setTimeout(() => ticket.abort(), 27000);
    status('composing');
    try {
      const memory = recent.filter(s => stage.cast.includes(s.lead) || stage.cast.includes(s.partner))
        .slice(-5).map(({ plan, lead }) => ({ plan, lead }));
      const recess = { ...playmates.history(stage.cast, performance.now()), guests: true };
      const view = viewport();
      recess.execution = {
        mode: view.mobile ? 'compact' : 'wide', wishes:true,
        options:stage.cast.map(()=>[]), visitors:[], outcomes:outcomes.snapshot(),
      };
      const res = await fetch(endpoint, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...stage, recent: memory, recess }), signal: ticket.signal });
      if (request !== ticket) return;
      if (!res.ok) {
        cooldowns.set(key, performance.now() + Math.max(30, Math.min(300, Number(res.headers.get('Retry-After')) || 30)) * 1000);
        throw new Error('director_unavailable');
      }
      const data = await res.json();
      if (request !== ticket) return;
      const proposals = readWishes(data,stage.cast);
      if (!proposals || !/^[a-f0-9]{12}$/.test(data.id) || data.model !== 'MiniMax-M3.1-Flash'
        || !['generated', 'cached', 'shared', 'reused'].includes(data.delivery)) throw new Error('invalid_plan');
      outcomes.confirm(recess.execution.outcomes);
      control.dataset.plan = data.id;
      cooldowns.set(key, performance.now() + 25000);
      status(data.delivery, data.model);
      // The relay can return the last batch while it cools down. Do not
      // invite both friends a second time just because their turns took
      // longer than the individual wish's cooldown. An empty batch still
      // asks for quiet, and a visitor seeing a shared batch can use it.
      if (proposals.length && data.delivery==='reused' && memory.some(m=>m.plan===data.id)) return;
      for (const {lead,partner} of proposals.length ? proposals : [{lead:stage.cast[0]}]) {
        recent.push({plan:data.id,lead,partner});
        if (recent.length>27) recent.shift();
      }
      wishes.offer(proposals,askedAt);
    } catch {
      if (request === ticket) {
        nextRequest = Math.max(nextRequest, performance.now() + 30000);
        status('unavailable');
      }
    } finally {
      clearTimeout(timeout);
      if (request === ticket) {
        request = null;
        if (available() && !current && !trip) wake(0);
      }
    }
  }

  function choose(actors, view, now) {
    return rhythm.group(actors, view.gap, now, actors.map(a => playmates.mind(a.id, now).energy));
  }

  function prepare(actors, view, now) {
    if (request || wishes.pending || now < nextRequest || !actors.length) return;
    const {stage} = choose(actors, view, now);
    const key = stage.axis + '/' + stage.cast.join(',');
    if (now >= (cooldowns.get(key) || 0)) void fetchPlan(stage, key);
  }

  function paperPlay(group, actors, view, now) {
    const {lead, peer} = group;
    if (!peer) return false;
    const leg = playmates.stories.followUp(actors, view, now, [lead.id, peer.id]);
    if (leg) {
      deliver(leg, view);
      return true;
    }
    if (now < nextPaper) return false;
    const cue = playmates.stories.fold(lead, peer, actors, view, now);
    if (!cue) return false;
    nextPaper = now + 24000;
    playPaper(foldPlane(cue, view, lookFor), cue, playmates.stories.replyTo);
    return true;
  }

  function small(group, view, now, canStep) {
    const {lead, peer, stage} = group;
    const chance = Math.random();
    const neighbor = canStep && peer && !playmates.avoiding(lead.id, peer.id, now) ? peer : null;
    if (!canStep || chance < .44 || (lead.id === 'cards' && neighbor?.id === 'chess' && chance < .76)) {
      return consider(lead, neighbor, {partial:!canStep});
    }
    if (yard && chance < .80) {
      const ms = Math.round(1680 + Math.random()*620);
      const prop = chance < .69 && chooseOpening(lead, neighbor, view, null, (a,b) => playmates.avoiding(a,b,now));
      const target = prop?.kind === 'show' ? null : neighbor;
      return consider(lead, target, {kind:'tiptoe', prop:prop?.kind}, at => {
        const trick = propMemory.start(prop,at,propDuration(prop,ms)) ? prop : null;
        takeTrip({kind:'tiptoe', lead, target:target || lead, ms:propDuration(trick,ms),
          mood:character(lead.id).nature, source:'local', prop:trick}, view);
      });
    }
    // One card can look up even when nobody is beside it, or when only
    // the top of a cover fits on a short screen. Leave both hit areas put.
    const vertical = stage.axis === 'column';
    const edge = vertical ? 'top' : 'left';
    const direction = peer ? Math.sign(peer.rect[edge] - lead.rect[edge]) : Math.random() < .5 ? -1 : 1;
    const {tracks, duration} = openingScore([lead.id], vertical, null, direction);
    consider(lead, null, {}, () => play([{ ...tracks[0], actor:lead }], duration, null, view.gap, vertical));
  }

  function tick() {
    timer = 0;
    if (!available() || current || trip) return;
    const now = performance.now();
    if (preview) {
      if (now < preview.at) return wake(preview.at - now);
      const {card} = preview;
      preview = null;
      if (peek(card)) return;
    }
    if (prime) {
      prime = false;
      prepare(actorsOnScreen(),viewport(),now);
    }
    const ready = Math.max(rhythm.next, lastMove + 3350);
    if (now < ready) return wake(ready - now);

    const view = viewport(), visible = actorsOnScreen();
    const actors = visible.filter(a=>!wishes.resting(a.id,now));
    if (actors.length && wishes.pending) {
      const choice = wishes.decide(actors,view,now,!!yard && rhythm.canTravel(now));
      if (choice?.state==='try' && choice.form!=='outing' && !choice.prop) {
        const attempt=mimicry.tryIt(choice,actors,view,now);
        if (attempt) return echo(attempt);
      }
      if (choice) return pursue(choice,view,now);
    }
    const group = choose(firstLook ? openingSeats(actors) : actors, view, now);
    if (!group) {
      if (visible.length) return wake(1700);
      if (firstLook) {
        const partial = choose(openingSeats(actorsOnScreen(true)), view, now);
        if (partial) {
          firstLook = false;
          small(partial, view, now, false);
        }
      }
      return;
    }

    if (firstLook) {
      firstLook = false;
      // Let the page react before the network. The first request can be
      // for any other seat and has no right to interrupt the pause.
      const others = actors.filter(a => a !== group.lead);
      prepare(others.length >= 2 ? others : actors, view, now);
      return small(group, view, now, true);
    }
    prepare(actors, view, now);
    if (Math.random()<.32) {
      const cup=yard?.visiblePlaces(view,true).find(p=>p.id==='coffee');
      const memory=playmates.recall(actors,view.gap,now,cup);
      if (memory) return recollect(memory);
    }
    const attempt=mimicry.tryIt(group,actors,view,now);
    if (attempt) return echo(attempt);
    if (yard && rhythm.canTravel(now) && Math.random()<.74 && roam(actors, view, now)) return;
    if (Math.random()<.21 && paperPlay(group, actors, view, now)) return;
    small(group, view, now, true);
  }

  function activity() {
    preview = null;
    caughtPlane = null;
    if (!firstLook) rhythm.hush(performance.now());
    if (current || trip) clearStage();
    if (available()) wake(prepareDelay);
  }
  function reset(cancelRequest = true) {
    preview = null;
    clearTimeout(timer);
    timer = 0;
    clearStage();
    if (cancelRequest && request) { request.abort(); request = null; }
    control.hidden = !motion.matches;
    activity();
  }

  function lineUp() {
    motives.clear();
    mimicry.clear();
    playmates.stories.clear();
    playmates.forgetExperiences();
    wishes.clear(performance.now());
    if (request) { request.abort(); request=null; }
    grip?.release();
    grip = null;
    yard?.restoreAll();
    for (const a of document.getAnimations()) if (a.id === 'near-miss') a.cancel();
  }

  control.addEventListener('click', () => {
    enabled = !enabled;
    control.setAttribute('aria-pressed', String(enabled));
    lineUp();
    status('waiting');
    reset();
  });
  gallery.addEventListener('gallerychange', () => {
    lineUp();
    reset();
  });
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; reset(!inView); }).observe(gallery);
  motion.addEventListener('change', () => { lineUp(); reset(); });
  menu?.addEventListener('toggle', () => reset(menu.open));
  document.addEventListener('visibilitychange', () => reset(document.hidden));
  document.addEventListener('focusin', () => { if (!held) activity(); });
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !e.defaultPrevented && !e.target.closest?.('#support') &&
      !menu?.open && !gallery.closest('[inert]')) lineUp();
    activity();
  });
  document.addEventListener('scroll', () => {
    lastMove = performance.now();
    activity();
  }, { capture: true, passive: true });
  window.addEventListener('resize', () => { lineUp(); reset(false); });
  // A deliberate pause over a resting cover can reveal its own item. No
  // extra click, no pointer tracking or network call, no repeat on mousemove.
  function peek(card) {
    if (!card.matches(':hover') || card.hidden || card.classList.contains('walking')) return;
    const plan = propPlan('show', {id:card.dataset.key,rect:card.getBoundingClientRect()}, null, viewport());
    if (!plan) return;
    playProp({...plan,source:'hover'}, (el, frames, id) => {
      animations.push(el.animate(frames,{id,duration:1390}));
    },props);
    const clock = animations[0];
    showReaction({clock, preview:card, involves:el=>el===card, stop() {}}, () => {}, [card.dataset.key]);
    return true;
  }
  // Crossing whitespace should not silence the whole row. Only the card being
  // targeted stands still, so its buttons stay put while the others react.
  for (const card of cards) {
    let entered;
    card.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch' || !hover.matches) return;
      const face = card.querySelector('.card-face');
      if ((current && hint?.involves(card)) || reaction?.involves(card) || animations.some(a => a.effect.target === face)) activity();
      if (available()) {
        if (firstLook) lastMove = performance.now();
        lookFor(face);
        if (!card.classList.contains('walking')) {
          entered = performance.now();
          preview = { card, at:entered + 310 };
          if (!trip && !current) wake(310);
        }
      }
      for (const a of animations) if (a.effect.target === face) a.cancel();
    }, { passive: true });
    card.addEventListener('pointerleave', () => {
      if (preview?.card === card) preview = null;
      if (reaction?.preview === card) activity();
      const now = performance.now();
      if (available() && entered && now - entered > 220) playmates.noticed(card.dataset.key, now);
      entered = null;
    }, { passive: true });
  }
  gallery.addEventListener('pointerout', () => {
    if (!current && !request && !timer && available()) wake(prepareDelay);
  });
  window.addEventListener('pointermove', e => {
    if (held) { grip?.move(e, clearStage); return; }
    if (e.pointerType === 'touch') return;
    if (pointer && Math.hypot(e.clientX - pointer.x, e.clientY - pointer.y) < 5) return;
    pointer = { x: e.clientX, y: e.clientY };
    lastMove = performance.now();
    if (hint && current === hint.clock) activity();
    trip?.approach(e);
    if (!trip && !current && yard && available() && lastMove > flinchAfter) {
      flinchAfter = lastMove + (yard.flinch(e, viewport()) ? 2200 : 80);
    }
  }, { passive: true });
  document.addEventListener('pointerleave', () => { if (!held && trip) activity(); });
  window.addEventListener('pointerdown', e => {
    if (!e.isPrimary) return;
    held = true;
    if (trip?.contains(e.target)) trip.hold();
    else reset(false);
    if (enabled && motion.matches && !menu?.open && !gallery.closest('[inert]')) grip = yard?.grab(e, viewport());
  }, { passive: true });
  document.addEventListener('dragstart', e => { if (grip) e.preventDefault(); });
  document.addEventListener('click', e => {
    if (suppressClick && e.detail) {
      e.preventDefault();
      e.stopImmediatePropagation();
    }
  }, true);
  const release = e => {
    if (!e.isPrimary) return;
    let dropped;
    if (grip?.release()) {
      if (e.type === 'pointerup') dropped = yard.dropped(grip.el);
      suppressClick = true;
      setTimeout(() => { suppressClick = false; }, 0);
    }
    grip = null;
    if (e.type === 'pointerup' && trip?.contains(e.target)) trip.catchStep();
    held = false;
    if (trip) setTimeout(activity, 0);
    else activity();
    if (dropped) notice(dropped);
  };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  const leave = () => { focused = false; held = false; grip?.release(); grip = null; reset(); };
  window.addEventListener('blur', leave);
  window.addEventListener('pagehide', leave);
  window.addEventListener('focus', () => { focused = true; reset(false); });
  window.addEventListener('pageshow', e => { if (e.persisted) { focused = document.hasFocus(); reset(false); } });
  status('waiting');
  reset();
}
