import { paperOwner, readScore } from './card-score.mjs?v=motives-18';
import { createOutcomes, createQueue, neighborGap, sceneResult, tripResult } from './staging.mjs?v=paper-1';
import { createRhythm } from './rhythm.mjs?v=motives-18';
import { openingReplay } from './stories.mjs?v=motives-18';
import { createPlaymates } from './playmates.mjs?v=motives-18';
import { character } from './characters.mjs?v=props-16';
import { createMotives } from './motives.mjs?v=motives-18';
import { beginHint } from './anticipation.mjs?v=motives-18';
import { invitePlane, toss } from './flight.mjs?v=motives-18';
import { nearest, respond } from './perception.mjs?v=world-1';
import { chooseOpening, createPropMemory, playProp, propPlan } from './props.mjs?v=props-16';
import { bodyFrames, interpret, lookFor, openingScore, showLook } from './card-acting.mjs?v=motives-18';

const endpoint = 'https://api.xiamimate.com/api/home/cards/plan';
const gallery = document.querySelector('.application-gallery');
const control = document.querySelector('.scene-control');
if (gallery && control && window.IntersectionObserver && Element.prototype.animate
  && CSS.supports('rotate', '1deg') && CSS.supports('translate', '1px')) startDirector();

function startDirector() {
  const cards = [...gallery.querySelectorAll('.app-card')];
  const cardIds = cards.map(card => card.dataset.key);
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const hover = matchMedia('(hover: hover)');
  const menu = document.querySelector('.module-menu');
  const prepareDelay = 120;
  const rhythm = createRhythm(performance.now());
  const recent = [], cooldowns = new Map();
  let enabled = true, inView = false, focused = document.hasFocus(), held = false;
  let nextRequest = 0, timer = 0;
  let request = null, animations = [], speech = null;
  const props = [];
  const propMemory = createPropMemory();
  let preview = null;
  let interrupt = null;
  const outcomes = createOutcomes(), queue = createQueue(report);
  function report(result) {
    outcomes.add(result);
    gallery.dispatchEvent(new CustomEvent('card-outcome', { detail: { ...result } }));
  }
  let firstLook = true, current = null;
  const playmates = createPlaymates();
  const motives = createMotives(playmates);
  let hint = null;
  let yard, trip, lastMove = -Infinity, pointer = null, flinchAfter = Infinity;
  let nextPaper = 0, lastPaper = null, invitation = null, caughtPlane = null;
  let grip = null, suppressClick = false, reaction = null;
  // Load playtime independently of first paint and of the half-second opening.
  import('./playground.mjs?v=motives-18').then(module => {
    yard = module;
    if (available() && !current) wake(0);
  }).catch(() => {});

  function status(state, model = '') {
    control.dataset.director = state;
    const labels = { waiting: '等待 MiniMax 编排', composing: 'MiniMax 正在编排', generated: 'MiniMax 新编排',
      shared: 'MiniMax 本轮编排', cached: 'MiniMax 缓存编排', reused: 'MiniMax 已有编排', unavailable: '编排暂不可用，稍后重试' };
    control.title = enabled ? '暂停并归位 · Esc 归位 · ' + labels[state] + (model ? ' · ' + model : '') : '开启卡片小动作';
  }

  function available() {
    return enabled && motion.matches && inView && focused && !document.hidden && !held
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
    hint?.stop();
    hint = null;
    for (const key of ['motive','cue','starter','answer']) delete gallery.dataset[key];
  }

  function clearStage() {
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
    if (speech) {
      speech.parentElement?.classList.remove('is-speaking');
      speech.remove();
      speech = null;
    }
  }

  // Nothing has been spent or promised yet. Only decide after the physical
  // cue, when we know both players are still there and nobody is browsing.
  function consider(lead, peer, options, proceed) {
    const { entry, plan, partial } = options;
    const idea = motives.plan(lead, peer, performance.now(), options);
    const part = hint = beginHint(idea, lookFor);
    const {source, listener, landmark} = idea;
    Object.assign(gallery.dataset, {motive:idea.motive, cue:idea.cue, starter:source.id});
    if (entry) interrupt = () => report(sceneResult(entry, 'interrupted'));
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
      interrupt = current = null;
      if (proceed && (answer === 'alone' || answer === 'join')) {
        // Release the actual header icon before its travelling body is measured.
        if (landmark) part.stop();
        else part.finish('continue');
        return proceed(at);
      }
      if (answer === 'ignore' || answer === 'hesitate') {
        motives.dismiss(idea, at);
        if (entry) report(sceneResult(entry, 'skipped', 'unanswered'));
        if (plan) {
          playmates.deferred(plan, at);
          if (plan.source === 'minimax') report(tripResult(plan, 'deferred'));
        }
      }
      const finish = current = part.finish(answer);
      finish.onfinish = () => {
        if (current !== finish) return;
        clearStage();
        const joined = answer === 'join';
        if (joined) playmates.meet(source, listener, actorsOnScreen(), performance.now(), {kind:'wave', reply:true});
        settle(joined || answer === 'hesitate' ? [source.id, listener.id] : [source.id]);
      };
    };
  }

  // A late plan can fill the queue but cannot interrupt the current scene.
  // Record only completed performances. Losing focus cancels the clock.
  function play(tracks, duration, entry, gap, vertical, adjustment = null) {
    const animate = (el, frames, id = '') => {
      animations.push(el.animate(frames, { duration, id }));
    };
    for (const track of tracks) {
      const { actor: { card, rect, id }, poses, accent } = track;
      const face = card.querySelector('.card-face');
      if (!(hover.matches && card.matches(':hover'))) {
        animate(face, bodyFrames(poses, rect, gap, vertical), (entry ? 'minimax-' : 'opening-') + id);
      }
      showLook(face, track, vertical, animate);
      animate(card.querySelector('.card-type'), [
        { offset: 0, '--preview': '0' }, { offset: Math.max(0, accent - .14), '--preview': '0' },
        { offset: accent, '--preview': '1' }, { offset: Math.min(1, accent + .21), '--preview': '1' }, { offset: 1, '--preview': '0' },
      ]);
    }
    // The clock for a scene stays on the card even when a glove has already
    // let go. Only a prop actually put on stage goes on the receipt.
    const clock = animations.at(-1);
    const scene = entry?.scene;
    const proposed = scene?.prop && adjustment !== 'distance' &&
      propPlan(scene.prop, tracks[0].actor, tracks[1]?.actor, viewport());
    const trick = propMemory.start(proposed,performance.now(),duration) && proposed;
    if (trick) {
      playProp({ ...trick, source:'minimax' }, animate, props, tracks[0].actor.card, tracks[1]?.actor.card);
    }
    const receipt = (result,reason) => report({ ...sceneResult(entry, result, reason), ...(trick && {prop:trick.kind}) });
    if (scene && !scene.prop && scene.line) {
      const label = tracks[0].actor.card.querySelector('.feature-label');
      speech = document.createElement('span');
      speech.className = 'scene-line';
      speech.setAttribute('aria-hidden', 'true');
      speech.textContent = entry.scene.line;
      label.append(speech);
      label.classList.add('is-speaking');
      animate(speech, [{opacity:0},{offset:.12,opacity:1},{offset:.82,opacity:1},{opacity:0}]);
    }
    if (entry) {
      control.dataset.plan = entry.id;
      status(entry.delivery, entry.model);
      interrupt = () => receipt('interrupted');
    }
    // The clock stays on the card even if a decorative layer disappears.
    current = clock;
    clock.onfinish = () => {
      if (current !== clock) return;
      interrupt = null;
      clearStage();
      if (entry) {
        receipt(adjustment ? 'adapted' : 'done', adjustment);
        const now = performance.now();
        playmates.suggest([scene], now);
        if (scene.story) invitation = { scenes:[scene], expires:now + 55000, used:lastPaper?.replayId === entry.id };
        recent.push({ plan: entry.id, lead: scene.lead, partner: scene.partner });
        if (recent.length > 27) recent.shift();
        if (adjustment !== 'distance' && tracks.length === 2 &&
          scene.beats.some(b => b[1] >= 2 && b.slice(4).some(Boolean))) {
          playmates.meet(tracks[0].actor, tracks[1].actor, actorsOnScreen(), performance.now(), { kind:'scene' });
        }
      }
      settle(tracks.map(t => t.actor.id), {seconds:scene?.rest});
    };
  }

  function perform({ entry, lead, partner, gap, axis, adjustment }) {
    const s = entry.scene;
    const vertical = adjustment === 'distance'
      ? Math.abs(partner.rect.top - lead.rect.top) > Math.abs(partner.rect.left - lead.rect.left)
      : axis === 'column';
    const dir = partner && (vertical ? partner.rect.top < lead.rect.top : partner.rect.left < lead.rect.left) ? -1 : 1;
    const actors = partner ? [lead, partner] : [lead];
    const tracks = actors.map(actor => {
      const track = interpret(s, actor.id, vertical, dir);
      // An exchange across occupied seats is just eye contact. Leave both
      // hit areas where they are, even if the original beats called for a leap.
      if (adjustment === 'distance') track.poses = [[0], [1]];
      return { actor, ...track };
    });
    play(tracks, s.ms, entry, gap, vertical, adjustment);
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
      const cancel = interrupt;
      interrupt = null;
      clearStage();
      if (!available()) { cancel?.(); return; }
      follow(actorsOnScreen(), viewport(), performance.now());
      if (!current && !trip) settle(ids);
    };
  }

  function takePaper(batch) {
    const now = performance.now();
    if (!batch || batch.used || now < nextPaper) return null;
    const script = playmates.stories.pick(batch.scenes, actorsOnScreen(), viewport(), now, lastPaper);
    if (script) {
      batch.used = true;
      lastPaper = script;
      nextPaper = now + (batch.replay ? 14000 : 24000);
    }
    return script;
  }

  function paperResult({ replayId, ...script }, owner) {
    const result = !owner ? 'interrupted' : owner === paperOwner(script.lead, script) ? 'done' : 'adapted';
    report({ kind: 'paper', ...script, result, ...(owner && { owner }) });
  }

  function playPaper(part, leg, decide) {
    const { script, from, to } = leg;
    gallery.dataset.story = leg.beat || script.reply;
    gallery.dataset.storySource = leg.memory ? 'memory' : script?.replayId ? 'replay' : script ? 'minimax' : 'local';
    if (script?.replayId) gallery.dataset.replay = script.replayId;
    gallery.dataset.from = from.id;
    gallery.dataset.to = to.id;
    if (script) interrupt = () => paperResult(script);
    showReaction(part, (actors, screen, now) => {
      const caught = decide(leg, actors, screen, now);
      if (caught?.next) return deliver(caught.next, screen, part.end);
      if (script) paperResult(script, caught?.watch);
      // A patrol may happen to meet the catcher. The catch itself never
      // schedules a patrol or advances the travel clock.
      if (caught?.watch) caughtPlane = {owner:caught.watch, pose:part.end, until:now+24000};
    }, [from.id, to.id]);
  }

  function offerPaper(script) {
    const view = viewport();
    const cue = playmates.stories.offer(script, actorsOnScreen(), view, performance.now());
    if (!cue) {
      paperResult(script);
      settle([]);
      return;
    }
    playPaper(invitePlane(cue, view, lookFor), cue, playmates.stories.answer);
  }

  function deliver(leg, view, previous) {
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
      dropHint();
      interrupt = null;
      if (requested) report(tripResult(plan, !played ? 'caught' : reached ? 'done' : 'deferred', outcome));
      trip = null;
      delete gallery.dataset.recess;
      delete gallery.dataset.recessSource;
      delete gallery.dataset.visitor;
      const {lead, target} = outcome;
      const at = performance.now();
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
    ticket.cast = stage.cast;
    request = ticket;
    const timeout = setTimeout(() => ticket.abort(), 27000);
    status('composing');
    try {
      const memory = recent.filter(s => stage.cast.includes(s.lead) || stage.cast.includes(s.partner))
        .slice(-5).map(({ plan, lead }) => ({ plan, lead }));
      const recess = { ...playmates.history(stage.cast, performance.now()), guests: true };
      const view = viewport(), actors = actorsOnScreen(), at = performance.now();
      recess.execution = {
        mode: view.mobile ? 'compact' : 'wide',
        props: true, relaxed: true, motives: true,
        options: playmates.options(stage.cast, actors, view, at, yard?.visiblePlaces(view) ?? []),
        paper: playmates.stories.seats(stage.cast, stage.axis, actors, view, at),
        visitors: [...new Set(yard?.visiblePlaces(view, true).map(p => p.id))],
        outcomes: outcomes.snapshot(),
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
      const scenes = readScore(data, stage.cast, cardIds, undefined, recess.execution.paper, true);
      if (!scenes || !/^[a-f0-9]{12}$/.test(data.id) || data.model !== 'MiniMax-M3.1-Flash'
        || !['generated', 'cached', 'shared', 'reused'].includes(data.delivery)) throw new Error('invalid_plan');
      outcomes.confirm(recess.execution.outcomes);
      const now = performance.now();
      const scene = rhythm.proposal(scenes, now);
      queue.add([{ scene, ...stage, id:data.id, model:data.model, delivery:data.delivery }], now);
      cooldowns.set(key, performance.now() + 25000);
      status(data.delivery, data.model);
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
    if (request || queue.items.length || now < nextRequest || !actors.length) return;
    const {stage} = choose(actors, view, now);
    const key = stage.axis + '/' + stage.cast.join(',');
    if (now >= (cooldowns.get(key) || 0)) void fetchPlan(stage, key);
  }

  function paperPlay(group, actors, view, now) {
    const leg = playmates.stories.followUp(actors, view, now);
    if (leg) {
      deliver(leg, view);
      return true;
    }
    if (now < nextPaper) return false;
    let script = invitation?.expires > now && takePaper(invitation);
    if (!script && request) {
      const {axis, cast} = group.stage;
      const seats = playmates.stories.seats(cast, axis, actors, view, now);
      script = takePaper(openingReplay(axis, seats));
    }
    if (script) {
      offerPaper(script);
      return true;
    }
    if (!group.peer) return false;
    const pass = playmates.stories.open({kind:'tiptoe', lead:group.lead, target:group.peer}, actors, view, now);
    if (!pass) return false;
    nextPaper = now + 24000;
    deliver(pass, view);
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
      return consider(lead, target, {kind:'tiptoe', prop:prop?.kind}, at =>
        takeTrip({kind:'tiptoe', lead, target:target || lead, ms, mood:character(lead.id).nature, source:'local',
          prop:propMemory.start(prop,at,ms) ? prop : null}, view));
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
    const ready = Math.max(rhythm.next, lastMove + 3350);
    if (now < ready) return wake(ready - now);

    const view = viewport(), actors = actorsOnScreen();
    const group = choose(actors, view, now);
    if (!group) {
      if (firstLook) {
        const partial = choose(actorsOnScreen(true), view, now);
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
    const travel = yard && rhythm.canTravel(now) && Math.random() < (queue.items.length ? .36 : .76);
    if (travel && roam(actors, view, now)) return;
    if (queue.items.length) {
      const next = queue.take(actors, view.gap, now, playmates.avoiding);
      if (next.entry) {
        const {entry, lead, partner} = next, {scene} = entry;
        return consider(lead, partner, {entry, scene, prop:scene.prop, distant:next.adjustment === 'distance'}, () => perform(next));
      }
    }
    if (Math.random() < (invitation && !invitation.used && invitation.expires > now ? .55 : .19)
        && paperPlay(group, actors, view, now)) return;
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
    queue.clear();
    invitation = null;
    reset();
  });
  gallery.addEventListener('gallerychange', () => {
    lineUp();
    // All works can reveal more cards below an unchanged first row. Keep a
    // pending score for those seats instead of asking for it again.
    const visible = new Set(actorsOnScreen(true).map(actor => actor.id));
    const stillHere = entry => entry.cast.every(id => visible.has(id));
    if (!queue.items.every(stillHere)) queue.clear();
    invitation = null;
    reset(request && !stillHere(request));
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
