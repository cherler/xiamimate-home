import { measure, transform, landing, lean, fit, place, restore, scenery, sidestep, reserved, bounds, withinReach, grab as pickUp } from './roam.mjs?v=turn-2';
import { footfall, diversion } from './detour.mjs?v=turn-2';
import { gaze } from './perception.mjs?v=world-1';
import { patrol } from './patrol.mjs?v=jade-1';
import { carryDragon, mountDragon } from './jade-dragon.mjs?v=jade-1';
import { bodyFrames, fanFrames, mitten, showLook } from './card-acting.mjs?v=wishes-19';
import { neighborGap } from './staging.mjs?v=paper-1';
import { keepPlane } from './flight.mjs?v=stories-23';
import { playProp } from './props.mjs?v=props-16';
export { restoreAll, reserved } from './roam.mjs?v=turn-2';

export function grab(event, view) {
  return pickUp(event, view, el => {
    if (el.matches('.brand-mark-link, .sf-brand .brand-mark')) return carryDragon(el);
  });
}

const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const ease = 'cubic-bezier(.33,0,.18,1)';
const quick = 'cubic-bezier(.13,.75,.22,1)';
const wait = 'cubic-bezier(.6,0,.84,.45)';
const mix = (a, b, k) => a + (b - a) * k;
const home = { x: 0, y: 0, scale: 1, tilt: 0 };

const spots = {
  logo: '.topbar .brand-mark-link', coffee: '#support-entry', footer: '.sf-brand .brand-mark',
  filters: '.gallery-filter',
  blog: ':is(.top-actions,.sf-links) a[href="https://jayhai.cn/"]',
  github: ':is(.top-actions,.sf-links) a[href="https://github.com/cherler"]',
  about: ':is(.top-actions,.sf-links) a[href="./about/"]',
};

export function dropped(el) {
  const rect = el.getBoundingClientRect();
  if (el.matches('.app-card')) return { id: el.dataset.key, card: el, rect };
  const id = Object.keys(spots).find(key => el.matches(spots[key]));
  return id && { id, node: el, rect };
}

// A footer and header link can share a role but have independent hit areas.
export function visiblePlaces(view, asGuests = false) {
  if (view.mobile && !asGuests) return [];
  const list = [];
  for (const [id, selector] of Object.entries(spots)) {
    for (const node of document.querySelectorAll(selector)) {
      if (!asGuests && id === 'filters' && !node.matches('[aria-pressed="true"]')) continue;
      const rect = node.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1 || rect.top < 0 || rect.bottom > view.height
        || reserved(node) || node.matches(':hover, :focus-visible, :active')) continue;
      const point = center(rect);
      if (!node.contains(document.elementFromPoint(point.x, point.y))) continue;
      const below = !!node.closest('.site-footer');
      // Both scope controls can visit every child currently on stage.
      const filter = node.dataset.filter;
      list.push({ id, node, rect, below, filter: filter === 'featured' ? 'all' : filter });
      if (asGuests && (id === 'filters' || !below)) continue;
      break;
    }
  }
  return list;
}

function between(a, b, t) {
  return { x: mix(a.x, b.x, t), y: mix(a.y, b.y, t), scale: mix(a.scale, b.scale, t), tilt: mix(a.tilt, b.tilt, t) };
}

