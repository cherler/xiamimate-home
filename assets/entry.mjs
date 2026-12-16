// Keep navigation usable while the optional world is in flight.
import './home.js';
import './site.js';
import './support.js';

const url=document.querySelector('link[data-world]')?.href;
const gallery=document.querySelector('.application-gallery');
const control=document.querySelector('.scene-control');
const motion=matchMedia('(prefers-reduced-motion: no-preference)');
if (url && gallery && control && window.IntersectionObserver && Element.prototype.animate &&
    CSS.supports('rotate','1deg') && CSS.supports('translate','1px')) {
  function enter() {
    if (!motion.matches) return;
    motion.removeEventListener('change',enter);
    import(url).then(mod=>mod.startDirector(gallery,control),()=>{ control.hidden=true; });
  }
  motion.addEventListener('change',enter);
  enter();
}
