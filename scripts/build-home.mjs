// Pages publishes the checked-in files. Verifying them needs only Node.
// Rebuild with a pinned esbuild CLI, either installed or supplied by npm.
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const version='0.28.2';
const check=process.argv.includes('--check');
const dir=new URL('../assets/', import.meta.url);
const page=new URL('../index.html', import.meta.url);
const read=url=>readFileSync(url,'utf8').replaceAll('\r\n','\n');
const hash=value=>createHash('sha256').update(value).digest('hex').slice(0,16);
const binary=process.env.ESBUILD_BINARY_PATH;
function build(args,input) {
  return execFileSync(binary || 'npx',binary?args:['--yes','esbuild@'+version,...args],{
    input,cwd:fileURLToPath(dir),encoding:'utf8'
  });
}

// Two small parallel transfers preserve the cascade and cut time to paint
// on slow links compared to a single blocking stylesheet.
const styles={
  'page.min.css':['site.css','home.css'],
  'interaction.min.css':['card-previews.css','support.css'],
};
const source=readdirSync(dir).filter(name=>!name.endsWith('.min.js') && /\.m?js$/.test(name)).sort();
const inputs=[...Object.values(styles).flat(),...source];
const stamp=hash([read(new URL(import.meta.url)), ...inputs.map(name=>name+'\n'+read(new URL(name,dir)))].join('\n'));
const files=[...Object.keys(styles),'entry.min.js','world.min.js'];
let html=read(page);
function revision(pattern,value) {
  if (!pattern.test(html)) throw new Error('Missing home asset reference '+pattern);
  html=html.replace(pattern,'$1'+value);
}
revision(/(<!-- home sources: )[a-f0-9]+/,stamp);
if (!check && build(['--version']).trim()!==version) throw new Error('Use esbuild '+version);
const flags=['--minify','--charset=utf8','--target=es2022'];
for (const name of files) {
  const url=new URL(name,dir);
  if (!check) {
    const data=styles[name]
      ? build(['--minify-whitespace','--loader=css'],styles[name].map(s=>read(new URL(s,dir))).join('\n'))
      : build([...flags,'--bundle',...(name==='entry.min.js'
        ? ['--format=iife','entry.mjs'] : ['--format=esm','card-scenes.js'])]);
    writeFileSync(url,data);
  }
  revision(new RegExp('(\\./assets/'+name.replaceAll('.','\\.')+'\\?v=)[a-f0-9]+'),hash(read(url)));
}
if (html!==read(page)) {
  if (check) throw new Error('Stale homepage files. Run node scripts/build-home.mjs');
  writeFileSync(page,html);
}
