import { character } from './characters.mjs?v=world-1';
import { mitten } from './card-acting.mjs?v=execution-1';

const isHeart = beat => beat === 'thanks' || beat === 'share';
const clamp = (n, lo, hi) => Math.max(lo, Math.min(n, hi));
const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

// A banked paper dart and the same little red heart as the coffee steam.
// Draw these outside the clipped card faces. The links underneath stay live.
const plane = '<svg viewBox="0 0 54 42" stroke="#203737" stroke-width="1.8" stroke-linejoin="round">' +
  '<path d="M2 3L52 20 3 39 13 21Z" fill="#fff6d1"/>' +
  '<path d="M13 21L52 20 15 29Z" fill="#21867a"/>' +
  '<path d="M3 39L52 20 22 23Z" fill="#ffc459"/>' +
  '<path d="M14 20L8 10 33 18Z" fill="#ffdd82" stroke="none"/>' +
  '<path d="M8 5L20 20M13 35L29 24" stroke="#e86b4d" stroke-width="3"/></svg>';
const heart = '<svg viewBox="0 0 54 42" stroke-linejoin="round">' +
  '<path d="M27 39Q4 23 7 13C9 1 21 1 27 10C32 0 46 2 47 13Q49 23 27 39Z" fill="#ff806e" stroke="#462f31" stroke-width="2.2"/>' +
  '<path d="M13 15Q14 9 19 9" fill="none" stroke="#fff1cc" stroke-width="3" stroke-linecap="round"/></svg>';

function token(gift) {
  const el = document.createElement('span');
  el.className = 'story-flight';
  el.setAttribute('aria-hidden', 'true');
  el.innerHTML = gift ? heart : plane;
  document.body.append(el);
  return el;
}

// Calculate one quadratic arc per throw. Its tangent turns the nose through
// the curve without a jump at ±pi. A second throw starts at the catch pose.
export function arc(start, end, view, beat) {
  const dx = end.x - start.x, dy = end.y - start.y;
  const sideways = Math.abs(dy) > Math.abs(dx);
  const distance = Math.hypot(dx, dy);
  const bend = Math.min(distance * .22, view.mobile ? 56 : 84);
  // In a single column, bank over the illustration, clear of the text on
  // the left. The first row leaves the filters above it unobscured.
  const side = Math.max(start.x, end.x) + bend <= view.width - 28 ? 1 : -1;
  const bx = sideways ? bend * side : 0;
  const ceiling = Math.max(32, (view.top || 0) + 14);
  const by = sideways ? 0 : -clamp(Math.min(start.y, end.y) - ceiling, 0, bend);
  const gift = isHeart(beat);
  const size = view.mobile ? .81 : 1;
  const points = [];
  let last = start.angle;
  function point(offset, x, y, angle, scale) {
    if (last != null) angle = last + Math.atan2(Math.sin(angle - last), Math.cos(angle - last));
    points.push({ offset, x: clamp(x, 30, view.width - 30), y: clamp(y, 30, view.height - 30), angle, scale });
    last = angle;
  }
  const launch = gift ? 0 : Math.atan2(dy + 4 * by, dx + 4 * bx);
  const sideStep = Math.sign(dx) || 1;
  point(0, start.x, start.y, start.angle ?? launch, start.scale ?? 0);
  point(.1, start.x - sideStep * 5, start.y - 4, launch - .15, size * .94);
  point(.17, start.x - sideStep * 9, start.y + 4, launch, size * .8);
  for (let i = 0; i <= 28; i++) {
    const u = i / 28, t = u * (1.35 - .35 * u), hump = 4 * t * (1 - t);
    const angle = gift ? .19 * Math.sin(t * 8) : Math.atan2(dy + 4 * by * (1 - 2*t), dx + 4 * bx * (1 - 2*t));
    point(.2 + u * .54, start.x + dx * t + bx * hump, start.y + dy * t + by * hump, angle, size * (.92 + .21 * hump));
  }
  const landed = gift ? 0 : last;
  point(.79, end.x + sideStep * 4, end.y + 7, landed + .14, size * .71);
  point(.87, end.x, end.y - 4, landed - .1, size);
  point(1, end.x, end.y, landed, gift ? 0 : size * .74);
  return points;
}

const transform = ({ x, y, angle, scale }) =>
  'translate3d(' + x + 'px,' + y + 'px,0) rotate(' + angle + 'rad) scale(' + scale + ')';

