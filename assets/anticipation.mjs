import { propIcon } from './prop-art.mjs?v=props-16';
import { gaze } from './perception.mjs?v=world-1';

const ease = 'cubic-bezier(.28,.12,.2,1)';

// A passing exhaust puff, a wavering searchlight or a held chess piece.
// Keep the cause below eye level, on the illustration side of the cover.
const strokes = {
  steam:'M20 60C42 41 5 36 25 16M39 53C53 37 25 27 43 7M54 61C70 42 44 38 59 22',
  sigh:'M7 46Q15 34 27 42C46 13 61 35 53 40Q68 53 42 55L31 49M18 56l-6 4',
  rustle:'M11 50l14-8m2-9-11-8m24 4 2-15',
  windup:'M6 34h28M17 22h34M23 45h14M48 45l10-9-9-8',
  listen:'M10 40v-8m10 17V23m10 36V12m10 34V25m10 26V20m10 22V30',
  scan:'M21 52 6 15Q27 4 53 12L21 52Z',
};

function drawing(cue, id) {
  if (!strokes[cue]) return propIcon(id) || drawing('rustle');
  const d = strokes[cue];
  const fill = cue==='scan' ? '#fff59367' : cue==='sigh' ? '#fff4df44' : 'none';
  return '<svg viewBox="0 0 72 72" fill="'+fill+'" stroke-linecap="round" stroke-linejoin="round">' +
    '<path d="'+d+'" stroke="#192d3866" stroke-width="6"/>' +
    '<path d="'+d+'" stroke="#fff8e8" stroke-width="3"/></svg>';
}

// Milliseconds vary with attention. Offsets describe movement inside that
// time, including holds, second thoughts and weight settling on a surface.
const positions = {
  balance: [[0,-22,9,25,.4,0],[.44,0,0,-14,1],[.69,4,-2,7,1],[1,6,0,-4,1]],
  slip:    [[0,-5,29,-19,.94,0],[.25,-3,12,-12,1],[.47,-4,22,-18,1],[.62,-4,22,-18,1],[1,2,-2,9,1]],
  ponder:  [[0,-16,5,0,.55,0],[.29,-12,0,-3,.9],[.6,-12,-9,0,1],[.81,4,-9,0,1],[1,4,-7,0,1]],
  scan:    [[0,0,5,-45,.42,0],[.3,0,0,-36,1],[.74,0,0,38,1],[1,0,0,28,1]],
  rev:     [[0,22,0,-4,.42,0],[.4,0,0,6,1],[.52,3,0,-3,1],[.61,1,0,3,1],[.77,4,0,-4,1],[1,-7,0,4,1]],
  steam:   [[0,0,20,7,.48,0],[.37,-3,7,-3,.73,.6],[1,3,-8,4,.95]],
  shuffle: [[0,10,9,-16,.28,0],[.32,-7,0,-14,.97],[.52,0,0,4,.43],[1,4,0,14,1]],
  branch:  [[0,0,17,0,.35,0],[.29,0,7,0,.7],[.53,0,7,0,.7],[.69,0,0,0,1.08],[1,0,0,0,1]],
  weigh:   [[0,-13,7,-13,.34,0],[.34,-10,-4,-13,.95],[.7,8,0,14,1],[1,7,-1,7,1]],
  listen:  [[0,0,0,0,.36,0],[.28,0,0,-6,.77],[.5,0,0,0,.45],[.82,0,0,7,.9],[1,0,0,6,.76]],
  orbit:   [[0,-4,9,-114,.38,0],[.45,0,0,-22,.93],[1,0,0,28,1]],
  plot:    [[0,-11,8,0,.3,0],[.3,-5,2,-6,.7],[.55,-1,7,-12,.87],[1,2,-3,2,1]],
  windup:  [[0,-21,0,0,.7,0],[.4,-5,0,0,.86],[.64,-10,1,0,.8],[1,4,0,0,1]],
  rustle:  [[0,-3,9,-10,.4,0],[.5,5,1,8,.86],[1,2,0,0,.95]],
  sigh:    [[0,-5,10,0,.28,0],[.34,0,1,0,.78],[1,8,-8,6,1]],
};

