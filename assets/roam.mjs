// The DOM supplies initial sizes and hit areas. All subsequent planning uses
// numbers in viewport space. Only the real, interactive elements are moved.
const poses = new Map();
const heldUntil = new WeakMap();
export const reserved = el => performance.now() < (heldUntil.get(el) || 0);
const center = r => ({ x: r.left + r.width / 2, y: r.top + r.height / 2 });
const clamp = (n, a, b) => Math.min(b, Math.max(a, n));
const neutral = { x: 0, y: 0, tilt: 0, scale: 1 };
export const transform = p => 'translate3d(' + p.x + 'px,' + p.y + 'px,0) rotate(' + p.tilt + 'deg) scale(' + p.scale + ')';

export function measure(actor) {
  const el = actor.card || actor.node;
  const start = poses.get(el) || neutral;
  const p = center(actor.rect);
  return { actor, el, start, origin: { x: p.x - start.x, y: p.y - start.y },
    width: el?.offsetWidth || actor.rect.width, height: el?.offsetHeight || actor.rect.height };
}

export function place(body, p) {
  const { el } = body;
  poses.set(el, p);
  el.classList.add('roamer');
  el.classList.toggle('roamer-small', !!body.actor.card && p.scale < .72);
  el.style.transform = transform(p);
}

export function restore(el) {
  if (!poses.delete(el)) return;
  heldUntil.delete(el);
  el.classList.remove('roamer', 'roamer-small', 'placed');
  el.style.removeProperty('transform');
}

export function restoreAll() {
  for (const el of poses.keys()) restore(el);
}

export function currentPose(el) {
  const value = getComputedStyle(el).transform;
  const m = new DOMMatrixReadOnly(value === 'none' ? undefined : value);
  return { x: m.m41, y: m.m42, tilt: Math.atan2(m.m12, m.m11) * 180 / Math.PI, scale: Math.hypot(m.m11, m.m12) };
}

