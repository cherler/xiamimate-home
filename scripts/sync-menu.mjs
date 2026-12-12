// Keep the two static menus usable even with scripts disabled. Card order,
// titles, subtitles and links all come from the gallery, like the AI roster.
import { readFileSync, writeFileSync } from 'node:fs';
import { cardIds } from '../director/roster.mjs';

const read = url => readFileSync(url, 'utf8');
const home = read(new URL('../index.html', import.meta.url));
const cards = [...home.matchAll(/<article\b[^>]*\bdata-key="([^"]+)"[^>]*>([\s\S]*?)<\/article>/g)];
if (cards.length !== cardIds.length) throw new Error('Unexpected gallery markup');

for (const [path, base] of [['index.html', './'], ['about/index.html', '../']]) {
  const url = new URL('../' + path, import.meta.url);
  const html = read(url);
  const menu = cards.map(([,id,body], i) => {
    const name = body.match(/class="card-title"[^>]*>([^<]+)/)?.[1];
    const type = body.match(/class="feature-category">([^<]+)/)?.[1];
    const link = body.match(/class="card-primary" href="([^"]+)"/)?.[1];
    if (cardIds[i] !== id || !name || !type || !link?.match(/^(?:\.\/|https:\/\/)/)) throw new Error('Invalid card ' + id);
    return '        <a class="sw-item" href="' + link.replace(/^\.\//, base) + '">' + name + '<small>' + type + '</small></a>';
  });
  const nav = [
    '<nav class="sw-menu" aria-label="应用导航"><div class="sw-sec">切换到</div>',
    ...menu,
    '        <div class="sw-foot"><a href="' + base + '#works">全部作品</a><a href="' + base + 'about/">关于</a></div>',
    '      </nav>',
  ].join('\n');
  const pattern = /<nav class="sw-menu"[\s\S]*?<\/nav>/;
  if (!pattern.test(html)) throw new Error('Menu missing in ' + path);
  const updated = html.replace(pattern, () => nav);
  if (updated === html) continue;
  if (process.argv.includes('--check')) throw new Error('Run node scripts/sync-menu.mjs to update ' + path);
  writeFileSync(url, updated);
}
