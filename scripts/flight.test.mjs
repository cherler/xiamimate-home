import test from 'node:test';
import assert from 'node:assert/strict';
import { arc, offerPath, offerDuration, transfer } from '../assets/flight.mjs';

test('the paper follows its curve, returns from the exact catch, and never spins across the angle seam', () => {
  const view = { width: 1440, height: 880 };
  const a = { x: 810, y: 144 }, b = { x: 350, y: 140 };
  const first = arc(a, b, view, 'throw');
  const back = arc(first.at(-1), a, view, 'return');
  assert.ok(Math.min(...first.map(f => f.y)) < 110);
  assert.deepEqual(first.at(-1), { ...back[0], offset: 1 });
  assert.equal(back.at(-1).x, a.x);
  assert.equal(back.at(-1).y, a.y);
  const middle = first[Math.floor(first.length / 2)];
  assert.ok(Math.cos(middle.angle) < -.8);
  for (const frames of [first, back]) {
    for (let i=1; i<frames.length; i++) {
      assert.ok(frames[i].offset > frames[i-1].offset);
      assert.ok(Math.abs(frames[i].angle - frames[i-1].angle) < Math.PI);
    }
  }
});

test('on a phone the plane banks sideways. Hearts stay upright, including on the return trip', () => {
  const view = { width: 320, height: 650, mobile: true };
  const a = { x: 218, y: 55 }, b = { x: 220, y: 582 };
  for (const beat of ['throw','return','share','thanks']) {
    const frames = arc(b, a, view, beat);
    assert.ok(Math.max(...frames.map(f => f.x)) > 245);
    for (const f of frames) {
      assert.ok(f.y > 22 && f.y < view.height - 22 && f.x > 22 && f.x < view.width - 22);
      if (['share','thanks'].includes(beat)) assert.ok(Math.abs(f.angle) < .35);
    }
  }
});

test('the first toss clears the category buttons, even with a tilted sender', () => {
  const view = { width: 1440, height: 950, top: 114 };
  const points = arc({ x: 815, y: 149 }, { x: 345, y: 164 }, view, 'throw');
  for (const p of points) assert.ok(p.y - p.scale * 23 >= 102);
});

test('L11: the nose waits for the reply, turns to a volunteer and the launch uses the exact last pose', () => {
  const view = { width: 1440, height: 920, top: 115 };
  const palm = { x: 775, y: 155 }, target = { x: 1250, y: 154 }, other = { x: 305, y: 153 };
  const path = offerPath(palm, target, other, 'decline', view);
  assert.ok(path.filter(p => p.offset < .65).every(p => Math.cos(p.angle) > 0));
  assert.ok(Math.cos(path.at(-1).angle) < -.95);
  assert.ok(path.every(p => p.y - p.scale * 23 >= view.top));
  assert.ok(path.some(p=>p.x>palm.x+70 && p.x<target.x));
  assert.ok(path.at(-1).x<palm.x,'the volunteer receives a new launch from the sender');
  assert.deepEqual({ ...path.at(-1), offset: 0 }, arc(path.at(-1), other, view, 'rescue')[0]);
  const change = offerPath(palm, target, null, 'relent', view);
  assert.ok(Math.cos(change.at(-1).angle) > .95);
  assert.ok(change.some(p => p.y > palm.y + 6));
  const phone = offerPath({ x: 310, y: 120 }, { x: 314, y: 420 }, null, 'accept',
    { width: 320, height: 630, top: 90, mobile: true });
  assert.ok(phone.every(p => p.x <= 290 && p.y > 110));
  assert.ok(Math.sin(phone.at(-1).angle) > .95);
});

test('L18: a plane is visible at its source before a throw, not refolded during a relay',async()=>{
  const {preparePlane}=await import('../assets/flight.mjs');
  const path=arc({x:110,y:180},{x:505,y:195},{width:730,height:620},'throw');
  const launch=preparePlane(path,1200,420);
  assert.ok(launch.some(p=>p.scale>.55 && p.offset*1620<420 && Math.abs(p.x-110)<4));
  assert.equal(launch[0].scale,0);
  assert.deepEqual(launch.at(-1),path.at(-1));
  assert.ok(launch.every((p,i)=>!i || launch[i-1].offset<p.offset));
  const back=arc(path.at(-1),{x:110,y:180},{width:730,height:620},'return');
  assert.deepEqual(preparePlane(back,970,0),back);
});

