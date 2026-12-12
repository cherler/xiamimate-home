// Screen coordinates for the head. The tail samples earlier headings, so a
// U-turn travels down the spine instead of flipping the whole animal.
const mix = (a, b, t) => a + (b - a) * t;
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = (a, b, t) => {
  const f = clamp((t - a) / (b - a), 0, 1);
  return f * f * (3 - 2 * f);
};
const pi = Math.PI;

// Piecewise cubic interpolation with flat extrema. Never overshoot a stop,
// including when an edge of the viewport is close to a control.
function track(points, axis) {
  const slope = i => (points[i + 1][axis] - points[i][axis]) / (points[i + 1][0] - points[i][0]);
  const tangents = points.map((_, i) => {
    if (!i || i === points.length - 1) return 0;
    const a = slope(i - 1), b = slope(i);
    return a * b <= 0 ? 0 : 2 * a * b / (a + b);
  });
  return t => {
    let i = 0;
    while (i < points.length - 2 && t > points[i + 1][0]) i++;
    const a = points[i], b = points[i + 1], d = b[0] - a[0], u = (t - a[0]) / d;
    return mix(a[axis], b[axis], u * u * (3 - 2 * u)) +
      d * u * (1 - u) * ((1 - u) * tangents[i] - u * tangents[i + 1]);
  };
}

export function patrol(body, target, view, mood, returning = false) {
  const { width: w, height: h, mobile } = view;
  const { origin, start } = body;
  const from = { x: origin.x + start.x, y: origin.y + start.y };
  const to = returning ? origin : from;
  const bottom = body.actor.id === 'footer';
  const up = bottom ? -1 : 1;
  const size = Math.min(mobile ? .75 : 1.07, w / 426, h / 432);
  const tight = w < 610;
  const pad = size * 68;
  const X = x => clamp(x, pad, w - pad);
  const Y = y => clamp(y, pad, h - pad);
  const lookX = X(target.right - Math.min(91 * size, target.width * .26));
  const lookY = Y(target.top + Math.min(92, target.height * .4));
  const dip = (mood === 'shy' ? 12 : mood === 'bold' ? 34 : 24) * size;
  const turnX = X(Math.max(lookX + 112 * size, Math.min(.77 * w, lookX + 630)));
  const turnY = Y(lookY + up * Math.min(h * .32, tight ? 234 : 205));
  const low = Y(turnY + up * (tight ? 22 : 56) * size);
  const crest = Y(from.y + up * 93 * size);
  const frames = [
    [0, from.x, from.y], [.054, from.x + 3, from.y - 3], [.085, from.x, from.y + 3],
    [.157, X(from.x + 49 * size), Y(from.y + up * 113 * size)],
    [.235, X(Math.min(lookX * .82, from.x + 212 * size)), crest],
    [.35, X(lookX - 36 * size), Y(lookY - dip * .6)],
    [.415, lookX, Y(lookY + dip * .38)], [.458, X(lookX - 6), Y(lookY - dip * .27)],
    [.51, X(lookX + 9), Y(lookY + dip * .25)],
    [.60, X(mix(lookX, turnX, .55)), Y(lookY - up * 46 * size)],
    [.695, turnX, turnY], [.754, X(turnX - 83 * size), low],
    [.82, X(mix(to.x, turnX, .47)), Y(mix(low, crest, .47))],
    [.89, X(to.x + 96 * size), Y(to.y + up * 123 * size)],
    [.945, X(to.x + 10 * size), Y(to.y + up * 43 * size)],
    [.985, to.x, to.y], [1, to.x, to.y],
  ];
  const x = track(frames, 1), y = track(frames, 2);
  const heading = t => up * pi * (ease(.608, .748, t) + ease(.854, .974, t));
  return t => {
    t = clamp(t, 0, 1);
    const rise = ease(.065, .223, t) * (1 - ease(.847, .991, t));
    const stretch = ease(.138, .285, t) * (1 - ease(.827, .964, t));
    const horns = ease(.133, .231, t) * (1 - ease(.862, .96, t));
    const look = ease(.333, .415, t) * (1 - ease(.5, .568, t));
    const scale = mix(body.width / 156, size * (1 - look * .08), rise);
    const pitch = (y(Math.min(1, t + .008)) - y(Math.max(0, t - .008))) * .018;
    return { x: x(t), y: y(t), scale, rise, stretch, horns, look, heading, t,
      pitch: clamp(pitch, -.41, .41) - .3 * ease(.017, .056, t) * (1 - ease(.065, .119, t)) - look * .39,
      hover: ease(.29, .407, t) * (1 - ease(.485, .6, t)) * clamp((h - lookY - 60) / (132 * size), 0, 1),
      alpha: ease(.002, .047, t) * (1 - ease(.96, 1, t)) };
  };
}

// Each joint is a fixed arc length from its neighbor. A curled shrimp opens
// into a swimming S, with the wave reaching the fan last.
export function spine(pose, time) {
  const { heading, stretch, t } = pose;
  const points = [];
  let x = 0, y = 0;
  const n = 44, length = mix(154, 191, stretch) / n;
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const yaw = heading(t - u * .086 * stretch);
    const curl = -.48 + u * 4.18;
    const wave = (.81 + u * .19) * Math.sin(8.6 * u - time * 4.65) +
      .54 * (1 - u) ** 5 + pose.hover * (.7 + u * .48);
    const angle = yaw - mix(curl, wave, stretch) * Math.cos(yaw);
    const radius = (12.1 - 8.6 * u ** 1.65) * (1 - .25 * ease(.84, 1, u));
    const dx = Math.cos(angle), dy = Math.sin(angle);
    points.push({ x, y, dx, dy, radius });
    x -= length * dx;
    y -= length * dy;
  }
  return points;
}