// The outbound walk ends at an actual landing. A visitor can pause there.
function path(body, end, kind, view, dir, mood, target, follower) {
  const { start, actor, width, origin } = body;
  const frames = [];
  function step(offset, progress, dx = 0, dy = 0, angle = 0, size, easing = ease) {
    const p = between(start, end, progress);
    p.x += dx;
    p.y += dy;
    p.tilt += angle;
    if (size) p.scale = size;
    frames.push({ offset, easing, ...(!offset ? start : fit(body, view, p)) });
  }
  step(0, 0);
  const flip = dir || 1;
  const hop = view.mobile ? .55 : 1;
  if (kind === 'tiptoe' && actor.id === 'runner') {
    // Leave the ground in one push, touch down at the shared turn point.
    step(.13, 0, -4 * flip, 3, -1 * flip, undefined, wait);
    step(.19, .04, -6 * flip, 6, -2.2 * flip, undefined, quick);
    step(.29, .64, 3 * flip, -22 * hop, 3.2 * flip);
    step(.35, .82, 6 * flip, -13 * hop, 1.5 * flip, undefined, wait);
    step(.42, .96, 7 * flip, 4, -1.9 * flip, undefined, quick);
    step(.49, .94, 4 * flip, -3 * hop, -.5 * flip);
    step(.68, .94, 4 * flip, 0, -2 * flip);
    step(.82, 1);
  } else if (kind === 'tiptoe' && actor.id === 'cards') {
    // Tip the head, hide the hand, then hop across as the cards fan out.
    step(.13, .03, 0, -1, 2.7 * flip);
    step(.19, .17, 0, -3, 2.7 * flip);
    step(.29, .07, -3 * flip, 3, -3.3 * flip, undefined, wait);
    step(.35, .07, -3 * flip, 3, -3.3 * flip, undefined, quick);
    step(.42, .72, 2 * flip, -11 * hop, 2.1 * flip);
    step(.49, .79, 0, 2, -.8 * flip);
    step(mood === 'shy' ? .76 : .64, .79, 0, 0, -.8 * flip);
    step(.82, 1, 0, -3 * hop);
  } else if (kind === 'tiptoe' && actor.id === 'chess') {
    // A feint, a deliberate pause, then one decisive move.
    step(.13, 0);
    step(.19, .08, 0, -2, 2 * flip);
    step(.29, .08, 0, -2, 2 * flip, undefined, wait);
    step(.35, .22, 0, -10 * hop, -1 * flip, undefined, quick);
    step(.42, .76, 0, -7 * hop, -.4 * flip);
    step(.49, .96, 0, 3, 0, undefined, quick);
    step(.57, 1);
    step(.79, 1);
  } else if (kind === 'tiptoe') {
    // Look before moving. One foot stays raised during the double take.
    step(.13, 0);
    step(.19, .04, -4 * flip, 4, -1.5 * flip, undefined, wait);
    step(.29, .31, 1, -13 * hop, 2 * flip, undefined, quick);
    step(.35, .48, 0, -7 * hop, -1 * flip);
    step(.42, .69, 5 * flip, -16 * hop, -3.2 * flip, undefined, quick);
    step(.49, .78, 5 * flip, -12 * hop, 1.8 * flip);
    step(mood === 'shy' ? .76 : mood === 'bold' ? .61 : .71, .78, 5 * flip, -12 * hop, 1.8 * flip, undefined, wait);
    step(.79, .9, 2 * flip, -8 * hop, -.7 * flip);
    step(.90, 1, 0, 3, .4 * flip, undefined, quick);
  } else if (kind === 'greet') {
    const style = actor.id;
    const rise = style === 'coffee' ? 32 : style === 'filters' ? 19 : 9;
    const curl = style === 'blog' ? -53 : 0;
    const delay = mood === 'shy' ? .10 : mood === 'bold' ? -.035 : 0;
    const sideways = style === 'github' ? (end.x - start.x) * .24 : 0;
    const stride = mood === 'playful' ? 1.35 : 1;
    step(.09, 0, 0, 3, -6 * flip, .92, wait);
    step(.24 + delay, .33, curl * hop + sideways, -rise * hop, 8 * flip, undefined, quick);
    step(.36 + delay, .52, curl * hop, 0, -3 * flip, undefined, wait);
    step(.48 + delay, .76, -curl * hop, -rise * stride * hop, 6 * flip);
    step(.61 + delay, .97, 0, 3, 4 * flip, undefined, quick);
    step(.72 + delay, 1, 0, -3, -5 * flip);
    step(.9, 1, 0, -3, -5 * flip);
  } else {
    const s = Math.min(.58, Math.max(.32, 155 / width));
    const arc = Math.min(body.height * .32, 86) * flip;
    const travel = kind === 'swap' || kind === 'chase';
    step(.08, 0, -3 * flip, 5, -1.5 * flip, undefined, wait);
    if (kind === 'swap' && view.mobile) {
      // Pass shoulder to shoulder, then grow back to a legible tap size.
      const lane = (follower ? 1 : -1) * view.width * .255;
      const side = Math.min(.45, .39 * view.width / width);
      step(.22, .06, lane * .78, 0, -4 * flip, side);
      step(.36, .30, lane, -4, 3 * flip, side);
      step(.58, .70, lane, 2, -3 * flip, side);
      step(.74, .94, lane * .68, -2, 2 * flip, side);
      step(.88, 1, 0, -4, .6 * flip, end.scale * .97, quick);
    } else if (travel) {
      const chase = kind === 'chase';
      const lane = chase ? (origin.y + start.y < view.height / 2 ? 1 : -1) : -flip;
      const far = lane * Math.min(285, view.height * .34);
      step(.22, .08, 0, chase && !follower ? far * .65 : -arc * .55, 3 * flip, s);
      step(.39, .35, 0, chase && !follower ? far : -arc, -5 * flip, s);
      step(.55, .64, 0, chase && !follower ? far - 10 : -arc, 3 * flip, s);
      step(.69, .89, 0, chase && !follower ? far * .57 : -arc * .63, -3 * flip, s);
      step(.84, 1, 0, -9, 1.4 * flip, end.scale * .94, quick);
    } else {
      const goal = center(target.rect);
      const x = goal.x - origin.x - end.x;
      const y = goal.y - origin.y - end.y;
      step(.21, .09, 4 * flip, -28, 5 * flip, s + .1, quick);
      step(.33, .40, 0, -26, -4 * flip, s);
      if (kind === 'hide') {
        const lip = y - target.rect.height / 2;
        const side = x + target.rect.width * .19;
        step(.46, 1, side, lip + 55, 2, s);
        step(.53, 1, side, lip + 55, 0, s);
        step(.60, 1, side, lip - 8, 6, s);
        step(.69, 1, side - 15, lip - 9, -8, s);
        step(.76, 1, side, lip - 48, -5, s);
      } else {
        const dy = kind === 'explore' ? y + (target.below ? -84 : 90) : -9;
        step(.53, 1, kind === 'explore' ? x : -12 * flip, dy, 4 * flip, s);
        step(.66, 1, kind === 'explore' ? x : -12 * flip, dy, -3 * flip, s);
      }
      step(.88, 1, 0, -6, 2 * flip, end.scale * .98, quick);
    }
  }
  frames.push({ ...end, offset: 1, easing: ease });
  return frames;
}