test('L24: offer across the real seam, wait through the reply, then droop or launch from the extended hand',()=>{
  const view={width:1280,height:860,top:95};
  const seat=(left,top,width=350)=>({left,top,width,height:250,bottom:top+250,right:left+width});
  const top=seat(16,100), lower=seat(16,366), right=seat(386,100);
  const palm=r=>({x:r.right-100,y:r.top+76});
  for(const [a,b] of [[top,lower],[lower,top],[top,right],[right,top]]) {
    const column=a.left===b.left,axis=column?'y':'x';
    const edge=column?358:376;
    const start=palm(a),end=palm(b),dir=Math.sign(end[axis]-start[axis]);
    for(const reply of ['accept','decline','relent']) {
      const path=offerPath(start,end,null,reply,view,a,b);
      assert.ok(path.every((p,i)=>!i || p.offset>path[i-1].offset && Math.abs(p.angle-path[i-1].angle)<Math.PI));
      const wait=path.filter(p=>Math.abs(p[axis]-edge)<=5 && p.scale>=1);
      assert.ok((wait.at(-1).offset-wait[0].offset)*offerDuration(reply)>=800);
      assert.ok(wait.every(p=>(column?Math.sin(p.angle):Math.cos(p.angle))*dir>.85));
      const last=path.at(-1);
      if (reply==='decline') {
        assert.deepEqual([last.x,last.y],[start.x,start.y]);
        assert.ok(Math.sin(last.angle)>.4,'uncaught nose points down');
        assert.ok(path.every(p=>(p[axis]-edge)*dir<=5));
      } else {
        assert.ok((last[axis]-start[axis])*dir>30);
        assert.deepEqual({...last,offset:0},arc(last,end,view,'throw')[0]);
      }
    }
  }
});

test('L25: a withdrawal, a wait and a second offer to the SAME child, in either axis and direction',()=>{
  const view={width:1100,height:800,top:98};
  const card=(left,top)=>({left,top,right:left+320,bottom:top+240,width:320,height:240});
  const here=card(14,98),beside=card(354,98),below=card(14,356);
  const pocket=r=>({x:r.right-72,y:r.top+106});
  for(const [a,b] of [[here,beside],[beside,here],[here,below],[below,here]]) {
    const start=pocket(a),end=pocket(b);
    const path=offerPath(start,end,null,'relent',view,a,b);
    const axis=a.top===b.top?'x':'y';
    const edge=axis==='x'?344:347;
    const fraction=p=>(p[axis]-start[axis])/(edge-start[axis]);
    const away=path.findIndex(p=>p.offset>.42 && fraction(p)<.5);
    assert.ok(away>0,'the plane actually moves back toward its sender');
    const pause=path[away],last=path.at(-1);
    assert.ok(path.some(p=>p.offset>pause.offset && (p.offset-pause.offset)*offerDuration('relent')>=300 &&
      Math.hypot(p.x-pause.x,p.y-pause.y)<4),'sender waits before offering it again');
    assert.ok(Math.abs(last[axis]-edge)<=5,'both parties meet on the same edge');
    assert.ok(last.scale>=1 && (axis==='x'? Math.cos(last.angle):Math.sin(last.angle))*Math.sign(end[axis]-start[axis])>.95);
  }
});

test('L25: the reaching hands carry the second offer, then hold it until a new decision',()=>{
  const view={width:390,height:844,top:106,mobile:true};
  const rim={x:263,y:364,angle:-Math.PI/2,scale:1.12}, b={x:302,y:211}, a={x:303,y:466};
  const leg=(from,to,beat,reply='relent')=>transfer(from,to,view,beat,reply,610);
  const first=leg(rim,b,'throw');
  assert.equal(first.carried,true);
  assert.equal(first.release,0);
  const back=leg(first.path.at(-1),a,'return');
  assert.equal(back.carried,false);
  assert.deepEqual(back.path[0],{...first.path.at(-1),offset:0});
  assert.ok(back.release*back.duration>=500,'look up and aim before leaving the hands');
  for(const motion of [first,back,leg(rim,b,'throw','accept'),leg(rim,b,'rescue','decline')]) {
    const {path,arrival,duration}=motion;
    assert.ok(path.every((p,i)=>!i || (p.offset>path[i-1].offset && Math.abs(p.angle-path[i-1].angle)<=Math.PI)));
    assert.ok((1-arrival)*duration>=600);
    assert.ok(path.filter(p=>p.offset>=arrival).every(p=>p.scale>=.95 && Math.hypot(p.x-path.at(-1).x,p.y-path.at(-1).y)<25));
    assert.equal(path.at(-1).offset,1);
  }
});

test('L25: the lower child pulls the plane around the outside of its eyes on a 320 px screen',()=>{
  const view={width:320,height:844,top:106,mobile:true};
  const rim={x:189,y:364,angle:Math.PI/2,scale:1.12};
  const {path}=transfer(rim,{x:237,y:468},view,'throw','relent',600);
  const near=path.filter(p=>p.y>=385 && p.y<=412);
  assert.ok(near.length && near.every(p=>p.x+42<230));
});

test('L25: turn to the next receiver, never back to the first by default',()=>{
  const view={width:1440,height:950,top:114};
  const p={x:855,y:216,angle:Math.PI-.22,scale:1.08};
  for(const target of [{x:389,y:217},{x:1321,y:221}]) {
    const {path,release}=transfer(p,target,view,'pass','accept',680);
    const out=path.find(f=>f.offset===release);
    assert.ok(Math.cos(out.angle)*(target.x-p.x)>0);
    assert.ok(path.every(f=>f.y-f.scale*22>=view.top-12));
    assert.ok(Math.abs(path.at(-1).x-target.x)<10);
  }
});
