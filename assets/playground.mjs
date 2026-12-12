// Excursions use real card faces. The articles remain the seats in the CSS grid.
// All coordinates below are viewport pixels, recalculated after every interruption.
const clamp = (x, min, max) => Math.max(min, Math.min(max, x));
const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const mix = (a, b, k) => ({ x: a.x + (b.x - a.x) * k, y: a.y + (b.y - a.y) * k });
const nudge = (p, x, y) => ({ x: p.x + x, y: p.y + y });
const out = 'cubic-bezier(.18,.72,.32,1)';
const jump = 'cubic-bezier(.36,0,.2,1)';
const dash = 'cubic-bezier(.52,0,.8,.45)';

export function frame(rect, view, offset, point, scale, tilt, easing = jump) {
  const home = center(rect);
  if (offset === 0 || offset === 1) return { offset, x: 0, y: 0, scale: 1, tilt: 0, easing };
  const rad = Math.abs(tilt) * Math.PI / 180;
  const halfW = (rect.width + rect.height * rad) * scale / 2 + 5;
  const halfH = (rect.height + rect.width * rad) * scale / 2 + 5;
  const x = clamp(point.x, halfW, view.width - halfW);
  const y = clamp(point.y, halfH, view.height - halfH);
  return { offset, x: x - home.x, y: y - home.y, scale, tilt, easing };
}

function visit(from, to, view, mobile) {
  const a = center(from), b = center(to);
  const d = Math.sign(b.x - a.x) || 1;
  const key = (...args) => frame(from, view, ...args);
  // A thumb should never need to follow a departing button down the page.
  if (mobile) {
    const step = Math.sign(b.y - a.y) || 1;
    return [key(0), key(.12, nudge(a, -4, -5 * step), .98, -2, dash),
      key(.36, nudge(a, 11, 32 * step), .85, 3.4, out),
      key(.49, nudge(a, 8, 23 * step), .88, 0), key(.63, nudge(a, 11, 28 * step), .87, 2),
      key(.9, nudge(a, -2, -3 * step), .99, -1), key(1)];
  }
  const s = clamp(142 / from.width, .27, .4);
  // Approach over the artwork and the nearest horizontal aisle, not the action row.
  const lane = b.y > a.y + 60 || from.top < 160 ? from.bottom + 10 : from.top - 10;
  const perch = nudge(b, to.width * .28, -to.height * .12);
  const half = mix(a, perch, .5);
  return [
    key(0), key(.08, nudge(a, -6 * d, 6), .965, -2.5 * d, dash),
    key(.20, nudge(a, d * 32, -36), s + .07, 8 * d, out),
    key(.32, { x: half.x, y: lane }, s, -6 * d),
    key(.46, nudge(perch, 0, -18), s, 5 * d, out),
    key(.51, perch, s, -3 * d), key(.6, nudge(perch, -10, 0), s + .025, -10),
    key(.68, perch, s, 2, dash), key(.8, { x: half.x, y: lane }, s, -9 * d),
    key(.91, nudge(a, 0, -17), .82, 3 * d, out), key(.965, nudge(a, 0, 4), .973, 0), key(1),
  ];
}

// Two different lanes keep both cards readable as they cross. At the far
// end they actually occupy one another's seats for a beat, links included.
function exchange(from, to, view) {
  const a = center(from), b = center(to);
  const d = Math.sign(b.x - a.x);
  const arc = Math.min(from.height, to.height) * .31 * d;
  const key = (time, progress = 0, lift = 0, scale = 1, tilt = 0) => frame(from, view, time,
    nudge(mix(a, b, progress), 0, -lift * arc), scale, tilt * d);
  return [
    key(0), key(.055, 0, 0, .98, 2), key(.115, -.02, .2, .82, -3),
    key(.205, .2, 1, .38, 6), key(.275, .5, 1.15, .36, 0),
    key(.35, .8, 1, .38, -6), key(.44, 1, 0, .97, 1),
    key(.485, 1, 0, 1, 0), key(.645, 1, 0, 1, 0),
    key(.705, 1, -.1, .88, 2), key(.78, .8, -1, .38, -6),
    key(.845, .5, -1.12, .36, 2), key(.915, .2, -1, .38, 4), key(1),
  ];
}

