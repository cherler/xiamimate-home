/* All application links remain usable without JavaScript. */
(() => {
  const filters = document.querySelector('.gallery-filters');
  const gallery = document.querySelector('.application-gallery');
  const status = document.querySelector('.gallery-status');
  if (!filters || !gallery) return;
  const cards = [...gallery.querySelectorAll('.app-card')];
  filters.hidden = false;
  document.querySelector('.gallery-heading').classList.add('visually-hidden');
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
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
    window.dispatchEvent(new Event('resize'));
  });
})();
