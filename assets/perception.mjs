const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });

export function gaze(from, to) {
  const a = center(from), b = center(to);
  const x = b.x - a.x, y = b.y - a.y, distance = Math.max(1, Math.hypot(x, y));
  return { x: x / distance, y: y / distance };
}

// Distances are in fractions of the two actors' combined half-sizes.
// A button must actually reach the illustration. A card can stop at its edge.
export function nearest(source, actors, view) {
  const a = source.rect, p = center(a);
  let best = null, distance = Infinity;
  for (const other of actors) {
    const b = other.rect, q = center(b);
    if (source.id === other.id || !b.width || !b.height || q.x < 0 || q.x > view.width
      || q.y < 0 || q.y > view.height || b.top < -28) continue;
    const dx = Math.abs(q.x - p.x) / ((a.width + b.width) / 2);
    const dy = Math.abs(q.y - p.y) / ((a.height + b.height) / 2);
    if (Math.max(dx, dy) > 1.05 || (dx > .93 && dy > .93)) continue;
    const overlap = Math.max(0, Math.min(b.right, a.right) - Math.max(b.left, a.left))
      * Math.max(0, Math.min(b.bottom, a.bottom) - Math.max(b.top, a.top));
    if (overlap > b.width * b.height * .64) continue;
    const d = Math.hypot(dx, dy);
    if (d < distance) { best = other; distance = d; }
  }
  return best;
}

const tilt = (x, y, r) => 'translate(' + x + 'px,' + y + 'px) rotate(' + r + 'deg)';
const see = direction => (direction.x * 4.6) + 'px ' + (direction.y * 3.7) + 'px';

// Timings are fractions of one exchange. The witness picks up the beat
// after the recipient. Horizontal motion points towards the other actor.
const gestures = {
  curious: [[.1, 0, 0, 0], [.19, -6, -4, -1.4], [.33, 2, 1, .5], [.6, 6, -2, 1.15], [.77, 5, -1, .9]],
  thanks: [[.14, 0, 3, 0], [.24, 3, -9, 1.5], [.34, 1, 1, .4], [.46, 3, -4, 1], [.61, 0, 0, 0]],
  delighted: [[.07, 0, 4, 0], [.18, 5, -13, 2], [.29, 1, 2, 0], [.38, 3, -8, -1], [.46, 1, 0, .4], [.72, 6, -3, 1]],
  startled: [[.12, 1, 0, 0], [.19, -9, -10, -2.2], [.27, -6, 2, 1.3], [.37, -3, -2, -.6], [.52, -3, 0, 0]],
  dodge: [[.06, -4, 0, 0], [.14, -18, -7, -2.7], [.23, -15, 2, -1], [.63, -13, 1, -1.5], [.76, -5, -1, -.3]],
  protect: [[.07, -2, 3, 0], [.21, 18, -8, 1.4], [.3, 14, 2, .1], [.68, 14, 2, .1], [.83, 10, 0, .3]],
};

// Move faces without rewriting an actor's resting transform or adding a hit
// area. One clock owns the exchange so any input can interrupt it cleanly.
export function respond({ lead, target, feeling, helper, action }, lookFor) {
  const duration = helper ? 2120 : 1580, animations = [], actors = [];
  function watch(actor, other, role, delay = 0) {
    if (!actor.card) return;
    actors.push(actor.card);
    actor.card.dataset.feeling = role;
    const run = (el, frames, id = '') => {
      const a = el.animate(frames, { duration: duration - delay, delay, id });
      animations.push(a);
    };
    const face = actor.card.querySelector('.card-face'), eyes = lookFor(face);
    const here = eyes.getBoundingClientRect();
    const look = see(gaze(here, other.rect));
    const glance = helper && actor !== helper ? see(gaze(here, helper.rect)) : look;
    const happy = role === 'thanks' || role === 'delighted';
    const blink = happy ? 'scale(1.04,.18)' : 'scaleY(.08)';
    const blinkAt = role === 'watch' ? .29 : role === 'startled' ? .64 : .48;
    run(eyes, [
      { offset: 0, opacity: 0, transform: 'scaleY(.12)' },
      { offset: .08, opacity: 1, transform: 'scale(1.03,1.14)' },
      { offset: .14, transform: 'none' }, { offset: blinkAt - .04, transform: 'none' },
      { offset: blinkAt, transform: blink }, { offset: blinkAt + (happy ? .12 : .02), transform: blink },
      { offset: blinkAt + (happy ? .16 : .06), transform: 'none' }, { offset: .91, opacity: 1, transform: 'none' },
      { offset: 1, opacity: 0, transform: 'scaleY(.15)' },
    ], 'notice-' + actor.id);
    run(eyes.firstElementChild, [
      { offset: 0, translate: '0 0' }, { offset: .1, translate: look },
      { offset: .39, translate: look }, { offset: .47, translate: glance },
      { offset: .78, translate: glance }, { offset: .9, translate: look }, { offset: 1, translate: '0 0' },
    ]);
    if (role === 'watch') return;
    const mark = happy ? heart(eyes) : eyes.querySelector('.glance-mark');
    run(mark, [
      { offset: 0, opacity: 0 }, { offset: .13, opacity: 0, scale: '.3', translate: '0 4px' },
      { offset: .22, opacity: 1, scale: '1.23' }, { offset: .33, scale: '1' },
      { offset: .61, opacity: 1 }, { offset: .8, opacity: 0, translate: '2px -11px' }, { offset: 1, opacity: 0 },
    ]);
    const d = Math.sign(gaze(actor.rect, other.rect).x) || 1;
    const poses = gestures[role === 'echo' ? feeling : role];
    const weight = (role === 'echo' ? .75 : 1) * (actor.rect.width < 360 ? .65 : 1);
    run(face, [{ offset: 0, transform: 'none' }, ...poses.map(([offset, x, y, r]) =>
      ({ offset, transform: tilt(d * x * weight, y * weight, d * r), easing: 'ease-out' })),
    { offset: 1, transform: 'none' }], 'reply-' + role + '-' + actor.id);
  }
  function heart(eyes) {
    const token = document.createElement('span');
    token.className = 'glance-heart';
    token.textContent = '♥';
    eyes.append(token);
    return token;
  }
  watch(lead, target, 'watch');
  watch(target, lead, feeling);
  if (helper) watch(helper, action === 'protect' ? lead : target, action, action === 'protect' ? 310 : 450);
  return {
    clock: animations.at(-1),
    involves: card => actors.includes(card),
    stop() {
      for (const a of animations) a.cancel();
      for (const card of actors) {
        delete card.dataset.feeling;
        card.querySelector('.glance-heart')?.remove();
      }
    },
  };
}
