import { character } from './characters.mjs?v=props-16';

// A short ensemble scene. Use the live racer's cue when it reaches us in time.
// This warm cue is from MiniMax score 5e5b210ebde1, "抢个首发". No network gate.
const warmCue = {
  partner: 'chaoshengli', ms: 2200,
  beats: [[22, 3, -2, 2, 2, 0, 1], [57, 3, -1, 3, 1, 0, 2], [84, 1, 0, 1, -2, 1, -1]],
};

const soft = 'cubic-bezier(.3,0,.19,1)';
const snap = 'cubic-bezier(.13,.72,.25,1)';
const windup = 'cubic-bezier(.55,0,.85,.4)';

// Poses are [fraction, dx, dy, degrees, vertical scale, easing to next pose].
// Budget the corners, not just the center. Adjacent actors each own half the gap.
export function bodyFrames(poses, { width, height }, gap, vertical) {
  const half = Math.max(0, (gap - 3) / 2);
  const side = Math.max(0, Math.min(12, gap - 4));
  return poses.map(([offset, x = 0, y = 0, tilt = 0, squash = 1, easing = soft]) => {
    const angle = tilt * Math.min(1, 435 / width);
    const radians = Math.abs(angle) * Math.PI / 180;
    const shrinkX = (Math.abs(x) + height * radians / 2 - (vertical ? side : half)) * 2 / width;
    const shrinkY = (Math.abs(y) + width * radians / 2 - (vertical ? half : side)) * 2 / height;
    const sx = 1 - Math.max(0, shrinkX), sy = Math.min(squash, 1 - shrinkY);
    return { offset, translate: x + 'px ' + y + 'px', rotate: angle + 'deg',
      scale: sx + ' ' + sy, transformOrigin: '50% 50%', easing };
  });
}

export function openingScore(ids, vertical, cue, direction) {
  // The old three-part kitchen gag only fits its own cast. For any other
  // lineup, play a short impulse with each visible neighbor's own timing.
  if ((ids.length === 1 && !cue) || ids.some(id => !['guard', 'games', 'chaoshengli'].includes(id))) {
    const live = ids.includes(cue?.lead) ? cue : null;
    const lead = live?.lead ?? ids[0];
    const at = ids.indexOf(lead);
    const signal = live ?? { lead, partner: ids[1], beats: [
      [24, 2, -1, 1, 0, 0, 0], [46, 1, 1, -1, 2, -1, 2], [79, 0, 0, 0, -1, 0, -1],
    ] };
    const toward = direction ?? (ids.indexOf(signal.partner) > at ? 1 : -1);
    return {
      tracks: ids.map((id,i) => interpret(signal, id, vertical, i === at ? toward : Math.sign(i - at))),
      duration: Math.min(2900, signal.ms || 2220),
    };
  }
  cue ??= warmCue;
  const guard = ids.includes('guard'), soup = ids.includes('chaoshengli');
  const towards = soup && (cue.partner !== 'guard' || !guard) ? 1 : -1;
  const power = Math.max(...cue.beats.map(b => Math.abs(b[1]) + Math.abs(b[3])));
  const rush = 9 + power;
  const launch = .16 + Math.min(.09, cue.beats[0][0] / 420);
  const warn = launch + (towards > 0 ? .20 : .09);
  const brake = warn + .13;
  const startle = launch + (towards > 0 ? .015 : .14);
  const duration = Math.round(2120 + cue.ms * .23);
  // Keep gravity pointing down when the cards form a column.
  const along = (t, distance, lift, angle, ...rest) => vertical
    ? [t, -lift * .9, distance * .82, angle * .78, ...rest]
    : [t, distance, lift, angle, ...rest];
  const tracks = [];
  if (ids.includes('games')) {
    // Look first, crouch, bolt, freeze when noticed, then try one last inch.
    const d = towards;
    tracks.push({
      id: 'games', appear: 0, accent: launch, blink: brake, end: .965,
      looks: [[0, d], [warn, d], [brake - .045, guard ? -1 : 1], [brake + .1, 0], [.74, 0], [.79, d]],
      poses: [[0], [launch - .082, -5 * d, 7, -2.1 * d, .918, windup],
        along(launch, rush * d, -8, 3.4 * d, .985, snap),
        along(launch + .085, 8 * d, 1, 1.6 * d, .97),
        along(warn + .04, 8 * d, 0, 1.6 * d, 1, snap),
        along(brake, -3 * d, -3, -1.3 * d), [brake + .06], [.76],
        along(.84, 4 * d, 0, 1.25 * d), [.93], [1]],
    });
  }
  if (soup) {
    // The tray slips away from the racer and rocks back twice before settling.
    const t = startle;
    tracks.push({
      id: 'chaoshengli', appear: t - .04, accent: t + .08, blink: .74, end: .92,
      looks: [[0, -1], [t + .12, -1], [t + .21, 0, 1], [.63, 0, 1], [.68, -1]],
      poses: [[0], [t, 0, 0, 0, 1, snap], along(t + .08, 12, -7, 3.1),
        along(t + .18, 7, 2, -2.4, .975), along(t + .29, 5, -2, 1.55),
        along(t + .39, 4, 0, -.8), [.83], [1]],
    });
  }
  if (guard) {
    // A deliberate step in, a firm plant and a long, watchful pause.
    const t = ids.includes('games') ? warn : .16;
    tracks.push({
      id: 'guard', appear: t - .13, accent: t + .055, blink: .75, end: .995,
      looks: [[0, 1], [.68, 1], [.74, 0], [.83, 1]],
      poses: [[0], [t - .1], [t - .045, -2, 3, -.9, .954, snap],
        along(t + .025, 10, -9, 2.3), along(t + .08, 11, 3, 0, .95),
        along(t + .13, 9, 0, 0), along(.72, 9, 0, 0),
        along(.835, 7, 0, 1.8), [.97], [1]],
    });
  }
  return { tracks, duration };
}