export function route(plan, view, scene, random = Math.random) {
  const { lead, target } = plan;
  // In a chase only the pursuer leaves. The other card watches from its seat.
  const pair = plan.kind === 'swap';
  const bodies = (pair ? [lead, target] : [lead]).map(measure);
  if (plan.kind === 'greet' && ['logo', 'footer'].includes(lead.id)) {
    const body = bodies[0];
    const at = patrol(body, target.rect, view, plan.mood, plan.returning);
    // The real link is the head. The painted body never blocks a card.
    const frames = Array.from({ length: 181 }, (_, i) => {
      const offset = i / 180;
      const p = at(offset);
      return { offset, x: p.x - body.origin.x, y: p.y - body.origin.y, scale: 1, tilt: 0, easing: 'linear' };
    });
    return [{ kind: 'patrol', actor: lead, body, frames, at }];
  }
  scene ??= scenery(bodies);
  return bodies.map((body, i) => {
    const { actor, origin, start } = body;
    const other = i ? lead : target;
    const goal = center(other.rect);
    const direction = Math.sign(goal.x - origin.x - start.x) || (random() > .5 ? 1 : -1);
    let kind = plan.kind;
    let end;
    if (kind === 'greet' && plan.returning) end = home;
    else if (pair) {
      const slot = other.card?.offsetHeight || other.rect.height;
      end = fit(body, view, { x: goal.x - origin.x, y: goal.y - origin.y,
        scale: Math.min(1, slot / body.height), tilt: 0 });
    } else if (kind !== 'tiptoe' && (!view.mobile || kind === 'greet')) {
      end = landing(body, other.rect, view, scene, random);
    }
    if (!end) {
      kind = 'tiptoe';
      end = lean(body, view, scene, direction, random);
    }
    const frames = path(body, end, kind, view, direction, plan.mood, other, !!i);
    return { body, actor, end, frames, direction, kind };
  });
}