function player(actor, lookFor) {
  const face = actor.card.querySelector('.card-face');
  const eyes = lookFor(face), at = center(eyes.getBoundingClientRect());
  // Leave the title, the category chip and both pupils clear.
  const narrow = actor.rect.width < 390;
  const palm = { x: at.x - (narrow ? 12 : 60), y: at.y + (narrow ? 44 : 9) };
  return { face, eyes, at, palm };
}

export function toss(leg, view, lookFor, previous) {
  const a = player(leg.from, lookFor), b = player(leg.to, lookFor);
  const gift = isHeart(leg.beat);
  const prop = token(gift);
  const points = arc(previous || a.palm, b.palm, view, leg.beat);
  const pace = { playful: 880, curious: 975, bold: 920, shy: 1080 }[character(leg.from.id).nature];
  const duration = pace + Math.min(400, Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) * .43) + (leg.waving ? 210 : 0);
  const animations = [];
  function run(el, frames, id = '') {
    const animation = el.animate(frames, { duration, fill: 'both', id });
    animations.push(animation);
    return animation;
  }
  const clock = run(prop, points.map(p => ({ offset: p.offset, transform: transform(p) })), 'story-' + leg.beat);
  // Only a child who asked for the next turn raises a hand. It goes down
  // before the plane reaches the same spot beside the eyes.
  const hand = leg.waving && mitten(b.eyes);
  if (hand) run(hand, [[0,0,22],[.085,1.08,-22],[.16,1,14],[.23,1,-12],[.35,0,16],[1,0,0]]
    .map(([offset, scale, r]) => ({ offset, transform: 'rotate(' + r + 'deg) scale(' + scale + ')' })), 'story-ask');
  if (!gift) run(prop.firstElementChild, [
    { offset: 0, scale: '1 1' }, { offset: .32, scale: '1 .69' },
    { offset: .47, scale: '1 1' }, { offset: .64, scale: '1 .76' }, { offset: .78, scale: '1 1' },
  ]);
  function follow({ face, eyes, at }, catching) {
    const dir = Math.sign(b.at.x - a.at.x) || 1;
    const small = view.mobile ? .58 : 1;
    // The receiver braces just before contact, then dips under the weight.
    const gesture = catching ? [[0,0,0,0],[.59,0,0,0],[.71,-5,-6,-1.2],[.79,5,5,1.3],[.88,-1,-3,-.3],[1,0,0,0]]
      : [[0,0,0,0],[.16,-5,4,-1],[.23,7,-6,1.3],[.35,2,1,.4],[.51,0,0,0],[1,0,0,0]];
    run(face, gesture.map(([offset, x, y, r]) => ({ offset,
      transform: 'translate(' + x * dir * small + 'px,' + y * small + 'px) rotate(' + r * dir * small + 'deg)' })));
    const blink = catching ? .78 : .24;
    run(eyes, [
      { offset: 0, opacity: previous && !catching ? 1 : 0 },
      { offset: .12, opacity: 1, scale: '1 1' }, { offset: blink - .04, scale: '1 1' },
      { offset: blink, scale: '1 .14' }, { offset: blink + .055, scale: '1 1.12' },
      { offset: .91, opacity: 1, scale: '1 1' }, { offset: 1, opacity: catching && !gift ? 1 : 0 },
    ]);
    run(eyes.firstElementChild, points.map(({ offset, x, y }) => {
      if (hand && !catching && offset > 0 && offset <= .2) ({ x, y } = b.at);
      const d = Math.max(1, Math.hypot(x - at.x, y - at.y));
      return { offset, translate: (4.7 * (x - at.x) / d) + 'px ' + (3.7 * (y - at.y) / d) + 'px' };
    }));
  }
  follow(a, false);
  follow(b, true);
  return {
    clock, end: points.at(-1),
    involves: card => card === leg.from.card || card === leg.to.card,
    stop() {
      for (const a of animations) a.cancel();
      if (hand) hand.remove();
      prop.remove();
    },
  };
}

// The last child holds the same plane until the dragon noses up to it.
// Use the real patrol clock so a pause, drag or cancellation owns both.
export function keepPlane(end, run) {
  const paper = token(false);
  run(paper, [[0,0,0,1],[.19,-3,-4,1],[.31,0,0,1],[.37,-4,-8,1.12],[.43,2,4,.85],[.48,0,-2,.95],[.54,0,0,0],[1,0,0,0]]
    .map(([offset, turn, lift, scale]) => ({ offset, transform: transform({ ...end, y: end.y + lift,
      angle: end.angle + turn * .045, scale: end.scale * scale }) })), 'story-keepsake');
  return paper;
}