// Older saved scores only describe the gesture in Chinese. Keep the original
// beats for unrecognized language. New scores can choose the gesture directly.
export function gestureFor({ gesture, intent }) {
  if (gesture) return gesture;
  if (/超车|抢跑|冲刺|蓄力|起跑|起步|发车/.test(intent)) return 'dash';
  if (/挡|守护|保护|警戒/.test(intent)) return 'shield';
  if (/偷学|模仿|学舌/.test(intent)) return 'echo';
  if (/探头|偷看|试探|躲/.test(intent)) return 'peek';
  if (/偷听|倾听|回声|回音/.test(intent)) return 'listen';
  if (/稳住|平衡|称重/.test(intent)) return 'balance';
}

// Preserve the model's partners and beats. Each performer interprets the same
// impulse differently. A listener starts after the initiator, even on equal beats.
export function interpret(scene, id, vertical, direction) {
  const personality = character(id);
  const replying = id !== scene.lead;
  const gesture = gestureFor(scene);
  const delay = replying ? (id === 'putian-voice' || gesture === 'echo' ? .19 : .105) : 0;
  const start = replying ? 4 : 1;
  const side = replying ? -direction : direction;
  const energy = b => Math.abs(b[start]) + Math.abs(b[start + 1]) + Math.abs(b[start + 2]);
  const peak = scene.beats.reduce((a, b) => energy(a) >= energy(b) ? a : b);
  const poses = [[0, 0, 0, 0]];
  if (delay) poses.push([delay, 0, 0, 0]);
  let accent;
  for (const [i, beat] of scene.beats.entries()) {
    const t = delay + beat[0] / 100 * (1 - delay);
    if (beat === peak) accent = t;
    const prev = poses.at(-1);
    const mid = (t + prev[0]) / 2;
    let reach = beat[start] * direction * 4.5;
    let lift = beat[start + 1] * 2.8;
    let tilt = beat[start + 2] * direction * 1.2;
    let easing = soft;
    if (energy(beat)) switch (id) {
      case 'runner': // crouch, take off, turn the board on landing
        if (beat === peak) {
          poses.push([mid, -4 * side, 6, -2 * side, .92, windup]);
          lift -= 9;
          reach *= 1.15;
          easing = snap;
        } else tilt *= .5;
        break;
      case 'cards': // Pull the hand back, then turn to the chosen neighbor.
        if (beat === peak) {
          poses.push([mid, -2 * side, 2, -2.8 * side, .975, snap]);
          lift -= replying ? 2 : 5;
          tilt = tilt * .35 + (replying ? 1.7 : 2.45) * side;
        }
        reach *= .78;
        break;
      case 'chess': // study the position, then put the piece down squarely
        poses.push([mid + (t - mid) * .35, ...prev.slice(1, 3), -side, 1, snap]);
        tilt = 0;
        lift *= .35;
        break;
      case 'guard': // plant, don't sway
        tilt *= .3;
        if (beat === peak) lift -= 6;
        easing = snap;
        break;
      case 'games':
        if (beat === peak) poses.push([mid, -3 * side, 5, -side, .93, windup]);
        reach *= 1.28;
        easing = snap;
        break;
      case 'chaoshengli':
        reach *= .85;
        tilt = tilt * .4 + (i % 2 ? 1.7 : -1.7) * side;
        break;
      case 'crossborder': // two sides of a scale
        tilt = tilt * .35 + (i % 2 ? -3 : 3) * side;
        reach *= .45;
        break;
      case 'putian-voice':
        tilt += (replying ? beat[3] * direction : 1.6 * side);
        break;
      case 'astrolabe':
        lift -= 7 * Math.sin(t * Math.PI);
        tilt *= .4;
        easing = 'ease-in-out';
        break;
      case 'atlas':
        lift -= 4;
        tilt = tilt * .5 + 2.2 * side;
        break;
      case 'cslab': // hold each step until the next instruction
        poses.push([mid, ...prev.slice(1, 4), 1, snap]);
        tilt = 0;
        break;
      case 'model-lab': // estimate, check, correct
        if (beat === peak) poses.push(vertical ? [mid, lift, reach * 1.35, tilt + side] :
          [mid, reach * 1.35, lift, tilt + side]);
        reach *= .72;
        break;
      default:
        reach *= personality.reach ?? 1;
        lift *= personality.lift ?? 1;
        tilt *= personality.lean ?? 1;
    }
    if (!replying && beat === peak) {
      if (gesture === 'dash') {
        // The gaze leaves first. Pull back before springing off the ground.
        if (poses.at(-1)[0] < mid) poses.push([mid, -3 * side, 5, -side, .93, windup]);
        reach *= 1.22;
        lift -= 4;
        easing = snap;
      } else if (gesture === 'shield') {
        reach = Math.max(5, Math.abs(reach)) * side;
        tilt *= .12;
        lift = 3;
        easing = 'cubic-bezier(.72,0,1,.36)';
      } else if (gesture === 'peek') {
        tilt += 2.2 * side;
        lift -= 3;
      } else if (gesture === 'listen') {
        reach *= .35;
        tilt = 3.3 * side;
        easing = 'ease-in';
      }
    }
    if (gesture === 'balance' && !replying) {
      tilt = tilt * .45 + side * (i % 2 ? -2 : 2.6);
      lift *= .45;
    }
    if (gesture === 'echo' && replying) {
      reach = reach * .45 + beat[1] * direction * 2.5;
      tilt = tilt * .5 + beat[3] * direction * .65;
    }
    tilt = Math.max(-4, Math.min(4, tilt));
    poses.push(vertical ? [t, lift, reach, tilt, 1, easing] : [t, reach, lift, tilt, 1, easing]);
  }
  // Let the body settle before the last sidelong look. Keep late accents
  // where the director placed them, even if it means skipping that pause.
  const still = Math.max(.785, poses.at(-1)[0]+.065);
  if (still < .88) poses.push([still]);
  poses.push([1]);
  const glance = Math.max(.24, Math.min(.68, accent));
  let looks = [[0, side], [glance, side], [glance + .12, scene.partner ? 0 : -side], [.88, side]];
  if (!replying) {
    if (gesture === 'dash') looks = [[0,-side], [.12,side], [glance,side], [.87,0]];
    if (gesture === 'peek') looks = [[0,0], [.18,side], [.33,0], [.59,side], [.88,side]];
    if (gesture === 'shield') looks = [[0,-side], [.15,side], [.74,side], [.88,0]];
    if (gesture === 'listen' || gesture === 'echo') looks = [[0,0], [.22,side], [.78,side], [.91,0,1]];
  }
  if (still < .88) {
    const check = ['messenger','guardian','skater','rascal'].includes(personality.trait);
    looks = looks.filter(([at])=>at<.805);
    looks.push([.81, 0, check ? .6 : 0], [.91, check ? side : 0, check ? 0 : .85]);
  }
  return { id, poses, side, accent, appear: delay, blink: glance + .09, end: .98, looks };
}

