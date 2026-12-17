import { character } from './characters.mjs?v=props-16';
import { glove } from './props.mjs?v=props-16';
import { mitten } from './card-acting.mjs?v=wishes-19';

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
  const palm = { x: at.x - (narrow && actor.id !== 'cards' ? 12 : 60), y: at.y + (narrow ? 44 : 9) };
  return { face, eyes, at, palm };
}

// The hand may reach the shared edge. Only the next live decision can
// release the paper. A refusal is followed by a withdrawal, not a throw.
export function offerDuration(reply) {
  return reply==='accept' ? 1480 : reply==='relent' ? 3080 : 2960;
}

export function offerPath(start,target,volunteer,reply,view,from,to) {
  const column=Math.abs(target.y-start.y)>Math.abs(target.x-start.x);
  const dx=Math.sign(target.x-start.x)||1,dy=Math.sign(target.y-start.y)||1;
  const mid={x:(start.x+target.x)/2,y:(start.y+target.y)/2};
  const rim=from && to ? column
    ? {x:Math.min(from.right,to.right)-(dy>0?from.width*.36:Math.min(116,from.width*.3)),
       y:dy>0?(from.bottom+to.top)/2:(from.top+to.bottom)/2}
    : {x:dx>0?(from.right+to.left)/2:(from.left+to.right)/2,
       y:Math.min(from.top,to.top)+15} : mid;
  const raised=column?dy*Math.PI/2:dx>0?0:Math.PI;
  const aim=p=>Math.atan2(p.y-start.y,p.x-start.x);
  const sag=column ? (dy>0?1.92:.78) : dx>0?.81:Math.PI-.81;
  const path=[];
  const point=(offset,p,angle,scale)=>{
    const last=path.at(-1)?.angle ?? angle;
    const margin=Math.max(30,scale*28);
    path.push({offset,angle:last+Math.atan2(Math.sin(angle-last),Math.cos(angle-last)),scale,
      x:clamp(p.x,margin,view.width-margin),
      y:clamp(p.y,Math.max(margin,(view.top||0)+(from?15:24)),view.height-margin)});
  };
  const approach=column ? {x:rim.x,y:start.y+(rim.y-start.y)*.35}
    : {x:start.x+(rim.x-start.x)*.12,y:rim.y};
  const size=view.mobile?1.15:1.24;
  point(0,start,aim(target),.8);
  point(.105,approach,raised,.99);
  point(.245,rim,raised,size);
  point(.33,rim,raised-.06,size);
  if(reply==='accept') {
    point(.83,rim,raised+.04,size);
    point(1,rim,raised,1);
  } else {
    point(.62,rim,raised,size);
    // First lose heart, then pull the plane in. Do not turn toward a
    // third child until the original recipient has actually said no.
    const retreat={x:rim.x+(start.x-rim.x)*.21,y:rim.y+(start.y-rim.y)*.21+(column?0:10)};
    point(.695,retreat,raised+(sag-raised)*.38,1);
    if(volunteer || reply==='relent') {
      const next=volunteer||target;
      point(.785,approach,raised+(sag-raised)*.46,.87);
      point(.875,start,aim(next),1);
      const distance=Math.max(1,Math.hypot(next.x-start.x,next.y-start.y));
      const k=Math.min(.38,47/distance);
      point(1,{x:start.x+k*(next.x-start.x),y:start.y+k*(next.y-start.y)},aim(next),1);
    } else {
      point(.842,approach,raised+(sag-raised)*.73,.99);
      point(.935,start,sag,.9);
      point(1,start,sag,.88);
    }
  }
  return path;
}

// Show the paper taking shape in a palm. Hands and faces use the original
// clock, shifted by the same amount. Nothing pauses at a hand-off.
export function preparePlane(path, duration, delay) {
  if (!delay) return path;
  const first=path[0], wait=delay/(duration+delay);
  return [
    first,
    {...first,offset:.52*wait,scale:.63,angle:first.angle-.42,y:first.y+3},
    {...first,offset:.77*wait,scale:.54,angle:first.angle-.25,y:first.y+2},
    {...first,offset:wait,scale:.8},
    ...path.slice(1).map(p=>({...p,offset:wait+(1-wait)*p.offset})),
  ];
}

// The paper can stop here in either hand. Keep one stage clock for the
// plane and the eyes, and hand the exact final pose to the next gesture.
function inHand(actor, eyes, path, id, duration, folding) {
  const prop = token(false);
  const timing = { duration, fill: 'both' };
  const clock = prop.animate(path.map(p => ({ offset: p.offset, transform: transform(p) })), { ...timing, id });
  const glance = eyes.animate(folding
    ? [{opacity:0}, {opacity:1,offset:.34}, {opacity:1}]
    : [{opacity:1}, {opacity:1,offset:.49}, {opacity:0,scale:'1 .25'}], timing);
  const look = eyes.firstElementChild.animate([{translate:'-3px 3px'}, {translate:'-3px 3px'}], timing);
  return {
    clock, end: path.at(-1),
    involves: card => card === actor.card,
    stop() { clock.cancel(); glance.cancel(); look.cancel(); prop.remove(); },
  };
}