// This is a round trip relative to the actual departure, including a manual
// placement or an earlier exchange. The underlying transform never changes.
export function homeward({kind, body, end}, view) {
  if (kind === 'swap' || kind === 'patrol') return null;
  const { start } = body;
  const reach = Math.hypot(start.x - end.x, start.y - end.y);
  const height = Math.min(44, .115 * reach);
  const back = (offset, progress, lift, easing) => {
    const p = between(end, start, progress);
    p.y -= height * lift;
    // Keep the visitor small until it is back over its own seat.
    if (end.scale < .72) p.scale = mix(end.scale, start.scale, Math.max(0,(progress-.68)/.32));
    return { offset, easing, ...fit(body, view, p) };
  };
  return [{ ...end, offset:0 }, { ...end, offset:.23, easing:wait },
    back(.38,.09,-.11,quick), back(.68,.82,1,ease), back(.89,.99,-.09,quick),
    { ...start, offset:1 }];
}

// A two-joint ink stroke with a cream shoe or mitten. These pieces are
// decorative children of the moving control, never competing click targets.
const glove = '<path d="M1 2Q15 1 13 13L11 20" fill="none" stroke-width="4"/><path d="M7 18Q3 15 2 19Q0 24 6 28Q14 32 19 25Q21 18 15 17L13 18Q10 15 7 18Z"/><path d="M7 18L7 21M13 18L12 21"/>';
const shoe = '<path d="M7 1L9 10L6 18" fill="none" stroke-width="4"/><path d="M3 16Q8 14 11 17L15 21Q23 21 23 26Q23 29 17 29H3Q0 28 1 22Z"/><path d="M2 25H22"/>';
function stepsFor(move) {
  const { kind, frames, pivot, direction, facing } = move;
  const toes = kind === 'tiptoe';
  const steps = toes
    ? [[0,0,0],[.13,0,0],[.19,1,-.4],[.29,1,1],[.35,1,0],[.42,1,-1],[.49,1,-.88],[.71,1,-.88],[.79,1,.65],[.9,.55,0],[.95,0,0],[1,0,0]]
    : frames.map((f, i) => [f.offset, i && f.offset < .95 ? Math.min(1.85, 1/f.scale) : 0, i%2 ? .84 : -.9]);
  const before = steps.filter(([offset]) => !pivot || offset <= pivot)
    .map(([offset, size, step]) => [offset, size, step * direction]);
  if (!pivot) return before;
  return before.concat(frames.filter(f => f.offset > pivot).map(f =>
    [f.offset, f.offset === 1 ? 0 : Math.min(1.85, 1 / f.scale), f.gait * facing]));
}

function limbs(move, track, extras, holding) {
  const { body } = move;
  const tiny = !body.actor.card;
  const mount = document.createElement('span');
  mount.className = 'walking-limbs';
  mount.setAttribute('aria-hidden', 'true');
  body.el.append(mount);
  extras.push(mount);
  for (const leg of [true, false]) for (const side of [-1, 1]) {
    if (holding && !leg && side === 1) continue;
    const part = document.createElement('span');
    part.className = (leg ? 'walking-leg' : 'walking-arm') + (side === 1 ? ' right' : ' left');
    part.innerHTML = '<svg viewBox="0 0 26 32" fill="#fff8e8" stroke="#19252b" stroke-linecap="round" stroke-linejoin="round" stroke-width="1.8">' +
      (leg ? shoe : glove) + '</svg>';
    mount.append(part);
    track(part, route => stepsFor(route).map(([offset, size, step]) => {
      const angle = (leg ? -1 : 1) * step * 39 * side;
      const lift = leg && step * side > 0 ? -5 : 0;
      return { offset, transform: 'translateY(' + lift + 'px) rotate(' + angle + 'deg) scale(' + size * (tiny ? .52 : 1) + ')', easing: ease };
    }));
  }
}

function expression(card, dir, walking, lookFor, run) {
  const eyes = lookFor(card.querySelector('.card-face'));
  if (card.dataset.key === 'cards') {
    run(eyes.querySelector('.glance-mark'), fanFrames(walking ? dir : -dir, walking ? .45 : .66), 'owl-invite');
  }
  const beats = walking ? [[0,0,0],[.078,1,-1],[.11,1,-1],[.16,1,1],[.46,1,1],[.5,1,0],[.65,1,0],[.71,1,1],[.8,1,0],[.89,1,1],[1,0,0]]
    : [[0,0,0],[.34,0,0],[.4,1,-1],[.63,1,-1],[.66,1,0],[.78,1,0],[.82,1,-1],[.98,0,0],[1,0,0]];
  run(eyes, beats.map(([offset,opacity]) => ({ offset, opacity, scale: !opacity || offset === .65 || offset === .78 ? '1 .08' : '1 1' })));
  run(eyes.firstElementChild, beats.map(([offset, , side]) => ({ offset,
    translate: (side * dir * 5) + 'px ' + (side ? walking ? 0 : -3 : 2) + 'px' })));
}

