// Keep navigation usable while the optional world is in flight.
import './home.js';
import './site.js';
import './support.js';
import { createRhythm } from './rhythm.mjs';
import { duringLoad } from './arrival.mjs';

const url=document.querySelector('link[data-world]')?.href;
const gallery=document.querySelector('.application-gallery');
const control=document.querySelector('.scene-control');
const motion=matchMedia('(prefers-reduced-motion: no-preference)');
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
