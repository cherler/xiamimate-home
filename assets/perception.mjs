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

// Keep the original anchors in place. Only the face and its eyes answer.
// One clock owns the whole exchange so an input can cancel it in one pass.
export function respond({ lead, target, feeling }, lookFor) {
  const duration = 1580, animations = [], actors = [];
  function run(el, frames, id = '') {
    const a = el.animate(frames, { duration, id });
    animations.push(a);
    return a;
  }
  function watch(actor, other, role) {
    if (!actor.card) return;
    actors.push(actor.card);
    actor.card.dataset.feeling = role;
    const face = actor.card.querySelector('.card-face'), eyes = lookFor(face);
    const dir = gaze(eyes.getBoundingClientRect(), other.rect);
    const look = see(dir);
    run(eyes, [
      { offset: 0, opacity: 0, transform: 'scaleY(.12)' },
      { offset: .08, opacity: 1, transform: 'scale(1.03,1.14)' },
      { offset: .14, transform: 'none' }, { offset: .48, transform: 'none' },
      { offset: .51, transform: 'scaleY(.08)' }, { offset: .55, transform: 'none' },
      { offset: .91, opacity: 1, transform: 'none' },
      { offset: 1, opacity: 0, transform: 'scaleY(.15)' },
    ], 'notice-' + actor.id);
    run(eyes.firstElementChild, [
      { offset: 0, translate: '0 0' }, { offset: .1, translate: look },
      { offset: .78, translate: look }, { offset: 1, translate: '0 0' },
    ]);
    if (role === 'watch') return;
    const mark = role === 'thanks' ? heart(eyes) : eyes.lastElementChild;
    run(mark, [
      { offset: 0, opacity: 0 }, { offset: .17, opacity: 0, scale: '.3', translate: '0 4px' },
      { offset: .25, opacity: 1, scale: '1.23' }, { offset: .33, scale: '1' },
      { offset: .61, opacity: 1 }, { offset: .8, opacity: 0, translate: '2px -11px' }, { offset: 1, opacity: 0 },
    ]);
    const d = Math.sign(gaze(actor.rect, other.rect).x) || 1;
    const poses = role === 'thanks' ? [[.14, 0, 3, 0], [.24, 3, -9, 1.5], [.34, 1, 1, .4], [.46, 3, -4, 1], [.61, 0, 0, 0]]
      : [[.1, 0, 0, 0], [.19, -6, -4, -1.4], [.33, 2, 1, .5], [.6, 6, -2, 1.15], [.77, 5, -1, .9]];
    run(face, [{ offset: 0, transform: 'none' }, ...poses.map(([offset, x, y, r]) =>
      ({ offset, transform: tilt(d * x, y, d * r), easing: 'ease-out' })),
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
