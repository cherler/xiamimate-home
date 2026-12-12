import { spine } from './patrol.mjs?v=jade-1';

// The curled shell, two feelers and split green fan come from the home mark.
// All artwork is drawn in local joint coordinates, including during a turn.
const ink = '#0b3936', jade = '#249b85', mint = '#8deac2';
const ivory = '#fff5d6', gold = '#ffc05b', honey = '#ce742d';
const tau = 2 * Math.PI;
const paths = new Map();
function paint(g, d, fill, outline = ink, width = 1.7) {
  // Only constant drawing templates are cached. Moving contours are Path2Ds.
  let path = d;
  if (typeof d === 'string') {
    if (!paths.has(d)) paths.set(d, new Path2D(d));
    path = paths.get(d);
  }
  if (fill) { g.fillStyle = fill; g.fill(path); }
  if (outline) { g.strokeStyle = outline; g.lineWidth = width; g.stroke(path); }
}
function oval(g, x, y, rx, ry, fill, outline, angle = 0) {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, angle, 0, tau);
  paint(g, p, fill, outline || null, 1.3);
}
function gradient(g, top, mid, bottom, height) {
  const color = g.createLinearGradient(0, -height, 0, height);
  color.addColorStop(0, top);
  color.addColorStop(.5, mid);
  color.addColorStop(1, bottom);
  return color;
}
function sparkle(g, x, y, k) {
  if (k < .03) return;
  g.save();
  g.translate(x, y);
  g.scale(k, k);
  paint(g, 'M0 -8 Q1 -1 6 0 Q1 1 0 8 Q-1 1 -6 0 Q-1 -1 0 -8', gold, ivory, 1.35);
  g.restore();
}

function fan(g, p, time, stretch) {
  g.save();
  g.translate(p.x, p.y);
  g.rotate(Math.atan2(p.dy, p.dx) + .28 * Math.sin(time * 5.6) * stretch);
  for (const lobe of [-1, 1, 0]) {
    g.save();
    g.rotate(lobe * (.62 + .16 * Math.cos(time * 5.6)));
    if (lobe) g.scale(.77,.78);
    paint(g, 'M5 -2C-8 -3 -9 -13 -29 -5Q-25 -4 -23 1L-29 7Q-10 12 -4 3L5 2Z', lobe ? jade : mint, ivory, 3.8);
    paint(g, 'M5 -2C-8 -3 -9 -13 -29 -5Q-25 -4 -23 1L-29 7Q-10 12 -4 3L5 2Z', null);
    paint(g, 'M-4 0 Q-13 -2 -21 1', null, lobe ? mint : jade, 2.3);
    paint(g, 'M-27 -5L-22 -5L-20 1L-24 7L-28 7L-23 1Z', gold, null);
    g.restore();
  }
  g.restore();
}

function paw(g, point, side, phase, back) {
  g.save();
  g.translate(point.x, point.y);
  g.scale(side * (back ? .78 : 1), back ? .78 : 1);
  g.rotate(.3 * Math.cos(phase) + (back ? .5 : -.17));
  paint(g, 'M-5 2Q-8 8 -11 15Q-13 21 -7 23L6 26Q12 28 10 22L0 17Q6 8 4 2', jade);
  paint(g, 'M-4 5Q-5 12 -8 17L-4 18L1 6Z', mint, null);
  paint(g, 'M3 19Q9 18 14 22Q17 25 12 25Q15 30 9 28Q5 31 3 26Q-2 23 3 19Z', ivory);
  paint(g, 'M9 28L8 25M12 25L10 23', null, honey, 1.15);
  g.restore();
}

// Offset both sides of the same centerline. This keeps the overlapping
// plates, cream underside and dorsal fins attached to the bend of the back.
function band(points, high, low) {
  const path = new Path2D();
  const add = (p, s) => path.lineTo(p.x + p.dy * p.radius * s, p.y - p.dx * p.radius * s);
  for (const p of points) add(p, high);
  for (let i = points.length - 1; i >= 0; i--) add(points[i], low);
  path.closePath();
  return path;
}

