import { character } from './characters.mjs?v=props-16';
import { glove } from './props.mjs?v=props-16';
import { mitten } from './card-acting.mjs?v=wishes-19';
import { handsLayer, cradle, support, reachAgain } from './paper-hands.mjs';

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

function player(actor, lookFor, gift=false) {
  const face = actor.card.querySelector('.card-face');
  const eyes = lookFor(face), at = center(eyes.getBoundingClientRect());
  // Leave the title, the category chip and both pupils clear.
  const narrow = actor.rect.width < 390;
  const palm = gift
    ? { x: at.x - (narrow && actor.id !== 'cards' ? 12 : 60), y: at.y + (narrow ? 44 : 9) }
    : { x: actor.rect.right-clamp(actor.rect.width*.2,67,91), y: at.y+67 };
  return { face, eyes, at, palm };
}

// The hand may reach the shared edge. Only the next live decision can
// release the paper. A refusal is followed by a withdrawal, not a throw.
export function offerDuration(reply) {
  return reply==='accept' ? 1480 : reply==='relent' ? 4380 : 2960;
}

// Keep the first shake at the same speed on either branch.
const before = (reply,t) => t * (reply==='relent' ? offerDuration('decline')/offerDuration(reply) : 1);

export function offerPath(start,target,volunteer,reply,view,from,to) {
  const column=Math.abs(target.y-start.y)>Math.abs(target.x-start.x);
  const dx=Math.sign(target.x-start.x)||1,dy=Math.sign(target.y-start.y)||1;
  const mid={x:(start.x+target.x)/2,y:(start.y+target.y)/2};
  const rim=from && to ? column
    ? {x:Math.min(from.right,to.right)-(dy>0 ? Math.min(146,from.width*.4) : Math.min(108,from.width*.3)),
       y:dy>0?(from.bottom+to.top)/2:(from.top+to.bottom)/2}
    : {x:dx>0?(from.right+to.left)/2:(from.left+to.right)/2,
       y:Math.min(from.top,to.top)+35} : mid;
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
    : {x:start.x+(rim.x-start.x)*.12,y:rim.y-19};
  const size=view.mobile?1.15:1.24;
  point(0,start,aim(target),.8);
  point(before(reply,.105),approach,raised,.99);
  point(before(reply,.245),rim,raised,size);
  point(before(reply,.33),rim,raised-.06,size);
  if(reply==='accept') {
    point(.83,rim,raised+.04,size);
    point(1,rim,raised,1);
  } else if (reply==='relent') {
    point(before(reply,.62),rim,raised,size);
    const back={x:rim.x+.68*(start.x-rim.x),y:rim.y+.68*(start.y-rim.y)+(column?0:12)};
    const droop=raised+(sag-raised)*.59;
    point(.48,rim,raised+(sag-raised)*.19,1.05);
    point(.58,back,droop,.97);
    point(.746,back,droop,.97);
    point(.80,{x:back.x,y:back.y-9},raised,1.12);
    point(.936,rim,raised,1.12);
    point(1,rim,raised,1.12);
  } else {
    point(.62,rim,raised,size);
    // First lose heart, then pull the plane in. Do not turn toward a
    // third child until the original recipient has actually said no.
    const retreat={x:rim.x+(start.x-rim.x)*.21,y:rim.y+(start.y-rim.y)*.21+(column?0:10)};
    point(.695,retreat,raised+(sag-raised)*.38,1);
    if(volunteer) {
      const next=volunteer;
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

export function pocketPlane(actor, pose, lookFor, owner) {
  const { eyes } = player(actor, lookFor);
  const path = owner ? [
    { ...pose,offset:0 },
    { ...pose,offset:.29,x:pose.x+3,y:pose.y-9,angle:pose.angle-.22 },
    { ...pose,offset:.54,x:pose.x+3,y:pose.y-7,scale:1 },
    { ...pose,offset:.91,x:pose.x+4,y:pose.y+25,scale:0,angle:pose.angle+.46 },
    { ...pose,offset:1,x:pose.x+4,y:pose.y+25,scale:0 }
  ] : [{ ...pose, offset: 0 }, { ...pose, offset: .4, y: pose.y - 3, angle: pose.angle - .19 },
    { ...pose, offset: 1, scale: 0, x: pose.x + 6, y: pose.y + 9, angle: pose.angle + .42 }];
  const duration=owner?770:430;
  const part=inHand(actor, eyes, path, 'paper-tuck', duration, false);
  const hands=handsLayer('tuck'),animations=[];
  const run=(el,keys,id)=>animations.push(el.animate(keys,{id,duration,fill:'both'}));
  if(owner) {
    cradle(hands,run,owner,path.map(p=>({
      pose:p,grip:true,size:p.scale?1:0,spread:-Math.min(1,p.offset*2)*7,easing:'linear'
    })),'paper-hug');
  } else {
    support(hands,path.map(p=>({...p,handSize:p.scale ? .88 : 0})),run,{width:innerWidth,height:innerHeight});
  }
  return {...part,stop(){
    for(const anim of animations) anim.cancel();
    hands.remove();
    part.stop();
  }};
}

// A single stop palm goes away before two empty hands reach back.
function offerHands(path,reply,view,run) {
  const root=handsLayer('offer');
  const offered=path[2];
  const dx=Math.round(Math.cos(offered.angle)),dy=Math.round(Math.sin(offered.angle));
  support(root,path,run,view);
  if (reply!=='accept') {
    const at=[[0,0,0],[.293,0,0],[.352,1.3,1],[.42,1.35,-1],[.49,1.35,1],[.565,1.35,-.84],
      [.622,1.25,.18],[.686,0,0],[1,0,0]];
    const stop=document.createElement('span');
    stop.className='prop-answer';
    stop.innerHTML=glove;
    root.append(stop);
    run(stop,at.map(([offset,scale,sway])=>({offset:offset===1?1:before(reply,offset),easing:'ease-in-out',
      transform:transform({scale:dx?scale*.81:scale,angle:sway*.45,
      x:clamp(offered.x+dx*57+sway*13,28,view.width-28),
      y:clamp(offered.y+dy*56+(dx>0?-14:0),28,view.height-28)})})), 'paper-stop');
  }
  if (reply==='relent') reachAgain(root,path.at(-1),run);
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
    const glance=reply!=='relent' ? [look(.61,toward),look(.74,last)]
      : ready ? [look(.43,toward),look(.54,{at:lead.palm}),look(.665,{at:lead.palm}),look(.70,target)]
      : [look(.29,lead),{offset:.413,translate:'3px 3px'},{offset:.49,translate:'3px 3px'},
        look(.535,{at:path[6]}),look(.76,lead),look(.95,{at:path.at(-1)})];
    run(actor.eyes.firstElementChild, [...(ready ? [{offset:0,translate:'-3px 3px'}] : []),
      look(ready ? .14 : 0, toward), ...glance,look(1,last)]);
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
  const change = reply==='relent';
  // On the left card the eyes and the tail support share a corner. Shift
  // the eyes toward the illustration until that hand is out of the way.
  const shift=!column && side>0 ? Math.min(0,path[2].x-lead.at.x-95) : 0;
  if(shift) run(lead.eyes,[{offset:0,transform:'translateX(0)'},{offset:.12,transform:'translateX('+shift+'px)'},
    {offset:change ? .945 : .64,transform:'translateX('+shift+'px)'},{offset:1,transform:'translateX(0)'}],'paper-room');
  gesture(lead, change
    ? [[.17,lean,reach,.9*side],[.42,lean,reach,.9*side],[.58,0,8,0],[.67,0,8,0],
      [.713,0,-5,-side],[.796,0,0,0],[.936,lean,reach,.6*side]]
    : [[.245,lean,reach,.9*side],[.62,lean,reach,.9*side],
      [.75,0,reply==='accept'?0:7,0],[.91,other?-4*side:0,other?-3:reply==='accept'?0:8,other?-side:0]],'paper-offer');
  if (reply === 'accept') {
    gesture(target, [[.27,0,0,0],[.43,0,-6,0],[.58,0,6,0],[.75,0,-2,0]], 'paper-nod');
  } else {
    const no=[[.27,0],[.35,1],[.422,-1],[.5,.9],[.575,-.86],[.63,0]];
    const lunge = change ? [[.53,lean,reach,side],[.59,lean*1.2,reach*1.2,side],
      [.682,-lean*3,-reach*3,-2.7*side],[.74,-lean*1.55,-reach*1.55,-1.1*side],
      [.80,-lean*2,-reach*2,-1.3*side],[.925,-lean,-reach,-side]] : [[.712,0,0,0]];
    gesture(target,[...no.map(([t,k])=>[before(reply,t),k*11,t===.27?0:reach,k*2.5]),...lunge],'paper-shake');
    const room=!column && side<0 ? -50 : 0;
    const peek=reach>0 ? Math.min(11,cue.to.rect.right-target.at.x-37) : 0;
    const stretch=reach>0 ? 34 : reach<0 ? 18 : 0;
    const blink=(actor,frames,id)=>run(actor.eyes,frames.map(([offset,x,y,h])=>({
      offset,translate:x+'px '+y+'px',scale:'1 '+h,easing:'ease-in-out'})),id);
    blink(target,[[0,room,0,1],...no.map(([t,k])=>[before(reply,t),room+k*9,0,1-Math.abs(k)*.47]),
      ...(change ? [[.496,room,1,.52],[.549,room,-4,1.32],[.63,room+peek,stretch*.4,1.18],
        [.702,room+peek,stretch+2,.84],[.775,room+peek,stretch,1.25],[.94,room*.5+peek,stretch*.65,1]] : [[.88,0,0,1]]),
      [1,0,0,1]],'paper-squint');
    if (change) blink(lead,[[0,0,0,1],[.42,0,0,1],[.57,0,6,.58],[.66,0,6,.58],
      [.694,0,3,.1],[.72,0,-4,1.32],[.797,0,0,1.13],[1,0,0,1]],'paper-surprise');
    else if (!other) run(lead.eyes,[{offset:.61,translate:'0 0',scale:'1'},
      {offset:.75,translate:'0 7px',scale:'1 .78'},{offset:.89,translate:'0 9px',scale:'1 .55'},
      {offset:1,translate:'0 0',scale:'1'}],'paper-sigh');
  }
  if (other) {
    gaze(other, .49, lead, lead, true);
    gesture(other, [[.52,0,0,0],[.61,0,4,0],[.72,0,-12,1.7*side],[.86,0,2,0]], 'paper-volunteer');
  }
  const hand = other && mitten(other.eyes);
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

// The first throw ends in a neutral grip. No owner, future receiver or
// final reaction is decided here. land() runs only when the hands settle.
export function transfer(start,end,view,beat,reply,flightMs) {
  const carried=beat==='throw' && reply==='relent';
  const relay=beat==='return' || beat==='pass';
  const launchMs=carried?0:relay?710:245;
  const arriveMs=launchMs+flightMs;
  const duration=arriveMs+920;
  const release=launchMs/duration,arrival=arriveMs/duration;
  const dx=end.x-start.x,dy=end.y-start.y;
  const d=Math.max(1,Math.hypot(dx,dy));
  const curve=arc(start,end,view,beat).filter(p=>p.offset>=.2 && p.offset<=.74);
  const path=[];
  const pose=(ms,p,angle,scale,easing='ease-in-out')=>{
    const last=path.at(-1)?.angle;
    if(last!=null) angle=last+Math.atan2(Math.sin(angle-last),Math.cos(angle-last));
    path.push({offset:ms/duration,x:clamp(p.x,30,view.width-30),y:clamp(p.y,30,view.height-30),angle,scale,easing});
  };
  const aim=curve[0].angle;
  const tilt=Math.abs(dx)<Math.abs(dy) ? (start.angle>0?.27:-.27) : dx>0?-.19:Math.PI+.19;
  pose(0,start,start.angle,start.scale);
  if (!carried) {
    // Look at a new recipient, aim, and draw back before the flick.
    if(relay) {
      pose(181,start,start.angle,start.scale);
      pose(436,{x:start.x,y:start.y-8},aim,1.15);
    }
    const pull=relay?20:8;
    pose(launchMs-135,{x:start.x-pull*dx/d,y:start.y-pull*dy/d},aim-.1,1.05);
    pose(launchMs,start,aim,1.12,'linear');
  }
  for (let i=1;i<curve.length-1;i++) {
    const t=i/(curve.length-1), p=curve[i];
    if(carried) {
      // Keep the plane in the new owner's hands when they meet at the
      // seam. Ease it home rather than sending it off on a second flight.
      const u=t*t*(3-2*t);
      const row=Math.abs(dx)>Math.abs(dy);
      // When looking up from the lower card, keep both wrists to the
      // left of the eyes until the plane has been lowered past them.
      const arcHeight=Math.sin(t*Math.PI);
      const bank=row ? -Math.min(64,Math.abs(dx)*.23)*arcHeight : 0;
      const clear=dy>0 && !row ? -Math.min(29,Math.abs(dx)*.62)*arcHeight : 0;
      const turn=Math.atan2(Math.sin(tilt-start.angle),Math.cos(tilt-start.angle));
      pose(t*flightMs,{x:start.x+u*dx+clear,y:start.y+u*dy+bank},start.angle+turn*u,1.12,'linear');
    } else {
      pose(launchMs+t*flightMs,p,p.angle,1.12-.12*Math.sin(t*Math.PI),'linear');
    }
  }
  const landing=carried?tilt:curve.at(-1).angle;
  pose(arriveMs,end,landing,1.12);
  pose(arriveMs+130,{x:end.x+dx/d*6,y:end.y+10},landing+.16,1.03);
  pose(arriveMs+335,{x:end.x,y:end.y-4},tilt,1.1);
  pose(arriveMs+652,end,tilt+.07,1.12);
  pose(duration,end,tilt,1.08);
  return {path,duration,release,arrival,carried,relay};
}

function holdPlane(leg,a,b,view,previous) {
  const {from,to,beat}=leg;
  const start=previous || {...a.palm,angle:0,scale:0};
  const distance=Math.hypot(b.palm.x-start.x,b.palm.y-start.y);
  const pace={playful:0,curious:55,bold:22,shy:95}[character(from.id).nature];
  const motion=transfer(start,b.palm,view,beat,leg.script?.reply,pace+530+Math.min(235,distance*.4));
  const {path,duration,arrival,release,carried,relay}=motion;
  const prop=token(false),hands=handsLayer('catch'),animations=[];
  const run=(el,frames,id)=>{
    const anim=el.animate(frames,{id,duration,fill:'both'});
    animations.push(anim);
    return anim;
  };
  const clock=run(prop,path.map(p=>({offset:p.offset,transform:transform(p),easing:p.easing})),'story-'+beat);
  const owner=beat==='return'?'giver':beat==='pass'||beat==='rescue'?'third':'peer';
  const held=p=>({pose:p,grip:true,easing:p.easing});
  const end=path.at(-1);
  if (carried) {
    // Let go only once the other two hands have closed.
    support(hands,[{...start,offset:0,handSize:.88},{...start,offset:.085,handSize:0}],run,view);
    cradle(hands,run,owner,path.map(p=>({...held(p),axis:start,mix:Math.max(0,1-p.offset/arrival)})),'paper-take');
  } else {
    const launch=path.filter(p=>p.offset<=release);
    const empty=release+145/duration;
    if(relay) {
      cradle(hands,run,'peer',[
        ...launch.map(p=>({...held(p),size:!previous && !p.offset?0:1})),
        {pose:start,offset:empty,spread:9},{pose:start,offset:empty+.095,size:0}
      ],'paper-send');
    } else {
      support(hands,[...launch.map(p=>({...p,handSize:.88})),{...start,offset:empty,handSize:0}],run,view);
    }
    const at=b.palm;
    cradle(hands,run,owner,[
      {pose:at,offset:0,size:0},{pose:at,offset:arrival-480/duration,size:0},
      {pose:at,offset:arrival-255/duration,size:1.08,spread:13},
      {pose:at,offset:arrival-85/duration,spread:9},
      ...path.filter(p=>p.offset>=arrival).map(held)
    ],'paper-catch');
  }
  // The eyes lead the arm on a relay. The catcher braces, yields to the
  // impact, then looks down at the paper still resting between both hands.
  const waving=leg.waving && mitten(b.eyes);
  if(waving) run(waving,[[0,0,22],[.063,1.12,-22],[.125,1,14],[.18,1,-12],[.24,0,16],[1,0,0]]
    .map(([offset,scale,r])=>({offset,transform:'rotate('+r+'deg) scale('+scale+')'})),'story-ask');
  const separation=Math.max(1,Math.hypot(b.palm.x-a.palm.x,b.palm.y-a.palm.y));
  const ux=(b.palm.x-a.palm.x)/separation;
  const uy=(b.palm.y-a.palm.y)/separation;
  function lean(actor,poses,id) {
    run(actor.face,poses.map(([offset,k,r])=>({offset,easing:'ease-in-out',
      transform:'translate('+(ux*k)+'px,'+(uy*k)+'px) rotate('+r+'deg)'})),id);
  }
  if(!carried) lean(a,[[0,0,0],[release-115/duration,-6,-1],[release+65/duration,8,1.4],
    [release+300/duration,0,0],[1,0,0]],'paper-release');
  lean(b,[[0,0,0],[arrival-240/duration,0,0],[arrival-48/duration,-5,-.8],
    [arrival+120/duration,8,1.4],[arrival+360/duration,0,0],[1,0,0]],'paper-yield');
  function watch(actor,poses,looks,id) {
    run(actor.eyes,poses.map(([offset,h])=>({offset,opacity:h?1:0,scale:'1 '+(h||.1)})),id);
    run(actor.eyes.firstElementChild,looks.map(([offset,p])=>{
      const x=p.x-actor.at.x,y=p.y-actor.at.y,d=Math.max(1,Math.hypot(x,y));
      return {offset,translate:(5*x/d)+'px '+(4*y/d)+'px'};
    }),id+'-gaze');
  }
  const track=path.filter(p=>p.offset>release && p.offset<=arrival).map(p=>[p.offset,p]);
  watch(a,[[0,previous?1:0],[.08,1],[arrival,1],[arrival+.08,.84],[arrival+.19,0],[1,0]],
    [[0,relay?a.palm:b.at],...(relay?[[.085,b.at],[release,b.at]]:[]),...track,[1,b.palm]],'paper-sender');
  watch(b,[[0,relay?0:1],[.075,1],[arrival-.045,1.18],[arrival+.017,.12],
    [arrival+.094,1.17],[.91,.89],[1,1]],
    [[0,carried?start:a.at],...track,[1,b.palm]],'paper-receiver');
  return {
    clock,end,owner,
    involves:card=>card===from.card || card===to.card,
    stop(){
      for(const anim of animations) anim.cancel();
      if(waving) waving.remove();
      hands.remove();
      prop.remove();
    }
  };
}

export function toss(leg, view, lookFor, previous) {
  const gift = isHeart(leg.beat);
  const a = player(leg.from, lookFor,gift), b = player(leg.to, lookFor,gift);
  if(!gift) return holdPlane(leg,a,b,view,previous);
  const prop = token(true);
  const points = arc(a.palm, b.palm, view, leg.beat);
  const pace = { playful: 880, curious: 975, bold: 920, shy: 1080 }[character(leg.from.id).nature];
  const duration = pace + Math.min(400, Math.hypot(a.at.x - b.at.x, a.at.y - b.at.y) * .43)
    + (leg.memory ? 240 : 0);
  const animations = [];
  function run(el, frames, id = '') {
    const animation = el.animate(frames, {duration,id,fill:'both'});
    animations.push(animation);
    return animation;
  }
  const clock = run(prop, points.map(p => ({offset:p.offset,transform:transform(p),
    opacity:p.offset===1 ? 0 : 1})), 'story-' + leg.beat);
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
      { offset: 0, opacity: 0 },
      { offset: .12, opacity: 1, scale: '1 1' }, { offset: blink - .04, scale: '1 1' },
      { offset: blink, scale: '1 .14' }, { offset: blink + .055, scale: '1 1.12' },
      { offset: .89, opacity: 1, scale: '1 1' }, { offset: 1, opacity: 0 },
    ]);
    run(eyes.firstElementChild, points.map(({ offset, x, y }) => {
      // Recognize each other first, then follow the heart.
      if (leg.memory && offset <= .2) ({ x, y } = catching ? a.at : b.at);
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
