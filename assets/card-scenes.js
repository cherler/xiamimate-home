/* Short, prewritten exchanges. Only visible neighbors are cast in a scene. */
(() => {
  const gallery = document.querySelector('.application-gallery');
  const control = document.querySelector('.scene-control');
  if (!gallery || !control || !window.IntersectionObserver || !Element.prototype.animate
    || !CSS.supports('rotate', '1deg') || !CSS.supports('translate', '1px')) return;

  const idleDelay = 4200;
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const hover = matchMedia('(hover: hover)');
  const menu = document.querySelector('.module-menu');
  const cards = [...gallery.querySelectorAll('.app-card')];
  let enabled = true;
  let inView = false;
  let windowActive = document.hasFocus();
  let held = false;
  let lastInput = performance.now();
  let timer = 0;
  let animations = [];
  let turn = 0;

  // Reach is measured towards the neighbor. Negative lift raises the card.
  const straight = { reach: 0, lift: 0, lean: 0 };
  const roles = {
    peek: [
      { offset: .16, reach: -1, lean: -.45 },
      { offset: .41, reach: 8, lift: -3, lean: 2.1 },
      { offset: .58, reach: 8, lift: -3, lean: 2.1 },
      { offset: .77, reach: -1, lift: -1, lean: -.65 },
    ],
    notice: [
      { offset: .36, ...straight },
      { offset: .52, reach: 4, lift: -2, lean: 1.15 },
      { offset: .74, reach: -2, lift: -1, lean: -.95 },
    ],
    elbow: [
      { offset: .20, reach: -2, lean: -.65 },
      { offset: .39, reach: 6, lean: 1.45 },
      { offset: .61, reach: 6, lean: 1.45 },
      { offset: .83, reach: 1, lean: -.25 },
    ],
    sidestep: [
      { offset: .28, ...straight },
      { offset: .43, reach: 4, lift: -3, lean: .95 },
      { offset: .52, reach: 5, lean: -.65 },
      { offset: .66, reach: 9, lift: -2, lean: .85 },
      { offset: .78, reach: 9, lean: .3 },
    ],
    slouch: [
      { offset: .30, reach: 2, lift: 1, lean: 1.45 },
      { offset: .56, reach: 3, lift: 2, lean: 1.9 },
      { offset: .69, reach: 3, lift: 2, lean: 1.9 },
      { offset: .81, reach: -1, lift: -2, lean: -.6 },
    ],
  };
  const scenes = [
    { lead: 'peek', neighbor: 'notice', duration: 2100, rest: 9000 },
    { lead: 'elbow', neighbor: 'sidestep', duration: 2250, rest: 11000 },
    { lead: 'slouch', duration: 2400, rest: 8000 },
  ];

  function animateRole(actor, role, direction, vertical, duration) {
    const { card, rect } = actor;
    const tilt = Math.min(1, 480 / rect.width) * (vertical ? .65 : 1);
    const poses = [{ offset: 0, ...straight }, ...roles[role], { offset: 1, ...straight }];
    const frames = poses.map(({ offset, reach = 0, lift = 0, lean = 0 }) => {
      const x = vertical ? lift * .5 : direction * reach;
      const y = vertical ? direction * reach * .72 : lift;
      return {
        offset,
        translate: `${x}px ${y}px`,
        rotate: `${direction * lean * tilt}deg`,
        transformOrigin: '50% 76%',
        easing: 'cubic-bezier(.38, 0, .24, 1)',
      };
    });
    animations.push(card.querySelector('.card-face').animate(frames, { duration, id: 'lineup-' + role }));
    if (role === 'notice') {
      // The neighbor shows what it does when the curious card leans in.
      const badge = card.querySelector('.card-type');
      animations.push(badge.animate([
        { offset: 0, '--preview': '0' },
        { offset: .32, '--preview': '0' },
        { offset: .34, '--preview': '1' },
        { offset: .85, '--preview': '1' },
        { offset: 1, '--preview': '0' },
      ], { duration, id: 'neighbor-feature' }));
    }
  }

  function visibleActors() {
    return cards.filter(card => !card.hidden && !card.contains(document.activeElement)
      && !(hover.matches && card.matches(':hover'))).map(card => ({
        card, rect: card.getBoundingClientRect(),
      })).filter(({ rect }) => {
        const height = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0);
        const width = Math.min(rect.right, innerWidth) - Math.max(rect.left, 0);
        return height >= rect.height * .7 && width >= rect.width * .9;
      });
  }

  function neighbors(actors) {
    const across = [], down = [];
    const gap = parseFloat(getComputedStyle(gallery).gap) + 2;
    actors.forEach((first, index) => {
      for (const second of actors.slice(index + 1)) {
        const a = first.rect, b = second.rect;
        if (Math.abs(a.top - b.top) < 2 && b.left >= a.right - 1 && b.left - a.right <= gap) {
          across.push({ first, second, vertical: false });
        } else if (Math.abs(a.left - b.left) < 2 && Math.abs(a.width - b.width) < 2
          && b.top >= a.bottom - 1 && b.top - a.bottom <= gap) {
          down.push({ first, second, vertical: true });
        }
      }
    });
    return across.length ? across : down;
  }

  function available() {
    return enabled && motion.matches && inView && windowActive && !document.hidden && !held
      && !menu?.open && !gallery.closest('[inert]') && !gallery.querySelector('a:focus-visible');
  }

  function stop() {
    clearTimeout(timer);
    timer = 0;
    for (const animation of animations) animation.cancel();
    animations = [];
  }

  function play() {
    timer = 0;
    if (!available()) return;
    const remaining = idleDelay - (performance.now() - lastInput);
    if (remaining > 0) {
      timer = setTimeout(play, remaining);
      return;
    }
    const actors = visibleActors();
    if (!actors.length) return;

    const scene = scenes[turn % scenes.length];
    const pairs = scene.neighbor ? neighbors(actors) : [];
    const direction = turn % 2 === 0 ? 1 : -1;
    animations = [];
    if (pairs.length) {
      const { first, second, vertical } = pairs[turn % pairs.length];
      const [lead, partner] = direction === 1 ? [first, second] : [second, first];
      animateRole(lead, scene.lead, direction, vertical, scene.duration);
      animateRole(partner, scene.neighbor, direction, vertical, scene.duration);
    } else {
      animateRole(actors[turn % actors.length], 'slouch', direction, false, scene.duration);
    }
    turn++;
    timer = setTimeout(play, scene.duration + scene.rest);
  }

  function activity() {
    lastInput = performance.now();
    if (animations.length) stop();
    if (!timer && available()) timer = setTimeout(play, idleDelay);
  }

  function refresh() {
    stop();
    control.hidden = !motion.matches;
    activity();
  }

  control.addEventListener('click', () => {
    enabled = !enabled;
    control.setAttribute('aria-pressed', String(enabled));
    control.title = enabled ? '暂停卡片小动作' : '开启卡片小动作';
    refresh();
  });
  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    refresh();
  }).observe(gallery);
  motion.addEventListener('change', refresh);
  menu?.addEventListener('toggle', refresh);
  document.addEventListener('visibilitychange', refresh);
  document.addEventListener('focusin', activity);
  document.addEventListener('keydown', activity);
  document.addEventListener('scroll', activity, { capture: true, passive: true });
  window.addEventListener('resize', activity);
  window.addEventListener('pointermove', activity, { passive: true });
  window.addEventListener('pointerdown', event => {
    if (event.isPrimary) { held = true; refresh(); }
  }, { passive: true });
  const release = event => {
    if (event.isPrimary) { held = false; activity(); }
  };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  const leave = () => { windowActive = false; held = false; stop(); };
  window.addEventListener('blur', leave);
  window.addEventListener('pagehide', leave);
  window.addEventListener('focus', () => { windowActive = true; refresh(); });
  window.addEventListener('pageshow', () => { windowActive = document.hasFocus(); refresh(); });
  refresh();
})();
