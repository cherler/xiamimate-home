import { character } from './characters.mjs?v=props-16';
import { gaze } from './perception.mjs?v=world-1';
import { propIcon } from './prop-art.mjs?v=props-16';
import { hintFrames } from './anticipation.mjs?v=wishes-19';

const ease='cubic-bezier(.26,.1,.23,1)';
const tilt=(offset,x,y,r,s=1)=>({offset,easing:ease,
  transform:'translate('+x+'px,'+y+'px) rotate('+r+'deg) scale('+s+')'});

// Only borrow the motion. The two objects always belong to different cards.
// The ending isn't created until the learner looks up for the second time.
export function imitate({actor,other,cue},lookFor) {
  const animations=[], items=[];
  const toward=gaze(actor.rect,other.rect);
  const sign=Math.sign(toward.x)||1;
  const speed={shy:1.15,bold:.91,curious:1.08,playful:1}[character(actor.id).nature];
  let ms=Math.round((cue==='ponder'?1350:1150)*speed);

  function run(el,frames,id='') {
    const a=el.animate(frames,{duration:ms,id,fill:'both'});
    animations.push(a);
    return a;
  }
  function toy(who) {
    const node=document.createElement('span');
    node.className='habit-item';
    node.setAttribute('aria-hidden','true');
    node.dataset.owner=who.id;
    node.innerHTML=propIcon(who.id);
    who.card.querySelector('.card-face').append(node);
    items.push(node);
    return node;
  }
  function move(node,after,span,id) {
    const frames=hintFrames(cue);
    return run(node.firstElementChild,[{...frames[0],offset:0},
      ...frames.map(f=>({...f,offset:after+span*f.offset}))],id);
  }
  function glance(who,dir,poses) {
    const eyes=lookFor(who.card.querySelector('.card-face'));
    run(eyes,poses.map(([offset,h])=>({offset,easing:ease,opacity:h?1:0,scale:'1 '+(h||.07)})));
    run(eyes.firstElementChild,poses.map(([offset,,k])=>({offset,easing:ease,
      translate:(5*dir*toward.x*k)+'px '+(k?4*dir*toward.y:3.6)+'px'})));
  }
  const copy=toy(actor);
  glance(actor,1,[[0,0,1],[.11,.84,1],[.25,1,1],[.34,.2,0],[.42,1,0],[.88,.95,0],[1,1,1]]);
  const clock=move(copy,.24,.76,'try-'+cue);

  function finish(answer) {
    const caught=answer==='caught', together=answer==='encourage';
    ms=caught?1200:together?1570:910;
    // Let the borrowed motion settle first. A startled child pockets the
    // object, looks at the floor, then risks one last glance.
    glance(actor,1,caught
      ? [[0,1,1],[.16,1.19,1],[.24,.08,0],[.34,.8,0],[.64,.76,0],[.77,.6,1],[.92,.6,1],[1,0,1]]
      : [[0,1,1],[.18,1,1],[.54,.93,0],[.68,.24,0],[.79,1,1],[1,0,1]]);
    if (answer!=='missed') {
      glance(other,-1,[[0,0,0],[.13,1,1],[.36,.92,1],[.45,.15,1],[.54,.95,0],[.77,1,1],[1,0,1]]);
    }
    if (together) {
      const original=toy(other);
      move(original,.14,.49,'recognize-'+cue);
      run(original,[tilt(0,0,0,0),tilt(.63,0,0,0),tilt(.72,0,3,0),tilt(.8,0,-8,sign*6),tilt(1,0,12,0,0)]);
    }
    const away=-sign;
    const settle=caught
      ? [tilt(.16,0,0,0),tilt(.23,5*away,-10,away*14),tilt(.36,15*away,24,-22*away,0)]
      : together
        ? [tilt(.29,0,0,0),tilt(.52,4*sign,1,sign*7),tilt(.78,0,2,0),tilt(.88,0,-7,-sign*7),tilt(1,0,12,0,0)]
        : [tilt(.24,2,0,6),tilt(.42,-2,0,-8),tilt(.61,0,0,1),tilt(1,0,18,8,0)];
    if (caught) {
      const cheeks=document.createElement('span');
      cheeks.className='caught-blush';
      lookFor(actor.card.querySelector('.card-face')).append(cheeks);
      items.push(cheeks);
      run(cheeks,[{opacity:0},{offset:.26,opacity:0},{offset:.39,opacity:1},{offset:.78,opacity:.84},{opacity:0}]);
      settle.push(tilt(1,15*away,24,-22*away,0));
    }
    return run(copy,[tilt(0,0,0,0),...settle],'noticed-'+answer);
  }

  return {clock,finish,involves:el=>el===actor.card || el===other.card,
    stop(){
      for (const a of animations) a.cancel();
      for (const node of items) node.remove();
    }};
}