// Grab the sampled transform, including a paused mid-step. Pointer capture
// starts only after a real drag, so a normal click stays on the original link.
export function grab(event, view, onLift) {
  if (view.mobile || event.pointerType !== 'mouse' || event.button !== 0
    || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return null;
  const el = event.target.closest?.('.app-card, .brand-mark-link, .support-entry, .gallery-filter, .top-actions a, .sf-links a, .sf-brand .brand-mark');
  if (!el) return null;
  const pos = center(el.getBoundingClientRect());
  const start = currentPose(el);
  const origin = { x: pos.x - start.x, y: pos.y - start.y };
  const body = { el, origin, width: el.offsetWidth, height: el.offsetHeight, actor: { card: el.matches('.app-card') } };
  const { clientX, clientY, pointerId } = event;
  let dragging = false, companion;
  return {
    el,
    move(e, interrupt) {
      if (pointerId !== e.pointerId) return;
      const dx = e.clientX - clientX, dy = e.clientY - clientY;
      if (!dragging) {
        if (Math.hypot(dx, dy) < 7) return;
        dragging = true;
        interrupt();
        for (const a of el.getAnimations()) if (a.id === 'near-miss') a.cancel();
        document.querySelector('.placed')?.classList.remove('placed');
        el.classList.add('placed', 'dragging');
        el.setPointerCapture(pointerId);
        companion = onLift?.(el);
      }
      place(body, fit(body, view, { ...start, x: start.x + dx, y: start.y + dy }));
      companion?.move(dx, dy);
    },
    release() {
      if (dragging) {
        companion?.remove();
        el.classList.remove('dragging');
        heldUntil.set(el, performance.now() + 30000);
        if (el.hasPointerCapture(pointerId)) el.releasePointerCapture(pointerId);
      }
      return dragging;
    },
  };
}

export function bounds(body, p) {
  const radians = p.tilt * Math.PI / 180;
  const c = Math.abs(Math.cos(radians)) * p.scale / 2;
  const s = Math.abs(Math.sin(radians)) * p.scale / 2;
  const w = body.width * c + body.height * s, h = body.height * c + body.width * s;
  const x = body.origin.x + p.x, y = body.origin.y + p.y;
  return { left: x - w, right: x + w, top: y - h, bottom: y + h, width: 2 * w, height: 2 * h };
}

export function fit(body, view, p) {
  const r = bounds(body, p);
  const gutter = 5;
  const dx = Math.max(0, gutter - r.left) - Math.max(0, r.right + gutter - view.width);
  const dy = Math.max(0, gutter - r.top) - Math.max(0, r.bottom + gutter - view.height);
  return { ...p, x: p.x + dx, y: p.y + dy };
}

function near(a, b, gap = 4) {
  return a.left < b.right + gap && a.right > b.left - gap && a.top < b.bottom + gap && a.bottom > b.top - gap;
}

// Beyond a short reach an actor has found space, not its intended partner.
export const withinReach = (a, b) => near(a, b, 42);

// Measure once at a decision point. Use the ink of a line rather than a
// paragraph's whole box so a guest can sit in the open part of an illustration.
export function scenery(moving) {
  const skip = el => moving.some(body => body.el.contains(el));
  const hard = [], cards = [], seats = [];
  const range = document.createRange();
  const occupied = '.switch, .brand-mark-link, .support-entry, .top-actions a, .gallery-filter, .scene-control, ' +
    '.sf-brand, .sf-links a, .sf-legal, .card-actions a, .card-actions p, .card-type, .card-title, .card-description, .card-copy .card-note, ' +
    '.app-card[data-signal] .card-glance';
  for (const el of document.querySelectorAll(occupied)) {
    if (skip(el) || el.closest('[hidden]')) continue;
    if (el.matches('.card-title, .card-description, .card-copy .card-note')) {
      range.selectNodeContents(el);
      for (const r of range.getClientRects()) if (r.width) hard.push(r);
    } else {
      const rect = el.getBoundingClientRect();
      if (rect.width) hard.push(rect);
    }
  }
  for (const el of document.querySelectorAll('.app-card:not([hidden])')) {
    const rect = el.getBoundingClientRect();
    const p = poses.get(el);
    const at = center(rect);
    seats.push({ x: at.x - (p?.x || 0), y: at.y - (p?.y || 0) });
    if (!skip(el)) {
      cards.push(rect);
      if (el.classList.contains('roamer-small')) hard.push(rect);
    }
  }
  return { hard, cards, seats };
}

const valid = (r, obstacles) => !obstacles.some(b => near(r, b));

// Look for a clear landing anywhere on the page. Try a few points by the
// playmate, the vacated spaces, then the rest of the visible area.
export function landing(body, destination, view, scene, random = Math.random) {
  const { start, origin, width, height, actor } = body;
  const card = !!actor.card;
  const there = center(destination);
  const here = center(actor.rect);
  const tilt = (random() < .5 ? -1 : 1) * (2 + random() * 4);
  const size = card ? clamp(184 / width, .39, .6) : (width < 80 ? 1.22 : 1);
  const candidates = [];
  const add = (x, y, scale, bias = 0) => {
    const p = fit(body, view, { x: x - origin.x, y: y - origin.y, scale, tilt: scale > .8 && card ? tilt * .58 : tilt });
    const rect = bounds(body, p);
    if (!valid(rect, scene.hard)) return;
    const clear = valid(rect, scene.cards);
    if (!clear && card && scale > .72) return;
    const dist = Math.hypot(p.x + origin.x - there.x, p.y + origin.y - there.y);
    const walked = Math.hypot(p.x - start.x, p.y - start.y);
    const score = bias + (withinReach(rect, destination) ? 2200 : 0)
      + (clear ? 60 : 0) + random() * 95 - dist - Math.max(0, 130 - walked) * 3;
    candidates.push({ p, score });
  };
  // A card that left its group can grow again at any free spot, even if
  // another character has taken its old place.
  if (card) for (const seat of scene.seats) {
    if (Math.hypot(seat.x - here.x, seat.y - here.y) < width * .55) continue;
    if (seat.y < height * .4 || seat.y > view.height - height * .4) continue;
    add(seat.x + (random() - .5) * 34, seat.y + (random() - .5) * 16, .88 + random() * .06, 1800);
  }
  for (let i = 0; i < 50; ++i) {
    const x = destination.right - width * size * .5 + (random() - .55) * (card ? 40 : 85);
    const y = destination.top + destination.height * (.22 + random() * .59);
    add(x, y, size, 155);
  }
  for (let i = 0; i < 110; ++i) {
    const x = random() * view.width, y = random() * view.height;
    if (y > 80) add(x, y, size, -60);
  }
  // Leave the group readable. When two other cards are already small,
  // another child may take a vacancy, but must not cover a third neighbor.
  const room = !card || start.scale < .72 || scene.cards.filter(r => r.width < width * .61).length < 2;
  return candidates.filter(({ p }) => room || p.scale > .72).sort((a, b) => b.score - a.score)[0]?.p;
}

export function lean(body, view, scene, dir, random = Math.random) {
  const { start, width, height } = body;
  for (const side of [dir, -dir]) {
    for (const distance of [.075, .044, .021]) {
      const p = fit(body, view, { x: start.x + side * width * distance, y: start.y - height * .025,
        scale: start.scale < .72 ? start.scale : .885 + .04 * random(), tilt: side * (2.65 + random() * 2) });
      if (valid(bounds(body, p), scene.hard)) return p;
    }
  }
  return start;
}

// A near miss can displace a resting actor, never the exact target. The
// pointer need not chase a link as it crosses the last few pixels.
export function sidestep(body, view, scene, cursor) {
  const rect = bounds(body, body.start);
  const dx = clamp(cursor.x, rect.left, rect.right) - cursor.x;
  const dy = clamp(cursor.y, rect.top, rect.bottom) - cursor.y;
  const distance = Math.hypot(dx, dy);
  if (distance < 10 || distance > 74) return null;
  const step = (74 - distance) * .23;
  const p = fit(body, view, { ...body.start, x: body.start.x + dx * step / distance,
    y: body.start.y + dy * step / distance, tilt: clamp(body.start.tilt + Math.sign(dx || dy) * 1.6, -6, 6) });
  return valid(bounds(body, p), scene.hard) ? p : null;
}