function trunk(g, pose, time) {
  const chain = spine(pose, time);
  const yaw = Math.cos(pose.heading(pose.t - pose.stretch * .036));
  const side = Math.sign(yaw) || 1;
  const billow = pose.horns * Math.abs(yaw);
  fan(g, chain.at(-1), time, pose.stretch);
  if (billow > .03) {
    g.save();
    g.globalAlpha *= billow;
    for (let i = 6; i <= 39; i += 3) {
      const p = chain[i];
      g.save();
      g.translate(p.x, p.y);
      g.rotate(Math.atan2(p.dy, p.dx));
      g.scale(p.radius / 11, side * p.radius / 11);
      paint(g, 'M4 -9 Q-1 -19 -12 -18 Q-8 -14 -10 -8L-6 -2Z', i % 2 ? gold : '#ffda86', ink, 1.75);
      g.restore();
    }
    paw(g, chain[13], -side, 2.5 + time * 4, true);
    paw(g, chain[32], -side, time * 4, true);
    g.restore();
  }
  const shape = band(chain, 1, -1);
  paint(g, shape, '#13695e', ivory, 4.8);
  paint(g, band(chain, .99 * side, -.34 * side), jade, null);
  paint(g, band(chain, .94 * side, .58 * side), mint, null);
  paint(g, band(chain, -.46 * side, -side), ivory, null);
  paint(g, band(chain, -.40 * side, -.53 * side), gold, null);
  for (let i = 5; i < chain.length - 1; i += 3) {
    const p = chain[i];
    g.save();
    g.transform(p.dx, p.dy, -p.dy * side, p.dx * side, p.x, p.y);
    g.scale(p.radius / 11, p.radius / 11);
    paint(g, 'M0 -9Q-5 -2 0 4', null, '#10594f', 1.4);
    paint(g, 'M1 -7Q-1 -4 0 -2', null, '#a4f6cc', 1.6);
    paint(g, 'M1 5L-1 10', null, '#d69957', 1.35);
    g.restore();
  }
  paint(g, shape, null, ink, 2.05);
  if (billow > .03) {
    g.save();
    g.globalAlpha *= billow;
    paw(g, chain[8], side, time * 4, false);
    paw(g, chain[28], side, time * 4 + 2.1, false);
    g.restore();
  }
}

function horn(g, side, turn, grown) {
  if (grown < .01) return;
  g.save();
  g.translate(side * 10 - 3.5 * turn, -11);
  g.rotate(side * .19 - turn * .44);
  g.scale(side * grown, grown * (1 + .1 * side * turn));
  const outline = 'M-4 2Q-6 -9 -1 -17Q2 -24 6 -23Q8 -22 6 -19L3 -13Q12 -19 13 -15Q14 -12 7 -9Q-1 -6 3 2Z';
  paint(g, outline, gold, ivory, 3.7);
  paint(g, outline, null);
  paint(g, 'M-2 -3Q-4 -11 4 -20', null, ivory, 2);
  g.restore();
}

function ear(g, side, turn, swing) {
  g.save();
  g.translate(side * 13 - 4 * turn, -6);
  const near = (1 - side * turn) / 2;
  g.scale(side * (.35 + .65 * near), 1);
  g.rotate(swing);
  paint(g, 'M-3 3Q1 -6 15 -8L23 -11Q21 2 14 4L20 5Q13 13 4 8L-2 13Z', mint, ivory, 3.5);
  paint(g, 'M-3 3Q1 -6 15 -8L23 -11Q21 2 14 4L20 5Q13 13 4 8L-2 13Z', null);
  paint(g, 'M1 5Q4 -1 16 -4Q12 6 1 5', gold, ink, 1.45);
  g.restore();
}

function eye(g, side, turn, blink, look) {
  const visibility = Math.min(1, (1 - side * turn) * 1.25);
  if (visibility < .04) return;
  g.save();
  g.translate(turn * 11 + side * 10.7, -1);
  g.scale(visibility, 1);
  oval(g, 1.9 * side, 7.6, 4.9, 2.35, '#fa9f79');
  // A short gold brow lifts when the card looks back.
  g.save();
  g.translate(0, -look * 2);
  g.scale(side, 1);
  paint(g, 'M-4 -8 Q-1 -15 9 -12 Q5 -6 -4 -8Z', gold, ink, 1.4);
  g.restore();
  if (blink > .15) {
    g.scale(1, blink);
    oval(g, 0, 0, 7, 7.7, '#ffffef', ink);
    const x = turn * 1.8;
    const y = -look * 2;
    oval(g, x, y, 5.45, 5.7, '#082f34');
    oval(g, x - 1.35, y - 2.2, 1.96, 1.96, 'white');
    oval(g, x + 1.2, y + 2.4, 1, .85, mint);
  } else paint(g, 'M-6 0 Q0 5 6 0', null, ink, 2.6);
  g.restore();
}

function whisker(g, s, dir, time, horns) {
  const flight = Math.sin(time * 4 + s * 1.1);
  const curl = Math.cos(time * 5.3 + s * 1.5);
  const near = (1 - s * dir) / 2;
  const x = dir * 13 + s * 7, y = 7.8;
  const dx = (s * 43 + dir * 5) * horns + dir * 25 * (1 - horns);
  const tipY = -20 + 10 * curl + 15 * (1 - horns) * s + near * 49 * horns;
  const path = new Path2D();
  path.moveTo(x, y);
  path.bezierCurveTo(x + dx * .24, y - 7 - flight * 4 + near * 22,
    x + dx * .35, tipY + 23 * near * horns - 10, x + .61 * dx, tipY + flight * 9);
  path.bezierCurveTo(x + .8 * dx, tipY + 10 - 23 * near * horns + flight * 2,
    x + .9 * dx, tipY - 7 + flight * 6, x + dx, tipY);
  paint(g, path, null, ink, 3.45);
  paint(g, path, null, '#ffda86', 1.7);
  oval(g, x + dx, tipY, 2.45, 2.15, gold, ink);
}

