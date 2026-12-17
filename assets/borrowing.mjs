// Every hand holding the toy uses its exact position and timing. A tug
// changes who holds it, never which copy of the illustration is visible.
export function borrowFrames({a,b,size:s,vertical,roof,kind}) {
  const item=[],hand=[],answer=[];
  const dir=Math.sign(vertical?b.y-a.y:b.x-a.x);
  const shift=(p,x,y)=>({x:p.x+x*s,y:p.y+y*s});
  const along=(p,d)=>vertical?shift(p,0,d*dir):shift(p,d*dir,0);
  const A=shift(a,-5,-20), B=shift(b,0,-24);
  const pose=(path,offset,p,scale,angle,contact=false,linear=false)=>
    path.push({offset,x:p.x,y:p.y,scale:scale*s,angle,contact,linear});
  function grip(track,at,p,closed=true,size=1,linear=false) {
    const side=track===hand ? 1 : -1;
    const wrist=along(p,(closed?-24:-27)*side);
    const palm=vertical ? shift(wrist,dir*side>0 ? 13 : 4,0) : shift(wrist,0,11);
    const angle=vertical ? (dir*side>0?171:-9) : dir*side*64;
    pose(track,at,palm,size,angle,closed,linear);
  }
  function hold(at,p,scale,tilt,who,linear=false) {
    pose(item,at,p,scale,tilt*dir,false,linear);
    for (const track of who) grip(track,at,p,true,1,linear);
  }
  // On rows lift first, travel over the roof, then descend. On columns
  // move along the illustrated side without crossing the text or links.
  function travel(track,from,to,start,stop,holding) {
    for (let i=1;i<28;i++) {
      const u=i/28,t=u*u*(3-2*u),arc=Math.sin(Math.PI*u);
      const at=start+(stop-start)*u;
      const f=vertical?t:Math.max(0,Math.min(1,(t-.16)/.68));
      const h=from.y+(to.y-from.y)*t;
      const x=from.x+(to.x-from.x)*f+(vertical?15*s*arc:0);
      const y=vertical?h:h+(roof+8-h)*Math.min(1,arc*1.64);
      if (holding) hold(at,{x,y},1.19-.15*arc,(track===hand?-1:1)*20*arc,[track],true);
      else grip(track,at,{x,y},false,1,true);
    }
  }
  pose(item,0,b,0,0);
  if (kind==='guard') {
    // Recognition interrupts the reach. The visitor never gets a grip.
    const close=along(B,-40);
    pose(hand,0,a,0,0);
    pose(hand,.135,a,0,0);
    grip(hand,.204,A,false,.91,true);
    travel(hand,A,close,.204,.414,false);
    grip(hand,.414,close,false);
    grip(hand,.531,along(close,-9),false,.9,true);
    travel(hand,along(close,-9),A,.531,.751,false);
    grip(hand,.751,A,false,.8);
    pose(hand,.82,a,0,0);
    pose(answer,0,b,0,0);
    pose(answer,.316,b,0,0);
    hold(.12,B,1.2,2,[]);
    hold(.32,B,1.2,-4,[]);
    for(const [at,d,tilt] of [[.39,0,0],[.47,23,13],[.55,15,5],[.755,18,7],[.86,6,0]]) {
      const p=along(B,d);
      hold(at,p,1.22,tilt,[]);
      pose(answer,at,along(p,-23),1.16,vertical?(dir>0?167:-13):dir*70,true);
    }
    pose(answer,.959,b,0,0);
    pose(item,1,b,0,0);
    return {item,hand,answer};
  }
  pose(item,.045,B,1.12,-5);
  pose(hand,0,a,0,0);
  grip(hand,.055,A,false,.84,true);
  travel(hand,A,B,.055,.161,false);
  grip(hand,.161,B,false);
  hold(.178,B,1.13,-5,[hand]);
  hold(.207,along(B,5),1.19,6,[hand],true);
  travel(hand,along(B,5),A,.207,.339,true);
  hold(.339,A,1.19,4,[hand]);
  // A pair of small, proud lifts. Leave the face of the object readable.
  hold(.38,shift(A,-5,-11),1.37,-10,[hand]);
  hold(.425,A,1.25,4,[hand]);
  hold(.468,shift(A,2,-9),1.35,10,[hand]);
  hold(.513,A,1.26,-4,[hand]);
  hold(.58,A,1.26,-4,[hand]);
  pose(answer,0,b,0,0);
  pose(answer,.51,b,0,0);
  grip(answer,.556,B,false,.92,true);
  travel(answer,B,A,.556,.648,false);
  const both=[hand,answer];
  hold(.648,A,1.26,-4,both);
  hold(.69,along(A,17),1.25,11,both);
  hold(.733,along(A,-7),1.23,-9,both);
  hold(.755,A,1.2,-4,both,true);
  // The empty hand recoils while the owner takes the toy home.
  grip(hand,.78,along(A,-18),false,.96);
  grip(hand,.86,A,false,.62);
  pose(hand,.9,a,0,0);
  travel(answer,A,B,.755,.866,true);
  hold(.866,B,1.23,-7,[answer]);
  hold(.9,shift(B,3,6),1.18,2,[answer]);
  hold(.945,B,1.15,0,[answer]);
  pose(answer,.99,b,0,0);
  pose(item,1,b,0,0);
  return {item,hand,answer};
}

