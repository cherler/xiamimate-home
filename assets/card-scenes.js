import { paperOwner, readScore } from './card-score.mjs?v=props-16';
import { createOutcomes, createQueue, neighborGap, sceneResult, tripResult } from './staging.mjs?v=paper-1';
import { openingReplay } from './stories.mjs?v=props-16';
import { createPlaymates } from './playmates.mjs?v=props-16';
import { character } from './characters.mjs?v=props-16';
import { invitePlane, toss } from './flight.mjs?v=props-16';
import { nearest, respond } from './perception.mjs?v=world-1';
import { chooseOpening, createPropMemory, playProp, propPlan } from './props.mjs?v=props-16';
import { bodyFrames, interpret, lookFor, openingScore, showLook } from './card-acting.mjs?v=props-16';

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
  const prepareDelay = 120, idleDelay = 720;
  // If the gallery painted before our modules arrived, count that wait too.
  const paint = performance.getEntriesByName('first-contentful-paint')[0];
  const openingDelay = Math.max(prepareDelay, 520 - (paint ? performance.now() - paint.startTime : 0));
  const lastTurn = new Map(), recent = [], cooldowns = new Map(), introduced = new Set();
  let enabled = true, inView = false, focused = document.hasFocus(), held = false;
  let lastInput = performance.now(), nextScene = 0, nextRequest = 0, turn = 0, timer = 0;
  let request = null, animations = [], speech = null;
  const props = [];
  const propMemory = createPropMemory();
  let preview = null;
  let interrupt = null, debut = true;
  const outcomes = createOutcomes(), queue = createQueue(report);
  function report(result) {
    outcomes.add(result);
    gallery.dispatchEvent(new CustomEvent('card-outcome', { detail: { ...result } }));
  }
  let firstLook = true, current = null, prefetchTimer = 0;
  const playmates = createPlaymates();
  let yard, trip, due = lastInput + 4100, lastMove = lastInput, pointer = null, outings = 0;
  let visitors = 0, flinchAfter = Infinity;
  let nextPaper = 0, lastPaper = null;
  let grip = null, suppressClick = false, reaction = null;
  // Load playtime independently of first paint and of the half-second opening.
  import('./playground.mjs?v=props-16').then(module => {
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

  function actorsOnScreen(opening = false) {
    return cards.filter(card => !card.hidden && !yard?.reserved(card) && !card.contains(document.activeElement)
      && (opening || !(hover.matches && card.matches(':hover')))).map(card => ({
        card, id: card.dataset.key, rect: card.getBoundingClientRect(),
      })).filter(({ rect }) => {
        const shown = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0);
        // On short phones an actor can peek in once its eyes and title are visible.
        const visible = opening ? rect.top >= -8 && shown >= 120 : shown >= rect.height * .7;
        return visible && Math.min(rect.right, innerWidth) - Math.max(rect.left, 0) >= rect.width * .9;
      });
  }

  function adjacent(a, b, axis, gap) {
    return neighborGap(a, b, axis, gap) !== null;
  }

  function chooseCast(actors, gap) {
    const anchor = actors.reduce((a, b) => (lastTurn.get(a.id) || 0) <= (lastTurn.get(b.id) || 0) ? a : b);
    for (const axis of ['row', 'column']) {
      const group = [anchor];
      for (let i = 0; i < group.length && group.length < 3; i++) {
        for (const other of actors) {
          if (group.length === 3) break;
          if (!group.includes(other) && adjacent(group[i].rect, other.rect, axis, gap)) group.push(other);
        }
      }
      if (group.length > 1) return { axis, cast: actors.filter(actor => group.includes(actor)).map(a => a.id) };
    }
    const singleColumn = getComputedStyle(gallery).gridTemplateColumns.split(' ').length === 1;
    return { axis: singleColumn ? 'column' : 'row', cast: [anchor.id] };
  }

  function clearStage() {
    clearTimeout(prefetchTimer);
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
      due = performance.now() + 4200;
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

  // A late plan can fill the queue but cannot interrupt the current scene.
  // Record only completed performances. Losing focus cancels the clock.
  function play(tracks, duration, rest, entry, gap, vertical, opening = false, adjustment = null) {
    const animate = (el, frames, id = '') => {
      animations.push(el.animate(frames, { duration, id }));
    };
    for (const track of tracks) {
      const { actor: { card, rect, id }, poses, accent } = track;
      const face = card.querySelector('.card-face');
      if (!(hover.matches && card.matches(':hover'))) {
        animate(face, bodyFrames(poses, rect, gap, vertical), (opening ? 'opening-' : 'minimax-') + id);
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
    const scene = !opening && entry.scene;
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
    }
    if (entry && !opening) {
      control.dataset.plan = entry.id;
      status(entry.delivery, entry.model);
      interrupt = () => receipt('interrupted');
    }
    // Use a non-moving track as the clock. A mouse can stop one face independently.
    current = clock;
    const cast = entry?.cast ?? tracks.map(t => t.id);
    let preparing = false;
    prefetchTimer = setTimeout(() => { preparing = prepareNextRow(cast); }, duration * .6);
    clock.onfinish = () => {
      if (current !== clock) return;
      interrupt = null;
      clearStage();
      const lead = tracks[0].actor.id;
      lastTurn.set(lead, ++turn);
      if (turn === 1) due = performance.now() + 900;
      if (entry && !opening) {
        debut = false;
        receipt(adjustment ? 'adapted' : 'done', adjustment);
        recent.push({ plan: entry.id, lead, partner: entry.scene.partner });
        if (recent.length > 27) recent.shift();
      }
      for (const id of cast) introduced.add(id);
      const pause = preparing || prepareNextRow(cast) ? 1100 : rest;
      nextScene = performance.now() + pause;
      // Slow responses get a natural opening after a regular beat. Never
      // interrupt an earlier plane or replace its owner during the patrol.
      if (!opening && available() && performance.now() - lastMove >= idleDelay) {
        const script = takePaper(entry.paper);
        if (script) return offerPaper(script);
      }
      // Only a completed, approaching duet can introduce the partners.
      // A solo or an abandoned take leaves nobody waiting for a reply.
      if (!opening && adjustment !== 'distance' && tracks.length === 2 && entry.scene.beats.some(b => b[1] >= 2 && b.slice(4).some(Boolean))) {
        const [a, b] = tracks;
        notice(a.actor, { target: b.actor, kind: 'scene' });
      }
      wake(pause);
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
    const rest = s.rest * (turn < 3 ? 230 : 500);
    play(tracks, s.ms, rest, entry, gap, vertical, false, adjustment);
  }

  function wake(delay) {
    clearTimeout(timer);
    const wait = yard && !current && !trip ? Math.max(due, lastMove + 3350) - performance.now() : Infinity;
    timer = setTimeout(tick, Math.max(1, Math.min(delay, wait)));
  }

  function viewport() {
    const bounds = gallery.getBoundingClientRect();
    return { width: document.documentElement.clientWidth, height: innerHeight,
      top: bounds.top, bottom: bounds.bottom,
      gap: parseFloat(getComputedStyle(gallery).gap),
      mobile: !hover.matches || innerWidth <= 760 };
  }

  function notice(lead, plan) {
    if (!lead || !available() || current || trip) return;
    const actors = actorsOnScreen().filter(a => a.rect.top >= -20);
    const target = plan ? actors.find(a => a.card === plan.target.card) : nearest(lead, actors, viewport());
    if (!target || target.id === lead.id) return;
    // An outing can end in a different seat. Read the new positions only
    // after the old animation is gone. Dragged leads are otherwise reserved.
    if (plan) lead = lead.card ? actors.find(a => a.card === lead.card) : yard.dropped(lead.node);
    if (!lead) return;
    const exchange = playmates.meet(lead, target, actors, performance.now(), plan);
    gallery.dataset.encounter = exchange.feeling;
    showReaction(respond(exchange, lookFor), (actors, view, now) => {
      const gift = playmates.stories.after(exchange, actors, view, now);
      if (gift) deliver(gift, view);
    });
  }

  // One clock owns the stage. The continuation belongs to that clock only.
  // A click, filter, scroll or blur cancels it along with the visible action.
  function showReaction(part, follow) {
    reaction = part;
    current = part.clock;
    current.onfinish = () => {
      if (current !== part.clock) return;
      const cancel = interrupt;
      interrupt = null;
      clearStage();
      if (!available()) { cancel?.(); return; }
      follow(actorsOnScreen(), viewport(), performance.now());
      if (!current && !trip) wake(350);
    };
  }

  function takePaper(batch, step) {
    const now = performance.now();
    if (!batch || batch.used || now < nextPaper) return null;
    const script = playmates.stories.pick(batch.scenes, actorsOnScreen(), viewport(), now, lastPaper, step);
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
      if (caught?.watch && now - lastMove >= idleDelay && !visitors && yard) {
        recess(now, { paper: { id: caught.watch, pose: part.end } });
      }
    });
  }

  function offerPaper(script) {
    const view = viewport();
    const cue = playmates.stories.offer(script, actorsOnScreen(), view, performance.now());
    if (!cue) {
      paperResult(script);
      wake(350);
      return;
    }
    playPaper(invitePlane(cue, view, lookFor), cue, playmates.stories.answer);
  }

  function deliver(leg, view, previous) {
    if (leg.memory) {
      // Leave room to see the catch, even if they met on the way to an outing.
      const at = performance.now();
      due = Math.max(due, at + 4800);
      nextScene = Math.max(nextScene, at + 2400);
    }
    playPaper(toss(leg, view, lookFor, previous), leg, playmates.stories.land);
  }

  function recess(now, { opening, paper } = {}) {
    const view = viewport(), actors = actorsOnScreen();
    // Use a free outing, never a second clock. Keep the opening, the first
    // dragon patrol and a ready director debut ahead of a remembered favour.
    if (!opening && !paper && (visitors || outings)) {
      const leg = playmates.stories.followUp(actors, view, now);
      if (leg) {
        deliver(leg, view);
        return true;
      }
    }
    let plan = opening;
    const places = yard.visiblePlaces(view, true);
    const out = places.filter(p => p.node.classList.contains('roamer'));
    const visit = !visitors || (outings >= visitors * 2 && Math.random() < .74);
    if (!plan && visit) {
      const returning = out.length >= (view.mobile ? 1 : 2) || (out.length && Math.random() < .3);
      // First the owner checks on the front row. Later visits are open to
      // everyone. Leave a hovered, dragged or off-screen mark alone.
      const host = !visitors && !returning && places.find(p => p.id === 'logo' && !out.includes(p));
      if (paper) {
        plan = host && playmates.invite(actors.filter(a => a.id === paper.id), view, now, [host]);
        if (!plan) { due = now + 3000; return false; }
        plan.paper = paper.pose;
      } else if (host) {
        plan ??= playmates.invite(actors.filter(a => a.rect.top < view.height * .4), view, now, [host]);
      }
      plan ??= playmates.invite(actors, view, now, returning ? out : places.filter(p => !out.includes(p)));
      if (plan) plan.returning = !!returning;
    }
    plan ??= playmates.choose(actors, view, now, yard.visiblePlaces(view));
    due = now + 9000;
    if (!plan) return false;
    const requested = !opening && !plan.returning && plan.source === 'minimax';
    if (requested) interrupt = () => report(tripResult(plan, 'interrupted'));
    if (opening?.script) interrupt = () => paperResult(opening.script);
    if (plan.short) {
      gallery.dataset.encounter = plan.short;
      showReaction(yard.shortExchange(plan, view, lookFor), (_actors, _view, at) => {
        playmates.deferred(plan, at);
        report(tripResult(plan, 'adapted'));
        due = at + 9500;
        nextScene = at + 1500;
      });
      return true;
    }
    gallery.dataset.recess = plan.kind;
    gallery.dataset.recessSource = plan.source;
    if (plan.kind === 'greet') gallery.dataset.visitor = plan.lead.id;
    const consult = (rect, answering) => {
      if (!available() || opening?.script) return null;
      const at = performance.now();
      const offer = playmates.crossing(plan, rect, actorsOnScreen(), view, at, answering);
      if (offer && !answering) playmates.called(offer.caller.id, at);
      return offer;
    };
    trip = yard.performTrip(plan, view, lookFor, (played, reached, outcome) => {
      interrupt = null;
      if (requested) report(tripResult(plan, !played ? 'caught' : reached ? 'done' : 'deferred', outcome));
      plan = outcome;
      if (!opening && !plan.returning) {
        if (played && !reached) playmates.deferred(plan, performance.now());
        else playmates.remember(plan, played, performance.now());
      }
      trip = null;
      delete gallery.dataset.recess;
      delete gallery.dataset.recessSource;
      delete gallery.dataset.visitor;
      if (opening) {
        lastTurn.set(plan.lead.id, ++turn);
        prepareNextRow([...introduced]);
      } else if (plan.kind === 'greet') visitors++;
      else if (played) outings++;
      const pause = opening ? 980 : !outings ? (plan.lead.id === 'logo' ? 1050 : 2350) : 7200 + Math.random() * 5000;
      due = performance.now() + pause;
      flinchAfter = performance.now() + 850;
      nextScene = performance.now() + (pause < 3000 ? pause + 1200 : 3350);
      if (opening && played && reached && available()) {
        let script = opening.script || takePaper(batchFor(opening.cast));
        if (!script) script = takePaper(waitingReplay(opening.axis, opening.cast), opening.step);
        if (script) offerPaper(script);
        else {
          const leg = playmates.stories.open(plan, actorsOnScreen(), view, performance.now());
          if (leg) deliver(leg, view);
        }
      } else if (opening?.script) {
        paperResult(opening.script);
      }
      if (played && reached && !opening && !plan.returning && plan.target.card
        && !['logo', 'footer'].includes(plan.lead.id)) notice(plan.lead, plan);
      // On phones the cards can see a neighbor wave from the next seat
      // even though there was no room to complete the requested visit.
      if (played && !reached && view.mobile && plan.kind === 'visit') {
        notice(plan.lead, { ...plan, kind: 'wave' });
      }
      if (available()) wake(debut && queue.items.length ? 480 : pause < 3000 ? pause : 3350);
    }, consult);
    return true;
  }

  // Give each fully visible row a turn before returning to the first one.
  // Fetch while actors finish. If the model is slow, the ready scenes still play.
  function prepareNextRow(cast) {
    if (request || !available() || performance.now() < nextRequest) return false;
    const gap = parseFloat(getComputedStyle(gallery).gap);
    const fresh = actorsOnScreen().filter(a => !introduced.has(a.id) && !cast.includes(a.id));
    const row = fresh.filter(a => fresh.some(b => a !== b && adjacent(a.rect, b.rect, 'row', gap)));
    if (!row.length) return false;
    const stage = chooseCast(row, gap), key = stage.axis + '/' + stage.cast.join(',');
    if (performance.now() < (cooldowns.get(key) || 0) || queue.items.some(e => e.cast.includes(stage.cast[0]))) return false;
    void fetchPlan(stage, key);
    return true;
  }

  async function fetchPlan(stage, key) {
    const ticket = new AbortController();
    ticket.stageKey = key;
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
        props: true,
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
      const scenes = readScore(data, stage.cast, cardIds, undefined, recess.execution.paper);
      if (!scenes || !/^[a-f0-9]{12}$/.test(data.id) || data.model !== 'MiniMax-M3.1-Flash'
        || !['generated', 'cached', 'shared', 'reused'].includes(data.delivery)) throw new Error('invalid_plan');
      outcomes.confirm(recess.execution.outcomes);
      playmates.suggest(scenes, performance.now());
      const paper = scenes.some(s => s.story) ? { scenes, used: lastPaper?.replayId === data.id } : null;
      queue.add(scenes.map(scene => ({ scene, ...stage, paper, id: data.id, model: data.model, delivery: data.delivery })), performance.now());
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
        if (available()) wake(0);
      }
    }
  }

  function batchFor(cast) {
    return queue.items.find(e => e.cast.join(',') === cast.join(','))?.paper;
  }

  function waitingReplay(axis, cast) {
    if (request?.stageKey !== axis + '/' + cast.join(',')) return null;
    const seats = playmates.stories.seats(cast, axis, actorsOnScreen(), viewport(), performance.now());
    return openingReplay(axis, seats);
  }

  function opener(actors, gap, quiet) {
    if (!actors.length) return false;
    const vertical = getComputedStyle(gallery).gridTemplateColumns.split(' ').length === 1;
    const axis = vertical ? 'column' : 'row';
    const front = vertical ? actors.slice(0, 2) : actors.filter(a => Math.abs(a.rect.top - actors[0].rect.top) < 2);
    const anchor = front[Math.floor(front.length / 2)];
    const group = actors.filter(a => a === anchor || adjacent(a.rect, anchor.rect, axis, gap));
    const cast = group.map(a => a.id);
    const key = axis + '/' + cast.join(',');
    if (!request && !queue.items.length && performance.now() >= Math.max(nextRequest, cooldowns.get(key) || 0)) {
      void fetchPlan({ axis, cast }, key);
    }
    if (quiet < openingDelay) { wake(openingDelay - quiet); return true; }
    firstLook = false;
    const script = yard && takePaper(batchFor(cast));
    // The step commits only to a walker. Don't reserve the plane, start a
    // cooldown or send a receipt for a preview superseded by a live proposal.
    const replay = yard && !script && waitingReplay(axis, cast);
    const step = replay && playmates.stories.pick(replay.scenes, actorsOnScreen(), viewport(), performance.now());
    // Do not always volunteer the middle card while the network is slow.
    // Only fully visible, unoccupied seats can send a walker.
    const free = actorsOnScreen().filter(a => cast.includes(a.id) && a.rect.top >= 0 && a.rect.bottom <= innerHeight);
    const ready = queue.items.find(e => e.axis === axis && free.some(a => a.id === e.scene.lead) &&
      (!e.scene.partner || cast.includes(e.scene.partner)));
    const starter = script?.lead || step?.lead || ready?.scene.lead || free[Math.floor(Math.random() * free.length)]?.id || anchor.id;
    const cue = queue.items.find(e => e.axis === axis && e.scene.lead === starter &&
      (!e.scene.partner || cast.includes(e.scene.partner)));
    // The first joke belongs to one child. Its neighbor notices a beat later.
    const actor = free.find(a => a.id === starter);
    if (yard && actor) {
      const neighbors = free.filter(a => a.id !== actor.id && adjacent(a.rect, actor.rect, axis, gap));
      const target = neighbors.find(a => a.id === (script?.to || step?.to || cue?.scene.partner))
        || neighbors[Math.floor(Math.random() * neighbors.length)] || actor;
      const prop = chooseOpening(actor, target, viewport(), cue?.scene,
        (from,to) => playmates.avoiding(from,to,performance.now()));
      const ms = (script ? 1830 : step ? 2440 : 2860) + Math.round(Math.random() * 450);
      for (const id of cast) introduced.add(id);
      return recess(performance.now(), { opening: {
        kind: 'tiptoe', lead: actor, target, cast, axis, script, step, ms,
        prop: propMemory.start(prop,performance.now(),ms) ? prop : null,
        mood: cue?.scene.play?.mood || character(starter).nature, source: cue ? 'minimax' : step ? 'replay' : 'local',
      } });
    }
    const { tracks, duration } = openingScore(cast, vertical, cue?.scene);
    if (!tracks.some(t => t.id === anchor.id)) return false;
    for (const track of tracks) track.actor = group.find(a => a.id === track.id);
    play(tracks, duration, 1600, cue, gap, vertical, true);
    return true;
  }

  function tick() {
    timer = 0;
    if (!available() || current || trip) return;
    const now = performance.now(), quiet = now - lastInput;
    if (preview) {
      if (now < preview.at) { wake(preview.at - now); return; }
      const {card} = preview;
      preview = null;
      if (peek(card)) return;
    }
    if (quiet < prepareDelay) { wake(prepareDelay - quiet); return; }
    const gap = parseFloat(getComputedStyle(gallery).gap);
    if (firstLook && opener(actorsOnScreen(true), gap, quiet)) return;
    // Keep the handshake and first patrol intact. Once they finish, give
    // a ready score a chance before another independent outing takes over.
    const firstScore = debut && queue.items.length && (visitors || outings || !yard);
    const canRoam = !firstLook && yard && now >= due && now - lastMove >= 3350 && quiet >= 3350;
    if (!firstScore && canRoam && recess(now)) return;
    if (!firstScore && nextScene > now) { wake(nextScene - now); return; }
    if (request && !queue.items.length) { if (yard && Number.isFinite(due)) wake(27000); return; }
    const actors = actorsOnScreen();
    firstLook = false;
    if (queue.items.length) {
      if (quiet < idleDelay) { wake(idleDelay - quiet); return; }
      const next = queue.take(actors, gap, now, playmates.avoiding);
      if (next.entry) return perform(next);
      if (firstScore && canRoam && recess(now)) return;
      if (Number.isFinite(next.wait)) { wake(next.wait); return; }
    }
    if (request || !actors.length) return;
    const stage = chooseCast(actors, gap), key = stage.axis + '/' + stage.cast.join(',');
    const wait = Math.max(nextRequest, cooldowns.get(key) || 0) - now;
    if (wait > 0) { wake(wait); return; }
    void fetchPlan(stage, key);
  }

  function activity() {
    preview = null;
    lastMove = lastInput = performance.now();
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
    grip?.release();
    grip = null;
    yard?.restoreAll();
    for (const a of document.getAnimations()) if (a.id === 'near-miss') a.cancel();
    visitors = outings = 0;
  }

  control.addEventListener('click', () => {
    enabled = !enabled;
    control.setAttribute('aria-pressed', String(enabled));
    lineUp();
    status('waiting');
    nextScene = 0;
    reset();
  });
  gallery.addEventListener('gallerychange', () => {
    lineUp();
    // All works can reveal more cards below an unchanged first row. Keep a
    // pending score for those seats instead of asking for it again.
    const visible = new Set(actorsOnScreen(true).map(actor => actor.id));
    const stillHere = entry => entry.cast.every(id => visible.has(id));
    if (!queue.items.every(stillHere)) queue.clear();
    nextScene = 0;
    debut = true;
    introduced.clear();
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
  document.addEventListener('scroll', activity, { capture: true, passive: true });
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
    showReaction({clock, preview:card, involves:el=>el===card, stop() {}}, () => {});
    return true;
  }
  // Crossing whitespace should not silence the whole row. Only the card being
  // targeted stands still, so its buttons stay put while the others react.
  for (const card of cards) {
    let entered;
    card.addEventListener('pointerenter', event => {
      if (event.pointerType === 'touch' || !hover.matches) return;
      const face = card.querySelector('.card-face');
      if (reaction?.involves(card) || (interrupt && animations.some(a => a.effect.target === face))) activity();
      if (available()) {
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