// A mitten rises beside the eyes. The walker notices it a beat later.
function beckon(move, caller, lookFor, extras, run) {
  const pivot = footfall(move), start = pivot - .205;
  const eyes = lookFor(caller.card.querySelector('.card-face'));
  const hand = mitten(eyes);
  extras.push(hand);
  const glance = (a, b) => {
    const dir = gaze(a, b);
    return (dir.x * 4.6) + 'px ' + (dir.y * 3.6) + 'px';
  };
  const toward = glance(eyes.getBoundingClientRect(), move.body.el.getBoundingClientRect());
  run(eyes, [{ offset: start, opacity: 0, scale: '1 .13' }, { offset: start + .04, opacity: 1, scale: '1 1.1' },
    { offset: pivot, scale: '1' }, { offset: .76, opacity: 1, scale: '1' }, { offset: .9, opacity: 0, scale: '1 .15' }]);
  run(eyes.firstElementChild, [{ translate: toward }, { translate: toward }]);
  run(hand, [[start, .05, 26], [start + .06, 1.06, -19], [start + .113, 1, 18], [pivot, 1, -16],
    [pivot + .068, 1, 14], [pivot + .115, 1, -9], [pivot + .194, 0, 15]]
    .map(([offset, scale, angle]) => ({ offset, transform: 'rotate(' + angle + 'deg) scale(' + scale + ')', easing: ease })),
    'beckon-' + caller.id);
  if (move.actor.card) {
    const walker = lookFor(move.actor.card.querySelector('.card-face'));
    const pupils = walker.firstElementChild;
    const look = glance(walker.getBoundingClientRect(), caller.rect);
    const firstLook = [{ offset: start + .069, translate: getComputedStyle(pupils).translate },
      { offset: start + .104, translate: look }, { offset: pivot, translate: look }];
    const glanceTrack = run(pupils, [...firstLook, { offset: pivot + .15, translate: '0 0' }]);
    return destination => {
      const direction = glance(walker.getBoundingClientRect(), destination.rect);
      glanceTrack.effect.setKeyframes([...firstLook, { offset: pivot + .077, translate: direction },
        { offset: .81, translate: direction }, { offset: .93, translate: '0 0' }]);
    };
  }
}

function watchDragon(card, at, lookFor, run, holding) {
  const eyes = lookFor(card.querySelector('.card-face'));
  const r = eyes.getBoundingClientRect();
  const gaze = [];
  for (let i = 0; i <= 50; i++) {
    const offset = i / 50;
    const { x, y } = at(offset);
    const angle = Math.atan2(y - r.top - r.height / 2, x - r.left - r.width / 2);
    gaze.push({ offset, translate: (4 * Math.cos(angle)) + 'px ' + (3.7 * Math.sin(angle)) + 'px' });
  }
  run(eyes.firstElementChild, gaze);
  const start = holding ? [[0,1],[.15,1],[.16,.08],[.19,1]] : [[0,0],[.258,0],[.295,1]];
  run(eyes, [...start,[.496,1],[.507,.07],[.522,1],[.63,1],[.69,0],[1,0]]
    .map(([offset, open]) => ({ offset, opacity: Math.min(1, open * 2), scale: '1 ' + open })));
}

function fly(move, clock, ms, run) {
  const { body: { el }, at } = move;
  const dragon = mountDragon(el);
  if (!dragon) return;
  run(el.querySelector('img'), [{ opacity: 1 }, { offset: .047, opacity: 0 },
    { offset: .96, opacity: 0 }, { opacity: 1 }]);
  let frame = 0, previous = -1;
  function draw() {
    const time = clock.currentTime ?? 0;
    if (time !== previous) {
      previous = time;
      dragon.paint(at(time / ms), time / 1000);
    }
    frame = requestAnimationFrame(draw);
  }
  draw();
  return () => {
    cancelAnimationFrame(frame);
    dragon.remove();
  };
}

export function arrived(plan, move) {
  if (move.kind === 'patrol' || plan.returning || plan.kind === 'tiptoe') return true;
  return move.kind !== 'tiptoe' && withinReach(bounds(move.body, move.end), plan.target.rect);
}

