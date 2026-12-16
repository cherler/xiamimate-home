import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const home=readFileSync(new URL('../index.html',import.meta.url),'utf8');
test('L22: one stylesheet, usable controls and one independent world download',()=>{
  assert.equal(home.match(/rel="stylesheet"/g)?.length,1);
  assert.equal(home.match(/rel="modulepreload"/g)?.length,1);
  assert.match(home, /<script [^>]*entry\.min\.js\?v=[0-9a-f]+"[^>]*defer/);
  assert.match(home, /<link [^>]*data-world[^>]*world\.min\.js\?v=[0-9a-f]+"/);
  assert.doesNotMatch(home,/unsafe-inline|unsafe-eval/);
  assert.equal(home.match(/rel="preload" as="image"[^>]*support\/[^>]*fetchpriority="low"/g)?.length,2);
});

test('L22: the published home files match the editable sources and cache keys',()=>{
  execFileSync(process.execPath,['scripts/build-home.mjs','--check'],{
    cwd:new URL('../',import.meta.url),stdio:'pipe'
  });
});