function frame([offset,x,y,rotate,scale,opacity=1]) {
  return {offset, transform:'translate('+x+'px,'+y+'px) rotate('+rotate+'deg) scale('+scale+')',opacity,easing:ease};
}

export function hintFrames(cue) {
  return positions[cue].map(frame);
}

export function tuckFrames(cue, response) {
  const hold = [0,...positions[cue].at(-1).slice(1)];
  const out = [1,...positions[cue][0].slice(1)];
  if (response==='continue') return [hold,out].map(frame);
  if (strokes[cue]) return [hold,[.62,6,-20,-5,1,.38],[1,8,-28,2,1.07,0]].map(frame);
  if (cue==='ponder') return [hold,[.48,...hold.slice(1)],[.61,6,5,1,1.08],[.7,6,0,0,.98],out].map(frame);
  if (cue==='slip' && response==='join') {
    return [hold,[.22,3,-4,12,1],[.36,-5,26,-25,.94,.35],[.78,-5,28,-21,.9,0],
      [.89,-3,17,-12,.95,.92],out].map(frame);
  }
  const at = response==='ignore' ? .68 : response==='hesitate' ? .44 : .29;
  return [hold,[at,...hold.slice(1)],[at+.11,0,-3,-7,.96],out].map(frame);
}

function beat(actor, target, start, end, run, lookFor, checkBack = false) {
  const eyes = lookFor(actor.card.querySelector('.card-face'));
  const dir = gaze(actor.rect,target.rect);
  const t = n=>start+(end-start)*n;
  const side = (offset,x,y) => ({offset:t(offset),translate:x+'px '+y+'px',easing:ease});
  const toward = at=>side(at,5*dir.x,4*dir.y);
  run(eyes,[[0,0,.09],[.13,.98,1],[.52,1,1],[.86,1,.94],[1,0,.12]]
    .map(([at,opacity,y])=>({offset:t(at),opacity,scale:'1 '+y,easing:ease})), 'notice-'+actor.id);
  run(eyes.firstElementChild,[side(0,0,3),toward(.18),toward(.49),side(.63,0,2),
    checkBack?toward(.81):side(.85,0,2),side(1,0,1)]);
  run(actor.card.querySelector('.card-face'),[[0,0],[.21,0],[.48,1],[.68,.9],[1,0]].map(([at,k])=>({
    offset:t(at),translate:3.4*k*dir.x+'px '+2.5*k*dir.y+'px',rotate:dir.x*k*.8+'deg',easing:ease,
  })));
}

// A temporary silhouette lets the real antennae flex separately from the
// shell. Both pieces use the site's SVG, including its dark palette.
function wakeLandmark(place, target, run, add) {
  const el=place.node;
  const {x,y}=gaze(place.rect,target.rect);
  const icon = el.querySelector('img,svg,.gallery-filter span') || el;
  const shrimp = place.id==='logo' || place.id==='footer';
  let antenna;
  if (shrimp) {
    const r=icon.getBoundingClientRect();
    antenna=icon.cloneNode(false);
    antenna.className='habit-antenna';
    Object.assign(antenna.style,{left:r.left+'px',top:r.top+'px',width:r.width+'px',height:r.height+'px'});
    add(document.body,antenna);
    const shell='polygon(0 0,67% 0,67% 21%,72% 28%,72% 43%,100% 43%,100% 100%,0 100%)';
    run(icon,[{clipPath:shell},{clipPath:shell}]);
    run(antenna,[[0,0],[.28,0],[.38,-26],[.47,9],[.59,-15],[.77,17],[1,0]].map(([offset,r])=>({
      offset,rotate:r+'deg',easing:ease})), 'feelers');
  } else if (place.id==='coffee') {
    const vapor=document.createElement('span'),r=icon.getBoundingClientRect();
    vapor.className='habit-vapor';
    vapor.innerHTML=drawing('steam');
    Object.assign(vapor.style,{left:(r.left+r.width/2-12)+'px',top:r.top-12+'px'});
    add(document.body,vapor);
    run(vapor, [{opacity:0,translate:'0 6px'}, {offset:.44,opacity:1}, {opacity:0,translate:'0 -7px'}],'brewing');
  }
  const turn=shrimp ? (y<0 ? -13 : 17) : x*9;
  const tilt=[[0,0],[.36,0],[.56,.35],[.78,1],[.91,.94],[1,0]].map(([offset,k])=>({
    offset,transform:'translate('+x*k*3+'px,'+y*k*2+'px) rotate('+k*turn+'deg)',easing:ease}));
  run(icon,tilt,'stir-'+place.id);
  if (antenna) run(antenna,tilt);
}