export function foldPlane(leg, view, lookFor) {
  const { palm, eyes } = player(leg.from, lookFor);
  const target = player(leg.to, lookFor).palm;
  const first = { offset: 0, scale: 0, angle: Math.atan2(target.y - palm.y, target.x - palm.x),
    x: clamp(palm.x, 30, view.width - 30), y: clamp(palm.y + 5, 30, view.height - 33) };
  const part = inHand(leg.from, eyes, preparePlane([first], 0, 540), 'paper-fold', 540, true);
  part.involves = card => card === leg.from.card || card === leg.to.card;
  return part;
}

export function pocketPlane(actor, pose, lookFor) {
  const { eyes } = player(actor, lookFor);
  const path = [{ ...pose, offset: 0 }, { ...pose, offset: .4, y: pose.y - 3, angle: pose.angle - .19 },
    { ...pose, offset: 1, scale: 0, x: pose.x + 6, y: pose.y + 9, angle: pose.angle + .42 }];
  return inHand(actor, eyes, path, 'paper-tuck', 430, false);
}

// The giver supports the tail. The other palm never touches the plane.
// Keep the stop signal in the gap, away from the recipient's pupils.
function offerHands(path,reply,view,run) {
  const root=document.createElement('span');
  root.className='prop-play';
  root.dataset.kind='offer';
  root.setAttribute('aria-hidden','true');
  const mitt=(cls,poses,id)=>{
    const el=document.createElement('span');
    el.className=cls;
    el.innerHTML=glove;
    root.append(el);
    run(el,poses.map(p=>({offset:p.offset,transform:transform(p),easing:'ease-in-out'})),id);
  };
  const offered=path.find(p=>p.offset===.245);
  const dx=Math.round(Math.cos(offered.angle)),dy=Math.round(Math.sin(offered.angle));
  mitt('prop-hand',path.map(p=>({offset:p.offset,angle:Math.sin(p.angle)*.27,
    x:clamp(p.x-Math.cos(p.angle)*26-6,22,view.width-22),
    y:clamp(p.y-Math.sin(p.angle)*24+(dy?10:3),22,view.height-22),
    scale:p.offset===0||p.offset===1?0:.88})), 'paper-support');
  if (reply!=='accept') {
    const at=[[0,0,0],[.293,0,0],[.352,1.3,1],[.42,1.35,-1],[.49,1.35,1],[.565,1.35,-.84],
      [.622,1.25,.18],[.686,0,0],[1,0,0]];
    mitt('prop-answer',at.map(([offset,scale,sway])=>({offset,scale:dx?scale*.81:scale,angle:sway*.45,
      x:clamp(offered.x+dx*57+sway*13,28,view.width-28),
      y:clamp(offered.y+dy*56+(dx>0?-14:0),28,view.height-28)})), 'paper-stop');
  }
  document.body.append(root);
  return root;
}