// Both feet stay planted. A runner stops short when the other card ducks,
// a hider peeks back after a pause, and a greeting gets a delayed hand wave.
export function shortExchange({ lead, target, short, mood, ms }, view, lookFor) {
  const vertical = view.mobile;
  const gap = neighborGap(lead.rect, target.rect, vertical ? 'column' : 'row', view.gap) ?? 0;
  const edge = vertical ? 'top' : 'left';
  const dir = target.rect[edge] > lead.rect[edge] ? 1 : -1;
  const animations = [], extras = [];
  const animate = (el, frames, id = '') => {
    animations.push(el.animate(frames, { duration: ms, id }));
  };
  for (const actor of [lead, target]) {
    const face = actor.card.querySelector('.card-face');
    const replying = actor === target, side = replying ? -dir : dir;
    const at = (replying ? .58 : .32) + (mood === 'shy' ? .06 : mood === 'bold' ? -.04 : 0);
    const beats = short === 'dash'
      ? [[-.12, 0, -4, -1, .96], [0, 0, replying ? -12 : 14, 2], [.12, 0, replying ? -8 : 8, -1]]
      : short === 'peek'
        ? [[-.15, -4, -4, -1.4], [0, replying ? -5 : 7, 6, 2.5], [.22, 2, 4, 1.5]]
        : [[-.11, 0, 0, 0], [0, 0, 5, 1.1, .98], [.1, 0, -2, 0]];
    const poses = [[0], ...beats.map(([dt,x,y,r,scale]) =>
      [at+dt, (vertical ? x : y)*side, (vertical ? y : x)*side, r*side, scale]), [1]];
    const room = Math.min(gap, actor.rect.left, view.width - actor.rect.right, actor.rect.top, view.height - actor.rect.bottom);
    animate(face, bodyFrames(poses, actor.rect, room, vertical), 'short-' + short + '-' + actor.id);
    const appear = replying ? .22 : 0;
    showLook(face, { id: actor.id, side, appear, accent: at, blink: at + (short === 'wave' ? .21 : .105), end: .98,
      looks: [[0,0], [at-.16,side], [at+.07,side], [.83, short === 'peek' ? -side : 0]] }, vertical, animate);
    if (short === 'wave') {
      const hand = mitten(lookFor(face));
      extras.push(hand);
      animate(hand, [[-.16,0,25], [-.06,1,-17], [.01,1,16], [.09,1,-12], [.19,0,20]]
        .map(([dt,scale,r]) => ({ offset: at+dt, transform: 'rotate(' + r + 'deg) scale(' + scale + ')', easing: ease })));
    }
  }
  return {
    clock: animations[0], involves: card => card === lead.card || card === target.card,
    stop() {
      for (const a of animations) a.cancel();
      for (const el of extras) el.remove();
    },
  };
}