// Keep the fan on the caller's animation clock. The owl can take out a hand
// without committing to an offer until the other player nods.
export function fanFrames(side, accent, reply) {
  const offer = reply !== 'decline';
  const peak = !offer ? .36 : reply === 'relent' ? .76 : Math.max(.31, Math.min(.67, accent));
  const hand = (offset, spread, scale, opacity, tilt) => ({
    offset, opacity, '--spread': String(spread),
    transform: 'rotate(' + tilt * side + 'deg) scale(' + scale + ')', easing: soft,
  });
  return [
    hand(0, 0, .3, 0, -28),
    hand(peak - .27, 0, .45, 0, -28),
    hand(peak - .14, .25, .85, 1, -14),
    hand(peak - .07, .08, .7, 1, -18),
    hand(peak, offer ? 1 : .2, offer ? 1.12 : .72, 1, 9),
    hand(peak + .09, offer ? .92 : 0, offer ? 1 : .3, offer ? 1 : 0, 1),
    hand(peak + .21, 0, .3, 0, -20),
    hand(1, 0, .3, 0, -20),
  ];
}

// One reusable expression per cover. No additional links, text or layout work.
export function lookFor(face) {
  const existing = face.querySelector('.card-glance');
  if (existing) return existing;
  const eyes = document.createElement('span');
  eyes.className = 'card-glance';
  eyes.setAttribute('aria-hidden', 'true');
  const pupils = document.createElement('span');
  pupils.className = 'glance-pupils';
  const mark = document.createElement('span');
  mark.className = 'glance-mark';
  eyes.append(pupils, mark);
  face.append(eyes);
  return eyes;
}

