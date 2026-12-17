import { neighborGap } from './staging.mjs?v=paper-1';
import { propIcon } from './prop-art.mjs?v=props-16';
import { character } from './characters.mjs?v=props-16';

import { borrowFrames, borrowLooks, sleeve } from './borrowing.mjs';

export { propIcon };

// Only a real hand-off gets more time. Keep the child's original pace
// within a narrow range, including when a longer wish proposed the move.
export function propDuration(plan,ms) {
  return plan?.kind==='borrow' ? Math.min(5550,Math.max(5100,ms+3400)) : ms;
}
const point = (p,dx,dy) => ({x:p.x+dx,y:p.y+dy});
const pocket = r => ({ x: r.right - r.width * .155, y: r.top + r.height * .54 });

// The opening and the live queue can select the same pair. Remember only
// what went on stage in this tab. Hover previews never consume a turn.
export function createPropMemory() {
  const recent = new Map();
  let next = 0;
  function start(plan, now, duration) {
    if (!plan || now < next) return false;
    const key = [plan.kind,plan.lead,plan.peer].join('/');
    for (const [id,expiry] of recent) if (expiry <= now) recent.delete(id);
    if (recent.has(key)) return false;
    recent.set(key,now + 45000);
    next = now + duration + 3800;
    return true;
  }
  return { start };
}

// Only a visible, full-size illustration can serve as a pocket. Inspect the
// actual seats again before a queued proposal gets to use the stage.
export function propPlan(kind, lead, peer, view, avoiding = () => false) {
  const ready = actor => {
    const r = actor?.rect;
    return r && r.width >= 220 && r.height >= 175 && r.left >= 0 && r.top >= 0 &&
      r.right <= view.width + 1 && r.bottom <= view.height + 1;
  };
  if (!ready(lead) || !['show','borrow','tease'].includes(kind)) return null;
  let vertical = false;
  if (kind !== 'show') {
    if (!ready(peer) || peer.id === lead.id || avoiding(lead.id,peer.id)) return null;
    if (neighborGap(lead.rect,peer.rect,'row',view.gap) === null) {
      if (neighborGap(lead.rect,peer.rect,'column',view.gap) === null) return null;
      vertical = true;
    }
  }
  const owner = kind === 'borrow' ? peer.id : lead.id;
  if (!propIcon(owner)) return null;
  const a = lead.rect, b = kind === 'show' ? a : peer.rect;
  const size = Math.min(1.07, Math.min(a.width,b.width)/365);
  return { kind, owner, lead:lead.id, peer:kind === 'show' ? null : peer.id,
    a:pocket(a), b:pocket(b), size, vertical, roof: Math.max(28, Math.min(a.top,b.top) + 8) };
}

export function chooseOpening(lead, peer, view, cue, avoiding, random = Math.random) {
  if (cue?.lead === lead.id && (cue.prop === 'show' || cue.partner === peer?.id)) {
    const live = propPlan(cue.prop,lead,peer,view,avoiding);
    if (live) return { ...live, source:'minimax' };
  }
  const roll = random();
  const nature = character(lead.id).nature;
  const borrow = nature === 'playful' ? .6 : nature === 'shy' ? .15 : .38;
  const kind = roll < borrow ? 'borrow' : roll < (nature === 'bold' ? .85 : .7) ? 'tease' : 'show';
  const local = propPlan(kind,lead,peer,view,avoiding) || propPlan('show',lead,null,view);
  return local && { ...local, source:'local' };
}

// Use the upper rim to cross a row, the illustration side to cross a column.
// All three tracks are sampled once. No layout reads during flight.
export function propFrames(plan) {
  if (plan.kind==='borrow' || plan.kind==='guard') return borrowFrames(plan);
  const {kind,a,b,size:s,vertical,roof}=plan;
  const item = [], hand = [], answer = [];
  const side = vertical ? 1 : Math.sign(b.x-a.x) || 1;
  const peak = p => point(p,-5*s,-38*s);
  const grip = (p,dir) => point(p,19*s*dir,22*s);
  const pose = (frames,offset,p,scale=1,angle=0) =>
    frames.push({offset,x:p.x,y:p.y,scale:scale*s,angle:angle*side});
  function cross(frames,from,to,start,stop,angle) {
    for (let i=1; i<16; i++) {
      const u = i/16, t = u*u*(3-2*u), arc = Math.sin(u*Math.PI);
      const level = from.y+(to.y-from.y)*t;
      const x = from.x+(to.x-from.x)*t + (vertical ? 11*s*arc : 0);
      const y = vertical ? level : level+(roof-level)*Math.min(1,arc*1.55);
      pose(frames,start+(stop-start)*u, {x,y},
        (frames===item ? 1-.44*arc : .82-.14*arc),angle*arc);
      frames.at(-1).linear = true;
    }
  }
  const A = peak(a), B = peak(b);
  pose(item,0,a,0);
  pose(item,.08,a,0,-18);
  pose(hand,0,a,0);
  pose(hand,.066,grip(a,side),.88,10);
  pose(item,.225,A,1.04,9);
  pose(hand,.225,grip(A,side),1,15);
  if (kind==='tease') {
    pose(item,.34,point(A,-12*s*side,8*s),.95,-22);
    pose(hand,.34,grip(A,side),.96,-26);
    pose(hand,.41,point(A,22*s*side,0),1.12,47);
    cross(item,A,B,.34,.549,88);
    pose(item,.549,B,.92,13);
    pose(answer,.42,b,0);
    pose(answer,.52,grip(B,-side),.95,-18);
    pose(answer,.569,point(B,-16*s*side,-5*s),1.18,-58);
    pose(answer,.69,b,0);
    pose(hand,.55,a,.65,0);
    cross(item,B,A,.549,.754,-110);
    pose(item,.754,A,1.02,-13);
    pose(hand,.754,grip(A,side),1,-17);
  } else {
    pose(item,.32,point(A,0,8*s),.96,-7);
    pose(hand,.32,grip(A,side),1.06,-6);
    pose(item,.49,point(A,0,-12*s),1.25,-9);
    pose(hand,.49,grip(A,side),.86,16);
    pose(item,.64,point(A,-2*s,-6*s),1.18,15);
    pose(hand,.7,grip(A,side),1,8);
  }
  pose(item,.835,A,1,4);
  pose(hand,.85,grip(A,side),1,8);
  pose(hand,.98,a,0);
  pose(item,.977,a,0,28);
  pose(item,1,a,0);
  return {item,hand,answer};
}