export function performTrip(plan, view, lookFor, done, consult) {
  const moves = route(plan, view);
  const animations = [], extras = [];
  const revisions = [], waiting = [];
  let stopped = false, paused = false, clock, land, frame, caller, lookToward, outcome = plan;
  const run = (el, frames, id = '') => {
    const a = el.animate(frames, { duration: plan.ms, id, fill: 'both' });
    animations.push(a);
    return a;
  };
  function stop() {
    if (stopped) return;
    stopped = true;
    cancelAnimationFrame(frame);
    if (caller) {
      delete caller.card.dataset.signal;
      delete moves[0].body.el.dataset.choice;
    }
    land?.();
    if (plan.paper) delete plan.target.card.dataset.patrol;
    for (const a of animations) a.cancel();
    for (const el of extras) el.remove();
    for (const { body } of moves) body.el.classList.remove('walking', 'noticed');
    plan.target.card?.classList.remove('is-shelter');
  }
  function hold() {
    if (paused || stopped) return;
    paused = true;
    cancelAnimationFrame(frame);
    // A pending pause can advance a fast dive by a whole frame. Pin the
    // sampled time now so the link stays where the pointer found it.
    const time = clock.currentTime;
    for (const a of animations) {
      if (a.playState === 'finished') continue;
      a.pause();
      if (time != null) a.currentTime = time;
    }
    for (const { body } of moves) body.el.classList.add('noticed');
  }
  // Preserve the exact transform under a tap, including when the action opens
  // a dialog or a new tab. A companion can stop too without jumping home.
  function catchStep() {
    if (stopped || !paused) return;
    // Hold the hit area through click dispatch. A tap never commits a
    // half-finished walk or a miniature as a new permanent position.
    setTimeout(() => {
      if (stopped) return;
      stop();
      done(false, false, outcome);
    },0);
  }
  function approach(e) {
    if (stopped) return;
    const close = moves.some(({body}) => {
      const r = body.el.getBoundingClientRect();
      return e.clientX >= r.left - 36 && e.clientX <= r.right + 36
        && e.clientY >= r.top - 32 && e.clientY <= r.bottom + 32;
    });
    if (close) hold();
    else if (paused) {
      paused = false;
      for (const { body } of moves) body.el.classList.remove('noticed');
      for (const a of animations) if (a.playState === 'paused') a.play();
      if (frame) frame = requestAnimationFrame(consider);
    }
  }

  if (plan.kind === 'hide') plan.target.card.classList.add('is-shelter');
  for (const move of moves) {
    const { body, actor, direction, kind } = move;
    const track = (el, draw, id) => {
      const a = run(el, draw(move), id);
      if (moves.length === 1) revisions.push(next => a.effect.setKeyframes(draw(next)));
      return a;
    };
    body.el.classList.add('walking');
    clock = track(body.el, next => next.frames.map(f => ({ offset: f.offset, easing: f.easing, transform: transform(f) })),
      'recess-' + kind + '-' + actor.id);
    if (kind === 'patrol') {
      land = fly(move, clock, plan.ms, run);
      continue;
    }
    if (actor.card) {
      if (plan.prop?.kind==='borrow') lookFor(actor.card.querySelector('.card-face'));
      else expression(actor.card, direction, true, lookFor, run);
      if (kind !== 'tiptoe') {
        for (const text of actor.card.querySelectorAll('.card-description, .card-copy .card-note, .card-type')) {
          track(text, next => next.frames.map(f => ({ offset: f.offset, opacity: f.scale < .72 ? 0 : 1 })));
        }
        track(actor.card.querySelector('.card-glance'), next => next.frames.map(f => ({ offset: f.offset,
          transform: 'scale(' + Math.min(1.8, 1 / f.scale) + ')' })));
      }
    }
    if (actor.id !== 'blog') limbs(move, track, extras, !!plan.prop);
    if (kind === 'greet') {
      if (actor.id === 'coffee') {
        const steam = document.createElement('span');
        steam.className = 'cup-heart';
        steam.textContent = '♥';
        steam.setAttribute('aria-hidden', 'true');
        body.el.append(steam);
        extras.push(steam);
        run(steam, [{offset:0,opacity:0},{offset:.62,opacity:0,translate:'0 0'},
          {offset:.74,opacity:1,translate:'-4px -10px'},{offset:1,opacity:0,translate:'3px -29px'}]);
      }
      const icon = body.el.querySelector('img, svg:not(.walking-limbs svg), .gallery-filter span');
      if (icon) run(icon, [{rotate:'0deg'}, {rotate:'-15deg'}, {rotate:'9deg'}, {rotate:'0deg'}]);
    }
  }
  const listen = (el, frames, id) => waiting.push(run(el, frames, id));
  // On a change of destination discard the old partner's prop with their gaze.
  if (moves[0].kind === 'patrol') {
    if (plan.paper) {
      extras.push(keepPlane(plan.paper, run));
      plan.target.card.dataset.patrol = 'paper';
    }
    watchDragon(plan.target.card, moves[0].at, lookFor, run, !!plan.paper);
  } else if (plan.kind === 'chase') {
    expression(plan.target.card, -moves[0].direction, false, lookFor, listen);
  } else if (plan.target.card && !moves.some(m => m.actor.card === plan.target.card)) {
    if (plan.prop?.kind==='borrow') lookFor(plan.target.card.querySelector('.card-face'));
    else expression(plan.target.card, moves[0].direction, false, lookFor, listen);
  } else if (plan.target.node) {
    const mark = plan.target.node.querySelector('img, svg, .gallery-filter span');
    if (mark) listen(mark, [{ offset: .43, rotate: '0deg' }, { offset: .56, rotate: '14deg', scale: '1.24' },
      { offset: .66, rotate: '-8deg' }, {offset: .76, rotate: '0deg', scale: '1'}]);
  }
  if (plan.prop) playProp(plan.prop, listen, extras, plan.lead.card, plan.target.card);
  // Sample at the approach and just before the planted foot. Read layout at
  // those two moments only. Pausing the walking clock also pauses the choice.
  const pivot = footfall(moves[0]);
  function consider() {
    frame = 0;
    if (stopped || paused) return;
    const t = clock.currentTime / plan.ms;
    if (t >= pivot) return;
    if (!caller && t >= pivot - .205) {
      if (t > pivot - .11) return;
      const call = consult(moves[0].body.el.getBoundingClientRect());
      if (!call) return;
      caller = call.caller;
      caller.card.dataset.signal = call.reason;
      lookToward = beckon(moves[0], caller, lookFor, extras, (el, frames, id) => {
        const a = run(el, frames, id);
        a.currentTime = clock.currentTime;
        return a;
      });
    }
    if (caller && t >= pivot - .04) {
      const first = moves[0];
      const offer = consult(first.body.el.getBoundingClientRect(), caller.id);
      const next = offer?.turn && diversion(first, plan, offer, view, scenery([first.body]));
      first.body.el.dataset.choice = next ? 'turn' : 'stay';
      if (next) {
        for (const update of revisions) update(next.move);
        for (const a of waiting) a.effect.setKeyframes([]);
        moves[0] = next.move;
        outcome = next.plan;
      }
      lookToward?.(outcome.target);
      return;
    }
    frame = requestAnimationFrame(consider);
  }
  if (consult && pivot && !plan.returning && moves.length === 1) frame = requestAnimationFrame(consider);
  clock.onfinish = () => {
    if (stopped) return;
    const move = moves[0];
    const reached = arrived(outcome, move);
    const back = !plan.returning && homeward(move, view);
    if (back) {
      const { el } = move.body;
      const duration = move.kind === 'tiptoe' ? 470 : 1040 + Math.random()*480;
      const returnTrack = (node, frames, id) => {
        const anim = node.animate(frames, { duration, id, fill:'both' });
        animations.push(anim);
        return anim;
      };
      clock = returnTrack(el, back.map(f=>({offset:f.offset, easing:f.easing, transform:transform(f)})),
        'homeward-' + move.actor.id);
      if (move.actor.card && move.end.scale < .72) {
        for (const text of el.querySelectorAll('.card-description, .card-copy .card-note, .card-type')) {
          returnTrack(text,[{opacity:0},{offset:.68,opacity:0},{opacity:1}]);
        }
      }
      clock.onfinish = () => {
        if (stopped) return;
        stop();
        done(true,reached,outcome);
      };
      return;
    }
    for (const {body, end, kind} of moves) {
      if (plan.returning) restore(body.el);
      else if (kind !== 'patrol') place(body, end);
    }
    stop();
    done(true, reached, outcome);
  };
  return { stop, approach, hold, catchStep, contains: el => moves.some(m => m.body.el.contains(el)) };
}

