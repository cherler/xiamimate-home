// Keep navigation usable while the optional world is in flight.
import './home.js';
import './site.js';
import './support.js';
import { createRhythm } from './rhythm.mjs';
import { duringLoad } from './arrival.mjs';

const url=document.querySelector('link[data-world]')?.href;
const gallery=document.querySelector('.application-gallery');
const motion=matchMedia('(prefers-reduced-motion: no-preference)');
const covers=document.querySelectorAll('.card-art img[fetchpriority="high"]');
const illustrated=Promise.allSettled([...covers].map(async img=>{
  if (img.complete) return;
  const start=performance.now();
  await img.decode();
  if (motion.matches && img.animate && performance.now()-start>180) {
    img.animate([{opacity:0},{opacity:1}],{duration:180,easing:'ease-out'});
  }
}));

// Warm both codes after the first covers, or immediately on intent. Native
// lazy images also work with the CSS-only dialog when scripts are disabled.
const coffee=document.querySelector('[data-support-open]');
function warmCodes(urgent) {
  for (const img of document.querySelectorAll('.support-code img[loading="lazy"]')) {
    if (urgent) img.fetchPriority='high';
    img.loading='eager';
  }
}
if (coffee) {
  for (const name of ['pointerenter','focus','click']) coffee.addEventListener(name,warmCodes,{once:true});
  if (location.hash==='#support') warmCodes(true);
  else illustrated.then(()=>warmCodes());
}
const control=document.querySelector('.scene-control');
if (url && gallery && control && window.IntersectionObserver && Element.prototype.animate &&
    CSS.supports('rotate','1deg') && CSS.supports('translate','1px')) {
  async function enter() {
    if (!motion.matches) return;
    motion.removeEventListener('change',enter);
    const rhythm=createRhythm(performance.now());
    const arrival=duringLoad(gallery,control,motion,rhythm);
    let world;
    try { world=await import(url); }
    catch {
      arrival.stop();
      control.hidden=true;
      return;
    }
    world.startDirector(gallery,control,rhythm,arrival.handoff());
  }
  motion.addEventListener('change',enter);
  enter();
}