function head(g, pose, time) {
  const { horns, look, pitch } = pose;
  const turn = Math.cos(pose.heading(pose.t));
  const blink = pose.blink ?? Math.min(1, ...[.055,.472,.89].map(beat => Math.abs(beat - pose.t) * 95));
  g.save();
  g.rotate(pitch * turn);
  for (const side of [-1,1]) {
    horn(g, side, turn, horns);
    ear(g, side, turn, .14 * Math.sin(time * 5.1) * side);
  }
  // Soft, swept mane above the original jade shell.
  g.save();
  g.translate(0, -13);
  g.scale(1, .18 + horns * .82);
  g.rotate(-.27 * turn);
  paint(g, 'M-12 4Q-15 -4 -11 -10L-6 -6Q-5 -12 0 -15Q6 -8 6 -5L11 -9Q16 -5 12 3Z', mint);
  g.restore();
  const face = 'M-20 0C-21 -13 -11 -19 0 -18C12 -19 21 -10 20 1Q25 14 9 18Q1 22 -10 18Q-25 13 -20 0Z';
  paint(g, face, gradient(g, '#66d9b0', '#30b89b', '#167767', 18), ivory, 4);
  paint(g, face, null, ink, 2.1);
  paint(g, 'M-18 6Q-14 10 -4 8Q10 6 19 5Q22 15 3 19Q-13 20 -18 6', '#ffeac4', null);
  for (const side of [-1,1]) eye(g, side, turn, blink, look);
  g.save();
  g.translate(turn * 14, 7);
  g.rotate(-turn * .13);
  paint(g, 'M-12 2 Q-12 -5 -5 -5Q0 -8 5 -5Q12 -5 12 2Q12 10 0 10Q-10 10 -12 2Z', ivory, ink, 1.6);
  for (const side of [-1,1]) oval(g, side * 3.8 + turn * 2, -2, 1.4, 1.05, ink, null, .45 * side);
  paint(g, 'M-8 2Q0 8 8 2', null, ink, 1.7);
  g.restore();
  for (const side of [-1,1]) whisker(g, side, turn, time, horns);
  g.restore();
}

export function drawDragon(g, pose, time) {
  const { scale, rise, alpha, t } = pose;
  if (alpha < .001) return;
  g.save();
  g.lineJoin = g.lineCap = 'round';
  g.globalAlpha = alpha;
  g.translate(5 * (1 - rise), -8 * (1 - rise));
  g.scale(scale, scale);
  trunk(g, pose, time);
  head(g, pose, time);
  const gleam = Math.max(0, 1 - Math.abs(t - .22) * 15);
  sparkle(g, -37, -16 - gleam * 25, gleam);
  sparkle(g, 38, -38 + gleam * 8, gleam * .7);
  sparkle(g, 52, -24, gleam * .38);
  g.restore();
}

// Keep a small, transparent canvas attached to the actual link. Its bounds
// cover the full spine in any orientation, independent of the page size.
export function mountDragon(el) {
  const canvas = document.createElement('canvas');
  canvas.className = 'jade-dragon';
  canvas.setAttribute('aria-hidden', 'true');
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  const radius = 256;
  canvas.width = canvas.height = radius * 2 * ratio;
  const g = canvas.getContext('2d');
  if (!g) return;
  el.classList.add('on-patrol');
  el.append(canvas);
  g.setTransform(ratio, 0, 0, ratio, canvas.width / 2, canvas.height / 2);
  return {
    paint(pose, time) {
      g.clearRect(-radius, -radius, radius * 2, radius * 2);
      drawDragon(g, pose, time);
    },
    remove() {
      el.classList.remove('on-patrol');
      canvas.remove();
    },
  };
}

// The head stays under the pointer. Only the direction and bend of the tail
// lag behind a change of course, even if the pointer moves very quickly.
export function carryDragon(el) {
  const dragon = mountDragon(el);
  if (!dragon) return;
  let frame, lastX = 0, lastY = 0, turn = 0, yaw = 0, tail = 0, tilt = 0;
  const start = performance.now();
  let previous = start;
  function draw(now) {
    const seconds = Math.max(0, (now - start) / 1000);
    const dt = Math.max(0, (now - previous) / 1000);
    previous = now;
    yaw += (turn - yaw) * (1 - Math.exp(-dt * 13));
    tail += (yaw - tail) * (1 - Math.exp(-dt * 7));
    tilt *= Math.exp(-dt * 6);
    const rise = 1 - Math.exp(-seconds * 10);
    dragon.paint({
      t: seconds, alpha: 1, scale: .3 + rise * .55, rise, horns: rise, stretch: rise,
      pitch: tilt, hover: .15, look: 0, blink: Math.min(1, Math.abs(seconds % 2.6 - 1.85) * 16),
      heading: t => yaw + (tail - yaw) * (seconds - t) / .086,
    }, seconds);
    frame = requestAnimationFrame(draw);
  }
  draw(start);
  return {
    move(x, y) {
      if (Math.abs(x - lastX) > 1) turn = x < lastX ? Math.PI : 0;
      tilt = Math.atan((y - lastY) / 25) * .32;
      lastX = x;
      lastY = y;
    },
    remove() {
      cancelAnimationFrame(frame);
      dragon.remove();
    },
  };
}