// Only react to a passing pointer on empty ground. Direct hover and keyboard
// navigation never repel a control or cause a page-wide reset.
export function flinch(event, view) {
  if (view.mobile || event.target.closest?.('a,button,summary,.app-card,.support-panel')) return;
  const cursor = {x: event.clientX, y: event.clientY};
  for (const el of document.querySelectorAll('.app-card:not([hidden]), .brand-mark-link, #support-entry, .gallery-filter, .top-actions a, .sf-brand .brand-mark, .sf-links a')) {
    const rect = el.getBoundingClientRect();
    if (reserved(el) || rect.top < 0 || rect.bottom > view.height || cursor.x < rect.left - 54 || cursor.x > rect.right + 54 ||
      cursor.y < rect.top - 54 || cursor.y > rect.bottom + 54 || el.matches(':hover,:focus-visible')) continue;
    const body = measure({ el, rect, card: el.matches('.app-card') ? el : null, node: el });
    const end = sidestep(body, view, scenery([body]), cursor);
    if (!end) continue;
    const shift = between(body.start, end, 1.1);
    // Small startle only. Keep the target's existing resting position.
    el.animate([{ transform: transform(body.start), easing: quick }, { transform: transform(shift), offset: .26, easing: ease },
      { transform: transform(body.start) }], { duration: 520, id:'near-miss' });
    return true;
  }
}