export function mitten(eyes) {
  const hand = document.createElement('span');
  hand.className = 'beckoning';
  hand.innerHTML = '<svg viewBox="0 0 44 44" stroke="#19252b" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">' +
    '<path d="M19 35Q11 30 10 22Q9 18 12 18Q14 18 16 23L13 12Q12 7 16 8Q18 8 20 16L19 8Q19 4 22 5Q25 5 25 15L26 9Q27 6 30 8L30 18Q33 12 35 16L34 26Q33 33 29 36Z" fill="#fff8e8"/>' +
    '<path d="M18 34L30 34L31 39Q26 41 18 39Z" fill="#ffc960"/>' +
    '<path d="M9 6L5 2M6 13L1 12M36 9L40 5" stroke="#ffe486" stroke-width="2.6"/></svg>';
  eyes.append(hand);
  return hand;
}

export function showLook(face, track, vertical, animate) {
  const { appear, end, blink, looks } = track;
  const accent = Math.max(.05, Math.min(.81, track.accent));
  const eyes = lookFor(face);
  const [pupils, mark] = eyes.children;
  animate(eyes, [
    { offset: 0, opacity: 0 }, { offset: appear, opacity: 0, transform: 'translateY(5px) scale(.75,.08)' },
    { offset: appear + .076, opacity: 1, transform: 'scale(1,1.045)' },
    { offset: appear + .108, transform: 'none' }, { offset: blink - .025, transform: 'none' },
    { offset: blink, transform: 'scaleY(.08)' }, { offset: blink + .026, transform: 'none' },
    { offset: end - .078, opacity: 1, transform: 'none' },
    { offset: end, opacity: 0, transform: 'scale(1,.1)' }, { offset: 1, opacity: 0 },
  ]);
  animate(pupils, looks.map(([offset, dir, down = 0]) => ({
    offset, translate: (dir * (vertical ? 1 : 5)) + 'px ' + (down * 4 + (vertical ? dir * 4 : 0)) + 'px',
  })));
  if (track.id === 'cards') {
    animate(mark, fanFrames(track.side, accent), 'owl-deal');
    return;
  }
  animate(mark, [
    { offset: 0, opacity: 0 }, { offset: accent - .04, opacity: 0, scale: '.55' },
    { offset: accent + .01, opacity: 1, scale: '1.15' },
    { offset: accent + .09, opacity: 1, scale: '1' }, { offset: accent + .18, opacity: 0, scale: '1' },
    { offset: 1, opacity: 0 },
  ]);
}
