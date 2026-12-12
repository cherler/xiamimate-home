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

  for (const tab of filters.querySelectorAll('button[data-filter]')) {
    const key = tab.dataset.filter;
    const count = key === 'all' ? cards.length : cards.filter(card => card.dataset.category === key).length;
    tab.querySelector('span').textContent = count;
    tab.hidden = count === 0;
  }
  filters.hidden = false;
  document.querySelector('.gallery-heading').classList.add('visually-hidden');
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    resetInteraction();
    const selected = button.dataset.filter;
    for (const tab of filters.querySelectorAll('button')) {
      tab.setAttribute('aria-pressed', String(tab === button));
    }
    for (const card of cards) card.hidden = selected !== 'all' && card.dataset.category !== selected;
    gallery.dataset.filter = selected;
    if (status) {
      const count = cards.filter(card => !card.hidden).length;
      status.textContent = `当前显示 ${count} 个应用。`;
    }
  });
})();
