import { beginHint } from './anticipation.mjs';
import { habit } from './motives.mjs';
import { openingSeats } from './rhythm.mjs';

// One opening deadline shared with the director. Only a late download
// needs a solo. No second scheduler, network work or borrowed items here.
export function duringLoad(gallery, control, motion, rhythm) {
  const listeners=new AbortController();
  const {signal}=listeners;
  const hover=matchMedia('(hover: hover)');
  let opening, part, done, handedOff=false;
  const end=new Promise(resolve=>{done=resolve;});
  const timer=setTimeout(glimpse,Math.max(0,rhythm.next-performance.now()));
  control.hidden=false;

  function glimpse() {
    if (!motion.matches || document.hidden || !document.hasFocus() || gallery.closest('[inert]') ||
        document.querySelector('.module-menu[open]') || gallery.querySelector('a:focus-visible')) return finish();
    const actors=[...gallery.querySelectorAll('.app-card:not([hidden])')]
      .filter(card=>!card.contains(document.activeElement) && !(hover.matches && card.matches(':hover')))
      .map(card=>({card,id:card.dataset.key,rect:card.getBoundingClientRect()}))
      .filter(({rect:r})=>r.top>=0 && r.bottom<=innerHeight && r.left>=-1 && r.right<=innerWidth+1);
    const seats=openingSeats(actors);
    if (!seats.length) return finish();
    const source=seats[Math.floor(Math.random()*seats.length)];
    const cue=habit(source);
    const ms=(['ponder','slip','steam'].includes(cue)?760:560)+Math.random()*270;
    opening={id:source.id,cue,finished:end};
    part=beginHint({source,cue,ms});
    Object.assign(gallery.dataset,{starter:source.id,cue,motive:'practice'});
    part.clock.onfinish=()=>{
      if (part) part.finish('alone',opening.onTuck?.(source)).onfinish=finish;
    };
  }

  function finish() {
    clearTimeout(timer);
    if (part) {
      part.stop();
      part=null;
      for(const key of ['starter','cue','motive']) delete gallery.dataset[key];
      opening.at=performance.now();
      rhythm.rest(opening.at,[opening.id]);
    }
    done();
    if (handedOff) listeners.abort();
  }

  function interrupt() {
    if (part) opening.interrupted=true;
    finish();
    rhythm.hush(performance.now());
  }
  control.addEventListener('click',()=>{
    interrupt();
    if (handedOff) return;
    const enabled=control.getAttribute('aria-pressed')!=='true';
    control.setAttribute('aria-pressed',String(enabled));
    control.title=enabled?'暂停卡片小动作':'开启卡片小动作';
  },{signal});
  motion.addEventListener('change',interrupt,{signal});
  gallery.addEventListener('gallerychange',interrupt,{signal});
  for (const event of ['pointerdown','keydown','focusin','scroll','visibilitychange']) {
    document.addEventListener(event,interrupt,{capture:true,passive:true,signal});
  }
  for (const event of ['pagehide','blur']) window.addEventListener(event,interrupt,{signal});
  // Mobile browsers emit a resize when they first apply the viewport meta.
  // No geometry has been read before the first cue.
  window.addEventListener('resize',()=>{if(part) interrupt();},{signal});
  gallery.addEventListener('pointerover',e=>{
    if (part && e.pointerType!=='touch' && part.involves(e.target.closest('.app-card'))) interrupt();
  },{signal});

  return {
    handoff() {
      clearTimeout(timer);
      handedOff=true;
      if (!part) listeners.abort();
      return opening;
    },
    async solo() {
      await end;
      listeners.abort();
      control.hidden=true;
    },
  };
}
