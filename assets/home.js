/* All application links remain usable without JavaScript. */
(() => {
  const filters = document.querySelector('.gallery-filters');
  const gallery = document.querySelector('.application-gallery');
  const status = document.querySelector('.gallery-status');
  if (!filters || !gallery) return;
  const cards = [...gallery.querySelectorAll('.app-card')];
  const canPan = matchMedia('(hover: hover) and (pointer: fine) and (prefers-reduced-motion: no-preference)');
  let panningCard = null;
  let pressedCard = null;
  let frame = 0;
  let pointerX = 0;
  let pointerY = 0;

  function resetPan() {
    cancelAnimationFrame(frame);
    frame = 0;
    if (!panningCard) return;
    panningCard.style.removeProperty('--pan-x');
    panningCard.style.removeProperty('--pan-y');
    panningCard = null;
  }

  function paintPan() {
    frame = 0;
    const rect = (panningCard.classList.contains('is-away')
      ? panningCard.querySelector('.card-face') : panningCard).getBoundingClientRect();
    const x = Math.max(-1, Math.min(1, 2 * (pointerX - rect.left) / rect.width - 1));
    const y = Math.max(-1, Math.min(1, 2 * (pointerY - rect.top) / rect.height - 1));
    panningCard.style.setProperty('--pan-x', (x * 4).toFixed(2) + 'px');
    panningCard.style.setProperty('--pan-y', (y * 3).toFixed(2) + 'px');
  }

  function releasePress() {
    pressedCard?.classList.remove('is-pressed');
    pressedCard = null;
  }

  function resetInteraction() {
    releasePress();
    resetPan();
  }

  gallery.addEventListener('pointermove', (event) => {
    if (!canPan.matches || event.pointerType === 'touch') return;
    const card = event.target.closest('.app-card');
    if (card !== panningCard) resetPan();
    if (!card) return;
    panningCard = card;
    pointerX = event.clientX;
    pointerY = event.clientY;
    if (!frame) frame = requestAnimationFrame(paintPan);
  }, { passive: true });
  gallery.addEventListener('pointerout', (event) => {
    if (panningCard && !panningCard.contains(event.relatedTarget)) resetPan();
  });
  gallery.addEventListener('pointerdown', (event) => {
    if (!event.isPrimary || event.pointerType === 'mouse') return;
    releasePress();
    pressedCard = event.target.closest('.app-card');
    pressedCard?.classList.add('is-pressed');
  }, { passive: true });
  window.addEventListener('pointerup', (event) => {
    if (event.isPrimary) releasePress();
  }, { passive: true });
  window.addEventListener('pointercancel', resetInteraction, { passive: true });
  canPan.addEventListener('change', resetPan);
  window.addEventListener('blur', resetInteraction);
  window.addEventListener('pagehide', resetInteraction);

  const tabs = [...filters.querySelectorAll('button[data-filter]')];
  const views = new Map();
  for (const tab of tabs) {
    const key = tab.dataset.filter;
    const members = new Set(cards.filter(card => key === 'all' ||
      (key === 'featured' ? card.hasAttribute('data-featured') : card.dataset.category === key)));
    const label = tab.textContent.trim();
    tab.querySelector('span').textContent = members.size;
    tab.setAttribute('aria-label', label + '，' + members.size + ' 个作品');
    tab.hidden = !members.size;
    if (members.size) views.set(key, { tab, members, label });
  }
  const initial = views.has('featured') ? 'featured' : 'all';
  let active;
  function select(key) {
    if (key === active || !views.has(key)) return;
    const { tab, members, label } = views.get(key);
    resetInteraction();
    for (const item of tabs) item.setAttribute('aria-pressed', String(tab === item));
    for (const card of cards) card.hidden = !members.has(card);
    gallery.dataset.filter = key;
    if (active) {
      gallery.dispatchEvent(new Event('gallerychange'));
      if (status) status.textContent = label + '，共 ' + members.size + ' 个作品。';
    }
    active = key;
  }

  function restore() {
    const hash = location.hash;
    if (hash === '#works') select('all');
    else if (hash.startsWith('#works/')) {
      const key = hash.slice('#works/'.length);
      select(views.has(key) ? key : 'all');
    } else if (hash && cards.some(card => card.id === hash.slice(1))) {
      select('all');
    } else if (!active || !hash || hash === '#applications') select(initial);
  }
  restore();
  filters.hidden = false;
  document.querySelector('.gallery-heading').classList.add('visually-hidden');
  window.addEventListener('hashchange', restore);
  window.addEventListener('popstate', restore);
  filters.addEventListener('click', event => {
    const button = event.target.closest('button[data-filter]');
    if (!button || button.dataset.filter === active) return;
    const key = button.dataset.filter;
    select(key);
    const hash = key === 'all' ? '#works' : key === initial ? '' : '#works/' + key;
    if (location.protocol === 'file:') {
      location.hash = hash;
    } else {
      history.pushState(null, '', location.pathname + location.search + hash);
    }
  });
})();