export function beginHint(idea, lookFor) {
  const {source, listener, cue, landmark}=idea;
  let observer=idea.observer;
  const nodes=[], animations=[];
  const add=(parent,node)=>{
    node.setAttribute('aria-hidden','true');
    nodes.push(node);
    parent.append(node);
    return node;
  };
  let duration=idea.ms;
  const run=(el,frames,id='')=>{
    const animation=el.animate(frames,{id,duration,fill:'both'});
    animations.push(animation);
    return animation;
  };
  function item(actor,kind,after=0) {
    const node=document.createElement('span');
    node.className='habit-item';
    node.dataset.habit=kind;
    node.innerHTML=drawing(kind,actor.id);
    add(actor.card.querySelector('.card-face'),node);
    const frames=hintFrames(kind).map(f=>({...f,offset:after+f.offset*(1-after)}));
    run(node.firstElementChild,frames,'hint-'+kind);
    if (kind==='slip') run(node,[{opacity:0},{offset:.18,opacity:1},{opacity:1}]);
    return node.firstElementChild;
  }

  let toy,piece;
  if (source.card) {
    toy=item(source,cue);
    const face=source.card.querySelector('.card-face');
    if (cue==='windup' || cue==='sigh') {
      run(face,[{scale:'1 1'},{offset:.72,scale:cue==='windup'?'.994 .97':'1 .982',translate:'0 3px'},
        {scale:'1 1',translate:'0 0'}],'breathe-'+source.id);
    }
    if (cue==='slip' && listener?.id==='chess') piece=item(listener,'ponder',.24);
  }
  if (landmark) wakeLandmark(landmark, source.node ? listener : source, run, add);
  if (observer) beat(observer,source,.28,1,run,lookFor,true);
  const clock=animations[0];

  function finish(response,lateLook) {
    duration=response==='continue'?265:response==='join'?1720:response==='hesitate'?1150:860;
    if (lateLook) {
      observer=lateLook.actor;
      beat(observer,source,0,.93,run,lateLook.lookFor,true);
    }
    const end=toy && run(toy,tuckFrames(cue,response),'tuck-'+cue);
    if (cue==='slip') run(toy.parentElement,[{opacity:1},{offset:.84,opacity:1},{opacity:0}]);
    if (piece) run(piece,tuckFrames('ponder',response),'place-piece');
    if (response==='join' || response==='hesitate') {
      beat(listener,source,0,response==='join' ? .68 : .82,run,lookFor);
      if (response==='join') beat(source,listener,.24,.99,run,lookFor,true);
    }
    return end;
  }
  return {
    clock, finish,
    involves: el=>[source,listener,observer].some(a=>a && (a.card===el || a.node===el)),
    stop() {
      for (const anim of animations) anim.cancel();
      for (const node of nodes) node.remove();
    },
  };
}

/** A hand approaches. The owner spots it, then either pockets the item
 *  or recoils and cautiously peeks back. Use a shared reach only when both
 *  pockets are fully visible and still adjacent.
 */
