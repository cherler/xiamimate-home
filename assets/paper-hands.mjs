// The offer, flight and next owner share the same grip geometry. All
// positions below are relative to the ONE plane, in viewport pixels.
import { glove, grasp } from './props.mjs?v=props-16';

export function handsLayer(kind) {
  const root=document.createElement('span');
  root.className='prop-play paper-hands';
  root.dataset.kind=kind;
  root.setAttribute('aria-hidden','true');
  document.body.append(root);
  return root;
}

const inks={giver:'#ffbf43',peer:'#36d5be',third:'#83cbff'};
const ease='ease-in-out';

function hand(root,run,owner,id,poses,flip=false) {
  const el=document.createElement('span');
  el.className='prop-hand';
  el.dataset.owner=owner;
  el.style.color=inks[owner];
  el.innerHTML=poses.some(p=>p.grip)?grasp:glove;
  if(id==='paper-please' || id==='paper-take') {
    const arm=document.createElement('i');
    el.prepend(arm);
    run(arm,poses.map(p=>({offset:p.offset,easing:ease,transform:'scaleY('+(p.arm||0)+')'})),'paper-reach');
  }
  if(flip) el.querySelector('svg').style.scale='-1 1';
  root.append(el);
  run(el,poses.map(({offset,x,y,turn,size,easing})=>({offset,easing:easing||ease,
    transform:'translate3d('+x+'px,'+y+'px,0) rotate('+turn+'deg) scale('+size+')'})),id);
  for (const g of el.querySelectorAll('g')) {
    const closed=g.classList.contains('gripping');
    run(g,poses.map(({offset,grip})=>({offset,easing:'steps(1,end)',opacity:closed===!!grip?1:0})),id+'-grip');
  }
}

// A hand under the tail remains with the sender at release.
export function support(root,path,run,view) {
  hand(root,run,'giver','paper-support',path.map(p=>({
    offset:p.offset,turn:Math.sin(p.angle)*15,
    x:Math.max(20,Math.min(view.width-20,p.x-Math.cos(p.angle)*26-6)),
    y:Math.max(20,Math.min(view.height-20,p.y-Math.sin(p.angle)*24+9)),
    size:p.handSize ?? (p.offset===0?0:.88),
  })));
}

// A pair opens on opposite sides of the nose. Across a row one hand
// scoops under the keel. In a column both reach down (or up) in parallel.
export function cradle(root,run,owner,frames,id) {
  for(const side of [-1,1]) {
    const track=frames.map(({pose:p,offset=p.offset,grip=false,size=1,spread=0,reach=0,axis,mix=1,easing})=>{
      let x=side*(25+spread), y=14, turn=side*-58;
      if(axis) {
        const dx=Math.round(Math.cos(axis.angle)),dy=Math.round(Math.sin(axis.angle));
        if (dy) {
          y=dy*(16+reach);
          turn=side*(dy>0?-34:-146);
        } else {
          const upper=side===dx;
          x=dx*((upper?28:-5)+reach);
          y=(upper?-15:27)+side*-dx*spread;
          turn=dx*(upper?-117:-32);
        }
        x=x*mix+side*25*(1-mix);
        y=y*mix+14*(1-mix);
        turn=turn*mix-side*58*(1-mix);
      }
      return {offset,x:p.x+x,y:p.y+y,turn,size,grip,easing,arm:axis?mix:0};
    });
    hand(root,run,owner,id,track,side===1);
  }
}

export function reachAgain(root,rim,run) {
  const beats=[
    // Let the retreat register. Lunge with both palms, overshoot, wait.
    [0,0,0,0],[.591,0,9,75],[.615,.65,10,50],[.687,1.14,8,-11],
    [.729,1.06,10,5],[.785,1.12,5,-3],[.88,1,7,4],[.936,1,0,0],[1,1,0,0]
  ];
  cradle(root,run,'peer',beats.map(([offset,size,spread,reach])=>({
    pose:rim,axis:rim,offset,size,reach,spread,grip:offset>=.936
  })),'paper-please');
}