export function invitePlane(cue, view, lookFor, previous) {
  const { reply } = cue.script;
  const lead = player(cue.from, lookFor), target = player(cue.to, lookFor);
  const other = cue.volunteer && player(cue.volunteer, lookFor);
  const prop = token(false), animations = [];
  const duration = offerDuration(reply);
  function run(el, frames, id) {
    const anim = el.animate(frames, { duration, id, fill: 'both' });
    animations.push(anim);
    return anim;
  }
  const path = offerPath(lead.palm, target.palm, other?.palm, reply, view, cue.from.rect, cue.to.rect);
  path[0] = { ...previous, offset: 0 };
  const clock = run(prop, path.map(p => ({ offset:p.offset, transform:transform(p),easing:'ease-in-out' })), 'paper-' + reply);
  const hands=offerHands(path,reply,view,run);

  function gaze(actor, start, toward, then, stays) {
    const ready = actor === lead;
    run(actor.eyes, [{ offset: 0, opacity: ready ? 1 : 0 }, { offset: start, opacity: ready ? 1 : 0, scale: ready ? '1 1' : '1 .2' },
      { offset: start + .06, opacity: 1, scale: '1 1' }, { offset: .87, opacity: 1 }, { offset: 1, opacity: stays ? 1 : 0 }]);
    const look = (offset, p) => {
      const dx = p.at.x - actor.at.x, dy = p.at.y - actor.at.y, d = Math.max(1, Math.hypot(dx,dy));
      return { offset, translate: (5 * dx / d) + 'px ' + (4 * dy / d) + 'px' };
    };
    const away=ready && reply==='decline' && !other;
    const last=away ? {at:{x:actor.at.x-2,y:actor.at.y+10}} : then;
    run(actor.eyes.firstElementChild, [...(ready ? [{offset:0,translate:'-3px 3px'}] : []),
      look(ready ? .14 : 0, toward), look(.61, toward), look(.74,last), look(1,last)]);
  }
  function gesture(actor, frames, id) {
    const size = view.mobile ? .72 : 1;
    run(actor.face, [[0,0,0,0], ...frames, [1,0,0,0]].map(([offset,x,y,r]) => ({ offset,
      transform: 'translate(' + x * size + 'px,' + y * size + 'px) rotate(' + r * size + 'deg)',
      easing: 'ease-in-out' })), id);
  }
  gaze(lead, 0, target, other || target, true);
  gaze(target, .13, lead, other || lead, reply !== 'decline');
  const side = Math.sign(target.at.x - lead.at.x) || 1;
  const column=Math.abs(target.at.y-lead.at.y)>Math.abs(target.at.x-lead.at.x);
  const reach=column ? Math.sign(target.at.y-lead.at.y)*7 : 0;
  const lean=column ? 0 : 6*side;
  const changed = reply==='relent' || other;
  gesture(lead, [[.245,lean,reach,.9*side],[.62,lean,reach,.9*side],
    [.75,0,reply==='accept'?0:7,0],[.91,other?-4*side:0,changed?-3:reply==='accept'?0:8,other?-side:0]],'paper-offer');
  if (reply === 'accept') {
    gesture(target, [[.27,0,0,0],[.43,0,-6,0],[.58,0,6,0],[.75,0,-2,0]], 'paper-nod');
  } else {
    const change = reply === 'relent';
    const no=[[.27,0],[.35,1],[.422,-1],[.5,.9],[.575,-.86],[.63,0]];
    gesture(target,[...no.map(([t,k])=>[t,k*11,t===.27?0:reach,k*2.5]),
      [.712,0,change?-11:0,change?-1.4:0],[.858,0,change?5:0,0]],'paper-shake');
    const room=!column && side<0 ? -50 : 0;
    run(target.eyes,[[0,0],...no,[.88,0],[1,0]].map(([offset,k])=>({
      offset,translate:((offset<.75?room:0)+k*9)+'px 0',scale:'1 '+(1-Math.abs(k)*.47),
      easing:'ease-in-out'})), 'paper-squint');
    if (!changed) run(lead.eyes,[{offset:.61,translate:'0 0',scale:'1'},
      {offset:.75,translate:'0 7px',scale:'1 .78'},{offset:.89,translate:'0 9px',scale:'1 .55'},
      {offset:1,translate:'0 0',scale:'1'}],'paper-sigh');
  }
  if (other) {
    gaze(other, .49, lead, lead, true);
    gesture(other, [[.52,0,0,0],[.61,0,4,0],[.72,0,-12,1.7*side],[.86,0,2,0]], 'paper-volunteer');
  }
  const hand = (other || reply === 'relent') && mitten((other || target).eyes);
  if (hand) run(hand, [[0,0,0],[.675,0,24],[.735,1.18,-20],[.8,1,16],[.87,1,-12],[.925,.96,8],[1,0,0]]
    .map(([offset, scale, r]) => ({ offset, transform: 'rotate(' + r + 'deg) scale(' + scale + ')' })), 'paper-hand');
  return {
    clock, end: path.at(-1),
    involves: card => [cue.from, cue.to, cue.volunteer].some(a => a?.card === card),
    stop() {
      for (const a of animations) a.cancel();
      if (hand) hand.remove();
      hands.remove();
      prop.remove();
    },
  };
}

export function toss(leg, view, lookFor, previous) {
  const a = player(leg.from, lookFor), b = player(leg.to, lookFor);
  const gift = isHeart(leg.beat);
  const prop = token(gift);
  const points = arc(previous || a.palm, b.palm, view, leg.beat);
  // No patrol inherits a later return. Tuck the plane away at the catch.
  if (leg.memory) points.at(-1).scale = 0;
  const pace = { playful: 880, curious: 975, bold: 920, shy: 1080 }[character(leg.from.id).nature];
  const duration = pace + Math.min(400, Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) * .43)
    + (leg.waving ? 210 : leg.memory ? 240 : 0);
  const delay = previous || gift ? 0 : 420;
  const last = leg.beat !== 'throw' || leg.script?.end === 'keep' || leg.memory;
  const animations = [];
  function run(el, frames, id = '') {
    const timing = el === prop ? {duration:duration+delay} : {duration,delay};
    const animation = el.animate(frames, { ...timing, fill: 'both', id });
    animations.push(animation);
    return animation;
  }
  const path = preparePlane(points,duration,delay);
  const clock = run(prop, path.map(p => ({offset:p.offset,transform:transform(p),
    opacity:last && p.offset===1 ? 0 : 1})), 'story-' + leg.beat);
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
      { offset: 0, opacity: previous && (!catching || (leg.script && ['throw', 'rescue'].includes(leg.beat))) ? 1 : 0 },
      { offset: .12, opacity: 1, scale: '1 1' }, { offset: blink - .04, scale: '1 1' },
      { offset: blink, scale: '1 .14' }, { offset: blink + .055, scale: '1 1.12' },
      { offset: .89, opacity: 1, scale: '1 1' }, { offset: 1, opacity: catching && !last ? 1 : 0 },
    ]);
    run(eyes.firstElementChild, points.map(({ offset, x, y }) => {
      // Recognize each other first, then follow the heart or the plane.
      if (leg.memory && offset <= .2) ({ x, y } = catching ? a.at : b.at);
      else if (hand && !catching && offset > 0 && offset <= .2) ({ x, y } = b.at);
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
