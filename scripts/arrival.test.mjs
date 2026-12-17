import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { openingSeats, createRhythm } from '../assets/rhythm.mjs';

const home=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('L22: parallel styles, usable controls and one independent world download',()=>{
  assert.equal(home.match(/rel="stylesheet"/g)?.length,2);
  assert.match(home,/page\.min\.css\?v=[0-9a-f]+"[^]*interaction\.min\.css\?v=[0-9a-f]+"/);
  assert.equal(home.match(/rel="modulepreload"/g)?.length,1);
  assert.match(home, /<script [^>]*entry\.min\.js\?v=[0-9a-f]+"[^>]*defer/);
  assert.match(home, /<link [^>]*data-world[^>]*world\.min\.js\?v=[0-9a-f]+"/);
  assert.doesNotMatch(home,/unsafe-inline|unsafe-eval/);
  assert.equal(home.match(/<img [^>]*support\/[^>]*loading="lazy" fetchpriority="low"/g)?.length,2);
  assert.equal(home.match(/class="card-art"[^>]*><img [^>]*fetchpriority="high"/g)?.length,3);
});

test('L22: the published home files match the editable sources and cache keys',()=>{
  execFileSync(process.execPath,['scripts/build-home.mjs','--check'],{
    cwd:new URL('../',import.meta.url),stdio:'pipe'
  });
});

test('a first look uses the front row, or the two visible neighbors on a phone',()=>{
  const seats=[0,1,2,3,4].map(i=>({id:'card'+i,rect:{top:100+270*Math.floor(i/2)}}));
  assert.deepEqual(openingSeats(seats),seats.slice(0,2));
  const column=seats.filter((_,i)=>i%2===0);
  assert.deepEqual(openingSeats(column),column.slice(0,2));
  assert.deepEqual(openingSeats(column.slice(-1)),column.slice(-1));
  assert.deepEqual(openingSeats([]),[]);
  assert.deepEqual(openingSeats([...seats.slice(3),...seats.slice(0,3)]),seats.slice(0,2));
  for (const r of [0,.5,.999]) {
    const rhythm=createRhythm(1000,()=>r);
    assert.ok(rhythm.next>=1200 && rhythm.next<=1450);
    rhythm.rest(2100,['card0']);
    assert.ok(rhythm.next>=6000);
  }
});
