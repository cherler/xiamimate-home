import { readScore } from './card-score.mjs?v=minimax-1';
import { bodyFrames, openingScore, showLook } from './card-acting.mjs?v=encounter-1';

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
  const openingDelay = 520, prepareDelay = 120, idleDelay = 720;
  const lastTurn = new Map(), recent = [], cooldowns = new Map();
  let enabled = true, inView = false, focused = document.hasFocus(), held = false;
  let lastInput = performance.now(), nextScene = 0, nextRequest = 0, turn = 0, timer = 0;
  let request = null, queue = [], animations = [], decorations = [];
  let firstLook = true, current = null;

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

  function actorsOnScreen(opening = false) {
    return cards.filter(card => !card.hidden && !card.contains(document.activeElement)
      && (opening || !(hover.matches && card.matches(':hover')))).map(card => ({
        card, id: card.dataset.key, rect: card.getBoundingClientRect(),
      })).filter(({ rect }) => {
        const shown = Math.min(rect.bottom, innerHeight) - Math.max(rect.top, 0);
        // On short phones an actor can peek in once its eyes and title are visible.
        const visible = opening ? rect.top >= -8 && shown >= 120 : shown >= rect.height * .7;
        return visible && Math.min(rect.right, innerWidth) - Math.max(rect.left, 0) >= rect.width * .9;
      });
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

  function clearStage() {
    current = null;
    for (const animation of animations) animation.cancel();
    animations = [];
    for (const node of decorations) {
      node.parentElement?.classList.remove('is-speaking');
      node.remove();
    }
    decorations = [];
  }

  // A late plan can fill the queue but cannot interrupt the current scene.
  // Record only completed performances. Losing focus cancels the clock.
  function play(tracks, duration, rest, entry, gap, vertical, opening = false) {
    const animate = (el, frames, id = '') => {
      animations.push(el.animate(frames, { duration, id }));
    };
    for (const track of tracks) {
      const { actor: { card, rect, id }, poses, accent } = track;
      const face = card.querySelector('.card-face');
      if (!(hover.matches && card.matches(':hover'))) {
        animate(face, bodyFrames(poses, rect, gap, vertical), (opening ? 'opening-' : 'minimax-') + id);
      }
      if (track.looks) decorations.push(showLook(face, track, vertical, animate));
      animate(card.querySelector('.card-type'), [
        { offset: 0, '--preview': '0' }, { offset: Math.max(0, accent - .14), '--preview': '0' },
        { offset: accent, '--preview': '1' }, { offset: Math.min(1, accent + .21), '--preview': '1' }, { offset: 1, '--preview': '0' },
      ]);
    }
    if (!opening && entry.scene.line) {
      const label = tracks[0].actor.card.querySelector('.feature-label');
      const speech = document.createElement('span');
      speech.className = 'scene-line';
      speech.setAttribute('aria-hidden', 'true');
      speech.textContent = entry.scene.line;
      label.append(speech);
      label.classList.add('is-speaking');
      decorations.push(speech);
    }
    if (entry) {
      control.dataset.plan = entry.id;
      status(entry.delivery, entry.model);
    }
    // Use a non-moving track as the clock. A mouse can stop one face independently.
    const clock = animations.at(-1);
    current = clock;
    clock.onfinish = () => {
      if (current !== clock) return;
      clearStage();
      const lead = tracks[0].actor.id;
      lastTurn.set(lead, ++turn);
      if (entry) {
        queue = queue.filter(item => item !== entry);
        recent.push({ plan: entry.id, lead, partner: entry.scene.partner });
        if (recent.length > 27) recent.shift();
      }
      nextScene = performance.now() + rest;
      wake(rest);
    };
  }

  function perform(entry, lead, partner, gap) {
    const s = entry.scene, vertical = entry.axis === 'column';
    const dir = partner && (vertical ? partner.rect.top < lead.rect.top : partner.rect.left < lead.rect.left) ? -1 : 1;
    const actors = partner ? [lead, partner] : [lead];
    const tracks = actors.map((actor, index) => {
      const start = 1 + 3 * index;
      const poses = s.beats.map(beat => {
        const reach = beat[start] * 4.5 * dir, lift = beat[start + 1] * 2.8;
        return [beat[0] / 100, vertical ? lift : reach, vertical ? reach : lift, beat[start + 2] * dir * 1.2];
      });
      const energy = beat => Math.abs(beat[1]) + Math.abs(beat[2]) + Math.abs(beat[3]);
      const accent = poses.reduce((a, b) => energy(a) >= energy(b) ? a : b)[0];
      return { actor, poses: [[0], ...poses, [1]], accent };
    });
    const rest = s.rest * (turn < 3 ? 230 : 500);
    play(tracks, s.ms, rest, entry, gap, vertical);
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

  function opener(actors, gap, quiet) {
    const racer = actors.find(a => a.id === 'games');
    const anchor = racer || actors.find(a => a.id === 'guard');
    if (!anchor) return false;
    const vertical = getComputedStyle(gallery).gridTemplateColumns.split(' ').length === 1;
    const axis = vertical ? 'column' : 'row';
    const group = actors.filter(a => a === anchor ||
      (racer && a.card.dataset.category === 'games' && adjacent(a.rect, anchor.rect, axis, gap)));
    const cast = group.map(a => a.id);
    const key = axis + '/' + cast.join(',');
    if (!request && !queue.length && performance.now() >= Math.max(nextRequest, cooldowns.get(key) || 0)) {
      void fetchPlan({ axis, cast }, key);
    }
    if (quiet < openingDelay) { wake(openingDelay - quiet); return true; }
    firstLook = false;
    const cue = queue.find(e => e.axis === axis && e.scene.lead === 'games' &&
      (!e.scene.partner || cast.includes(e.scene.partner)));
    const { tracks, duration } = openingScore(cast, vertical, cue?.scene);
    for (const track of tracks) track.actor = group.find(a => a.id === track.id);
    play(tracks, duration, 1600, cue, gap, vertical, true);
    return true;
  }

  function tick() {
    timer = 0;
    if (!available() || current) return;
    const now = performance.now(), quiet = now - lastInput;
    if (quiet < prepareDelay) { wake(prepareDelay - quiet); return; }
    if (nextScene > now) { wake(nextScene - now); return; }
    const gap = parseFloat(getComputedStyle(gallery).gap);
    if (firstLook && opener(actorsOnScreen(true), gap, quiet)) return;
    if (request) return;
    const actors = actorsOnScreen();
    if (!actors.length) return;
    firstLook = false;
    while (queue.length) {
      const entry = queue[0], s = entry.scene;
      const lead = actors.find(a => a.id === s.lead), partner = actors.find(a => a.id === s.partner);
      if (!lead || (s.partner && (!partner || !adjacent(lead.rect, partner.rect, entry.axis, gap)))) {
        queue.shift();
        continue;
      }
      if (quiet < idleDelay) { wake(idleDelay - quiet); return; }
      perform(entry, lead, partner, gap);
      return;
    }
    const stage = chooseCast(actors, gap), key = stage.axis + '/' + stage.cast.join(',');
    const wait = Math.max(nextRequest, cooldowns.get(key) || 0) - now;
    if (wait > 0) { wake(wait); return; }
    void fetchPlan(stage, key);
  }

  function activity() {
    lastInput = performance.now();
    if (current) clearStage();
    if (available()) wake(prepareDelay);
  }
  function reset(cancelRequest = true) {
    clearTimeout(timer);
    timer = 0;
    clearStage();
    if (cancelRequest && request) { request.abort(); request = null; }
    control.hidden = !motion.matches;
    activity();
  }

  control.addEventListener('click', () => {
    enabled = !enabled;
    control.setAttribute('aria-pressed', String(enabled));
    status('waiting');
    nextScene = 0;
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
  // Crossing whitespace should not silence the whole row. Only the card being
  // targeted stands still, so its buttons stay put while the others react.
  for (const card of cards) card.addEventListener('pointerenter', event => {
    if (event.pointerType === 'touch' || !hover.matches) return;
    const face = card.querySelector('.card-face');
    for (const a of animations) if (a.effect.target === face) a.cancel();
  }, { passive: true });
  gallery.addEventListener('pointerout', () => {
    if (!current && !request && !timer && available()) wake(prepareDelay);
  });
  window.addEventListener('pointerdown', e => { if (e.isPrimary) { held = true; reset(false); } }, { passive: true });
  const release = e => { if (e.isPrimary) { held = false; activity(); } };
  window.addEventListener('pointerup', release, { passive: true });
  window.addEventListener('pointercancel', release, { passive: true });
  const leave = () => { focused = false; held = false; reset(); };
  window.addEventListener('blur', leave);
  window.addEventListener('pagehide', leave);
  window.addEventListener('focus', () => { focused = true; reset(false); });
  window.addEventListener('pageshow', e => { if (e.persisted) { focused = document.hasFocus(); reset(false); } });
  status('waiting');
  reset();
}