const palm='<path d="M12 32C7 24 2 19 6 16Q9 13 14 19L11 9Q11 3 16 6L20 14 20 6Q22 1 26 6L27 15 30 9Q34 5 36 11L34 20Q43 13 41 23L32 34Z"/>';
const mitt=fingers=>'<svg viewBox="0 0 44 44" fill="#fff8e8" stroke="#192d38" stroke-width="2.5" stroke-linejoin="round">'+
  fingers+'<path fill="currentColor" d="M10 31Q24 28 34 32L33 40H10Z"/></svg>';
export const glove=mitt(palm);
export const grasp=mitt('<g>'+palm+'</g><g class="gripping">'+
  '<path d="M12 33Q4 29 5 17L6 11Q8 5 14 8Q18 3 23 7Q29 4 32 9Q39 7 39 15L38 24Q37 30 31 34Z"/>'+
  '<path d="M14 8v9M23 7v9m9-7v8M38 20Q33 15 23 19Q18 24 29 26" fill="none" stroke-linecap="round"/></g>');
const blink = `<svg viewBox="0 0 72 72" fill="#fff9c9" stroke="#ffc455" stroke-width="1.5">
  <path d="M8 0l2 6 6 2-6 2-2 7-2-7-6-2 6-2Zm54 9 2 8 7 2-7 2-2 9-2-9-7-2 7-2Zm-8 40 2 6 6 2-6 2-2 7-2-7-6-2 6-2Z"/></svg>`;
const surprise = '<svg viewBox="0 0 72 72" stroke="#192d38" stroke-width="2" fill="#ffce56">' +
  '<path d="M23 40 5 30l7-8 15 13ZM31 31 23 9l12-2 1 23Zm11 0 6-17 8 6-10 14Z"/></svg>';

// A flip, a sharp landing or a careful balance belongs to the object, no
// matter which character is holding it. Keep the soup upright.
const flourish = {
  runner: ['rotate(9deg) scaleY(.25)','rotate(-24deg) translateY(-5px)','rotate(-14deg)'],
  cards: ['scaleX(.12)','rotate(-10deg)','rotate(11deg)'],
  chess: ['translateY(-11px)','scale(1.15,.76) translateY(8px)','scale(.97,1.05)'],
  guard: ['rotate(-7deg)','rotate(6deg)','scale(1.08,.92)'],
  chaoshengli: ['translateY(-4px)','translateY(1px)','translateY(-4px)'],
  games: ['translateX(6px) rotate(6deg)','translateX(-9px) rotate(-10deg)','translateX(-3px)'],
  atlas: ['rotate(-18deg)','scaleX(.22)','rotate(10deg)'],
  cslab: ['scaleX(.46)','scaleX(1.13)','scaleX(1)'],
  crossborder: ['translateY(-4px)','rotate(15deg)','rotate(-4deg)'],
  'model-lab': ['translateY(3px)','translateY(-7px)','rotate(4deg)'],
  astrolabe: ['rotate(10deg)','rotate(170deg)','rotate(355deg)'],
  'putian-voice': ['rotate(-24deg)','rotate(-5deg)','rotate(24deg)'],
};
const translate = ({x,y,angle,scale}) =>
  'translate3d('+x+'px,'+y+'px,0) rotate('+angle+'deg) scale('+scale+')';

