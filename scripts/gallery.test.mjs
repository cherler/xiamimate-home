import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { cardIds, readStage } from '../director/roster.mjs';

const read = path => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const home = read('index.html'), about = read('about/index.html');
const cards = [...home.matchAll(/<article\b([^>]*\bdata-key="([^"]+)"[^>]*)>([\s\S]*?)<\/article>/g)]
  .map(([,attrs,id,body]) => ({
    id, body, featured: /\bdata-featured\b/.test(attrs),
    category: attrs.match(/data-category="([^"]+)"/)[1],
    title: body.match(/class="card-title"[^>]*>([^<]+)/)[1],
    href: body.match(/class="card-primary" href="([^"]+)"/)[1],
  }));
const selected = ['runner','cards','chess','guard','chaoshengli','games','atlas','cslab','crossborder'];

test('L13: the ordered gallery is the only roster, including unfeatured works', () => {
  assert.deepEqual(cards.filter(c => c.featured).map(c => c.id), selected);
  assert.deepEqual(cards.filter(c => !c.featured).map(c => c.id).sort(), ['astrolabe','model-lab','putian-voice']);
  assert.equal(new Set(cards.filter(c => c.featured).map(c => c.category)).size, 4);
  const lab = cards.find(c => c.id === 'model-lab');
  assert.equal(lab.category,'research');
  assert.equal(lab.href,'https://cherler.github.io/xiamimate-model-lab/');
  assert.deepEqual(cards.filter(c => /fetchpriority="high"/.test(c.body)).map(c => c.id), selected.slice(0,3));
  assert.deepEqual(cards.map(c => c.id), cardIds);
  assert.deepEqual(['games','tools','research','learning'].map(k => cards.filter(c => c.category === k).length), [6,2,3,1]);
  assert.ok(readStage({axis:'row', cast:selected.slice(0,3), recent:[]}));
  assert.ok(readStage({axis:'column', cast:selected.slice(0,2), recent:[]}));
  assert.doesNotMatch(home, /持续更新|已完成|暂停更新|停止维护|data-status=/);
});

test('L13: all games launch directly with no private repo links or game bundles on the gallery', () => {
  for (const [id,name] of Object.entries({runner:'一路疾行',chess:'星弈旅团',cards:'星契对决',chaoshengli:'潮生里'})) {
    const card = cards.find(c => c.id === id);
    assert.equal(card?.href, './' + id + '/');
    assert.equal(card.title, name);
    assert.ok(existsSync(new URL('../' + id + '/index.html', import.meta.url)));
    assert.doesNotMatch(card.body, /card-source|github\.com\//);
    assert.doesNotMatch(home, new RegExp('<(?:link|script|iframe) [^>]*[./]' + id + '/'));
  }
  assert.match(cards.find(c => c.id === 'chess').body, /href="\.\/cards\/">星契对决/);
  assert.match(home, /href="\.\/chess\/#roles"/);
  assert.match(home, /href="\.\/guard\/#survey"/);
  assert.doesNotMatch(home+about, /cherler\.github\.io\/chaoshengli\//);
});

test('L13: home and about offer the same complete menu and a direct link to all works', () => {
  assert.deepEqual(['cslab','model-lab','crossborder'].map(id => cards.find(c => c.id === id).title),
    ['虾米CS课堂', '虾米模型工坊', '虾米跨境']);
  assert.equal(cards.find(c => c.id === 'crossborder').href, 'https://cherler.github.io/xiamimate-crossborder/');
  assert.doesNotMatch(home+about, /跨境经营[：<]/);
  const root = 'https://xiamimate.com/';
  for (const [page, path] of [[home,''], [about,'about/']]) {
    const menu = page.match(/<nav class="sw-menu"[\s\S]*?<\/nav>/)[0];
    const entries = [...menu.matchAll(/class="sw-item" href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/g)]
      .map(([,href,title]) => [new URL(href,root+path).href,title.split('<small>')[0].replace(/<[^>]+>/g,'').trim()]);
    assert.deepEqual(entries,cards.map(c => [new URL(c.href,root).href,c.title]));
    assert.match(menu, /href="\.\.?\/#works">全部作品/);
  }
});