const ease='cubic-bezier(.26,.08,.2,1)';

// The child checking an empty pocket looks around before recognizing
// the new holder. Only that discovery prompts the second reach.
export function borrowLooks({a,b,vertical}, run, lead, peer) {
  const dir=Math.sign(vertical?b.y-a.y:b.x-a.x);
  const toward=vertical ? [0,4*dir] : [5*dir,0];
  const away=toward.map(n=>-n);
  function act(card,beats,look) {
    // The lower child makes room beside its face for an arm from above.
    const space=vertical && (card===lead ? dir<0 : dir>0) ? -36 : 0;
    const eyes=card.querySelector('.card-glance');
    run(eyes,beats.map(([offset,x,y,height])=>({offset,opacity:height?1:0,scale:'1.1 '+(height||.1),
      translate:(x+space)+'px '+y+'px',easing:ease})), 'prop-expression');
    run(eyes.firstElementChild,look.map(([offset,x,y])=>({offset,translate:x+'px '+y+'px',easing:ease})), 'prop-gaze');
  }
  act(lead,[[0,0,0,0],[.046,0,0,1],[.312,0,0,1],[.38,-4,-5,.74],[.42,0,0,1],
    [.468,3,-4,.74],[.52,0,0,1],[.612,0,0,1],[.655,0,-6,1.24],[.752,0,0,.8],
    [.79,0,-3,1.23],[.896,0,0,.86],[.944,-4,4,.62],[.99,0,0,0]],
    [[0,...toward],[.28,...toward],[.34,0,4],[.56,0,4],[.62,...toward],[.89,...toward],[.944,-4,3]]);
  act(peer,[[0,0,0,0],[.289,0,0,0],[.334,0,3,1],[.38,0,6,.78],[.421,-12,2,.91],
    [.467,8,2,.91],[.505,0,-7,1.28],[.564,0,0,1.06],[.717,0,3,.79],[.79,0,-2,1],
    [.88,0,0,.75],[.945,0,0,1],[1,0,0,0]],
    [[0,0,4],[.38,0,4],[.412,-5,1],[.458,5,1],[.497,...away],[.8,...away],[.869,0,4],[.942,0,4],[1,...away]]);
  run(peer.querySelector('.card-face'),[[0,0,0],[.33,0,0],[.38,2,.55],[.44,0,-.5],[.504,-4,-1.7],
    [.56,0,0],[.652,8,1.5],[.69,3,.6],[.735,8,1.7],[.806,-6,-1.5],[.876,0,.2],[1,0,0]]
    .map(([offset,t,r])=>({offset,translate:away[0]*t/5+'px '+away[1]*t/4+'px',rotate:r*dir+'deg',easing:ease})), 'prop-reclaim');
}

// Curve the sleeve around the eyes on the illustration side. On wide rows
// lift it to the rim before crossing the intervening text. The same fixed
// set of commands interpolates between a bent elbow and full extension.
export function sleevePath(home, p, {vertical,roof,size:s}) {
  const x=home.x+36*s,y=home.y+14*s;
  const dx=p.x-x,dy=p.y-y;
  if (vertical) {
    const bend=Math.min(Math.abs(dy)*.3,28*s);
    return 'M'+x+' '+y+' C'+(x+bend)+' '+(y+dy*.3)+' '+(p.x+bend)+' '+(y+dy*.66)+' '+p.x+' '+p.y;
  }
  const t=Math.max(0,Math.min(1,(Math.abs(dx)-56*s)/125));
  const arc=y+(roof+1-y)*t+(1-t)*(dy*.35+12);
  const d=Math.sign(dx), r=Math.min(Math.abs(dx)*.36,48*s)*t;
  return 'M'+x+' '+y+
    ' C'+(x+23*s*t)+' '+(y+dy*.21)+' '+(x+22*s*t)+' '+arc+' '+(x+d*r)+' '+arc+
    ' L'+(p.x-d*r)+' '+arc+
    ' Q'+p.x+' '+arc+' '+p.x+' '+p.y;
}

// The browser interpolates the precomputed paths on the same clock as
// the mitt. Older engines still show both distinct hands and the toy.
export function sleeve(root,plan,home,track,color,run) {
  if (!CSS.supports('d','path("M0 0L1 1")')) return;
  const svg=document.createElementNS('http://www.w3.org/2000/svg','svg');
  svg.classList.add('prop-sleeve');
  const frames=track.map(p=>({offset:p.offset,d:'path("'+sleevePath(home,p,plan)+'")',
    opacity:Math.min(1,p.scale*2),easing:p.linear?'linear':'cubic-bezier(.24,.64,.28,1)'}));
  for(const [ink,width] of [['#192d38',10],[color,5.5]]) {
    const line=document.createElementNS(svg.namespaceURI,'path');
    line.setAttribute('stroke',ink);
    line.setAttribute('stroke-width',width*plan.size);
    svg.append(line);
    run(line,frames,'prop-sleeve');
  }
  root.append(svg);
}
