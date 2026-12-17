import test from 'node:test';
import assert from 'node:assert/strict';
import { arc, offerPath, offerDuration } from '../assets/flight.mjs';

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