// A circuit of four corners. The pursuer leaves late and cuts the last corner.
function chase(a, b, view, follows) {
  const p = center(a), q = center(b), r = follows ? b : a;
  const d = Math.sign(q.x - p.x);
  const top = Math.max(74, (view.top ?? 90) + 62);
  const bottom = Math.min(view.height - 62, (view.bottom ?? view.height) - 52);
  const lane = bottom - p.y > p.y - top ? bottom : top;
  const u = { x: p.x + a.width * .19, y: lane };
  const v = { x: q.x + b.width * .19, y: lane };
  const s = clamp(127 / a.width, .27, .39);
  const key = (...args) => frame(r, view, ...args);
  const path = follows ? [q, p, u, v, q] : [p, u, v, q, p];
  const times = follows ? [.17, .335, .545, .745, .9] : [.105, .266, .46, .66, .849];
  const frames = [key(0), key(times[0] - .058, nudge(path[0], -6 * d, 6), .955, 2 * d, dash)];
  path.forEach((point, i) => {
    const sign = (i % 2 ? 1 : -1) * d;
    frames.push(key(times[i], point, s, 8 * sign, out));
    if (i === path.length - 1) return;
    const mid = mix(point, path[i + 1], .52);
    frames.push(key((times[i] + times[i + 1]) / 2, nudge(mid, 0, -23), s + .018, -5 * sign, dash));
  });
  frames.push(key(.961, nudge(path[0], 0, 4), .945, -1.5 * d), key(1));
  return frames;
}

function peek(from, to, view) {
  const a = center(from), b = center(to);
  const key = (...args) => frame(from, view, ...args);
  const s = clamp(148 / from.width, .29, .4);
  const lip = { x: b.x + to.width * .2, y: to.top };
  const behind = nudge(lip, 0, from.height * s * .75);
  const approach = mix(a, lip, .6);
  return [key(0), key(.12, nudge(a, 0, -13), .78, 4, out),
    key(.24, nudge(approach, 0, -45), s, -8), key(.34, behind, s, 3),
    key(.43, behind, s, 0), key(.51, nudge(lip, 0, -9), s, 6),
    key(.6, nudge(lip, -24, -12), s, -8, dash), key(.67, behind, s, 0),
    key(.77, nudge(lip, 0, -52), s, -6), key(.89, approach, s, 8), key(1)];
}

// Only measure visible destinations at departure. No scrolling or synthetic
// clicks: every button stays in its original place throughout the greeting.
export function visiblePlaces(view) {
  if (view.mobile) return [];
  const filters = document.querySelector('.gallery-filters')?.getBoundingClientRect();
  const control = document.querySelector('.scene-control')?.getBoundingClientRect();
  const spots = {
    logo: '.topbar .brand-mark-link', coffee: '#support-entry', footer: '.sf-brand .brand-mark',
    filters: '.gallery-filter[aria-pressed="true"]',
    blog: ':is(.top-actions,.sf-links) a[href="https://jayhai.cn/"]',
    github: ':is(.top-actions,.sf-links) a[href="https://github.com/cherler"]',
    about: ':is(.top-actions,.sf-links) a[href="./about/"]',
  };
  const list = [];
  for (const [id, selector] of Object.entries(spots)) {
    for (const node of document.querySelectorAll(selector)) {
      const rect = node.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1 || rect.top < 0 || rect.bottom > view.height
        || node.matches(':hover, :focus-visible')) continue;
      const point = center(rect);
      if (!node.contains(document.elementFromPoint(point.x, point.y))) continue;
      const below = !!node.closest('.site-footer');
      // The empty stretch of toolbar makes a good perch by the upper links.
      const shelf = !below && control && filters && point.x > filters.right
        && control.left - filters.right > 230 ? control.left : null;
      list.push({ id, node, rect, below, shelf });
      break;
    }
  }
  return list;
}