export function recognize({actor,other,kind}, lookFor, mitten, protect) {
  const guarded=kind==='guard';
  const duration=guarded?2380:2110, animations=[], nodes=[];
  const run=(target,frames,id='')=>{
    const a=target.animate(frames,{id,duration,fill:'both'});
    animations.push(a);
    return a;
  };
  const owner=actor.card.querySelector('.card-face');
  const visitor=other.card.querySelector('.card-face');
  const {x,y}=gaze(actor.rect,other.rect);
  const side=Math.sign(x)||1;
  const lean=(face,poses,id)=>run(face,poses.map(([offset,k,turn])=>({
    offset,translate:(x*k)+'px '+(y*k)+'px',rotate:turn*side+'deg',easing:ease,
  })),id);
  const open=(face,toward,poses)=>{
    const eyes=lookFor(face);
    run(eyes,poses.map(([offset,h])=>({offset,opacity:h?1:0,scale:'1 '+(h||.06),easing:ease})));
    run(eyes.firstElementChild,[[0,0],[.24,toward],[.49,toward],[.58,0],[.72,toward],[.88,toward],[1,0]]
      .map(([offset,k])=>({offset,translate:x*k*5+'px '+(k?y*k*4:3)+'px',easing:ease})));
    return eyes;
  };
  const clock=lean(visitor,[[0,0,0],[.09,0,0],[.27,-5,-1],[.42,-5,-1],[.55,2,.7],[.8,0,0],[1,0,0]],'approach-'+other.id);
  const reaching=open(visitor,-1,[[0,0],[.12,0],[.2,.9],[.46,1],[.52,.14],[.58,1],[.7,.9],[.79,0],[1,0]]);
  const watching=open(owner,1,[[0,0],[.27,0],[.34,1],[.43,1.1],[.5,.15],[.56,1],[.84,.84],[.97,0],[1,0]]);
  lean(owner,guarded
    ? [[0,0,0],[.33,0,0],[.47,-7,-1.8],[.63,-6,-1.3],[.84,-1,0],[1,0,0]]
    : [[0,0,0],[.29,0,0],[.39,-11,-2.4],[.59,-8,-1.8],[.79,2,.7],[.9,-2,-.35],[1,0,0]],'recall-'+kind);
  const stop=()=>{ for(const a of animations)a.cancel(); for(const node of nodes)node.remove(); };
  const part={clock, involves:el=>el===actor.card || el===other.card, stop};
  if (protect) {
    protect(run,nodes);
    const lower=y>0?reaching:watching;
    if(Math.abs(y)>.8) run(lower,[{translate:'-35px 0'},{translate:'-35px 0'}]);
    return part;
  }
  const hand=mitten(reaching);
  nodes.push(hand);
  run(hand,[[0,0,0],[.18,0,23],[.32,1,-6],[.4,1.06,-19],[.55,.77,17],[.68,0,10],[1,0,0]]
    .map(([offset,s,r])=>({offset,transform:'rotate('+r*side+'deg) scale('+s+')',easing:ease})));
  const pocket=document.createElement('span');
  pocket.className='habit-item';
  pocket.setAttribute('aria-hidden','true');
  pocket.innerHTML=guarded?drawing('item',actor.id):drawing('rustle');
  owner.append(pocket);
  nodes.push(pocket);
  const poses=guarded
    ? [[0,0,8,.4,0],[.12,3,-4,1,1],[.34,5,7,1,1],[.42,-9,-7,1.09,1],
      [.5,-19,-22,.73,1],[.61,-20,-24,.42,0],[1,-20,0,.4,0]]
    : [[0,0,0,.3,0],[.29,0,0,.3,0],[.36,4,-11,1,1],[.51,5,-4,.64,0],[1,0,0,.3,0]];
  run(pocket,poses.map(([offset,k,r,s,opacity])=>({offset,opacity,easing:ease,
    transform:'translate('+x*k+'px,'+y*k+'px) rotate('+r*side+'deg) scale('+s+')'})));
  return part;
}
