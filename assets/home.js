/* All application links remain usable without JavaScript. */
(() => {
  const filters = document.querySelector('.gallery-filters');
  const gallery = document.querySelector('.application-gallery');
  const summary = document.querySelector('.gallery-summary');
  if (!filters || !gallery || !summary) return;
  const cards = [...gallery.querySelectorAll('.app-card')];
  const names = { all: '全部应用', games: '游戏', tools: '实用工具', research: '研究与建模', learning: '交互学习' };
  filters.hidden = false;
  document.querySelector('.gallery-heading').hidden = true;
  filters.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-filter]');
    if (!button) return;
    const selected = button.dataset.filter;
    for (const tab of filters.querySelectorAll('button')) {
      tab.setAttribute('aria-pressed', String(tab === button));
    }
    for (const card of cards) card.hidden = selected !== 'all' && card.dataset.category !== selected;
    gallery.dataset.filter = selected;
    const count = cards.filter(card => !card.hidden).length;
    summary.textContent = selected === 'all' ? `${count} 个应用，打开即可体验` : `${names[selected]} · ${count} 个应用`;
    window.dispatchEvent(new Event('resize'));
  });
})();