function explore(from, place, view) {
  const a = center(from), b = center(place.rect);
  const d = Math.sign(b.x - a.x) || 1, step = place.below ? 1 : -1;
  const s = clamp(136 / from.width, .27, .39);
  const edge = place.below ? place.rect.top : place.shelf ? place.rect.bottom : Math.max(view.top, place.rect.bottom);
  const x = place.shelf ? Math.min(b.x, place.shelf - from.width * s / 2 - 38)
    : place.id === 'footer' ? b.x + 250 : b.x;
  const perch = { x, y: edge - step * (from.height * s / 2 + (place.shelf ? 31 : 14)) };
  const mid = mix(a, perch, .54);
  const key = (...args) => frame(from, view, ...args);
  return [key(0), key(.09, nudge(a, -d * 7, -step * 8), .94, -3 * d, dash),
    key(.21, nudge(a, 0, step * 34), s + .06, 7 * d, out),
    key(.32, nudge(mid, d * 54, 10), s, 8 * d),
    key(.44, nudge(perch, -d * 12, -step * 26), s, -9 * d),
    key(.5, perch, s, 4 * d), key(.57, nudge(perch, 0, -step * 12), s, -3 * d),
    key(.65, perch, s, 0, dash), key(.77, nudge(mid, -d * 58, -15), s, -7 * d),
    key(.9, nudge(a, 0, -17), .82, 5 * d, out), key(.97, nudge(a, 0, 4), .98, -1), key(1)];
}

// Let a shy visitor hesitate on the doorstep. A playful one springs high
// and turns in the air, while a curious one lingers to take a closer look.
function stride(frames, from, view, mood) {
  if (view.mobile || !mood) return frames;
  const home = center(from);
  return frames.map(f => {
    if (f.offset === 0 || f.offset === 1) return f;
    const airborne = f.scale < .65;
    const outward = f.offset < .45;
    const dir = Math.sign(f.x) || 1;
    if (mood === 'shy' && f.offset < .34) {
      return { ...f, offset: f.offset + f.offset * (.34 - f.offset) * 2, easing: dash };
    }
    if (mood === 'curious' && f.offset >= .45 && f.offset <= .65) {
      return frame(from, view, f.offset, nudge(home, f.x - 7, f.y - 5), f.scale * 1.08, f.tilt - 6, out);
    }
    if (mood === 'playful' && airborne && (outward || f.offset > .7)) {
      return frame(from, view, f.offset, nudge(home, f.x, f.y - 26),
        f.scale, f.tilt + (outward ? 9 : -9) * dir, out);
    }
    if (mood === 'bold' && outward) return { ...f, offset: f.offset * .85, easing: out };
    return f;
  });
}

export function route(plan, view) {
  const { lead, target } = plan;
  if (plan.kind === 'swap') return [
    { actor: lead, frames: exchange(lead.rect, target.rect, view) },
    { actor: target, frames: exchange(target.rect, lead.rect, view) },
  ];
  if (plan.kind === 'chase') return [lead, target].map((actor, i) => ({
    actor, frames: chase(lead.rect, target.rect, view, i === 1),
  }));
  const frames = plan.kind === 'explore' ? explore(lead.rect, target, view)
    : plan.kind === 'hide' ? peek(lead.rect, target.rect, view)
    : visit(lead.rect, target.rect, view, view.mobile);
  return [{ actor: lead, frames: stride(frames, lead.rect, view, plan.mood) }];
}

const transform = f => 'translate3d(' + f.x + 'px,' + f.y + 'px,0) rotate(' + f.tilt + 'deg) scale(' + f.scale + ')';

