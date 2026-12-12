import { readScore } from './card-score.mjs?v=minimax-1';

const endpoint = 'https://api.xiamimate.com/api/home/cards/plan';
const gallery = document.querySelector('.application-gallery');
const control = document.querySelector('.scene-control');
if (gallery && control && window.IntersectionObserver && Element.prototype.animate
  && CSS.supports('rotate', '1deg') && CSS.supports('translate', '1px')) startDirector();

function startDirector() {
  const cards = [...gallery.querySelectorAll('.app-card')];
  const motion = matchMedia('(prefers-reduced-motion: no-preference)');
  const hover = matchMedia('(hover: hover)');
  const menu = document.querySelector('.module-menu');
  const idleDelay = 4200, prepareDelay = 900;
  const lastTurn = new Map(), recent = [], cooldowns = new Map();
  let enabled = true, inView = false, focused = document.hasFocus(), held = false;
  let lastInput = performance.now(), nextScene = 0, nextRequest = 0, turn = 0, timer = 0;
  let request = null, queue = [], animations = [], speech = null;

  function status(state, model = '') {
    control.dataset.director = state;
    const labels = { waiting: '等待 MiniMax 编排', composing: 'MiniMax 正在编排', generated: 'MiniMax 新编排',
      shared: 'MiniMax 本轮编排', cached: 'MiniMax 缓存编排', reused: 'MiniMax 已有编排', unavailable: '编排暂不可用，稍后重试' };
    control.title = enabled ? '暂停卡片小动作 · ' + labels[state] + (model ? ' · ' + model : '') : '开启卡片小动作';
  }

  function available() {
    return enabled && motion.matches && inView && focused && !document.hidden && !held
      && !menu?.open && !gallery.closest('[inert]') && !gallery.querySelector('a:focus-visible');
  }

  function actorsOnScreen() {
    return cards.filter(card => !card.hidden && !card.contains(document.activeElement)
      && !(hover.matches && card.matches(':hover'))).map(card => ({
        card, id: card.dataset.key, rect: card.getBoundingClientRect(),
      })).filter(({ rect }) => Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0) >= rect.height * .7
        && Math.min(rect.right, innerWidth) - Math.max(rect.left, 0) >= rect.width * .9);
  }

  // The same adjacency check is used when requesting a plan and again just before playback.
  function adjacent(a, b, axis, gap) {
    const row = axis === 'row';
    if (row ? Math.abs(a.top - b.top) > 2 : (Math.abs(a.left - b.left) > 2 || Math.abs(a.width - b.width) > 2)) return false;
    const distance = row ? Math.max(a.left, b.left) - Math.min(a.right, b.right) : Math.max(a.top, b.top) - Math.min(a.bottom, b.bottom);
    return distance >= -1 && distance <= gap + 2;
  }

  function chooseCast(actors, gap) {
    const anchor = actors.reduce((a, b) => (lastTurn.get(a.id) || 0) <= (lastTurn.get(b.id) || 0) ? a : b);
    for (const axis of ['row', 'column']) {
      const group = [anchor];
      for (let i = 0; i < group.length && group.length < 3; i++) {
        for (const other of actors) {
          if (group.length === 3) break;
          if (!group.includes(other) && adjacent(group[i].rect, other.rect, axis, gap)) group.push(other);
        }
      }
      if (group.length > 1) return { axis, cast: actors.filter(actor => group.includes(actor)).map(a => a.id) };
    }
    const singleColumn = getComputedStyle(gallery).gridTemplateColumns.split(' ').length === 1;
    return { axis: singleColumn ? 'column' : 'row', cast: [anchor.id] };
  }

  function finishPerformance() {
    for (const animation of animations) animation.cancel();
    animations = [];
    if (speech) {
      speech.parentElement?.classList.remove('is-speaking');
      speech.remove();
      speech = null;
    }
  }

  function perform(entry, lead, partner, gap) {
    const s = entry.scene, vertical = entry.axis === 'column';
    const neutral = [0, 0, 0, 0, 0, 0];
    const beats = [[0, ...neutral], ...s.beats, [100, ...neutral]];
    const dir = partner && (vertical ? partner.rect.top < lead.rect.top : partner.rect.left < lead.rect.left) ? -1 : 1;
    const actors = partner ? [lead, partner] : [lead];
    actors.forEach(({ card, rect }, index) => {
      const start = 1 + 3 * index;
      const frames = beats.map(beat => {
        const reach = beat[start] * 3.5 * dir, lift = beat[start + 1] * 1.8;
        const x = vertical ? lift * .55 : reach, y = vertical ? reach * .72 : lift;
        const tilt = beat[start + 2] * dir * .95 * Math.min(1, 480 / rect.width);
        // Share the gutter between actors even when the model has them lean towards each other.
        const edge = Math.abs(tilt) * Math.PI / 180 * (vertical ? rect.width * .5 : rect.height * .76);
        const closing = (vertical ? y : x) * dir * (index ? -1 : 1);
        const scale = partner ? Math.min(1, (gap - 3) / (2 * Math.max(1, edge + Math.max(0, closing)))) : 1;
        return { offset: beat[0] / 100, translate: (x * scale) + 'px ' + (y * scale) + 'px',
          rotate: (tilt * scale) + 'deg', transformOrigin: '50% 76%', easing: 'cubic-bezier(.38,0,.24,1)' };
      });
      animations.push(card.querySelector('.card-face').animate(frames, { duration: s.ms, id: 'minimax-' + card.dataset.key }));
      const energy = beat => Math.abs(beat[start]) + Math.abs(beat[start + 1]) + Math.abs(beat[start + 2]);
      const peak = s.beats.reduce((a, b) => energy(a) >= energy(b) ? a : b)[0] / 100;
      animations.push(card.querySelector('.card-type').animate([
        { offset: 0, '--preview': '0' }, { offset: Math.max(0, peak - .18), '--preview': '0' },
        { offset: peak, '--preview': '1' }, { offset: Math.min(1, peak + .22), '--preview': '1' }, { offset: 1, '--preview': '0' },
      ], { duration: s.ms }));
    });
    if (s.line) {
      const label = lead.card.querySelector('.feature-label');
      speech = document.createElement('span');
      speech.className = 'scene-line';
      speech.setAttribute('aria-hidden', 'true');
      speech.textContent = s.line;
      label.append(speech);
      label.classList.add('is-speaking');
    }
    animations[0].onfinish = finishPerformance;
    lastTurn.set(s.lead, ++turn);
    recent.push({ plan: entry.id, lead: s.lead, partner: s.partner });
    if (recent.length > 27) recent.shift();
    control.dataset.plan = entry.id;
    status(entry.delivery, entry.model);
    nextScene = performance.now() + s.ms + s.rest * 1000;
  }

  function wake(delay) {
    clearTimeout(timer);
    timer = setTimeout(tick, Math.max(0, delay));
  }

  async function fetchPlan(stage, key) {
    const ticket = new AbortController();
    request = ticket;
    const timeout = setTimeout(() => ticket.abort(), 27000);
    status('composing');
    try {
      const memory = recent.filter(s => stage.cast.includes(s.lead) || stage.cast.includes(s.partner))
        .slice(-5).map(({ plan, lead }) => ({ plan, lead }));
      const res = await fetch(endpoint, { method: 'POST', credentials: 'omit', referrerPolicy: 'no-referrer',
        headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...stage, recent: memory }), signal: ticket.signal });
      if (request !== ticket) return;
      if (!res.ok) {
        cooldowns.set(key, performance.now() + Math.max(30, Math.min(300, Number(res.headers.get('Retry-After')) || 30)) * 1000);
        throw new Error('director_unavailable');
      }
      const data = await res.json();
      if (request !== ticket) return;
      const scenes = readScore(data, stage.cast);
      if (!scenes || !/^[a-f0-9]{12}$/.test(data.id) || data.model !== 'MiniMax-M3.1-Flash'
        || !['generated', 'cached', 'shared', 'reused'].includes(data.delivery)) throw new Error('invalid_plan');
      queue = scenes.map(scene => ({ scene, axis: stage.axis, id: data.id, model: data.model, delivery: data.delivery }));
      cooldowns.set(key, performance.now() + 25000);
      status(data.delivery, data.model);
    } catch {
      if (request === ticket) {
        nextRequest = Math.max(nextRequest, performance.now() + 30000);
        status('unavailable');
      }
    } finally {
      clearTimeout(timeout);
      if (request === ticket) {
        request = null;
        if (available()) wake(0);
      }
    }
  }

  function tick() {
    timer = 0;
    if (!available() || request) return;
    const now = performance.now(), quiet = now - lastInput;
    if (quiet < prepareDelay) { wake(prepareDelay - quiet); return; }
    const actors = actorsOnScreen();
    if (!actors.length) return;
    const gap = parseFloat(getComputedStyle(gallery).gap);
    while (queue.length) {
      const entry = queue[0], s = entry.scene;
      const lead = actors.find(a => a.id === s.lead), partner = actors.find(a => a.id === s.partner);
      if (!lead || (s.partner && (!partner || !adjacent(lead.rect, partner.rect, entry.axis, gap)))) {
        queue.shift();
        continue;
      }
      const wait = Math.max(idleDelay - quiet, nextScene - now);
      if (wait > 0) { wake(wait); return; }
      queue.shift();
      perform(entry, lead, partner, gap);
      wake(nextScene - now);
      return;
    }
    const stage = chooseCast(actors, gap), key = stage.axis + '/' + stage.cast.join(',');
    const wait = Math.max(nextRequest, cooldowns.get(key) || 0) - now;
    if (wait > 0) { wake(wait); return; }
    void fetchPlan(stage, key);
  }

  function activity() {
    lastInput = performance.now();
    if (animations.length) finishPerformance();
    if (!timer && !request && available()) wake(prepareDelay);
  }
  function reset(cancelRequest = true) {
    clearTimeout(timer);
    timer = 0;
    finishPerformance();
    if (cancelRequest && request) { request.abort(); request = null; }
    control.hidden = !motion.matches;
    activity();
  }

  control.addEventListener('click', () => {
    enabled = !enabled;
    control.setAttribute('aria-pressed', String(enabled));
    status('waiting');
    reset();
  });
  document.querySelector('.gallery-filters')?.addEventListener('click', () => {
    queue = []; nextScene = 0;
    cooldowns.clear();
    reset();
  });
  new IntersectionObserver(([entry]) => { inView = entry.isIntersecting; reset(!inView); }).observe(gallery);
  motion.addEventListener('change', () => reset());
  menu?.addEventListener('toggle', () => reset(menu.open));
  document.addEventListener('visibilitychange', () => reset(document.hidden));
  document.addEventListener('focusin', activity);
  document.addEventListener('keydown', activity);
  document.addEventListener('scroll', activity, { capture: true, passive: true });
  window.addEventListener('resize', () => reset(false));
  window.addEventListener('pointermove', activity, { passive: true });
  window.addEventListener('pointerdown', e => { if (e.isPrimary) { held = true; reset(false); } }, { passive: true });
  const release = e => { if (e.isPrimary) { held = false; activity(); } };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  const leave = () => { focused = false; held = false; reset(); };
  window.addEventListener('blur', leave);
  window.addEventListener('pagehide', leave);
  window.addEventListener('focus', () => { focused = true; reset(false); });
  window.addEventListener('pageshow', () => { focused = document.hasFocus(); reset(false); });
  status('waiting');
  reset();
}
