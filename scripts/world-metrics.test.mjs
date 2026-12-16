import test from 'node:test';
import assert from 'node:assert/strict';
import {summarize} from './world-metrics.mjs';

test('L21: a transfer is one incident, including its brief handoff gap',()=>{
  const rows=['slip','slip','','guard','','','','slip','slip','','','','windup'].map((key,i)=>({
    at:i*100,who:'cards',key,blocked:i===5?1:0,links:3,overlap:i===7,
  }));
  const total=summarize(rows,2);
  assert.equal(total.count,3);
  assert.equal(total.repeats,1);
  assert.equal(total.adjacent,2);
  assert.equal(total.longest,300);
  assert.equal(total.firstMs,0);
  assert.equal(total.links,39);
  assert.equal(total.overlap,1);
  assert.equal(total.blocked,1);
  assert.equal(summarize(rows,.5).count,1);
});

test('L21: silence and an unobserved stall are different',()=>{
  const quiet=summarize(Array.from({length:10},(_,i)=>({at:i*100,key:'',links:2,blocked:0,overlap:false})),1);
  assert.equal(quiet.firstMs,null);
  assert.equal(quiet.quietPct,100);
  assert.equal(quiet.longest,1000);
  assert.equal(quiet.largestGap,100);
  const gap=summarize([{at:0,key:'a',links:0,blocked:0,overlap:false},{at:2200,key:'a',links:0,blocked:0,overlap:false}],3);
  assert.equal(gap.largestGap,2200);
});