// Keep the real links under the artwork, including when two actors trade places.
export function performTrip(plan, view, lookFor, done) {
  const moves = route(plan, view);
  const animations = [], extras = [], travelers = [];
  let state = 'away';
  function run(el, frames, options = {}) {
    const animation = el.animate(frames, { duration: plan.ms, fill: 'both', ...options });
    animations.push(animation);
    return animation;
  }

  function stop() {
    if (state === 'done') return;
    state = 'done';
    for (const animation of animations) animation.cancel();
    for (const el of extras) el.remove();
    plan.target.card?.classList.remove('is-shelter');
    for (const { actor } of moves) {
      actor.card.classList.remove('is-away');
      delete actor.card.dataset.seat;
    }
  }
  function complete(played) {
    stop();
    done(played);
  }
  function hold() {
    if (state === 'held' || state === 'done') return;
    state = 'held';
    for (const a of animations) a.pause();
  }
  function home() {
    if (state === 'home' || state === 'done') return;
    const starts = travelers.map(face => getComputedStyle(face).transform);
    state = 'home';
    for (const a of animations.splice(0)) a.cancel();
    // Start from the exact composited frame; the last child gets back a beat later.
    let last;
    travelers.forEach((face, i) => {
      last = run(face, [{ transform: starts[i] }, { transform: 'none' }],
        { duration: 240 + i * 75, easing: out, id: 'recess-home' });
    });
    last.onfinish = () => { if (state === 'home') complete(false); };
  }
  function approach(event) {
    if (state === 'done' || state === 'home') return;
    const near = travelers.some(face => {
      const r = face.getBoundingClientRect();
      return event.clientX >= r.left - 12 && event.clientX <= r.right + 12
        && event.clientY >= r.top - 12 && event.clientY <= r.bottom + 12;
    });
    if (near) hold();
    else if (event.target.closest?.('.is-away')) complete(false);
    else home();
  }

  if (plan.kind === 'hide') plan.target.card.classList.add('is-shelter');
  for (const { actor, frames } of moves) {
    const { card, rect, id } = actor;
    const face = card.querySelector('.card-face');
    travelers.push(face);
    card.dataset.seat = face.querySelector('.card-title').textContent;
    card.classList.add('is-away');
    const eyes = lookFor(face);
    const name = document.createElement('span');
    name.className = 'traveler-name';
    name.setAttribute('aria-hidden', 'true');
    name.textContent = card.dataset.seat;
    face.append(name);
    extras.push(name);
    // Bind all visual layers to the same waypoints. No layout reads per frame.
    const track = fn => frames.map(f => ({ offset: f.offset, easing: f.easing, ...fn(f, f.scale < .65) }));
    run(face, track(f => ({ transform: transform(f),
      boxShadow: f.scale < .98 ? '0 21px 28px -13px #071f335c, 0 0 0 4px #ffffffed' : '0 0 0 0 transparent' })),
      { id: 'recess-' + plan.kind + '-' + id });
    for (const el of face.querySelectorAll('.card-copy, .card-actions')) {
      run(el, track((_, tiny) => ({ opacity: tiny ? 0 : 1 })));
    }
    for (const link of face.querySelectorAll('.card-source, a.card-note')) {
      run(link, track((_, tiny) => ({ pointerEvents: tiny ? 'none' : 'auto' })));
    }
    run(name, track((_, tiny) => ({ opacity: tiny ? 1 : 0 })));
    const destination = actor === plan.lead ? plan.target : plan.lead;
    const side = Math.sign(destination.rect.left - rect.left) || 1;
    run(eyes, track((f, tiny) => ({
      opacity: f.offset === 0 || f.offset === 1 ? 0 : 1,
      transform: tiny ? 'translate(' + (28 - rect.width * .4) + 'px,' + (rect.height * .38 - 38) +
        'px) scale(' + Math.min(2.8, .86 / f.scale) + ')' : 'none',
    })));
    const glance = plan.kind === 'explore' ? (destination.below ? '0px 4px' : '0px -4px')
      : plan.mood === 'shy' ? '0px 4px' : plan.mood === 'curious' ? '4px -4px' : '-4px 2px';
    run(eyes.firstElementChild, [
      { offset: 0, translate: side * 4 + 'px 0' },
      { offset: .42, translate: side * 4 + 'px -2px' },
      { offset: .55, translate: glance }, { offset: .65, translate: '0px 0px' },
      { offset: .74, translate: -side * 4 + 'px 0px' }, { offset: 1, translate: '0 0' },
    ]);
  }

  if (plan.kind === 'explore') {
    const { node, below, rect, id } = plan.target;
    const icon = node.querySelector('img, svg, span');
    const steps = [.36, .45, .51, .57, .68, .75];
    if (icon) {
      const beats = id === 'coffee' ? [0, -9, 11, -6, 2, 0] : [0, 12, -17, 7, -2, 0];
      run(icon, steps.map((offset, i) => ({ offset, rotate: beats[i] + 'deg',
        translate: '0 ' + [0, -2, -5, 1, -2, 0][i] + 'px', scale: [1, .9, 1.18, .95, 1.05, 1][i], easing: out })));
    } else {
      run(node, steps.map((offset, i) => ({ offset, color: [0, 5].includes(i) ? getComputedStyle(node).color : 'var(--cyan-ink)',
        textShadow: '0 0 ' + [0, 3, 7, 3, 5, 0][i] + 'px rgb(23 185 140 / .44)' })));
    }
    // A tiny spark traces the reply from the landmark to the visitor's eyes.
    const spot = moves[0].frames.find(f => f.offset === .5);
    const mark = center(icon?.getBoundingClientRect() || rect), visitor = nudge(center(plan.lead.rect), spot.x, spot.y);
    const spark = document.createElement('span');
    spark.className = 'yard-spark';
    spark.setAttribute('aria-hidden', 'true');
    document.body.append(spark);
    extras.push(spark);
    const start = nudge(mark, 0, (below ? -1 : 1) * (rect.height / 2 + 5));
    const finish = nudge(visitor, 0, (below ? 1 : -1) * 37);
    run(spark, steps.map((offset, i) => {
      const dot = mix(start, finish, [0, 0, .25, .55, 1, 1][i]);
      if (plan.target.shelf && i < 4) dot.y = Math.min(dot.y, rect.bottom + 8);
      return { offset, opacity: i && i < 5 ? 1 : 0, transform: 'translate(' + dot.x + 'px,' + dot.y +
        'px) rotate(' + i * 48 + 'deg) scale(' + [0, 1, .7, 1, 1.35, 0][i] + ')' };
    }));
  } else if (!view.mobile) {
    // The category notices when one of its own slips out of line.
    const group = plan.lead.card.dataset.category;
    const counter = document.querySelector('.gallery-filter[data-filter="' + group + '"] span');
    if (counter) run(counter, [
      { translate: '0 0' }, { translate: '0 -5px', rotate: '15deg' },
      { translate: '0 1px', rotate: '-10deg' }, { translate: '0 0' },
    ], { delay: plan.ms * .14, duration: 490, fill: 'none' });
  }

  const guest = plan.target.card;
  if (guest && !travelers.includes(guest.querySelector('.card-face'))) {
    const eyes = lookFor(guest.querySelector('.card-face'));
    run(eyes, [{ offset: 0, opacity: 0 }, { offset: .25, opacity: 0, scale: '.8 .1' },
      { offset: .34, opacity: 1, scale: '1.07' }, { offset: .7, opacity: 1, scale: '1' },
      { offset: .89, opacity: 0, scale: '1 .1' }, { offset: 1, opacity: 0 }]);
    run(eyes.firstElementChild, [{ translate: '-4px -3px' }, { translate: '3px 3px' }, { translate: '0px -3px' }]);
  }
  animations[0].onfinish = () => { if (state === 'away') complete(true); };
  return { stop, hold, approach };
}
