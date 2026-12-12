import { bounds, fit, landing, lean, withinReach } from './roam.mjs?v=world-1';

// Branch at a keyframe both paths share. Replacing a future segment on the
// existing animation preserves its elapsed time, pose and pointer capture.
export function footfall(move) {
  if (move.kind === 'tiptoe') return .42;
  if (move.kind === 'greet') return move.frames[3].offset;
  if (move.kind === 'visit' || move.kind === 'explore') return .33;
  return null;
}

const out = 'cubic-bezier(.17,.78,.23,1)';
const push = 'cubic-bezier(.64,0,.9,.52)';
const ease = 'cubic-bezier(.35,0,.24,1)';

export function diversion(move, plan, offer, view, scene, random = Math.random) {
  const pivot = footfall(move);
  if (!pivot || !offer?.turn || plan.returning || plan.reply || move.kind !== plan.kind) return null;
  const target = offer.caller, rect = target.rect;
  if (rect.left < 0 || rect.top < 0 || rect.right > view.width || rect.bottom > view.height) return null;
  const { body, direction } = move;
  const frames = move.frames.filter(f => f.offset <= pivot);
  const start = frames.at(-1);
  const dx = rect.left + rect.width / 2 - body.origin.x - start.x;
  const dy = rect.top + rect.height / 2 - body.origin.y - start.y;
  const d = Math.abs(dx) > 28 ? Math.sign(dx) : -direction;
  const small = plan.kind === 'tiptoe';
  // The first joke stays in its row. On a phone an invitation across the
  // fold is acknowledged with a look, never a flight over occupied buttons.
  if (view.mobile && !small) return null;
  const end = small ? lean(body, view, scene, d, random) : landing(body, rect, view, scene, random);
  if (!end || (small ? (end.x - body.start.x) * d <= 0 : !withinReach(bounds(body, end), rect))) return null;

  // Brake, lean the wrong way for a beat, push off, then settle. Each new
  // footfall also drives the arms and legs, including the planted foot.
  const tiny = !!plan.lead.node;
  const stride = small ? 1 : tiny ? .74 : 1.5;
  const scale = small ? Math.max(.85, start.scale * .94) : tiny ? start.scale : Math.min(start.scale, .43);
  const hop = small ? 13 : Math.min(60, Math.hypot(dx, dy) * .12);
  function step(t, progress, x, y, tilt, size, gait, easing = ease) {
    const p = fit(body, view, {
      x: start.x + (end.x - start.x) * progress + x,
      y: start.y + (end.y - start.y) * progress + y,
      tilt, scale: size,
    });
    frames.push({ ...p, offset: pivot + (1 - pivot) * t, easing, gait });
  }
  step(.075, 0, 6 * stride * direction, 5, 4 * direction, start.scale, .32);
  step(.16, 0, 4 * stride * direction, 1, -1 * direction, start.scale, 0);
  step(.265, 0, 4 * stride * direction, 1, 2 * d, start.scale, 0, push);
  step(.33, 0, -5 * d, 6, -4 * d, start.scale * .98, -.64, push);
  step(.54, .34, 3 * d, -hop, 5 * d, scale, 1, out);
  step(.7, .73, 0, -hop * .45, -3 * d, scale, -.85);
  step(.82, .97, 0, 3, 3 * d, end.scale * .98, .6, out);
  step(.92, 1, 0, -3, end.tilt - d, end.scale, -.18);
  frames.push({ ...end, offset: 1, easing: ease, gait: 0 });

  const kind = plan.kind === 'explore' ? 'visit' : plan.kind;
  return {
    move: { ...move, kind, end, frames, pivot, facing: d },
    plan: { ...plan, target, kind, reply: false, source: 'local' },
  };
}