function follow(plan, run, lead, peer) {
  const {a,b,kind,vertical} = plan;
  if (kind==='borrow') return borrowLooks(plan,run,lead,peer);
  if (kind==='show') return;
  const side = vertical ? Math.sign(b.y-a.y) : Math.sign(b.x-a.x);
  const look = (card,beats) => {
    const pupils = card?.querySelector('.glance-pupils');
    if (!pupils) return;
    run(pupils,beats.map(([offset,dir]) => ({offset,
      translate: !dir ? '0px 4px' : vertical ? '0px '+(side*dir*4)+'px' : (side*dir*5)+'px 1px',
    })), 'prop-gaze');
  };
  look(lead,[[0,0],[.27,0],[.39,1],[.64,1],[.76,0],[1,0]]);
  look(peer,[[0,-1],[.45,-1],[.54,0],[.64,-1],[1,-1]]);
  const eyes = peer.querySelector('.card-glance');
  const y = 8, t = .55;
  run(eyes,[{offset:0,translate:'0 0'},{offset:t-.055,translate:'0 0'},
    {offset:t,translate:'0 '+y+'px'},{offset:t+.12,translate:'0 0'}], 'prop-flinch');
}

// The caller owns the clock and all cleanup, just like the legs and eyes.
export function playProp(plan, run, extras, lead, peer) {
  const root = document.createElement('span');
  root.className = 'prop-play';
  root.setAttribute('aria-hidden','true');
  const {kind, owner, source, a, b, size:s} = plan;
  Object.assign(root.dataset,{kind,owner,lead:plan.lead,source});
  extras.push(root);
  const {item,hand,answer} = propFrames(plan);
  const guarding=kind==='guard';
  if (!guarding) follow(plan,run,lead,peer);
  const add = (name,svg) => {
    const el = document.createElement('span');
    el.className = 'prop-'+name;
    el.innerHTML = svg;
    root.append(el);
    return el;
  };
  const move = (name,svg,poses) => {
    const el = add(name,svg);
    run(el,poses.map(p=>({offset:p.offset, transform:translate(p),
      easing: p.linear ? 'linear' : 'cubic-bezier(.24,.64,.28,1)'})), 'prop-'+name);
    return el;
  };
  const borrowing = kind === 'borrow' || guarding, own = borrowing ? b : a;
  const rim = add('pocket','');
  const ring = (offset,scale) => ({offset, transform:translate({...own,angle:-5,scale:scale*s})});
  if (borrowing) {
    // The same object was already visible in the waking gesture. Transfer
    // it in this paint rather than fading one copy out and popping up two.
    const cue = !guarding && peer.querySelector('.habit-item');
    if (cue && !['steam','sigh','rustle','windup','listen','scan'].includes(cue.dataset.habit)) {
      const r=cue.getBoundingClientRect();
      Object.assign(item[0],{x:r.left+r.width/2,y:r.top+r.height/2,scale:r.width/72});
      cue.style.display='none';
    }
    sleeve(root,plan,a,hand,'#ffbf43',run);
    sleeve(root,plan,b,answer,'#36d5be',run);
  }
  if (!guarding) run(rim,borrowing ? [ring(0,0),ring(.18,0),ring(.25,.9),ring(.36,.9),ring(.465,0),
    ring(.852,0),ring(.96,.98),ring(1,0)] :
    [ring(0,0),ring(.04,0),ring(.105,1.05),ring(.26,0),ring(.82,0),ring(.95,.98),ring(1,0)],'prop-pocket');
  const toy = move('item',propIcon(owner),item);
  function reach(name,track) {
    if (!track.some(p=>p.contact)) return move(name,glove,track);
    const el=move(name,grasp,track);
    const changes=track.filter((p,i)=>!i || p.contact!==track[i-1].contact);
    for (const fingers of el.querySelectorAll('g')) {
      const closed=fingers.classList.contains('gripping');
      run(fingers,changes.map(p=>({offset:p.offset,easing:'steps(1,end)',opacity:p.contact===closed?1:0})), 'grip-'+name);
    }
  }
  reach('hand',hand);
  if (answer.length) reach('answer',answer);
  if (owner==='chaoshengli') run(toy.firstElementChild,item.map(p=>({offset:p.offset,rotate:(-p.angle)+'deg'})));
  if (guarding) {
    document.body.append(root);
    return;
  }
  const at = borrowing ? .383 : kind==='tease' ? .26 : .56;
  const turn = flourish[owner];
  const times = kind==='show' ? [.24,.42,.53,.66,.8] : [at-.108,at-.058,at,at+.056,at+.105];
  if (!borrowing) run(toy.firstElementChild,['none',...turn,'none'].map((transform,i)=>({offset:times[i],transform})), 'prop-'+owner);
  const sparkle = add('gleam',blink);
  toy.append(sparkle);
  run(sparkle,[{offset:0,opacity:0},{offset:at-.07,opacity:0,scale:'.64'},
    {offset:at+.02,opacity:1,scale:'1.12'},{offset:at+.16,opacity:0,scale:'1.33'},{offset:1,opacity:0}]);
  if (answer.length) {
    const pop = add('surprise',surprise);
    const hit = borrowing ? .50 : .54;
    const react = (offset,scale) => ({offset,transform:translate({x:b.x-40*s,y:b.y-77*s,scale:scale*s,angle:-10})});
    run(pop,[react(0,0),react(hit-.05,0),react(hit+.02,1.08),react(hit+.13,0),react(1,0)]);
  }
  document.body.append(root);
}
